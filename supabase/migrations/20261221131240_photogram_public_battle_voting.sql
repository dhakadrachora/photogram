begin;

-- Existing Battles, including pending invitations, remain private.
alter table photogram_battle_private.battles
  add column visibility text not null default 'private'
    constraint battle_visibility_allowed check (visibility in ('private','public'));

create index battle_public_history on photogram_battle_private.battles(created_at desc,id desc)
  where visibility='public' and status in ('active','completed');

-- Called only by tightly scoped privileged RPCs; match the existing bilateral block behavior.
create function photogram_battle_private.battle_unblocked(a uuid,b uuid) returns boolean
language sql stable set search_path = '' as $$
  select a is not null and b is not null and not exists (
    select 1 from public.user_blocks x
    where (x.blocker_id=a and x.blocked_id=b) or (x.blocker_id=b and x.blocked_id=a)
  )
$$;

create function photogram_battle_private.battle_visible(
  b photogram_battle_private.battles, viewer uuid
) returns boolean language sql stable set search_path = '' as $$
  select viewer is not null
    and photogram_battle_private.are_friends(b.challenger_id,b.opponent_id)
    and (viewer in (b.challenger_id,b.opponent_id) or (
      b.status in ('active','completed') and (
        (b.visibility='public'
          and photogram_battle_private.battle_unblocked(viewer,b.challenger_id)
          and photogram_battle_private.battle_unblocked(viewer,b.opponent_id))
        or (b.visibility='private'
          and photogram_battle_private.are_friends(viewer,b.challenger_id)
          and photogram_battle_private.are_friends(viewer,b.opponent_id))
      )
    ))
$$;

create function photogram_battle_private.battle_voter(
  b photogram_battle_private.battles, viewer uuid
) returns boolean language sql stable set search_path = '' as $$
  select viewer is not null and b.status='active'
    and (b.visibility='public' or viewer not in (b.challenger_id,b.opponent_id))
    and photogram_battle_private.battle_visible(b,viewer)
$$;

-- The old client never obtained public consent; fail its creation call closed.
create or replace function public.photogram_battle_invite(p_friend uuid) returns uuid
language plpgsql set search_path = '' as $$
begin
  raise exception 'Refresh Photogram to use public Battle invites.';
end;
$$;
revoke execute on function photogram_battle_private.invite(uuid) from public, anon, authenticated;

create function photogram_battle_private.invite_public(p_friend uuid,p_visibility text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); created uuid;
begin
  if p_visibility is distinct from 'public' then
    raise exception 'New Battle invites require explicit public visibility.';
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
  insert into photogram_battle_private.battles(challenger_id,opponent_id,visibility)
    values (me,p_friend,'public') on conflict do nothing returning id into created;
  if created is null then raise exception 'A battle or invite is already open with this friend.'; end if;
  return created;
end;
$$;

-- Old app builds may still accept already-created private invites or decline.
-- Public acceptance needs its own endpoint, exposed only by the new consent UI.
create or replace function photogram_battle_private.respond(p_battle uuid,p_accept boolean)
returns uuid language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); updated uuid;
begin
  if me is null or p_accept is null then raise exception 'Invitation unavailable.'; end if;
  update photogram_battle_private.battles b
    set status=case when p_accept then 'active' else 'declined' end,
        ends_at=case when p_accept then clock_timestamp()+interval '24 hours' else clock_timestamp() end
    where b.id=p_battle and b.opponent_id=me and b.status='pending'
      and b.ends_at>clock_timestamp()
      and (not p_accept or b.visibility='private')
      and photogram_battle_private.are_friends(b.challenger_id,me)
    returning id into updated;
  if updated is null then
    if p_accept and exists (
      select 1 from photogram_battle_private.battles b
      where b.id=p_battle and b.opponent_id=me and b.status='pending'
        and b.ends_at>clock_timestamp() and b.visibility='public'
        and photogram_battle_private.are_friends(b.challenger_id,me)
    ) then raise exception 'Refresh Photogram to accept this public Battle.'; end if;
    raise exception 'Invitation unavailable.';
  end if;
  return updated;
end;
$$;

create function photogram_battle_private.accept_public(p_battle uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); updated uuid;
begin
  if me is null then raise exception 'Invitation unavailable.'; end if;
  update photogram_battle_private.battles b
    set status='active', ends_at=clock_timestamp()+interval '24 hours'
    where b.id=p_battle and b.opponent_id=me and b.status='pending'
      and b.visibility='public' and b.ends_at>clock_timestamp()
      and photogram_battle_private.are_friends(b.challenger_id,me)
    returning id into updated;
  if updated is null then raise exception 'Invitation unavailable.'; end if;
  return updated;
end;
$$;

create or replace function photogram_battle_private.vote(p_battle uuid,p_player uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); b photogram_battle_private.battles%rowtype; recorded uuid;
begin
  if me is null or not exists (select 1 from public.profiles p where p.id=me) then
    raise exception 'This vote is unavailable.';
  end if;
  select * into b from photogram_battle_private.battles where id=p_battle for update;
  if not found or p_player is null or p_player not in (b.challenger_id,b.opponent_id)
      or b.ends_at<=clock_timestamp()
      or not photogram_battle_private.battle_voter(b,me) then
    raise exception 'This vote is unavailable.';
  end if;
  insert into photogram_battle_private.votes(battle_id,voter_id,player_id)
  values (b.id,me,p_player) on conflict do nothing returning battle_id into recorded;
  if recorded is null then raise exception 'You already voted in this battle.'; end if;
  return recorded;
end;
$$;

create or replace function photogram_battle_private.battle_payload(b photogram_battle_private.battles,viewer uuid)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id',b.id,'status',shown.status,'visibility',b.visibility,'ends_at',b.ends_at,'created_at',b.created_at,
    'challenger',photogram_battle_private.profile_data(c),'opponent',photogram_battle_private.profile_data(o),
    'challenger_votes',score.challenger_votes,'opponent_votes',score.opponent_votes,
    'my_vote',score.my_vote,'viewer_role',shown.viewer_role,
    'can_vote',shown.status='active' and score.my_vote is null
      and (b.visibility='public' or shown.viewer_role='spectator')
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
  cross join lateral (
    select count(*) filter (where v.player_id=b.challenger_id) as challenger_votes,
      count(*) filter (where v.player_id=b.opponent_id) as opponent_votes,
      (array_agg(v.player_id) filter (where v.voter_id=viewer))[1] as my_vote
    from photogram_battle_private.votes v where v.battle_id=b.id
  ) score
  where c.id=b.challenger_id
$$;

create or replace function photogram_battle_private.get_battle(p_battle uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  with viewer as (select auth.uid() as id)
  select photogram_battle_private.battle_payload(b,v.id)
  from photogram_battle_private.battles b cross join viewer v
  where b.id=p_battle
    and exists (select 1 from public.profiles p where p.id=v.id)
    and photogram_battle_private.battle_visible(b,v.id)
$$;

-- Distinct by construction: own rows, public non-player rows, private
-- non-player rows. Page cutoff is applied before serializing or scoring.
create function photogram_battle_private.battle_candidates(
  viewer uuid,p_before timestamptz,p_before_id uuid
) returns setof photogram_battle_private.battles
language sql stable set search_path = '' as $$
  with friends as materialized (
    select f.following_id as id from public.follows f
    where f.follower_id=viewer and photogram_battle_private.are_friends(viewer,f.following_id)
  )
  select b.* from photogram_battle_private.battles b where b.challenger_id=viewer
    and (p_before is null or (b.created_at,b.id)<(p_before,p_before_id))
  union all
  select b.* from photogram_battle_private.battles b where b.opponent_id=viewer
    and (p_before is null or (b.created_at,b.id)<(p_before,p_before_id))
  union all
  select b.* from photogram_battle_private.battles b
    where viewer not in (b.challenger_id,b.opponent_id)
      and b.visibility='public' and b.status in ('active','completed')
      and (p_before is null or (b.created_at,b.id)<(p_before,p_before_id))
  union all
  select b.* from friends c join photogram_battle_private.battles b on b.challenger_id=c.id
    join friends o on o.id=b.opponent_id
    where b.visibility='private' and b.status in ('active','completed')
      and (p_before is null or (b.created_at,b.id)<(p_before,p_before_id))
$$;

create or replace function photogram_battle_private.battle_page(
  p_before timestamptz,p_before_id uuid,p_page_size integer
) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare viewer uuid := auth.uid(); page_size integer := least(50,greatest(1,coalesce(p_page_size,25)));
begin
  if viewer is null or not exists (select 1 from public.profiles p where p.id=viewer) then
    return jsonb_build_object('items','[]'::jsonb,'has_more',false);
  end if;
  if (p_before is null) <> (p_before_id is null) then
    raise exception 'Both battle cursor fields are required together.' using errcode='22023';
  end if;
  return (
    with eligible as materialized (
      select b.id,b.created_at
      from photogram_battle_private.battle_candidates(viewer,p_before,p_before_id) b
      where photogram_battle_private.battle_visible(b,viewer)
      order by b.created_at desc,b.id desc limit (page_size+1)
    ),
    page_ids as (select e.id from eligible e order by e.created_at desc,e.id desc limit page_size)
    select jsonb_build_object(
      'items',coalesce(jsonb_agg(photogram_battle_private.battle_payload(b,viewer)
        order by b.created_at desc,b.id desc),'[]'::jsonb),
      'has_more',(select count(*)>page_size from eligible)
    )
    from page_ids i join photogram_battle_private.battles b on b.id=i.id
  );
end;
$$;

-- Keep the legacy feed's limit and open-match priority; the current UI paginates.
create or replace function photogram_battle_private.list_battles() returns jsonb
language sql stable security definer set search_path = '' as $$
  with viewer as (select p.id from public.profiles p where p.id=(select auth.uid())),
  visible as (
    select b.id,v.id as viewer_id,b.created_at,
      b.status in ('pending','active') and b.ends_at>now() as is_open
    from viewer v cross join lateral photogram_battle_private.battle_candidates(v.id,null,null) b
    where photogram_battle_private.battle_visible(b,v.id)
    order by is_open desc,b.created_at desc,b.id limit 100
  )
  select coalesce(jsonb_agg(photogram_battle_private.battle_payload(b,v.viewer_id)
    order by v.is_open desc,v.created_at desc,b.id),'[]'::jsonb)
  from visible v join photogram_battle_private.battles b on b.id=v.id
$$;

revoke execute on function photogram_battle_private.battle_unblocked(uuid,uuid),
  photogram_battle_private.battle_visible(photogram_battle_private.battles,uuid),
  photogram_battle_private.battle_voter(photogram_battle_private.battles,uuid),
  photogram_battle_private.battle_candidates(uuid,timestamptz,uuid),
  photogram_battle_private.invite_public(uuid,text),photogram_battle_private.accept_public(uuid)
  from public, anon, authenticated;
grant execute on function photogram_battle_private.invite_public(uuid,text),
  photogram_battle_private.accept_public(uuid) to authenticated;

create function public.photogram_battle_invite_with_visibility(p_friend uuid,p_visibility text)
returns uuid language sql set search_path = '' as $$
  select photogram_battle_private.invite_public(p_friend,p_visibility)
$$;
create function public.photogram_battle_accept_public(p_battle uuid)
returns uuid language sql set search_path = '' as $$
  select photogram_battle_private.accept_public(p_battle)
$$;
revoke execute on function public.photogram_battle_invite_with_visibility(uuid,text),
  public.photogram_battle_accept_public(uuid) from public, anon, authenticated;
grant execute on function public.photogram_battle_invite_with_visibility(uuid,text),
  public.photogram_battle_accept_public(uuid) to authenticated;

commit;
