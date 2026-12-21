begin;

create or replace function photogram_battle_private.live_feed(p_limit integer default 4)
returns jsonb language sql stable security definer set search_path = '' as $$
  with viewer as (select p.id from public.profiles p where p.id=(select auth.uid())),
  live as materialized (
    select b.id,b.ends_at,v.id as viewer_id
    from viewer v cross join photogram_battle_private.battles b
    where b.visibility='public' and b.status='active' and b.ends_at>now()
      and photogram_battle_private.battle_visible(b,v.id)
    -- Each accepted battle lasts 24 hours; the latest expiration sorts by latest acceptance.
    -- Reuse the existing partial battle_public_result_history index.
    order by b.ends_at desc,b.id desc
    limit least(12,greatest(1,coalesce(p_limit,4)))
  )
  select coalesce(jsonb_agg(photogram_battle_private.battle_payload(b,l.viewer_id)
    order by l.ends_at desc,l.id desc),'[]'::jsonb)
  from live l join photogram_battle_private.battles b on b.id=l.id
$$;
revoke execute on function photogram_battle_private.live_feed(integer) from public, anon, authenticated;
grant execute on function photogram_battle_private.live_feed(integer) to authenticated;

create or replace function public.photogram_battle_live_feed(p_limit integer default 4)
returns jsonb language sql stable set search_path = '' as $$
  select photogram_battle_private.live_feed(p_limit)
$$;
revoke execute on function public.photogram_battle_live_feed(integer) from public, anon, authenticated;
grant execute on function public.photogram_battle_live_feed(integer) to authenticated;

commit;
