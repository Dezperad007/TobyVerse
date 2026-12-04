-- TobyVerse cloud saves. The browser never talks to this database: the Vercel function /api/save verifies the
-- player's Privy token, then calls get_save / put_save with a server-only secret. Only the SHA-256 of that secret
-- is stored here (private.save_secret), so reading the database does not reveal it.
create extension if not exists pgcrypto with schema extensions;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.save_secret (
  id int primary key default 1 check (id = 1),
  secret_hash bytea not null,
  created_at timestamptz not null default now()
);
alter table private.save_secret enable row level security;
revoke all on private.save_secret from public, anon, authenticated;

create table if not exists public.tobyverse_saves (
  user_id text primary key check (char_length(user_id) between 1 and 128),
  save jsonb not null check (jsonb_typeof(save) = 'object'),
  progress int,
  updated_at timestamptz not null default now(),
  version int not null default 1,
  created_at timestamptz not null default now(),
  win_start timestamptz not null default now(),   -- write rate window (per player)
  win_writes int not null default 0
);
alter table public.tobyverse_saves enable row level security;  -- no policies: anon/authenticated can't read or write rows
revoke all on public.tobyverse_saves from public, anon, authenticated;
comment on table public.tobyverse_saves is 'TobyVerse cloud saves, one row per Privy user (sub). Access only via get_save/put_save with the server secret.';

create or replace function private.secret_ok(p_secret text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(p_secret, '') <> '' and exists (
    select 1 from private.save_secret s where s.secret_hash = extensions.digest(p_secret, 'sha256'));
$$;
revoke all on function private.secret_ok(text) from public, anon, authenticated;

create or replace function public.get_save(p_secret text, p_user_id text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare r public.tobyverse_saves;
begin
  if not private.secret_ok(p_secret) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_user_id is null or char_length(p_user_id) not between 1 and 128 then raise exception 'bad user' using errcode = '22023'; end if;
  select * into r from public.tobyverse_saves where user_id = p_user_id;
  if not found then return jsonb_build_object('save', null, 'version', 0); end if;
  return jsonb_build_object('save', r.save, 'version', r.version, 'progress', r.progress, 'updated_at', r.updated_at);
end $$;

create or replace function public.put_save(p_secret text, p_user_id text, p_save jsonb, p_progress int, p_base_version int)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare r public.tobyverse_saves; max_writes constant int := 40;  -- per player per minute
begin
  if not private.secret_ok(p_secret) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_user_id is null or char_length(p_user_id) not between 1 and 128 then raise exception 'bad user' using errcode = '22023'; end if;
  if p_save is null or jsonb_typeof(p_save) <> 'object' then raise exception 'bad save' using errcode = '22023'; end if;
  if octet_length(p_save::text) > 262144 then return jsonb_build_object('status', 'too_large'); end if;
  insert into public.tobyverse_saves as t (user_id, save, progress, version, win_writes)
    values (p_user_id, p_save, p_progress, 1, 1) on conflict (user_id) do nothing
    returning * into r;
  if found then  -- first cloud save for this player
    return jsonb_build_object('status', 'ok', 'version', r.version, 'updated_at', r.updated_at);
  end if;
  select * into r from public.tobyverse_saves where user_id = p_user_id for update;
  if r.win_start < now() - interval '1 minute' then r.win_start := now(); r.win_writes := 0; end if;
  if r.win_writes >= max_writes then return jsonb_build_object('status', 'rate_limited'); end if;
  if r.version <> coalesce(p_base_version, -1) then
    update public.tobyverse_saves set win_start = r.win_start, win_writes = r.win_writes + 1 where user_id = p_user_id;
    return jsonb_build_object('status', 'conflict', 'save', r.save, 'version', r.version, 'progress', r.progress, 'updated_at', r.updated_at);
  end if;
  update public.tobyverse_saves set save = p_save, progress = p_progress, version = r.version + 1, updated_at = now(),
    win_start = r.win_start, win_writes = r.win_writes + 1
    where user_id = p_user_id returning * into r;
  return jsonb_build_object('status', 'ok', 'version', r.version, 'updated_at', r.updated_at);
end $$;

revoke all on function public.get_save(text, text) from public, anon, authenticated;
revoke all on function public.put_save(text, text, jsonb, int, int) from public, anon, authenticated;
grant execute on function public.get_save(text, text) to anon;
grant execute on function public.put_save(text, text, jsonb, int, int) to anon;
-- keep future objects in public private by default
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
