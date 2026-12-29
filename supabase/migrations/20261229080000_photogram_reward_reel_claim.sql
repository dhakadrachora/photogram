begin;
-- The submitted destination is private, canonical, and immutable after submission.
alter table photogram_battle_private.reward_claims
  add column reel_url text,
  add constraint reward_claims_reel_url check (reel_url is null or reel_url ~ '^https://www[.]instagram[.]com/reel/[A-Za-z0-9_-]{5,64}/$');

create function photogram_battle_private.normalize_reel_url(p_url text)
returns text language sql immutable strict set search_path='' as $$
  select case when length(p_url)<=2048 then
    'https://www.instagram.com/reel/' || (pg_catalog.regexp_match(pg_catalog.btrim(p_url),
      '^https://(?:www[.])?instagram[.]com/reel/([A-Za-z0-9_-]{5,64})/?(?:[?#][^[:space:]]*)?$'))[1] || '/'
  else null end
$$;
revoke all on function photogram_battle_private.normalize_reel_url(text) from public,anon,authenticated;

create function photogram_battle_private.reward_claim_reel(p_battle uuid,p_submit boolean,p_reel_url text)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare
  me uuid:=auth.uid();
  b photogram_battle_private.battles%rowtype;
  r photogram_battle_private.reward_claims%rowtype;
  own_votes integer; opposing_votes integer; tier integer; reel text;
begin
  if me is null or not exists(select 1 from public.profiles p where p.id=me) then return null; end if;
  select * into r from photogram_battle_private.reward_claims where battle_id=p_battle;
  if found then
    if r.winner_id<>me then return null; end if;
    -- Existing requests may attach a missing link once. Never overwrite an accepted destination.
    if p_submit is true and r.status='requested' and r.prize_tier is not null and r.reel_url is null then
      reel:=photogram_battle_private.normalize_reel_url(p_reel_url);
      if reel is null then return jsonb_build_object('error','invalid_reel'); end if;
      update photogram_battle_private.reward_claims set reel_url=reel
        where battle_id=p_battle and winner_id=me and status='requested' and reel_url is null;
      select * into r from photogram_battle_private.reward_claims where battle_id=p_battle and winner_id=me;
      if not found then return null; end if;
    end if;
    return jsonb_build_object('status',r.status,'prize_tier',r.prize_tier,'reel_url',r.reel_url,'requested_at',r.requested_at,'delivered_at',r.delivered_at);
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
    return jsonb_build_object('status','eligible','prize_tier',tier,'reel_url',null,'requested_at',null,'delivered_at',null);
  end if;
  reel:=photogram_battle_private.normalize_reel_url(p_reel_url);
  if reel is null then return jsonb_build_object('error','invalid_reel'); end if;
  insert into photogram_battle_private.reward_claims(battle_id,winner_id,winner_votes,other_votes,prize_tier,reel_url)
    values(b.id,me,own_votes,opposing_votes,tier,reel) on conflict(battle_id) do nothing;
  select * into r from photogram_battle_private.reward_claims where battle_id=b.id and winner_id=me;
  if not found then return null; end if;
  return jsonb_build_object('status',r.status,'prize_tier',r.prize_tier,'reel_url',r.reel_url,'requested_at',r.requested_at,'delivered_at',r.delivered_at);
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
    select r.battle_id,r.winner_votes,r.other_votes,r.prize_tier,r.reel_url,r.requested_at,r.status,r.delivered_at,p.username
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

-- Compatibility: old clients can read status but cannot submit without a destination.
create or replace function photogram_battle_private.reward_claim(p_battle uuid,p_submit boolean default false)
returns jsonb language sql volatile security invoker set search_path='' as $$
  select photogram_battle_private.reward_claim_reel(p_battle,p_submit,null)
$$;

create function public.photogram_battle_reward_claim_reel(p_battle uuid,p_submit boolean,p_reel_url text)
returns jsonb language sql volatile security invoker set search_path='' as $$
  select photogram_battle_private.reward_claim_reel(p_battle,p_submit,p_reel_url)
$$;
revoke all on function photogram_battle_private.reward_claim_reel(uuid,boolean,text),public.photogram_battle_reward_claim_reel(uuid,boolean,text) from public,anon,authenticated;
grant execute on function photogram_battle_private.reward_claim_reel(uuid,boolean,text),public.photogram_battle_reward_claim_reel(uuid,boolean,text) to authenticated;

-- No new-tier reward may be marked delivered until its destination exists.
create or replace function photogram_battle_private.reward_mark_delivered(p_battle uuid)
returns boolean language plpgsql volatile security definer set search_path='' as $$
begin
  if not photogram_push_internal.is_owner() then return false; end if;
  update photogram_battle_private.reward_claims
    set status='delivered',delivered_at=clock_timestamp(),delivered_by=auth.uid()
    where battle_id=p_battle and status='requested' and (prize_tier is null or reel_url is not null);
  return exists(select 1 from photogram_battle_private.reward_claims where battle_id=p_battle and status='delivered');
end $$;

commit;
