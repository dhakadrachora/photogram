-- Phase 1: install before deploying the UI that calls this RPC.
-- This file is additive; it deliberately does not change legacy read grants.
begin;
create schema if not exists photogram_username_private;
revoke all on schema photogram_username_private from public,anon,authenticated;
grant usage on schema photogram_username_private to anon,authenticated;

create or replace function photogram_username_private.available(p_username text)
returns boolean language sql stable security definer set search_path=''
as $$
  with input as (select lower(btrim(p_username)) as name)
  select coalesce(
    length(name) between 3 and 30
    and name ~ '^[a-z0-9._]+$'
    and name not in ('admin','photogram','instagram','support','help','official','security','root','system')
    and not exists (
      select 1 from public.profiles p
      where lower(p.username)=input.name
        and p.id is distinct from (select auth.uid())
    ),false)
  from input
$$;
-- Intentionally callable without a session for signup. The only output is one
-- boolean, never a profile row or an arbitrary caller-provided exclusion ID.
revoke all on function photogram_username_private.available(text) from public,anon,authenticated;
grant execute on function photogram_username_private.available(text) to anon,authenticated;

create or replace function public.photogram_username_available(p_username text)
returns boolean language sql stable security invoker set search_path=''
as $$ select photogram_username_private.available(p_username) $$;
revoke all on function public.photogram_username_available(text) from public,anon,authenticated;
grant execute on function public.photogram_username_available(text) to anon,authenticated;
commit;
