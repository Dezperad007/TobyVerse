-- Advisor 0028 fix: the exposed RPCs are SECURITY INVOKER wrappers; the privileged bodies live in the private
-- schema (not exposed by the REST API). Still guarded by the server secret. Explicit deny policies document
-- that no client role reads the tables directly.
alter function public.get_save(text, text) set schema private;
alter function private.get_save(text, text) rename to get_save_impl;
alter function public.put_save(text, text, jsonb, int, int) set schema private;
alter function private.put_save(text, text, jsonb, int, int) rename to put_save_impl;

create or replace function public.get_save(p_secret text, p_user_id text) returns jsonb
language sql stable security invoker set search_path = '' as $$ select private.get_save_impl(p_secret, p_user_id) $$;
create or replace function public.put_save(p_secret text, p_user_id text, p_save jsonb, p_progress int, p_base_version int)
returns jsonb language sql volatile security invoker set search_path = '' as $$
  select private.put_save_impl(p_secret, p_user_id, p_save, p_progress, p_base_version) $$;

revoke all on function public.get_save(text, text) from public, anon, authenticated;
revoke all on function public.put_save(text, text, jsonb, int, int) from public, anon, authenticated;
revoke all on function private.get_save_impl(text, text) from public, anon, authenticated;
revoke all on function private.put_save_impl(text, text, jsonb, int, int) from public, anon, authenticated;
grant usage on schema private to anon;
grant execute on function public.get_save(text, text) to anon;
grant execute on function public.put_save(text, text, jsonb, int, int) to anon;
grant execute on function private.get_save_impl(text, text) to anon;
grant execute on function private.put_save_impl(text, text, jsonb, int, int) to anon;

create policy "no direct client access" on public.tobyverse_saves as restrictive for all to anon, authenticated using (false) with check (false);
create policy "no direct client access" on private.save_secret as restrictive for all to anon, authenticated using (false) with check (false);
