begin;
-- Additive, dormant unless the associated application feature is enabled after
-- verifying the actual production project. Existing reward functions unchanged.
create or replace function public.photogram_battle_champ(p_profile uuid)
returns boolean language sql stable security definer set search_path='' as $$
  with viewer as (select p.id from public.profiles p where p.id=(select auth.uid())
    and photogram_battle_private.battle_unblocked(p.id,p_profile)),
  wins as (
    select 1 from viewer v cross join photogram_battle_private.battles b
    cross join lateral (
      select count(*) filter(where x.player_id=p_profile) as own_votes,
             count(*) filter(where x.player_id<>p_profile) as other_votes
      from photogram_battle_private.votes x
      where x.battle_id=b.id and x.player_id in (b.challenger_id,b.opponent_id)
        and x.voter_id<>x.player_id and x.cast_at>=b.accepted_at and x.cast_at<=b.ends_at
    ) score
    where p_profile in (b.challenger_id,b.opponent_id) and b.visibility='public'
      and b.rules_version=2 and b.status in ('active','completed') and b.ends_at<=now()
      and b.accepted_at is not null and photogram_battle_private.battle_visible(b,v.id)
      and score.own_votes>score.other_votes
    limit 3
  ) select count(*)=3 from wins
$$;
revoke all on function public.photogram_battle_champ(uuid) from public,anon,authenticated;
grant execute on function public.photogram_battle_champ(uuid) to authenticated;

commit;
