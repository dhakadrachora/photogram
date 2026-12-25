begin;
create function public.photogram_battle_event_health(p_secret text)
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('ready',exists(
    select 1 from photogram_push_internal.battle_event_installation i where auth.uid() is not null and length(p_secret)=64
      and i.dispatch_hash=pg_catalog.sha256(pg_catalog.convert_to(p_secret,'UTF8'))
  ),'enabled',exists(
    select 1 from photogram_push_internal.battle_event_installation i where auth.uid() is not null and length(p_secret)=64 and i.enabled
      and i.dispatch_hash=pg_catalog.sha256(pg_catalog.convert_to(p_secret,'UTF8'))
  ))
$$;
revoke all on function public.photogram_battle_event_health(text) from public,anon,authenticated;
grant execute on function public.photogram_battle_event_health(text) to authenticated;
commit;
