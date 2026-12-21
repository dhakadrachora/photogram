begin;

-- Additive defaults preserve the behavior and history of all existing Battles.
alter table photogram_battle_private.battles
  add column rules_version smallint not null default 1 check (rules_version in (1,2)),
  add column duration_minutes integer not null default 1440 check (duration_minutes in (60,360,1440)),
  add column accepted_at timestamptz,
  add constraint fair_battles_are_public check (rules_version=1 or visibility='public');

-- Unknown historical times stay NULL. Switching sides retains the actual first vote time.
alter table photogram_battle_private.votes add column cast_at timestamptz;

-- Server-owned Auth records, not editable profile fields or client claims.
create function photogram_battle_private.account_can_vote(p_user uuid,p_at timestamptz)
returns boolean language sql stable set search_path = '' as $$
  select exists (
    select 1 from auth.users u
    where u.id=p_user and (
      (nullif(u.email,'') is not null and u.email_confirmed_at is not null)
      or (nullif(u.phone,'') is not null and u.phone_confirmed_at is not null)
      or u.created_at <= p_at-interval '1 hour'
    )
  )
$$;
revoke execute on function photogram_battle_private.account_can_vote(uuid,timestamptz)
  from public,anon,authenticated;

create function photogram_battle_private.invite_fair(p_friend uuid,p_duration_minutes integer) returns uuid
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); created uuid;
begin
  if p_duration_minutes is null or p_duration_minutes not in (60,360,1440) then
    raise exception 'Choose a 1 hour, 6 hour, or 24 hour Battle.';
  end if;
  if not photogram_battle_private.are_friends(me,p_friend) then
    raise exception 'You can only invite a friend who follows you back.';
  end if;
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
  insert into photogram_battle_private.battles(challenger_id,opponent_id,visibility,rules_version,duration_minutes)
    values (me,p_friend,'public',2,p_duration_minutes) on conflict do nothing returning id into created;
  if created is null then raise exception 'A battle or invite is already open with this friend.'; end if;
  return created;
end;
$$;

-- Old signed-in app builds can still create a Battle, but cannot bypass fair rules.
-- The old private one-argument invite RPC from the prior migration remains closed.
create or replace function photogram_battle_private.invite_public(p_friend uuid,p_visibility text)
returns uuid language plpgsql security definer set search_path = '' as $$
begin
  if p_visibility is distinct from 'public' then
    raise exception 'New Battle invites require explicit public visibility.';
  end if;
  return photogram_battle_private.invite_fair(p_friend,1440);
end;
$$;

create function public.photogram_battle_invite_fair(p_friend uuid,p_duration_minutes integer)
returns uuid language sql set search_path = '' as $$
  select photogram_battle_private.invite_fair(p_friend,p_duration_minutes)
$$;
revoke execute on function photogram_battle_private.invite_fair(uuid,integer),
  public.photogram_battle_invite_fair(uuid,integer) from public,anon,authenticated;
grant execute on function photogram_battle_private.invite_fair(uuid,integer),
  public.photogram_battle_invite_fair(uuid,integer) to authenticated;

create or replace function photogram_battle_private.accept_public(p_battle uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare me uuid:=auth.uid(); b photogram_battle_private.battles%rowtype; accepted timestamptz;
begin
  if me is null then raise exception 'Invitation unavailable.'; end if;
  select * into b from photogram_battle_private.battles
    where id=p_battle and opponent_id=me and status='pending' and visibility='public' for update;
  accepted:=clock_timestamp();
  if not found or b.ends_at<=accepted or not photogram_battle_private.are_friends(b.challenger_id,me) then
    raise exception 'Invitation unavailable.';
  end if;
  update photogram_battle_private.battles
    set status='active',accepted_at=accepted,ends_at=accepted+make_interval(mins=>b.duration_minutes)
    where id=b.id;
  return b.id;
end;
$$;

create or replace function photogram_battle_private.vote(p_battle uuid,p_player uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare me uuid:=auth.uid(); b photogram_battle_private.battles%rowtype; recorded uuid; voted_at timestamptz;
begin
  if me is null or not exists (select 1 from public.profiles p where p.id=me) then
    raise exception 'This vote is unavailable.';
  end if;
  -- The same match lock used for transitions makes deadline and changes authoritative.
  select * into b from photogram_battle_private.battles where id=p_battle for update;
  voted_at:=clock_timestamp();
  if not found or p_player is null or p_player not in (b.challenger_id,b.opponent_id)
      or b.ends_at<=voted_at or not photogram_battle_private.battle_voter(b,me) then
    raise exception 'This vote is unavailable.';
  end if;
  if b.rules_version=2 then
    if p_player=me then raise exception 'You cannot vote for your own side.'; end if;
    if not photogram_battle_private.account_can_vote(me,voted_at) then
      raise exception 'Verify your email or phone, or wait until your account is one hour old.';
    end if;
    insert into photogram_battle_private.votes as v(battle_id,voter_id,player_id,cast_at)
      values (b.id,me,p_player,voted_at)
    on conflict (battle_id,voter_id) do update set player_id=excluded.player_id
      where v.player_id is distinct from excluded.player_id;
    -- Repeating the same vote is idempotent.
    return b.id;
  end if;
  insert into photogram_battle_private.votes(battle_id,voter_id,player_id,cast_at)
    values (b.id,me,p_player,voted_at) on conflict do nothing returning battle_id into recorded;
  if recorded is null then raise exception 'You already voted in this battle.'; end if;
  return recorded;
end;
$$;

-- All authorized payload readers (detail, page, legacy list, inbox, live feed,
-- leaderboard) share this serializer. Hidden totals are never returned or counted.
create or replace function photogram_battle_private.battle_payload(b photogram_battle_private.battles,viewer uuid)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id',b.id,'status',shown.status,'visibility',b.visibility,'ends_at',b.ends_at,'created_at',b.created_at,
    'rules_version',b.rules_version,'duration_minutes',b.duration_minutes,'results_visible',allowed.reveal,
    'challenger',photogram_battle_private.profile_data(c),'opponent',photogram_battle_private.profile_data(o),
    'challenger_votes',case when allowed.reveal then score.challenger_votes end,
    'opponent_votes',case when allowed.reveal then score.opponent_votes end,
    'my_vote',mine.player_id,'viewer_role',shown.viewer_role,
    'can_vote',shown.status='active' and (b.visibility='public' or shown.viewer_role='spectator')
      and case when b.rules_version=2 then allowed.eligible else mine.player_id is null end,
    'vote_block_reason',case when b.rules_version=2 and shown.status='active' and not allowed.eligible
      then 'account_age_or_verification'::text end,
    'result_kind',case when b.rules_version=2 and shown.status='completed' then
      case when score.challenger_votes=score.opponent_votes then 'draw' else 'winner' end end,
    'winner_id',case when b.rules_version=2 and shown.status='completed' then
      case when score.challenger_votes>score.opponent_votes then b.challenger_id
           when score.opponent_votes>score.challenger_votes then b.opponent_id end end
  )
  from public.profiles c join public.profiles o on o.id=b.opponent_id
  cross join lateral (
    select case when b.status='active' and b.ends_at<=now() then 'completed'
                when b.status='pending' and b.ends_at<=now() then 'expired'
                else b.status end as status,
      case viewer when b.challenger_id then 'challenger'
                  when b.opponent_id then 'opponent'
                  else 'spectator' end as viewer_role
  ) shown
  left join photogram_battle_private.votes mine on mine.battle_id=b.id and mine.voter_id=viewer
  cross join lateral (
    select b.rules_version=1 or shown.status='completed' or mine.player_id is not null as reveal,
      b.rules_version=1 or shown.status<>'active'
        or photogram_battle_private.account_can_vote(viewer,now()) as eligible
  ) allowed
  cross join lateral (
    select count(*) filter (where v.player_id=b.challenger_id) as challenger_votes,
      count(*) filter (where v.player_id=b.opponent_id) as opponent_votes
    from photogram_battle_private.votes v where allowed.reveal and v.battle_id=b.id
  ) score
  where c.id=b.challenger_id
$$;

-- With more than one duration, deadline no longer means latest acceptance.
create or replace function photogram_battle_private.live_feed(p_limit integer default 4)
returns jsonb language sql stable security definer set search_path = '' as $$
  with viewer as (select p.id from public.profiles p where p.id=(select auth.uid())),
  live as materialized (
    select b.id,v.id as viewer_id,coalesce(b.accepted_at,b.ends_at-interval '1440 minutes') as started_at
    from viewer v cross join photogram_battle_private.battles b
    where b.visibility='public' and b.status='active' and b.ends_at>now()
      and photogram_battle_private.battle_visible(b,v.id)
    order by started_at desc,b.id desc
    limit least(12,greatest(1,coalesce(p_limit,4)))
  )
  select coalesce(jsonb_agg(photogram_battle_private.battle_payload(b,l.viewer_id)
    order by l.started_at desc,l.id desc),'[]'::jsonb)
  from live l join photogram_battle_private.battles b on b.id=l.id
$$;

commit;
