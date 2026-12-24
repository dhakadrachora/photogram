begin;

-- A reward claim is a server-confirmed request, never evidence of gift delivery.
create table photogram_battle_private.reward_claims (
  battle_id uuid primary key references photogram_battle_private.battles(id) on delete cascade,
  winner_id uuid not null references public.profiles(id) on delete cascade,
  winner_votes integer not null check (winner_votes>=100),
  other_votes integer not null check (other_votes>=0 and other_votes<winner_votes),
  requested_at timestamptz not null default now(),
  status text not null default 'requested' check (status in ('requested','delivered')),
  delivered_at timestamptz,
  delivered_by uuid,
  check ((status='requested' and delivered_at is null and delivered_by is null)
      or (status='delivered' and delivered_at is not null and delivered_by is not null))
);
alter table photogram_battle_private.reward_claims enable row level security;
revoke all on photogram_battle_private.reward_claims from public,anon,authenticated;
create index reward_claims_queue_idx on photogram_battle_private.reward_claims(status,requested_at desc,battle_id desc);

-- Caller may check/submit only their own qualifying public Fair Battle win.
-- The one-row primary key ensures a Battle cannot grant multiple gifts.
create function photogram_battle_private.reward_claim(p_battle uuid,p_submit boolean default false)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare
  me uuid:=auth.uid();
  b photogram_battle_private.battles%rowtype;
  r photogram_battle_private.reward_claims%rowtype;
  own_votes integer; opposing_votes integer;
begin
  if me is null or not exists(select 1 from public.profiles p where p.id=me) then return null; end if;
  select * into r from photogram_battle_private.reward_claims where battle_id=p_battle;
  if found then
    if r.winner_id<>me then return null; end if;
    return jsonb_build_object('status',r.status,'requested_at',r.requested_at,'delivered_at',r.delivered_at);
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
  if own_votes<100 or own_votes<=opposing_votes then return null; end if;
  if p_submit is not true then
    return jsonb_build_object('status','eligible','requested_at',null,'delivered_at',null);
  end if;
  insert into photogram_battle_private.reward_claims(battle_id,winner_id,winner_votes,other_votes)
    values(b.id,me,own_votes,opposing_votes) on conflict(battle_id) do nothing;
  select * into r from photogram_battle_private.reward_claims where battle_id=b.id and winner_id=me;
  if not found then return null; end if;
  return jsonb_build_object('status',r.status,'requested_at',r.requested_at,'delivered_at',r.delivered_at);
end $$;

-- The existing verified Photogram owner allowlist is the operator boundary.
-- No member can inspect other claims or mark a reward as delivered.
create function photogram_battle_private.reward_admin_list(p_status text default 'requested',p_offset integer default 0)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  result jsonb; items_count integer;
begin
  if not photogram_push_internal.is_owner() then return jsonb_build_object('allowed',false,'items','[]'::jsonb,'has_more',false); end if;
  if p_status is null or p_status not in ('requested','delivered') then
    raise exception 'Invalid reward status.';
  end if;
  with page as materialized (
    select r.battle_id,r.winner_votes,r.other_votes,r.requested_at,r.status,r.delivered_at,p.username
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

create function photogram_battle_private.reward_mark_delivered(p_battle uuid)
returns boolean language plpgsql volatile security definer set search_path='' as $$
begin
  if not photogram_push_internal.is_owner() then return false; end if;
  update photogram_battle_private.reward_claims
    set status='delivered',delivered_at=clock_timestamp(),delivered_by=auth.uid()
    where battle_id=p_battle and status='requested';
  return exists(select 1 from photogram_battle_private.reward_claims where battle_id=p_battle and status='delivered');
end $$;

-- Only invoker wrappers are exposed over the public Data API.
create function public.photogram_battle_reward_claim(p_battle uuid,p_submit boolean default false)
returns jsonb language sql volatile security invoker set search_path='' as
$$ select photogram_battle_private.reward_claim(p_battle,p_submit) $$;
create function public.photogram_battle_reward_admin_list(p_status text default 'requested',p_offset integer default 0)
returns jsonb language sql stable security invoker set search_path='' as
$$ select photogram_battle_private.reward_admin_list(p_status,p_offset) $$;
create function public.photogram_battle_reward_mark_delivered(p_battle uuid)
returns boolean language sql volatile security invoker set search_path='' as
$$ select photogram_battle_private.reward_mark_delivered(p_battle) $$;

revoke all on function
  photogram_battle_private.reward_claim(uuid,boolean),public.photogram_battle_reward_claim(uuid,boolean),
  photogram_battle_private.reward_admin_list(text,integer),public.photogram_battle_reward_admin_list(text,integer),
  photogram_battle_private.reward_mark_delivered(uuid),public.photogram_battle_reward_mark_delivered(uuid)
from public,anon,authenticated;
grant execute on function
  photogram_battle_private.reward_claim(uuid,boolean),public.photogram_battle_reward_claim(uuid,boolean),
  photogram_battle_private.reward_admin_list(text,integer),public.photogram_battle_reward_admin_list(text,integer),
  photogram_battle_private.reward_mark_delivered(uuid),public.photogram_battle_reward_mark_delivered(uuid)
to authenticated;

commit;
