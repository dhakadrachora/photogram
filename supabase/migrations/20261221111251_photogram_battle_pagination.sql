begin;

-- Read at most one additional eligible battle to determine whether another
-- page exists; serialize only the rows actually returned to the client.
create function photogram_battle_private.battle_page(
  p_before timestamptz, p_before_id uuid, p_page_size integer
) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  viewer uuid := auth.uid();
  page_size integer := least(50,greatest(1,coalesce(p_page_size,25)));
begin
  if viewer is null then
    return jsonb_build_object('items','[]'::jsonb,'has_more',false);
  end if;
  if (p_before is null) <> (p_before_id is null) then
    raise exception 'Both battle cursor fields are required together.' using errcode='22023';
  end if;

  return (
    with friends as materialized (
      select f.following_id as id
      from public.follows f
      where f.follower_id=viewer
        and photogram_battle_private.are_friends(viewer,f.following_id)
    ),
    candidates as (
      select b.*
      from photogram_battle_private.battles b
      where b.challenger_id=viewer
        and (p_before is null or (b.created_at,b.id)<(p_before,p_before_id))
      union all
      select b.*
      from photogram_battle_private.battles b
      where b.opponent_id=viewer
        and (p_before is null or (b.created_at,b.id)<(p_before,p_before_id))
      union all
      select b.*
      from friends c join photogram_battle_private.battles b on b.challenger_id=c.id
      join friends o on o.id=b.opponent_id
      where b.status in ('active','completed')
        and (p_before is null or (b.created_at,b.id)<(p_before,p_before_id))
    ),
    eligible as materialized (
      select b.* from candidates b
      where photogram_battle_private.are_friends(b.challenger_id,b.opponent_id)
      order by b.created_at desc,b.id desc
      limit (page_size+1)
    ),
    page_ids as (
      select e.id from eligible e order by e.created_at desc,e.id desc limit page_size
    )
    select jsonb_build_object(
      'items', coalesce(jsonb_agg(photogram_battle_private.battle_payload(b,viewer)
        order by b.created_at desc,b.id desc),'[]'::jsonb),
      'has_more', (select count(*)>page_size from eligible)
    )
    from page_ids i join photogram_battle_private.battles b on b.id=i.id
  );
end;
$$;
revoke execute on function photogram_battle_private.battle_page(timestamptz,uuid,integer)
  from public, anon, authenticated;
grant execute on function photogram_battle_private.battle_page(timestamptz,uuid,integer)
  to authenticated;

create function public.photogram_battle_page(
  p_before timestamptz default null, p_before_id uuid default null, p_page_size integer default null
) returns jsonb language sql stable set search_path = '' as $$
  select photogram_battle_private.battle_page(p_before,p_before_id,p_page_size)
$$;
revoke execute on function public.photogram_battle_page(timestamptz,uuid,integer)
  from public, anon, authenticated;
grant execute on function public.photogram_battle_page(timestamptz,uuid,integer)
  to authenticated;

commit;
