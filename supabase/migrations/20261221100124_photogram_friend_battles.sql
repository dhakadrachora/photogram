begin;

-- Battle data is not a Data API table. The exposed API is limited to five
-- authenticated, actor-bound RPCs. Existing profile photos are never copied.
create schema photogram_battle_private;
revoke all on schema photogram_battle_private from public, anon, authenticated;
grant usage on schema photogram_battle_private to authenticated;
alter default privileges in schema photogram_battle_private revoke execute on functions from public;

create table photogram_battle_private.battles (
  id uuid primary key default gen_random_uuid(),
  challenger_id uuid not null references public.profiles(id) on delete cascade,
  opponent_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending','active','declined','completed','expired')),
  created_at timestamptz not null default now(),
  ends_at timestamptz not null default (now() + interval '24 hours'),
  check (challenger_id <> opponent_id)
);
create unique index battle_one_open_pair on photogram_battle_private.battles
  (least(challenger_id, opponent_id), greatest(challenger_id, opponent_id))
  where status in ('pending','active');
create index battle_challenger_time on photogram_battle_private.battles(challenger_id, created_at desc);
create index battle_opponent_time on photogram_battle_private.battles(opponent_id, created_at desc);
create index battle_status_time on photogram_battle_private.battles(status, created_at desc);
create table photogram_battle_private.votes (
  battle_id uuid not null references photogram_battle_private.battles(id) on delete cascade,
  voter_id uuid not null references public.profiles(id) on delete cascade,
  player_id uuid not null references public.profiles(id) on delete cascade,
  primary key (battle_id,voter_id)
);
alter table photogram_battle_private.battles enable row level security;
alter table photogram_battle_private.votes enable row level security;
revoke all on all tables in schema photogram_battle_private from public, anon, authenticated;

create function photogram_battle_private.are_friends(a uuid,b uuid) returns boolean
language sql stable set search_path = '' as $$
  select a is not null and b is not null and a <> b
    and exists (select 1 from public.follows f where f.follower_id=a and f.following_id=b)
    and exists (select 1 from public.follows f where f.follower_id=b and f.following_id=a)
    and not exists (
      select 1 from public.user_blocks x
      where (x.blocker_id=a and x.blocked_id=b) or (x.blocker_id=b and x.blocked_id=a)
    )
$$;
create function photogram_battle_private.profile_data(p public.profiles) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('id', p.id, 'username', p.username,
    'full_name', p.full_name, 'avatar_url',
    case when p.avatar_url ~ '^https://[^[:space:]]+$' then p.avatar_url
         else '/avatar-default.svg' end)
$$;

create function photogram_battle_private.friends() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(photogram_battle_private.profile_data(p) order by lower(p.username),p.id), '[]'::jsonb)
  from public.profiles p
  where p.id in (
    select f.following_id from public.follows f
    where f.follower_id=(select auth.uid())
      and photogram_battle_private.are_friends(f.follower_id,f.following_id)
  )
$$;

create function photogram_battle_private.invite(p_friend uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); created uuid;
begin
  if not photogram_battle_private.are_friends(me,p_friend) then
    raise exception 'You can only invite a friend who follows you back.';
  end if;
  -- Serialize the per-sender daily limit. The unique pair index also protects
  -- against simultaneous invites from both sides.
  perform pg_advisory_xact_lock(hashtextextended('photogram-battle:' || me::text,0));
  if (select count(*) from photogram_battle_private.battles
      where challenger_id=me and created_at>now()-interval '24 hours') >= 10 then
    raise exception 'Daily battle invite limit reached.';
  end if;
  update photogram_battle_private.battles set status=case
    when status='active' then 'completed' else 'expired' end
    where least(challenger_id,opponent_id)=least(me,p_friend)
      and greatest(challenger_id,opponent_id)=greatest(me,p_friend)
      and status in ('pending','active') and ends_at <= now();
  if exists (select 1 from photogram_battle_private.battles
      where least(challenger_id,opponent_id)=least(me,p_friend)
        and greatest(challenger_id,opponent_id)=greatest(me,p_friend)
        and status='declined' and ends_at>now()-interval '24 hours') then
    raise exception 'Please wait 24 hours after a declined invitation.';
  end if;
  insert into photogram_battle_private.battles(challenger_id,opponent_id)
  values (me,p_friend) on conflict do nothing returning id into created;
  if created is null then raise exception 'A battle or invite is already open with this friend.'; end if;
  return created;
end;
$$;

create function photogram_battle_private.respond(p_battle uuid,p_accept boolean) returns uuid
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); updated uuid;
begin
  if me is null or p_accept is null then raise exception 'Invitation unavailable.'; end if;
  update photogram_battle_private.battles b
    set status=case when p_accept then 'active' else 'declined' end,
        ends_at=case when p_accept then now()+interval '24 hours' else now() end
    where b.id=p_battle and b.opponent_id=me and b.status='pending' and b.ends_at>now()
      and photogram_battle_private.are_friends(b.challenger_id,me)
    returning id into updated;
  if updated is null then raise exception 'Invitation unavailable.'; end if;
  return updated;
end;
$$;

create function photogram_battle_private.vote(p_battle uuid,p_player uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); b photogram_battle_private.battles%rowtype; recorded uuid;
begin
  select * into b from photogram_battle_private.battles where id=p_battle for update;
  if not found or me is null or p_player is null or b.status<>'active'
      or b.ends_at<=clock_timestamp() or p_player not in (b.challenger_id,b.opponent_id)
      or not photogram_battle_private.are_friends(b.challenger_id,b.opponent_id)
      or not photogram_battle_private.are_friends(me,b.challenger_id)
      or not photogram_battle_private.are_friends(me,b.opponent_id) then
    raise exception 'This vote is unavailable.';
  end if;
  insert into photogram_battle_private.votes(battle_id,voter_id,player_id)
  values (b.id,me,p_player) on conflict do nothing returning battle_id into recorded;
  if recorded is null then raise exception 'You already voted in this battle.'; end if;
  return recorded;
end;
$$;

create function photogram_battle_private.list_battles() returns jsonb
language sql stable security definer set search_path = '' as $$
  with viewer as (select auth.uid() as id),
  friends as materialized (
    select f.following_id as id from public.follows f cross join viewer v
    where f.follower_id=v.id and photogram_battle_private.are_friends(v.id,f.following_id)
  ),
  candidates as (
    select b.* from viewer v join photogram_battle_private.battles b on b.challenger_id=v.id
    union all
    select b.* from viewer v join photogram_battle_private.battles b on b.opponent_id=v.id
    union all
    select b.* from friends c
    join photogram_battle_private.battles b on b.challenger_id=c.id
    join friends o on o.id=b.opponent_id
    where b.status in ('active','completed')
  ),
  visible as (
    select b.*, v.id as viewer_id,
      case when b.status='active' and b.ends_at<=now() then 'completed'
           when b.status='pending' and b.ends_at<=now() then 'expired'
           else b.status end as shown_status,
      case v.id when b.challenger_id then 'challenger'
                when b.opponent_id then 'opponent'
                else 'spectator' end as viewer_role
    from candidates b cross join viewer v
    where photogram_battle_private.are_friends(b.challenger_id,b.opponent_id)
    order by (b.status in ('pending','active') and b.ends_at>now()) desc,
      b.created_at desc,b.id
    limit 100
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', b.id, 'status', b.shown_status, 'ends_at', b.ends_at, 'created_at', b.created_at,
    'challenger',photogram_battle_private.profile_data(c),
    'opponent',photogram_battle_private.profile_data(o),
    'challenger_votes',s.challenger_votes, 'opponent_votes',s.opponent_votes,
    'my_vote',s.my_vote, 'viewer_role',b.viewer_role,
    'can_vote',b.viewer_role='spectator' and b.shown_status='active' and s.my_vote is null
  ) order by (b.shown_status in ('pending','active')) desc,b.created_at desc,b.id),'[]'::jsonb)
  from visible b join public.profiles c on c.id=b.challenger_id
    join public.profiles o on o.id=b.opponent_id
    cross join lateral (
      select count(*) filter (where x.player_id=b.challenger_id) as challenger_votes,
        count(*) filter (where x.player_id=b.opponent_id) as opponent_votes,
        (array_agg(x.player_id) filter (where x.voter_id=b.viewer_id))[1] as my_vote
      from photogram_battle_private.votes x where x.battle_id=b.id
    ) s
$$;
revoke execute on all functions in schema photogram_battle_private from public, anon, authenticated;
grant execute on function photogram_battle_private.friends(),photogram_battle_private.invite(uuid),
  photogram_battle_private.respond(uuid,boolean),photogram_battle_private.vote(uuid,uuid),
  photogram_battle_private.list_battles() to authenticated;

create function public.photogram_battle_friends() returns jsonb
language sql stable set search_path = '' as $$
  select photogram_battle_private.friends()
$$;
create function public.photogram_battle_invite(p_friend uuid) returns uuid
language sql set search_path = '' as $$
  select photogram_battle_private.invite(p_friend)
$$;
create function public.photogram_battle_respond(p_battle uuid,p_accept boolean) returns uuid
language sql set search_path = '' as $$
  select photogram_battle_private.respond(p_battle,p_accept)
$$;
create function public.photogram_battle_vote(p_battle uuid,p_player uuid) returns uuid
language sql set search_path = '' as $$
  select photogram_battle_private.vote(p_battle,p_player)
$$;
create function public.photogram_battle_list() returns jsonb
language sql stable set search_path = '' as $$
  select photogram_battle_private.list_battles()
$$;
revoke execute on function public.photogram_battle_friends(),public.photogram_battle_invite(uuid),
  public.photogram_battle_respond(uuid,boolean),public.photogram_battle_vote(uuid,uuid),
  public.photogram_battle_list() from public, anon, authenticated;
grant execute on function public.photogram_battle_friends(),public.photogram_battle_invite(uuid),
  public.photogram_battle_respond(uuid,boolean),public.photogram_battle_vote(uuid,uuid),
  public.photogram_battle_list() to authenticated;

commit;
