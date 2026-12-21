begin;
create index if not exists battle_public_result_history
on photogram_battle_private.battles (ends_at desc, id desc)
where visibility='public' and status in ('active','completed');

create or replace function photogram_battle_private.leaderboard(p_limit integer default 20)
returns jsonb language sql stable security definer set search_path = '' as $$
  with viewer as (select p.id from public.profiles p where p.id=(select auth.uid())),
  recent as materialized (
    select b.id,b.ends_at,v.id as viewer_id
    from viewer v cross join photogram_battle_private.battles b
    where b.visibility='public' and b.status in ('active','completed') and b.ends_at<=now()
      and photogram_battle_private.battle_visible(b,v.id)
    order by b.ends_at desc,b.id desc
    limit least(50,greatest(1,coalesce(p_limit,20)))
  )
  select coalesce(jsonb_agg(photogram_battle_private.battle_payload(b,r.viewer_id)
    order by r.ends_at desc,r.id desc),'[]'::jsonb)
  from recent r join photogram_battle_private.battles b on b.id=r.id
$$;
revoke execute on function photogram_battle_private.leaderboard(integer) from public, anon, authenticated;
grant execute on function photogram_battle_private.leaderboard(integer) to authenticated;

create or replace function public.photogram_battle_leaderboard(p_limit integer default 20)
returns jsonb language sql stable set search_path = '' as $$
  select photogram_battle_private.leaderboard(p_limit)
$$;
revoke execute on function public.photogram_battle_leaderboard(integer) from public, anon, authenticated;
grant execute on function public.photogram_battle_leaderboard(integer) to authenticated;
commit;
