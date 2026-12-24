begin;

-- Keep the privileged operation in the existing non-exposed push schema.
-- The public RPC retains its signature and checks the caller's own endpoint.
create or replace function photogram_push_internal.claim_push_test(wanted_endpoint text)
returns table(endpoint text,user_id uuid,p256dh text,auth_key text)
language sql volatile security definer set search_path=''
as $$
  update public.photogram_push_subscriptions s
  set last_test_at=now()
  where s.endpoint=wanted_endpoint and s.user_id=(select auth.uid())
    and (s.last_test_at is null or s.last_test_at<now()-interval '60 seconds')
  returning s.endpoint,s.user_id,s.p256dh,s.auth_key
$$;
revoke all on function photogram_push_internal.claim_push_test(text) from public,anon,authenticated;
grant execute on function photogram_push_internal.claim_push_test(text) to authenticated;

create or replace function public.photogram_claim_push_test(wanted_endpoint text)
returns table(endpoint text,user_id uuid,p256dh text,auth_key text)
language sql volatile security invoker set search_path=''
as $$ select * from photogram_push_internal.claim_push_test(wanted_endpoint) $$;
revoke all on function public.photogram_claim_push_test(text) from public,anon,authenticated;
grant execute on function public.photogram_claim_push_test(text) to authenticated;

-- Qualification is enforced in the database, before limiting the results.
-- 100+ means at least 100 votes for the winning side, not a 100-vote margin.
-- Past battles with fewer votes remain available through normal history.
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
      and greatest(score.left_votes,score.right_votes)>=100
      and score.left_votes<>score.right_votes
    order by b.ends_at desc,b.id desc
    limit least(50,greatest(1,coalesce(p_limit,20)))
  )
  select coalesce(jsonb_agg(photogram_battle_private.battle_payload(b,r.viewer_id)
    order by r.ends_at desc,r.id desc),'[]'::jsonb)
  from recent r join photogram_battle_private.battles b on b.id=r.id
$$;
revoke all on function photogram_battle_private.leaderboard(integer) from public,anon,authenticated;
grant execute on function photogram_battle_private.leaderboard(integer) to authenticated;

commit;
