begin;

-- Pending invitations have not started voting. Keep their invite expiry, but
-- make the offered voting window 24 hours. Never change a started/ended round.
update photogram_battle_private.battles
set duration_minutes=1440
where status='pending' and visibility='public' and ends_at>now() and duration_minutes<>1440;

create or replace function photogram_battle_private.invite_fair(p_friend uuid,p_duration_minutes integer) returns uuid
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); created uuid;
begin
  if p_duration_minutes is distinct from 1440 then
    raise exception 'New Battles must last 24 hours. Refresh Photogram to continue.';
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

-- Guard the private table so even old client RPCs cannot create shorter rounds.
-- Existing active/completed matches and their historic deadlines remain intact.
create or replace function photogram_battle_private.guard_fixed_battle_duration()
returns trigger language plpgsql set search_path='' as $$
begin
  if tg_op='INSERT' then
    if new.duration_minutes is distinct from 1440 then
      raise exception 'New Battles must last 24 hours. Refresh Photogram to continue.';
    end if;
  elsif old.status='pending' and new.status='active' then
    new.duration_minutes := 1440;
    new.accepted_at := coalesce(new.accepted_at,clock_timestamp());
    new.ends_at := new.accepted_at + interval '1440 minutes';
  end if;
  return new;
end;
$$;
revoke all on function photogram_battle_private.guard_fixed_battle_duration() from public,anon,authenticated;
create or replace trigger pg_fixed_battle_duration before insert or update of status on photogram_battle_private.battles
for each row execute function photogram_battle_private.guard_fixed_battle_duration();

commit;
