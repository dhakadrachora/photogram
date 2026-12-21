-- Deletion is by verified request. This migration never deletes an account.
begin;
create schema if not exists photogram_account_private;
revoke all on schema photogram_account_private from public;
grant usage on schema photogram_account_private to authenticated;

create table photogram_account_private.deletion_queue_config (
  singleton boolean primary key default true check (singleton),
  accepting_requests boolean not null default false
);
insert into photogram_account_private.deletion_queue_config (singleton) values (true);
alter table photogram_account_private.deletion_queue_config enable row level security;
revoke all on table photogram_account_private.deletion_queue_config from public, anon, authenticated;

create table photogram_account_private.deletion_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users(id) on delete set null,
  requested_at timestamptz not null default now(),
  status text not null default 'pending' check (status in ('pending', 'processing', 'completed')),
  completed_at timestamptz,
  constraint photogram_deletion_completed_timestamp
    check ((status = 'completed') = (completed_at is not null))
);
alter table photogram_account_private.deletion_requests enable row level security;
revoke all on table photogram_account_private.deletion_requests from public, anon, authenticated;

-- Only an authenticated account can read its own request. Bind the request to
-- the existing Supabase Auth session, not merely a not-yet-expired access token.
create function photogram_account_private.deletion_request_status()
returns table(receipt_id uuid, requested_at timestamptz, status text)
language plpgsql stable security definer set search_path = '' as $$
declare
  requesting_user uuid := auth.uid();
  claim_session text := auth.jwt()->>'session_id';
begin
  if requesting_user is null or claim_session is null
      or claim_session !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
    raise exception 'sign_in_required' using errcode = '42501';
  end if;
  if not exists (select 1 from auth.sessions s where s.id = claim_session::uuid and s.user_id = requesting_user
      and (s.not_after is null or s.not_after > now())) then
    raise exception 'sign_in_required' using errcode = '42501';
  end if;
  return query select d.id, d.requested_at, d.status from photogram_account_private.deletion_requests d where d.user_id = requesting_user;
end;
$$;
revoke all on function photogram_account_private.deletion_request_status() from public, anon;
grant execute on function photogram_account_private.deletion_request_status() to authenticated;

create function photogram_account_private.request_account_deletion(confirmation text, expected_account uuid)
returns table(receipt_id uuid, requested_at timestamptz, status text)
language plpgsql security definer set search_path = '' as $$
declare
  requesting_user uuid := auth.uid();
  claim_session text := auth.jwt()->>'session_id';
begin
  if requesting_user is null or expected_account is distinct from requesting_user or claim_session is null
      or claim_session !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
    raise exception 'sign_in_required' using errcode = '42501';
  end if;
  if not exists (select 1 from auth.sessions s where s.id = claim_session::uuid and s.user_id = requesting_user
      and (s.not_after is null or s.not_after > now())
      and s.created_at between now() - interval '10 minutes' and now()) then
    raise exception 'recent_sign_in_required' using errcode = '42501';
  end if;
  if confirmation is distinct from 'DELETE MY ACCOUNT' then
    raise exception 'confirmation_required' using errcode = '22023';
  end if;
  if not exists (select 1 from photogram_account_private.deletion_queue_config where singleton and accepting_requests) then
    raise exception 'request_queue_unavailable' using errcode = '55000';
  end if;
  insert into photogram_account_private.deletion_requests (user_id) values (requesting_user)
    on conflict (user_id) do nothing;
  return query select d.id, d.requested_at, d.status from photogram_account_private.deletion_requests d where d.user_id = requesting_user;
end;
$$;
revoke all on function photogram_account_private.request_account_deletion(text, uuid) from public, anon;
grant execute on function photogram_account_private.request_account_deletion(text, uuid) to authenticated;

-- Public PostgREST entry points run as invoker; the protected table is never exposed.
create function public.photogram_deletion_request_status()
returns table(receipt_id uuid, requested_at timestamptz, status text)
language sql stable security invoker set search_path = '' as $$
  select * from photogram_account_private.deletion_request_status();
$$;
create function public.photogram_request_account_deletion(confirmation text, expected_account uuid)
returns table(receipt_id uuid, requested_at timestamptz, status text)
language sql security invoker set search_path = '' as $$
  select * from photogram_account_private.request_account_deletion(confirmation, expected_account);
$$;
revoke all on function public.photogram_deletion_request_status() from public, anon;
revoke all on function public.photogram_request_account_deletion(text, uuid) from public, anon;
grant execute on function public.photogram_deletion_request_status() to authenticated;
grant execute on function public.photogram_request_account_deletion(text, uuid) to authenticated;
commit;
