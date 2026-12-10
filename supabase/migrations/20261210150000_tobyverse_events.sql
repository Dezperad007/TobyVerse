-- TobyVerse anonymous product events (plays, home-screen installs, art-card saves/shares).
-- Zero PII: device_id is a random UUID the browser makes for itself. The browser never talks to this database;
-- the Vercel function /api/track validates the request, then calls public.track_event with the same server-only
-- secret as the cloud saves (the SHA-256 lives in private.save_secret).
create table if not exists public.tobyverse_events (
  id bigserial primary key,
  device_id text not null check (device_id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'),
  event text not null check (event in ('play','pwa_install','card_save','card_copy','card_share_x','card_share_native')),
  meta jsonb check (meta is null or (jsonb_typeof(meta) = 'object' and octet_length(meta::text) <= 512)),
  created_at timestamptz not null default now()
);
alter table public.tobyverse_events enable row level security;  -- no grants, no permissive policies
revoke all on public.tobyverse_events from public, anon, authenticated;
revoke all on sequence public.tobyverse_events_id_seq from public, anon, authenticated;
create index if not exists tobyverse_events_event_created_idx on public.tobyverse_events (event, created_at);
create index if not exists tobyverse_events_device_event_idx on public.tobyverse_events (device_id, event);
create index if not exists tobyverse_events_created_idx on public.tobyverse_events (created_at);
create policy "no direct client access" on public.tobyverse_events as restrictive for all to anon, authenticated using (false) with check (false);
comment on table public.tobyverse_events is 'TobyVerse anonymous events. Written only by track_event (server secret).';

create or replace function private.track_event_impl(p_secret text, p_device_id text, p_event text, p_meta jsonb)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  per_device constant int := 40;     -- events per device per minute
  global_cap constant int := 1500;   -- events per minute across everyone
  meta jsonb := p_meta;
begin
  if not private.secret_ok(p_secret) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_event is null or p_event not in ('play','pwa_install','card_save','card_copy','card_share_x','card_share_native') then
    return jsonb_build_object('status', 'bad_event'); end if;
  if p_device_id is null or p_device_id !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return jsonb_build_object('status', 'bad_device'); end if;
  if meta is not null and (jsonb_typeof(meta) <> 'object' or octet_length(meta::text) > 512) then meta := null; end if;
  if (select count(*) from public.tobyverse_events where device_id = p_device_id and created_at > now() - interval '1 minute') >= per_device
     or (select count(*) from public.tobyverse_events where created_at > now() - interval '1 minute') >= global_cap then
    return jsonb_build_object('status', 'rate_limited'); end if;
  -- one install per device, and one play per device per 30 min, are enough to count people; repeats are dropped quietly
  if p_event = 'pwa_install' and exists (select 1 from public.tobyverse_events where device_id = p_device_id and event = 'pwa_install') then
    return jsonb_build_object('status', 'duplicate'); end if;
  if p_event = 'play' and exists (select 1 from public.tobyverse_events where device_id = p_device_id and event = 'play' and created_at > now() - interval '30 minutes') then
    return jsonb_build_object('status', 'duplicate'); end if;
  insert into public.tobyverse_events (device_id, event, meta) values (p_device_id, p_event, meta);
  return jsonb_build_object('status', 'ok');
end $$;
revoke all on function private.track_event_impl(text, text, text, jsonb) from public, anon, authenticated;
grant execute on function private.track_event_impl(text, text, text, jsonb) to anon;

create or replace function public.track_event(p_secret text, p_device_id text, p_event text, p_meta jsonb default null)
returns jsonb language sql volatile security invoker set search_path = '' as $$
  select private.track_event_impl(p_secret, p_device_id, p_event, p_meta) $$;
revoke all on function public.track_event(text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.track_event(text, text, text, jsonb) to anon;

-- read-only summary for the owner (service role / SQL editor only): select * from private.tobyverse_event_stats;
create or replace view private.tobyverse_event_stats with (security_invoker = true) as
  select event, count(*) as total, count(distinct device_id) as devices,
         count(*) filter (where created_at > now() - interval '24 hours') as last_24h,
         count(*) filter (where created_at > now() - interval '7 days') as last_7d,
         min(created_at) as first_at, max(created_at) as last_at
  from public.tobyverse_events group by event;
revoke all on private.tobyverse_event_stats from public, anon, authenticated;
