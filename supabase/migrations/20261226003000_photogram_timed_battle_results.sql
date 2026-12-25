begin;
-- Separate purpose-specific scheduler authorization. No service-role key or
-- ordinary member bearer token authorizes timed claims. Raw secret never stored.
create table photogram_push_internal.battle_result_scheduler (
  singleton boolean primary key check(singleton),
  enabled boolean not null default false,
  installed_at timestamptz not null default clock_timestamp(),
  secret_hash bytea check(secret_hash is null or octet_length(secret_hash)=32),
  last_run_at timestamptz,
  last_claimed integer not null default 0 check(last_claimed between 0 and 25)
);
insert into photogram_push_internal.battle_result_scheduler(singleton) values(true);
alter table photogram_push_internal.battle_result_scheduler enable row level security;
revoke all on photogram_push_internal.battle_result_scheduler from public,anon,authenticated;

-- Result-only, protected by the separate 256-bit server secret. No arbitrary
-- recipient, battle ID, notification text or endpoint arguments. A publishable
-- Supabase key is sufficient for the server call only when this secret matches.
create function public.photogram_claim_timed_battle_results(p_secret text)
returns table(event_id text,kind text,endpoint text,user_id uuid,p256dh text,auth_key text)
language plpgsql volatile security definer set search_path='' as $$
declare cfg photogram_push_internal.battle_result_scheduler%rowtype; n integer;
begin
  if p_secret is null or length(p_secret)<>64 then raise exception 'Not authorized.' using errcode='42501'; end if;
  select * into cfg from photogram_push_internal.battle_result_scheduler r where r.singleton for update;
  if not found or cfg.secret_hash is null or cfg.secret_hash<>pg_catalog.sha256(pg_catalog.convert_to(p_secret,'UTF8'))
    then raise exception 'Not authorized.' using errcode='42501'; end if;
  if not cfg.enabled or not exists(select 1 from photogram_push_internal.battle_event_installation i where i.enabled)
    then raise exception 'Timed results disabled.' using errcode='55000'; end if;
  -- Limit repeated requests and avoid concurrent bursts even if a scheduler retries.
  if cfg.last_run_at is not null and cfg.last_run_at>now()-interval '5 minutes' then return; end if;
  delete from photogram_push_internal.battle_events e where (e.battle_id,e.recipient_id,e.kind) in
    (select old.battle_id,old.recipient_id,old.kind from photogram_push_internal.battle_events old
    where old.occurred_at<now()-interval '24 hours' order by old.occurred_at limit 100);
  insert into photogram_push_internal.battle_events(battle_id,recipient_id,kind,occurred_at)
  select b.id,u.id,'result',b.ends_at from photogram_battle_private.battles b
  cross join photogram_push_internal.battle_event_installation i
  join auth.users u on u.id=b.challenger_id or u.id=b.opponent_id
  where b.visibility='public' and b.rules_version=2 and b.accepted_at is not null
    and b.status in ('active','completed') and b.ends_at<=now()
    and b.ends_at>=greatest(cfg.installed_at,i.installed_at,now()-interval '24 hours')
    and photogram_battle_private.battle_visible(b,u.id)
    and exists(select 1 from public.photogram_push_subscriptions s where s.user_id=u.id
      and s.battle_events_enabled and s.battle_events_enabled_at<=b.ends_at)
    and not exists(select 1 from photogram_push_internal.battle_events e where e.battle_id=b.id and e.recipient_id=u.id and e.kind='result')
  order by b.ends_at,b.id,u.id limit 100
  on conflict do nothing;
  return query
  with candidates as (
    select e.battle_id,e.recipient_id,e.kind as event_kind,s.endpoint as device_endpoint
    from photogram_push_internal.battle_events e join photogram_battle_private.battles b on b.id=e.battle_id
    join public.photogram_push_subscriptions s on s.user_id=e.recipient_id
    cross join photogram_push_internal.battle_event_installation i
    where e.kind='result' and e.actor_id is null
      and e.occurred_at>=greatest(cfg.installed_at,i.installed_at,now()-interval '24 hours')
      and b.visibility='public' and b.rules_version=2 and b.accepted_at is not null
      and b.status in ('active','completed') and b.ends_at<=now() and e.occurred_at=b.ends_at
      and s.battle_events_enabled and s.battle_events_enabled_at<=e.occurred_at
      and photogram_battle_private.battle_visible(b,e.recipient_id)
      and not exists(select 1 from photogram_push_internal.battle_event_delivery d
        where (d.battle_id,d.recipient_id,d.kind,d.endpoint)=(e.battle_id,e.recipient_id,e.kind,s.endpoint))
    order by e.occurred_at,e.battle_id,e.recipient_id,e.kind,s.endpoint limit 25
  ), claimed as (
    insert into photogram_push_internal.battle_event_delivery as d(battle_id,recipient_id,kind,endpoint)
    select c.battle_id,c.recipient_id,c.event_kind,c.device_endpoint from candidates c
    on conflict do nothing returning d.battle_id,d.recipient_id,d.kind,d.endpoint
  )
  select replace(c.battle_id::text,'-','')||'-'||c.kind,c.kind,s.endpoint,s.user_id,s.p256dh,s.auth_key
  from claimed c join public.photogram_push_subscriptions s on s.endpoint=c.endpoint and s.user_id=c.recipient_id
  where s.battle_events_enabled and s.battle_events_enabled_at<=
    (select e.occurred_at from photogram_push_internal.battle_events e where (e.battle_id,e.recipient_id,e.kind)=(c.battle_id,c.recipient_id,c.kind));
  get diagnostics n = row_count;
  update photogram_push_internal.battle_result_scheduler r set last_run_at=clock_timestamp(),last_claimed=n where singleton;
end $$;
revoke all on function public.photogram_claim_timed_battle_results(text) from public,anon,authenticated;
grant execute on function public.photogram_claim_timed_battle_results(text) to anon;

-- A harmless proof of matching server-only digest, even before enabling.
create function public.photogram_timed_battle_results_health(p_secret text)
returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce((select jsonb_build_object('ready',true,'enabled',r.enabled) from photogram_push_internal.battle_result_scheduler r
    where length(p_secret)=64 and r.secret_hash=pg_catalog.sha256(pg_catalog.convert_to(p_secret,'UTF8'))),jsonb_build_object('ready',false,'enabled',false))
$$;
revoke all on function public.photogram_timed_battle_results_health(text) from public,anon,authenticated;
grant execute on function public.photogram_timed_battle_results_health(text) to anon;
commit;
