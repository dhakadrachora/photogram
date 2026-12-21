begin;

-- Existing rows were already checked against a strict subset of these values.
alter table photogram_battle_private.battles
  drop constraint battles_status_check,
  add constraint battles_status_check
    check (status in ('pending','active','declined','completed','expired','cancelled')) not valid;

-- Shared detail/inbox serializer. Its callers must authorize the row first.
create function photogram_battle_private.battle_payload(b photogram_battle_private.battles, viewer uuid)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', b.id, 'status', shown.status, 'ends_at', b.ends_at, 'created_at', b.created_at,
    'challenger', photogram_battle_private.profile_data(c),
    'opponent', photogram_battle_private.profile_data(o),
    'challenger_votes', score.challenger_votes, 'opponent_votes', score.opponent_votes,
    'my_vote', score.my_vote, 'viewer_role', shown.viewer_role,
    'can_vote', shown.viewer_role='spectator' and shown.status='active' and score.my_vote is null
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
revoke execute on function photogram_battle_private.battle_payload(photogram_battle_private.battles,uuid)
  from public, anon, authenticated;

create function photogram_battle_private.cancel(p_battle uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); updated uuid;
begin
  if me is null then raise exception 'Invitation unavailable.'; end if;
  -- One atomic state transition. If acceptance wins a concurrent race, cancel
  -- no longer matches. Unfollowing or blocking does not stop a sender from
  -- retracting an invitation they already own.
  update photogram_battle_private.battles b set status='cancelled', ends_at=clock_timestamp()
    where b.id=p_battle and b.challenger_id=me and b.status='pending'
      and b.ends_at>clock_timestamp()
    returning id into updated;
  if updated is null then raise exception 'Invitation unavailable.'; end if;
  return updated;
end;
$$;

create function photogram_battle_private.get_battle(p_battle uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  with viewer as (select auth.uid() as id)
  select photogram_battle_private.battle_payload(b,v.id)
  from photogram_battle_private.battles b cross join viewer v
  where b.id=p_battle and v.id is not null
    and photogram_battle_private.are_friends(b.challenger_id,b.opponent_id)
    and (v.id in (b.challenger_id,b.opponent_id) or (
      b.status in ('active','completed')
      and photogram_battle_private.are_friends(v.id,b.challenger_id)
      and photogram_battle_private.are_friends(v.id,b.opponent_id)
    ))
$$;

create index battle_pending_inbox on photogram_battle_private.battles(opponent_id,created_at desc,id)
  where status='pending';

create function photogram_battle_private.pending_invites() returns jsonb
language sql stable security definer set search_path = '' as $$
  with viewer as (select auth.uid() as id)
  select coalesce(jsonb_agg(photogram_battle_private.battle_payload(b,v.id)
    order by b.created_at desc,b.id),'[]'::jsonb)
  from viewer v join photogram_battle_private.battles b on b.opponent_id=v.id
  where b.status='pending' and b.ends_at>now()
    and photogram_battle_private.are_friends(b.challenger_id,b.opponent_id)
$$;

revoke execute on function photogram_battle_private.cancel(uuid),photogram_battle_private.get_battle(uuid),
  photogram_battle_private.pending_invites() from public, anon, authenticated;
grant execute on function photogram_battle_private.cancel(uuid),photogram_battle_private.get_battle(uuid),
  photogram_battle_private.pending_invites() to authenticated;

create function public.photogram_battle_cancel(p_battle uuid) returns uuid
language sql set search_path = '' as $$
  select photogram_battle_private.cancel(p_battle)
$$;
create function public.photogram_battle_get(p_battle uuid) returns jsonb
language sql stable set search_path = '' as $$
  select photogram_battle_private.get_battle(p_battle)
$$;
create function public.photogram_battle_pending_invites() returns jsonb
language sql stable set search_path = '' as $$
  select photogram_battle_private.pending_invites()
$$;
revoke execute on function public.photogram_battle_cancel(uuid),public.photogram_battle_get(uuid),
  public.photogram_battle_pending_invites() from public, anon, authenticated;
grant execute on function public.photogram_battle_cancel(uuid),public.photogram_battle_get(uuid),
  public.photogram_battle_pending_invites() to authenticated;

commit;
