create table public.photogram_push_subscriptions (
  endpoint text primary key check (length(endpoint) <= 2048),
  user_id uuid not null references auth.users(id) on delete cascade,
  p256dh text not null check (length(p256dh) = 87),
  auth_key text not null check (length(auth_key) = 22),
  last_test_at timestamptz,
  updated_at timestamptz not null default now()
);
create index photogram_push_owner_idx on public.photogram_push_subscriptions(user_id);
alter table public.photogram_push_subscriptions enable row level security;
revoke all on public.photogram_push_subscriptions from public, anon, authenticated;
grant select, insert, update, delete on public.photogram_push_subscriptions to service_role;

create table public.photogram_push_broadcasts (
  announcement_id text primary key,
  claimed_at timestamptz not null default now()
);
alter table public.photogram_push_broadcasts enable row level security;
revoke all on public.photogram_push_broadcasts from public, anon, authenticated;
grant insert on public.photogram_push_broadcasts to service_role;
