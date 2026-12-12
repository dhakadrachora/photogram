-- Photogram post/profile reporting, mutual blocking, and reversible post moderation.
-- Grant moderators privately as database owner; never use client-controlled metadata.
begin;
create schema if not exists photogram_safety;
revoke all on schema photogram_safety from public, anon, authenticated;
create table photogram_safety.moderators (
  user_id uuid primary key references auth.users(id) on delete cascade
);
create table photogram_safety.blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id), check (blocker_id <> blocked_id)
);
create index blocks_reverse on photogram_safety.blocks(blocked_id, blocker_id);
create table photogram_safety.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references auth.users(id) on delete set null,
  target_type text not null check (target_type in ('post','user')),
  target_id uuid not null,
  reason text not null check (reason in ('sexual_content','violence','harassment','copyright','spam','other')),
  state text not null default 'open' check (state in ('open','dismissed','actioned')),
  decision text check (decision in ('hide_post','dismiss')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references auth.users(id) on delete set null
);
create unique index reports_open_once on photogram_safety.reports(reporter_id,target_type,target_id) where state='open';
create index reports_open_time on photogram_safety.reports(created_at,id) where state='open';
create index reports_reporter_time on photogram_safety.reports(reporter_id,created_at desc);
create table photogram_safety.hidden_posts (
  post_id uuid primary key references public.posts(id) on delete cascade,
  report_id uuid not null references photogram_safety.reports(id),
  hidden_by uuid references auth.users(id) on delete set null,
  hidden_at timestamptz not null default now()
);
alter table photogram_safety.moderators enable row level security;
alter table photogram_safety.blocks enable row level security;
alter table photogram_safety.reports enable row level security;
alter table photogram_safety.hidden_posts enable row level security;
revoke all on all tables in schema photogram_safety from public, anon, authenticated;

create function photogram_safety.block_conflict(p_other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select case when (select auth.uid()) is null or p_other = (select auth.uid()) then false
  else exists(select 1 from photogram_safety.blocks b
    where (b.blocker_id=(select auth.uid()) and b.blocked_id=p_other)
       or (b.blocked_id=(select auth.uid()) and b.blocker_id=p_other)) end;
$$;
create function photogram_safety.post_not_hidden(p_post uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists(select 1 from photogram_safety.hidden_posts h where h.post_id=p_post);
$$;
create function photogram_safety.submit_report(p_type text,p_target uuid,p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); target_owner uuid;
begin
  if me is null or p_target is null then raise exception 'Sign in to report.' using errcode='42501'; end if;
  if p_reason is null or p_reason not in ('sexual_content','violence','harassment','copyright','spam','other')
    then raise exception 'Pick a valid reporting reason.' using errcode='22023'; end if;
  if p_type='post' then
    select p.user_id into target_owner from public.posts p where p.id=p_target;
  elsif p_type='user' then
    select p.id into target_owner from public.profiles p where p.id=p_target;
  end if;
  if target_owner is null or target_owner=me then
    raise exception 'This target cannot be reported.' using errcode='22023';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('photogram-report:' || me::text, 0));
  if exists(select 1 from photogram_safety.reports r
    where r.reporter_id=me and r.target_type=p_type and r.target_id=p_target and r.state='open') then return; end if;
  if (select count(*) from photogram_safety.reports r where r.reporter_id=me and r.created_at >= now() - interval '1 hour') >= 12
    then raise exception 'Report limit reached. Try again later.' using errcode='P0001'; end if;
  insert into photogram_safety.reports(reporter_id,target_type,target_id,reason)
    values(me,p_type,p_target,p_reason);
end;
$$;
create function public.report_post(p_post_id uuid,p_reason text) returns void
language sql security definer set search_path = '' as $$
  select photogram_safety.submit_report('post',p_post_id,p_reason);
$$;
create function public.report_user(p_user_id uuid,p_reason text) returns void
language sql security definer set search_path = '' as $$
  select photogram_safety.submit_report('user',p_user_id,p_reason);
$$;
create function public.set_user_block(p_user_id uuid,p_blocked boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'Sign in to block a user.' using errcode='42501'; end if;
  if p_user_id is null or p_user_id=me or p_blocked is null then
    raise exception 'Invalid block request.' using errcode='22023';
  end if;
  if p_blocked then
    if not exists(select 1 from public.profiles p where p.id=p_user_id)
      then raise exception 'This profile is unavailable.' using errcode='22023'; end if;
    insert into photogram_safety.blocks(blocker_id,blocked_id) values (me,p_user_id) on conflict do nothing;
  else
    delete from photogram_safety.blocks where blocker_id=me and blocked_id=p_user_id;
  end if;
end;
$$;
create function public.is_user_blocked(p_user_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from photogram_safety.blocks b
      where b.blocker_id=(select auth.uid()) and b.blocked_id=p_user_id);
$$;
create function public.list_blocked_users() returns table(id uuid,username text)
language sql stable security definer set search_path = '' as $$
  select p.id,p.username from photogram_safety.blocks b join public.profiles p on p.id=b.blocked_id
    where b.blocker_id=(select auth.uid()) order by b.created_at desc,p.id;
$$;
create function public.can_moderate() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from photogram_safety.moderators m where m.user_id=(select auth.uid()));
$$;
create function public.moderation_list_reports() returns table(
 id uuid,target_type text,target_id uuid,reason text,state text,created_at timestamptz,
 target_label text,target_excerpt text,target_username text,target_media_url text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_moderate() then raise exception 'Moderator access required.' using errcode='42501'; end if;
  return query select r.id,r.target_type,r.target_id,r.reason,r.state,r.created_at,
    case when r.target_type='post' then 'Photo post' else coalesce('@' || u.username,'Unavailable profile') end,
    pg_catalog.left(case when r.target_type='post' then p.caption else u.bio end,1000),
    u.username,
    (select pm.media_url from public.post_media pm where pm.post_id=p.id and pm.media_type='image'
      order by pm.display_order,pm.id limit 1)
  from photogram_safety.reports r
  left join public.posts p on r.target_type='post' and p.id=r.target_id
  left join public.profiles u on u.id=case when r.target_type='post' then p.user_id else r.target_id end
  where r.state='open'
  order by r.created_at,r.id limit 100;
end;
$$;
create function public.moderation_resolve_report(p_report_id uuid,p_decision text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); report_row photogram_safety.reports%rowtype;
begin
  if not public.can_moderate() then raise exception 'Moderator access required.' using errcode='42501'; end if;
  if p_decision is null or p_decision not in ('hide_post','dismiss')
    then raise exception 'Invalid moderation action.' using errcode='22023'; end if;
  select * into report_row from photogram_safety.reports where id=p_report_id for update;
  if not found or report_row.state<>'open' then
    raise exception 'This report is no longer open.' using errcode='22023';
  end if;
  if p_decision='hide_post' then
    if report_row.target_type<>'post' or not exists(select 1 from public.posts p where p.id=report_row.target_id)
      then raise exception 'There is no post to hide. Dismiss the report instead.' using errcode='22023'; end if;
    insert into photogram_safety.hidden_posts(post_id,report_id,hidden_by)
      values(report_row.target_id,report_row.id,me) on conflict(post_id) do nothing;
  end if;
  update photogram_safety.reports set state=case when p_decision='hide_post' then 'actioned' else 'dismissed' end,
    decision=p_decision,resolved_by=me,resolved_at=now() where id=report_row.id;
end;
$$;
revoke all on all functions in schema photogram_safety from public,anon,authenticated;
grant execute on function photogram_safety.block_conflict(uuid),photogram_safety.post_not_hidden(uuid) to anon,authenticated;
revoke all on function public.report_post(uuid,text),public.report_user(uuid,text),public.set_user_block(uuid,boolean),
  public.is_user_blocked(uuid),public.list_blocked_users(),public.can_moderate(),public.moderation_list_reports(),
  public.moderation_resolve_report(uuid,text) from public,anon,authenticated;
grant execute on function public.report_post(uuid,text),public.report_user(uuid,text),public.set_user_block(uuid,boolean),
  public.is_user_blocked(uuid),public.list_blocked_users(),public.can_moderate(),public.moderation_list_reports(),
  public.moderation_resolve_report(uuid,text) to authenticated;

-- Restrictive policies combine with existing permissive authorization. Core app
-- schema and production-specific RPCs/storage policies must be compared preflight.
create policy ugc_profile_visibility on public.profiles as restrictive for select
  to anon,authenticated using (not photogram_safety.block_conflict(id));
create policy ugc_post_visibility on public.posts as restrictive for select
  to anon,authenticated using (photogram_safety.post_not_hidden(id) and not photogram_safety.block_conflict(user_id));
create policy ugc_post_media_visibility on public.post_media as restrictive for select
  to anon,authenticated using (exists(select 1 from public.posts p where p.id=post_id));
create policy ugc_story_visibility on public.stories as restrictive for select
  to anon,authenticated using (not photogram_safety.block_conflict(user_id));
create policy ugc_comment_visibility on public.comments as restrictive for select
  to anon,authenticated using (not photogram_safety.block_conflict(user_id) and exists(select 1 from public.posts p where p.id=post_id));
create policy ugc_comment_insert on public.comments as restrictive for insert
  to authenticated with check (exists(select 1 from public.posts p where p.id=post_id));
create policy ugc_like_visibility on public.likes as restrictive for select
  to anon,authenticated using (not photogram_safety.block_conflict(user_id) and exists(select 1 from public.posts p where p.id=post_id));
create policy ugc_like_insert on public.likes as restrictive for insert
  to authenticated with check (exists(select 1 from public.posts p where p.id=post_id));
create policy ugc_follow_visibility on public.follows as restrictive for select
  to anon,authenticated using (not photogram_safety.block_conflict(follower_id) and not photogram_safety.block_conflict(following_id));
create policy ugc_follow_insert on public.follows as restrictive for insert
  to authenticated with check (not photogram_safety.block_conflict(follower_id) and not photogram_safety.block_conflict(following_id));
create policy ugc_dm_visibility on public.messages as restrictive for select
  to authenticated using (not photogram_safety.block_conflict(sender_id) and not photogram_safety.block_conflict(receiver_id));
create policy ugc_dm_insert on public.messages as restrictive for insert
  to authenticated with check (not photogram_safety.block_conflict(sender_id) and not photogram_safety.block_conflict(receiver_id));
create policy ugc_notification_visibility on public.notifications as restrictive for select
  to authenticated using (not photogram_safety.block_conflict(actor_id) and
    (post_id is null or exists(select 1 from public.posts p where p.id=post_id)));
create policy ugc_notification_insert on public.notifications as restrictive for insert
  to authenticated with check (not photogram_safety.block_conflict(actor_id) and not photogram_safety.block_conflict(user_id));
do $$
begin
  if pg_catalog.to_regclass('public.world_messages') is not null and exists (
    select 1 from information_schema.columns where table_schema='public' and table_name='world_messages'
      and column_name='user_id' and data_type='uuid'
  ) then
    execute 'alter table public.world_messages enable row level security';
    execute 'create policy ugc_world_visibility on public.world_messages as restrictive for select to anon,authenticated using (not photogram_safety.block_conflict(user_id))';
  end if;
end;
$$;
commit;
