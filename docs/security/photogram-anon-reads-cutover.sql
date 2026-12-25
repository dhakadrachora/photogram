-- PHASE 3. MANUAL ONLY: outside migrations so automatic schema deployment cannot
-- cut off old signup code. Run after Phase 1 RPC and Phase 2 UI are deployed and
-- actual signed-in/guest tests pass; inspect catalog grants and role inheritance.
-- Transaction fails closed if a client loses authenticated/service-role SELECT.
begin;
do $$
declare
  t text;
  col text;
  cols text[];
  before_authenticated text[];
  before_service text[];
begin
  if to_regprocedure('public.photogram_username_available(text)') is null
     or not has_function_privilege('anon','public.photogram_username_available(text)','EXECUTE')
     or pg_has_role('authenticated','anon','MEMBER') then
    raise exception 'Username RPC is unavailable or auth/anon role membership is unsafe; abort cutover.';
  end if;
  foreach t in array array['profiles','posts','post_media','comments','follows','likes'] loop
    if not exists (select 1 from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid=c.relnamespace
      where n.nspname='public' and c.relname=t and c.relrowsecurity) then
      raise exception 'Required RLS-enabled table % unavailable; abort.',t;
    end if;
    select array_agg(quote_ident(attname) order by attnum),
           coalesce(array_agg(attname order by attnum) filter (where has_column_privilege('authenticated',format('public.%I',t),attname,'SELECT')), array[]::text[]),
           coalesce(array_agg(attname order by attnum) filter (where has_column_privilege('service_role',format('public.%I',t),attname,'SELECT')), array[]::text[])
      into cols,before_authenticated,before_service
      from pg_catalog.pg_attribute
      where attrelid=to_regclass(format('public.%I',t)) and attnum>0 and not attisdropped;
    if cols is null then raise exception 'Missing columns on %',t; end if;
    execute format('revoke select on table public.%I from public, anon',t);
    execute format('revoke select (%s) on table public.%I from public, anon',array_to_string(cols,','),t);
    -- Defense in depth: even if anon gets a SELECT grant later, the restrictive
    -- policy denies all rows for a guest. Existing member-specific block and
    -- ownership policies remain intact.
    execute format('drop policy if exists pg_guest_denied_read on public.%I',t);
    execute format('create policy pg_guest_denied_read on public.%I as restrictive for select to anon using (false)',t);
    foreach col in array before_authenticated loop
      if not has_column_privilege('authenticated',format('public.%I',t),col,'SELECT') then
        raise exception 'Cutover would remove authenticated read on %.%; abort.',t,col;
      end if;
    end loop;
    foreach col in array before_service loop
      if not has_column_privilege('service_role',format('public.%I',t),col,'SELECT') then
        raise exception 'Cutover would remove service_role read on %.%; abort.',t,col;
      end if;
    end loop;
    if has_table_privilege('anon',format('public.%I',t),'SELECT') or exists(
      select 1 from pg_catalog.pg_attribute a
      where a.attrelid=to_regclass(format('public.%I',t)) and a.attnum>0 and not a.attisdropped
        and has_column_privilege('anon',format('public.%I',t),a.attname,'SELECT')) then
      raise exception 'Inherited anon SELECT still exists on %; abort.',t;
    end if;
  end loop;
end;
$$;
commit;
