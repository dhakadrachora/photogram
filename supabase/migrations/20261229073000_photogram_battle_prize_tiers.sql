begin;
-- Preserve recorded legacy claims; a null tier denotes original gift terms.
alter table photogram_battle_private.reward_claims
  add column prize_tier integer,
  add constraint reward_claims_valid_prize_tier check (
    prize_tier is null or (
      prize_tier in (100,500,1000) and prize_tier=case
        when winner_votes-other_votes>=1000 then 1000
        when winner_votes-other_votes>=500 then 500
        when winner_votes-other_votes>=100 then 100
        else 0 end
    )
  );

create function photogram_battle_private.prize_tier_for_margin(p_margin integer)
returns integer language sql immutable strict set search_path='' as $$
  select case when p_margin>=1000 then 1000 when p_margin>=500 then 500 when p_margin>=100 then 100 else null end
$$;
revoke all on function photogram_battle_private.prize_tier_for_margin(integer) from public,anon,authenticated;

create or replace function photogram_battle_private.reward_claim(p_battle uuid,p_submit boolean default false)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare
  me uuid:=auth.uid();
  b photogram_battle_private.battles%rowtype;
  r photogram_battle_private.reward_claims%rowtype;
  own_votes integer; opposing_votes integer; tier integer;
begin
  if me is null or not exists(select 1 from public.profiles p where p.id=me) then return null; end if;
  select * into r from photogram_battle_private.reward_claims where battle_id=p_battle;
  if found then
    if r.winner_id<>me then return null; end if;
    return jsonb_build_object('status',r.status,'prize_tier',r.prize_tier,'requested_at',r.requested_at,'delivered_at',r.delivered_at);
  end if;
  -- The vote RPC locks this same row. Serialize new claims so the app cannot
  -- claim ahead of the final vote or claim twice from two devices.
  if p_submit is true then
    select * into b from photogram_battle_private.battles where id=p_battle for update;
  else
    select * into b from photogram_battle_private.battles where id=p_battle;
  end if;
  if not found or b.visibility<>'public' or b.rules_version<>2 or
      b.status not in ('active','completed') or b.ends_at>clock_timestamp() or
      me not in (b.challenger_id,b.opponent_id) then return null; end if;
  if not photogram_battle_private.battle_visible(b,me) then return null; end if;
  select count(*) filter(where v.player_id=me),
         count(*) filter(where v.player_id=case when me=b.challenger_id then b.opponent_id else b.challenger_id end)
    into own_votes,opposing_votes
    from photogram_battle_private.votes v
    where v.battle_id=b.id and v.cast_at is not null and v.cast_at<=b.ends_at
      and v.voter_id<>v.player_id;
  tier:=photogram_battle_private.prize_tier_for_margin(own_votes-opposing_votes);
  if tier is null then return null; end if;
  if p_submit is not true then
    return jsonb_build_object('status','eligible','prize_tier',tier,'requested_at',null,'delivered_at',null);
  end if;
  insert into photogram_battle_private.reward_claims(battle_id,winner_id,winner_votes,other_votes,prize_tier)
    values(b.id,me,own_votes,opposing_votes,tier) on conflict(battle_id) do nothing;
  select * into r from photogram_battle_private.reward_claims where battle_id=b.id and winner_id=me;
  if not found then return null; end if;
  return jsonb_build_object('status',r.status,'prize_tier',r.prize_tier,'requested_at',r.requested_at,'delivered_at',r.delivered_at);
end $$;

-- The existing verified Photogram owner allowlist is the operator boundary.
-- No member can inspect other claims or mark a reward as delivered.
create or replace function photogram_battle_private.reward_admin_list(p_status text default 'requested',p_offset integer default 0)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  result jsonb; items_count integer;
begin
  if not photogram_push_internal.is_owner() then return jsonb_build_object('allowed',false,'items','[]'::jsonb,'has_more',false); end if;
  if p_status is null or p_status not in ('requested','delivered') then
    raise exception 'Invalid reward status.';
  end if;
  with page as materialized (
    select r.battle_id,r.winner_votes,r.other_votes,r.prize_tier,r.requested_at,r.status,r.delivered_at,p.username
    from photogram_battle_private.reward_claims r join public.profiles p on p.id=r.winner_id
    where r.status=p_status
    order by r.requested_at desc,r.battle_id desc
    offset greatest(0,least(coalesce(p_offset,0),100000)) limit 51
  ), shown as (
    select * from page order by requested_at desc,battle_id desc limit 50
  ) select coalesce(jsonb_agg(to_jsonb(s) order by s.requested_at desc,s.battle_id desc),'[]'::jsonb),
           (select count(*)::integer from page)
    into result,items_count from shown s;
  return jsonb_build_object('allowed',true,'items',result,'has_more',items_count>50);
end $$;

create or replace function photogram_battle_private.leaderboard(p_limit integer default 20)
returns jsonb language sql stable security definer set search_path='' as $$
  with viewer as (
    select p.id from public.profiles p where p.id=(select auth.uid())
  ), recent as materialized (
    select b.id,b.ends_at,v.id as viewer_id
    from viewer v cross join photogram_battle_private.battles b
    cross join lateral (
      select count(*) filter (where t.player_id=b.challenger_id) as left_votes,
             count(*) filter (where t.player_id=b.opponent_id) as right_votes
      from photogram_battle_private.votes t where t.battle_id=b.id
    ) score
    where b.visibility='public' and b.status in ('active','completed')
      and b.ends_at<=now()
      and photogram_battle_private.battle_visible(b,v.id)
      and abs(score.left_votes-score.right_votes)>=100
    order by b.ends_at desc,b.id desc
    limit least(50,greatest(1,coalesce(p_limit,20)))
  )
  select coalesce(jsonb_agg(photogram_battle_private.battle_payload(b,r.viewer_id)
    order by r.ends_at desc,r.id desc),'[]'::jsonb)
  from recent r join photogram_battle_private.battles b on b.id=r.id
$$;

commit;
