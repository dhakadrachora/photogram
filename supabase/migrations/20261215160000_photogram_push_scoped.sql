begin;
create schema if not exists photogram_push_internal;
revoke all on schema photogram_push_internal from public,anon,authenticated;
grant usage on schema photogram_push_internal to authenticated;

create table photogram_push_internal.owner_accounts (
  account_id uuid primary key references auth.users(id) on delete cascade
);
revoke all on photogram_push_internal.owner_accounts from public,anon,authenticated;

create function photogram_push_internal.is_owner() returns boolean
language sql stable security definer set search_path=''
as $$
  select exists (select 1 from photogram_push_internal.owner_accounts a where a.account_id=(select auth.uid()))
$$;
revoke all on function photogram_push_internal.is_owner() from public,anon,authenticated;
grant execute on function photogram_push_internal.is_owner() to authenticated;

create function public.photogram_push_can_broadcast() returns boolean
language sql stable security invoker set search_path=''
as $$ select photogram_push_internal.is_owner() $$;
revoke all on function public.photogram_push_can_broadcast() from public,anon,authenticated;
grant execute on function public.photogram_push_can_broadcast() to authenticated;

create table public.photogram_push_subscriptions (
  endpoint text primary key check (length(endpoint) <= 2048 and endpoint ~ '^https://(fcm[.]googleapis[.]com|updates[.]push[.]services[.]mozilla[.]com|web[.]push[.]apple[.]com)/[^[:space:]#]+$'),
  user_id uuid not null references auth.users(id) on delete cascade,
  p256dh text not null check (p256dh ~ '^[A-Za-z0-9_-]{87}$'),
  auth_key text not null check (auth_key ~ '^[A-Za-z0-9_-]{22}$'),
  last_test_at timestamptz,
  updated_at timestamptz not null default now()
);
create index photogram_push_owner_idx on public.photogram_push_subscriptions(user_id);
alter table public.photogram_push_subscriptions enable row level security;
revoke all on public.photogram_push_subscriptions from public,anon,authenticated;
grant select (endpoint,user_id,p256dh,auth_key,updated_at),insert (endpoint,user_id,p256dh,auth_key,updated_at),update (p256dh,auth_key,updated_at),delete on public.photogram_push_subscriptions to authenticated;
create policy push_visible_own_or_owner on public.photogram_push_subscriptions for select to authenticated
  using (user_id=(select auth.uid()) or (select photogram_push_internal.is_owner()));
create policy push_insert_own on public.photogram_push_subscriptions for insert to authenticated
  with check (user_id=(select auth.uid()));
create policy push_update_own on public.photogram_push_subscriptions for update to authenticated
  using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));
create policy push_delete_own_or_owner on public.photogram_push_subscriptions for delete to authenticated
  using (user_id=(select auth.uid()) or (select photogram_push_internal.is_owner()));

create function public.photogram_claim_push_test(wanted_endpoint text)
returns table(endpoint text,user_id uuid,p256dh text,auth_key text)
language sql volatile security definer set search_path=''
as $$
  update public.photogram_push_subscriptions s
  set last_test_at = now()
  where s.endpoint=wanted_endpoint and s.user_id=(select auth.uid())
    and (s.last_test_at is null or s.last_test_at < now() - interval '60 seconds')
  returning s.endpoint,s.user_id,s.p256dh,s.auth_key
$$;
revoke all on function public.photogram_claim_push_test(text) from public,anon,authenticated;
grant execute on function public.photogram_claim_push_test(text) to authenticated;

create table public.photogram_push_broadcasts (
  announcement_id text primary key check (announcement_id ~ '^[A-Za-z0-9_-]{1,100}$'),
  claimed_at timestamptz not null default now()
);
alter table public.photogram_push_broadcasts enable row level security;
revoke all on public.photogram_push_broadcasts from public,anon,authenticated;
grant insert (announcement_id) on public.photogram_push_broadcasts to authenticated;
create policy push_broadcast_owner_only on public.photogram_push_broadcasts for insert to authenticated
  with check ((select photogram_push_internal.is_owner()));
commit;
