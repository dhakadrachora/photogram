begin;
create schema if not exists photogram_moderation_internal;
revoke all on schema photogram_moderation_internal from public;
grant usage on schema photogram_moderation_internal to authenticated;

create table public.user_blocks (
  blocker_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  blocked_username text not null check (blocked_username ~ '^[A-Za-z0-9._-]{1,64}$'),
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index user_blocks_blocked_idx on public.user_blocks(blocked_id);
alter table public.user_blocks enable row level security;
revoke all on public.user_blocks from public, anon, authenticated;
grant select, delete on public.user_blocks to authenticated;
grant insert (blocked_id, blocked_username) on public.user_blocks to authenticated;
create policy pg_manage_own_blocks on public.user_blocks for all to authenticated
  using (blocker_id = (select auth.uid()))
  with check (blocker_id = (select auth.uid()));

create table public.content_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  profile_id uuid references public.profiles(id) on delete cascade,
  post_id uuid references public.posts(id) on delete cascade,
  reason text not null check (reason in ('spam','harassment','unsafe_content','impersonation','other')),
  created_at timestamptz not null default now(),
  check (num_nonnulls(profile_id, post_id) = 1)
);
create unique index content_reports_profile_once on public.content_reports(reporter_id, profile_id) where profile_id is not null;
create unique index content_reports_post_once on public.content_reports(reporter_id, post_id) where post_id is not null;
alter table public.content_reports enable row level security;
revoke all on public.content_reports from public, anon, authenticated;
grant insert (profile_id,post_id,reason) on public.content_reports to authenticated;
grant select on public.content_reports to service_role;
create policy pg_submit_own_reports on public.content_reports for insert to authenticated with check (
  reporter_id = (select auth.uid()) and profile_id is distinct from (select auth.uid())
  and (post_id is null or exists (select 1 from public.posts where id=post_id and user_id <> (select auth.uid())))
);

-- This non-exposed helper needs both directions, while members only read their own block list.
create function photogram_moderation_internal.can_interact(other uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select (select auth.uid()) is not null and other is not null and not exists (
    select 1 from public.user_blocks b
    where (b.blocker_id = (select auth.uid()) and b.blocked_id = other)
       or (b.blocked_id = (select auth.uid()) and b.blocker_id = other)
  )
$$;
revoke all on function photogram_moderation_internal.can_interact(uuid) from public, anon, authenticated;
grant execute on function photogram_moderation_internal.can_interact(uuid) to authenticated;

-- Restrictive policies narrow, rather than replace, existing ownership policies.
create policy pg_blocked_profile_read on public.profiles as restrictive for select to authenticated using (photogram_moderation_internal.can_interact(id));
create policy pg_blocked_posts_read on public.posts as restrictive for select to authenticated using (photogram_moderation_internal.can_interact(user_id));
create policy pg_blocked_media_read on public.post_media as restrictive for select to authenticated using (
  exists (select 1 from public.posts p where p.id = post_id)
);
create policy pg_blocked_comments_read on public.comments as restrictive for select to authenticated using (
  photogram_moderation_internal.can_interact(user_id) and exists (select 1 from public.posts p where p.id = post_id)
);
create policy pg_blocked_comments_insert on public.comments as restrictive for insert to authenticated with check (
  exists (select 1 from public.posts p where p.id = post_id and photogram_moderation_internal.can_interact(p.user_id))
);
create policy pg_blocked_likes_insert on public.likes as restrictive for insert to authenticated with check (
  exists (select 1 from public.posts p where p.id = post_id and photogram_moderation_internal.can_interact(p.user_id))
);
create policy pg_blocked_follow_read on public.follows as restrictive for select to authenticated using (
  photogram_moderation_internal.can_interact(follower_id) and photogram_moderation_internal.can_interact(following_id)
);
create policy pg_blocked_follow_insert on public.follows as restrictive for insert to authenticated with check (
  photogram_moderation_internal.can_interact(following_id)
);
create policy pg_blocked_dm_read on public.messages as restrictive for select to authenticated using (
  photogram_moderation_internal.can_interact(case when sender_id = (select auth.uid()) then receiver_id else sender_id end)
);
create policy pg_blocked_dm_insert on public.messages as restrictive for insert to authenticated with check (
  photogram_moderation_internal.can_interact(receiver_id)
);
create policy pg_blocked_notification_read on public.notifications as restrictive for select to authenticated using (
  photogram_moderation_internal.can_interact(actor_id)
);
-- World Chat is configured on production even when missing from local starter schemas.
do $$
begin
  if to_regclass('public.world_messages') is not null then
    execute 'create policy pg_blocked_world_read on public.world_messages as restrictive for select to authenticated using (photogram_moderation_internal.can_interact(user_id))';
  end if;
end
$$;
commit;
