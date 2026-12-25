begin;
-- Event alert consent is separate from the existing announcements opt-in.
-- Browser callers can read/update only their own endpoint preference through
-- actor-bound RPCs; existing table grants and RLS remain unchanged.
alter table public.photogram_push_subscriptions add column battle_events_enabled boolean not null default false;
alter table public.photogram_push_subscriptions add column battle_events_enabled_at timestamptz;
create function public.photogram_battle_push_preference(p_endpoint text, p_enabled boolean default null)
returns boolean language plpgsql volatile security definer set search_path='' as $$
declare enabled boolean;
begin
  if p_enabled is not null then
    update public.photogram_push_subscriptions s set battle_events_enabled=p_enabled,
      battle_events_enabled_at=case when p_enabled then
        case when s.battle_events_enabled then s.battle_events_enabled_at else clock_timestamp() end else null end
    where s.endpoint=p_endpoint and s.user_id=(select auth.uid());
  end if;
  select s.battle_events_enabled into enabled from public.photogram_push_subscriptions s
    where s.endpoint=p_endpoint and s.user_id=(select auth.uid());
  return coalesce(enabled,false);
end $$;
revoke all on function public.photogram_battle_push_preference(text,boolean) from public,anon,authenticated;
grant execute on function public.photogram_battle_push_preference(text,boolean) to authenticated;

-- Outbox and delivery claims are not exposed to the Data API. Recipient and type
-- come only from database transitions, not an HTTP request user's parameters.
create table photogram_push_internal.battle_events (
  battle_id uuid not null references photogram_battle_private.battles(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check(kind in ('invite','accepted','vote','comment','result')),
  actor_id uuid references auth.users(id) on delete cascade,
  occurred_at timestamptz not null,
  primary key(battle_id,recipient_id,kind)
);
create index battle_event_time on photogram_push_internal.battle_events(occurred_at desc);
create table photogram_push_internal.battle_event_delivery (
  battle_id uuid not null, recipient_id uuid not null, kind text not null,
  endpoint text not null references public.photogram_push_subscriptions(endpoint) on delete cascade,
  claimed_at timestamptz not null default now(),
  primary key(battle_id,recipient_id,kind,endpoint),
  foreign key(battle_id,recipient_id,kind) references photogram_push_internal.battle_events on delete cascade
);
create table photogram_push_internal.battle_event_installation (singleton boolean primary key check(singleton), installed_at timestamptz not null, enabled boolean not null default false, dispatch_hash bytea check(dispatch_hash is null or octet_length(dispatch_hash)=32));
insert into photogram_push_internal.battle_event_installation(singleton,installed_at) values(true,clock_timestamp());
alter table photogram_push_internal.battle_events enable row level security;
alter table photogram_push_internal.battle_event_delivery enable row level security;
alter table photogram_push_internal.battle_event_installation enable row level security;
revoke all on photogram_push_internal.battle_events,photogram_push_internal.battle_event_delivery,photogram_push_internal.battle_event_installation from public,anon,authenticated;
create table photogram_push_internal.battle_activity_throttle (
  recipient_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check(kind in ('vote','comment')),
  last_at timestamptz not null,
  primary key(recipient_id,kind)
);
alter table photogram_push_internal.battle_activity_throttle enable row level security;
revoke all on photogram_push_internal.battle_activity_throttle from public,anon,authenticated;
create function photogram_push_internal.record_battle_event()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  if not exists(select 1 from photogram_push_internal.battle_event_installation i where i.enabled) then return new; end if;
  if TG_OP='INSERT' and new.status='pending' then
    insert into photogram_push_internal.battle_events(battle_id,recipient_id,kind,actor_id,occurred_at)
    select new.id,new.opponent_id,'invite',new.challenger_id,new.created_at where exists(select 1 from auth.users u where u.id=new.opponent_id) and exists(select 1 from public.photogram_push_subscriptions sub where sub.user_id=new.opponent_id and sub.battle_events_enabled and sub.battle_events_enabled_at<=new.created_at)
    on conflict do nothing;
  elsif TG_OP='UPDATE' and old.status='pending' and new.status='active' then
    insert into photogram_push_internal.battle_events(battle_id,recipient_id,kind,actor_id,occurred_at)
    select new.id,new.challenger_id,'accepted',new.opponent_id,coalesce(new.accepted_at,clock_timestamp()) where exists(select 1 from auth.users u where u.id=new.challenger_id) and exists(select 1 from public.photogram_push_subscriptions sub where sub.user_id=new.challenger_id and sub.battle_events_enabled and sub.battle_events_enabled_at<=coalesce(new.accepted_at,clock_timestamp()))
    on conflict do nothing;
  end if;
  return new;
exception when others then return new; -- optional alerts cannot block a real Battle mutation
end $$;
revoke all on function photogram_push_internal.record_battle_event() from public,anon,authenticated;
create trigger photogram_record_battle_event after insert or update of status on photogram_battle_private.battles
for each row execute function photogram_push_internal.record_battle_event();

-- Generic activity reminders, at most one per recipient/type/battle and one
-- per five minutes across Battles, never reveal vote selections, total or comments.
create function photogram_push_internal.record_battle_activity()
returns trigger language plpgsql security definer set search_path='' as $$
declare b photogram_battle_private.battles%rowtype; sender uuid; k text; at_time timestamptz;
begin
  if not exists(select 1 from photogram_push_internal.battle_event_installation i where i.enabled) then return new; end if;
  if TG_TABLE_NAME='votes' then sender:=new.voter_id;k:='vote';at_time:=new.cast_at;
  else sender:=new.author_id;k:='comment';at_time:=new.created_at;end if;
  if sender is null or sender is distinct from auth.uid() or at_time is null then return new; end if;
  select * into b from photogram_battle_private.battles where id=new.battle_id;
  if not found or b.visibility<>'public' or b.rules_version<>2 or b.status<>'active' or b.ends_at<=now() then return new; end if;
  with targets as (
    select u.id from auth.users u where u.id in(b.challenger_id,b.opponent_id)
    and u.id<>sender and photogram_battle_private.battle_unblocked(u.id,sender)
    and photogram_battle_private.battle_visible(b,u.id)
    and exists(select 1 from public.photogram_push_subscriptions sub where sub.user_id=u.id and sub.battle_events_enabled and sub.battle_events_enabled_at<=at_time)
    and not exists(select 1 from photogram_push_internal.battle_events e where e.battle_id=b.id and e.recipient_id=u.id and e.kind=k)
  ), allowed as (
    insert into photogram_push_internal.battle_activity_throttle as t(recipient_id,kind,last_at)
    select id,k,at_time from targets
    on conflict(recipient_id,kind) do update set last_at=excluded.last_at where t.last_at<=excluded.last_at-interval '5 minutes'
    returning t.recipient_id
  )
  insert into photogram_push_internal.battle_events(battle_id,recipient_id,kind,actor_id,occurred_at)
  select b.id,id,k,sender,at_time from targets join allowed on allowed.recipient_id=targets.id on conflict do nothing;
  return new;
exception when others then return new;
end $$;
revoke all on function photogram_push_internal.record_battle_activity() from public,anon,authenticated;
create trigger photogram_record_battle_vote after insert on photogram_battle_private.votes for each row execute function photogram_push_internal.record_battle_activity();
create trigger photogram_record_battle_comment after insert on photogram_battle_private.battle_comments for each row execute function photogram_push_internal.record_battle_activity();

-- Actor claims require both their actual Supabase JWT and an independent
-- server-only random secret matched to its stored digest. Only Vercel runtime
-- knows the secret, so a browser RPC cannot extract another user's push key.
create function public.photogram_claim_actor_battle_push(p_battle uuid,p_secret text)
returns table(event_id text,kind text,endpoint text,user_id uuid,p256dh text,auth_key text)
language plpgsql volatile security definer set search_path='' as $$
begin
  if auth.uid() is null or p_secret is null or length(p_secret)<>64 or not exists(
    select 1 from photogram_push_internal.battle_event_installation i where i.enabled
      and i.dispatch_hash=pg_catalog.sha256(pg_catalog.convert_to(p_secret,'UTF8'))
  ) then raise exception 'Not authorized.' using errcode='42501';end if;
  delete from photogram_push_internal.battle_events e where (e.battle_id,e.recipient_id,e.kind) in (select old.battle_id,old.recipient_id,old.kind from photogram_push_internal.battle_events old where old.occurred_at<now()-interval '24 hours' order by old.occurred_at limit 100);
  return query
  with candidates as (
    select e.battle_id,e.recipient_id,e.kind as event_kind,s.endpoint as device_endpoint
    from photogram_push_internal.battle_events e join photogram_battle_private.battles b on b.id=e.battle_id
    join public.photogram_push_subscriptions s on s.user_id=e.recipient_id
    where e.battle_id=p_battle and e.actor_id=(select auth.uid()) and e.occurred_at>=now()-interval '10 minutes'
      and s.battle_events_enabled and s.battle_events_enabled_at<=e.occurred_at
      and photogram_battle_private.battle_unblocked(e.actor_id,e.recipient_id)
      and photogram_battle_private.battle_visible(b,e.recipient_id)
      and ((e.kind='invite' and b.status='pending' and b.ends_at>now()) or
           (e.kind in('accepted','vote','comment') and b.status='active' and b.ends_at>now()))
      and not exists(select 1 from photogram_push_internal.battle_event_delivery d where
         (d.battle_id,d.recipient_id,d.kind,d.endpoint)=(e.battle_id,e.recipient_id,e.kind,s.endpoint))
    order by e.occurred_at,e.recipient_id,e.kind,s.endpoint limit 25
  ), claimed as (
    insert into photogram_push_internal.battle_event_delivery as d(battle_id,recipient_id,kind,endpoint)
    select c.battle_id,c.recipient_id,c.event_kind,c.device_endpoint from candidates c
    on conflict do nothing returning d.battle_id,d.recipient_id,d.kind,d.endpoint
  )
  select replace(c.battle_id::text,'-','')||'-'||c.kind,c.kind,s.endpoint,s.user_id,s.p256dh,s.auth_key
  from claimed c join public.photogram_push_subscriptions s on s.endpoint=c.endpoint and s.user_id=c.recipient_id
  where s.battle_events_enabled;
end $$;
revoke all on function public.photogram_claim_actor_battle_push(uuid,text) from public,anon,authenticated;
grant execute on function public.photogram_claim_actor_battle_push(uuid,text) to authenticated;

-- Existing owner authorization (same as announcement broadcast) only.
-- Claim at most 25 opted-in device deliveries, never arbitrary recipients.
-- At-most-once delivery: a network failure is not retried automatically.
-- Result events are derived from deadline as existing UI's serializer does,
-- including active rows whose deadline has passed; no status/vote mutation.
create function public.photogram_claim_battle_event_push()
returns table(event_id text,kind text,endpoint text,user_id uuid,p256dh text,auth_key text)
language plpgsql volatile security definer set search_path='' as $$
begin
  if not photogram_push_internal.is_owner() then raise exception 'Not authorized.' using errcode='42501'; end if;
  if not exists(select 1 from photogram_push_internal.battle_event_installation i where i.enabled) then raise exception 'Battle event dispatch is disabled.' using errcode='55000'; end if;
  delete from photogram_push_internal.battle_events e where e.occurred_at<now()-interval '24 hours';
  insert into photogram_push_internal.battle_events (battle_id,recipient_id,kind,occurred_at)
  select b.id,u.id,'result',b.ends_at from photogram_battle_private.battles b
  cross join photogram_push_internal.battle_event_installation i
  join auth.users u on u.id=b.challenger_id or u.id=b.opponent_id
  where b.status in ('active','completed') and b.ends_at<=now() and b.ends_at>=greatest(i.installed_at,now()-interval '24 hours')
    and b.rules_version=2 and i.enabled
    and exists(select 1 from public.photogram_push_subscriptions sub where sub.user_id=u.id and sub.battle_events_enabled and sub.battle_events_enabled_at<=b.ends_at)
    and not exists(select 1 from photogram_push_internal.battle_events existing where existing.battle_id=b.id and existing.recipient_id=u.id and existing.kind='result')
  order by b.ends_at,b.id,u.id limit 100
  on conflict do nothing;
  return query
  with candidates as (
    select e.battle_id,e.recipient_id,e.kind as event_kind,s.endpoint as device_endpoint
    from photogram_push_internal.battle_events e join photogram_battle_private.battles b on b.id=e.battle_id
    join public.photogram_push_subscriptions s on s.user_id=e.recipient_id
    where s.battle_events_enabled and s.battle_events_enabled_at<=e.occurred_at
      and e.occurred_at>=now()-interval '24 hours'
      and (e.actor_id is null or photogram_battle_private.battle_unblocked(e.actor_id,e.recipient_id))
      and photogram_battle_private.battle_visible(b,e.recipient_id)
      and ((e.kind='invite' and b.status='pending' and b.ends_at>now()) or
           (e.kind in('accepted','vote','comment') and b.status='active' and b.ends_at>now()) or
           (e.kind='result' and b.status in ('active','completed') and b.ends_at<=now()))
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
  where s.battle_events_enabled;
end $$;
revoke all on function public.photogram_claim_battle_event_push() from public,anon,authenticated;
grant execute on function public.photogram_claim_battle_event_push() to authenticated;
commit;
