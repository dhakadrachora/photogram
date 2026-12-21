begin;

create table photogram_battle_private.battle_comments (
  id uuid primary key default gen_random_uuid(),
  battle_id uuid not null references photogram_battle_private.battles(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 280),
  created_at timestamptz not null default clock_timestamp()
);
create index battle_comments_latest on photogram_battle_private.battle_comments(battle_id,created_at desc,id desc);
create index battle_comments_author on photogram_battle_private.battle_comments(author_id);

create table photogram_battle_private.battle_comment_rate (
  author_id uuid primary key references public.profiles(id) on delete cascade,
  window_start timestamptz not null,
  used integer not null
);

-- Store reports separately from post/profile reports without widening their existing insert policy.
create table photogram_battle_private.battle_comment_reports (
  comment_id uuid not null references photogram_battle_private.battle_comments(id) on delete cascade,
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  reason text not null check (reason in ('spam','harassment','unsafe_content','other')),
  created_at timestamptz not null default clock_timestamp(),
  primary key (comment_id,reporter_id)
);
create index battle_comment_reporter on photogram_battle_private.battle_comment_reports(reporter_id);

alter table photogram_battle_private.battle_comments enable row level security;
alter table photogram_battle_private.battle_comment_rate enable row level security;
alter table photogram_battle_private.battle_comment_reports enable row level security;
revoke all on photogram_battle_private.battle_comments,photogram_battle_private.battle_comment_rate,
  photogram_battle_private.battle_comment_reports from public,anon,authenticated;

create index battle_votes_voter_original_date on photogram_battle_private.votes(voter_id,cast_at desc)
where cast_at is not null;

create function photogram_battle_private.battle_comment_allowed(p_battle uuid,p_me uuid)
returns boolean language sql stable set search_path = '' as $$
  select exists (
    select 1 from photogram_battle_private.battles b
    join photogram_battle_private.votes v on v.battle_id=b.id and v.voter_id=p_me
    where b.id=p_battle and b.visibility='public' and b.status in ('active','completed')
      and photogram_battle_private.battle_visible(b,p_me)
  )
$$;

create function photogram_battle_private.comments_list(p_battle uuid,p_limit integer)
returns jsonb language sql stable security definer set search_path = '' as $$
  with viewer as materialized (
    select auth.uid() as id where photogram_battle_private.battle_comment_allowed(p_battle,auth.uid())
  ), latest as materialized (
    select c.*,v.id as viewer_id
    from viewer v cross join photogram_battle_private.battle_comments c
    where c.battle_id=p_battle and photogram_battle_private.battle_unblocked(v.id,c.author_id)
    order by c.created_at desc,c.id desc
    limit least(50,greatest(1,coalesce(p_limit,20)))
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',c.id,'body',c.body,'created_at',c.created_at,'mine',c.author_id=c.viewer_id,
    'author',photogram_battle_private.profile_data(p)
  ) order by c.created_at desc,c.id desc),'[]'::jsonb)
  from latest c join public.profiles p on p.id=c.author_id
$$;

create function photogram_battle_private.comment_add(p_battle uuid,p_body text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); body_clean text; n integer; comment_id uuid;
begin
  if not photogram_battle_private.battle_comment_allowed(p_battle,me) then
    raise exception 'Vote in this battle before commenting.';
  end if;
  if p_body is null or octet_length(p_body)>1120 then
    raise exception 'Enter a comment of 1–280 characters.';
  end if;
  body_clean := regexp_replace(p_body,'^[[:space:]]+|[[:space:]]+$','','g');
  if char_length(body_clean) not between 1 and 280 then
    raise exception 'Enter a comment of 1–280 characters.';
  end if;
  -- The conflict update serializes writes per author. Deleting a comment never refunds the quota.
  insert into photogram_battle_private.battle_comment_rate as r(author_id,window_start,used)
  values(me,clock_timestamp(),1) on conflict(author_id) do update
  set window_start=case when r.window_start<=clock_timestamp()-interval '1 minute'
      then clock_timestamp() else r.window_start end,
      used=case when r.window_start<=clock_timestamp()-interval '1 minute' then 1 else r.used+1 end
  where r.used<4 or r.window_start<=clock_timestamp()-interval '1 minute'
  returning r.used into n;
  if n is null then raise exception 'Comment limit reached. Try again in a minute.'; end if;
  insert into photogram_battle_private.battle_comments(battle_id,author_id,body)
  values(p_battle,me,body_clean) returning id into comment_id;
  return comment_id;
end $$;

create function photogram_battle_private.comment_delete(p_comment uuid)
returns boolean language sql security definer set search_path = '' as $$
  with removed as (delete from photogram_battle_private.battle_comments
    where id=p_comment and author_id=(select auth.uid()) returning id)
  select exists(select 1 from removed)
$$;

create function photogram_battle_private.comment_report(p_comment uuid,p_reason text)
returns boolean language sql security definer set search_path = '' as $$
  with reported as (
    insert into photogram_battle_private.battle_comment_reports(comment_id,reporter_id,reason)
    select c.id,v.id,p_reason from photogram_battle_private.battle_comments c
    cross join (select auth.uid() as id) v
    where c.id=p_comment and p_reason in ('spam','harassment','unsafe_content','other')
      and c.author_id<>v.id and photogram_battle_private.battle_unblocked(v.id,c.author_id)
      and photogram_battle_private.battle_comment_allowed(c.battle_id,v.id)
    on conflict do nothing returning comment_id
  ) select exists(select 1 from reported)
$$;

create function photogram_battle_private.voter_badge(p_profile uuid)
returns text language sql stable security definer set search_path = '' as $$
  with day as (select (now() at time zone 'UTC')::date as today),
  eligible_viewer as (select p.id from public.profiles p
    where p.id=(select auth.uid()) and photogram_battle_private.battle_unblocked(p.id,p_profile)),
  dates as materialized (
    select distinct (v.cast_at at time zone 'UTC')::date as d
    from eligible_viewer ev cross join day cross join photogram_battle_private.votes v
    join photogram_battle_private.battles b on b.id=v.battle_id
    where v.voter_id=p_profile and v.cast_at >= ((day.today-7)::timestamp at time zone 'UTC')
      and v.cast_at <= now()
      -- Only spectator votes earn a day. A participant switching sides never adds badge credit.
      and p_profile not in (b.challenger_id,b.opponent_id)
      and b.visibility='public' and b.status in ('active','completed') and b.rules_version=2
  ), streak as (
    select count(*) as days
    from (select d, max(d) over() as latest, row_number() over(order by d desc) as n from dates) q
    cross join day
    where q.latest>=day.today-1 and q.latest-q.d=q.n-1
  )
  select case when days>=7 then 'top_judge' when days>=3 then 'active_voter' else null end from streak
$$;

create function public.photogram_battle_comments_list(p_battle uuid,p_limit integer default 20)
returns jsonb language sql stable set search_path = '' as $$
  select photogram_battle_private.comments_list(p_battle,p_limit)
$$;
create function public.photogram_battle_comment_add(p_battle uuid,p_body text)
returns uuid language sql set search_path = '' as $$
  select photogram_battle_private.comment_add(p_battle,p_body)
$$;
create function public.photogram_battle_comment_delete(p_comment uuid)
returns boolean language sql set search_path = '' as $$
  select photogram_battle_private.comment_delete(p_comment)
$$;
create function public.photogram_battle_comment_report(p_comment uuid,p_reason text)
returns boolean language sql set search_path = '' as $$
  select photogram_battle_private.comment_report(p_comment,p_reason)
$$;
create function public.photogram_battle_voter_badge(p_profile uuid)
returns text language sql stable set search_path = '' as $$
  select photogram_battle_private.voter_badge(p_profile)
$$;

revoke execute on function
  photogram_battle_private.battle_comment_allowed(uuid,uuid),
  photogram_battle_private.comments_list(uuid,integer),
  photogram_battle_private.comment_add(uuid,text),photogram_battle_private.comment_delete(uuid),
  photogram_battle_private.comment_report(uuid,text),photogram_battle_private.voter_badge(uuid),
  public.photogram_battle_comments_list(uuid,integer),public.photogram_battle_comment_add(uuid,text),
  public.photogram_battle_comment_delete(uuid),public.photogram_battle_comment_report(uuid,text),
  public.photogram_battle_voter_badge(uuid)
from public,anon,authenticated;
grant execute on function
  photogram_battle_private.comments_list(uuid,integer),
  photogram_battle_private.comment_add(uuid,text),photogram_battle_private.comment_delete(uuid),
  photogram_battle_private.comment_report(uuid,text),photogram_battle_private.voter_badge(uuid),
  public.photogram_battle_comments_list(uuid,integer),public.photogram_battle_comment_add(uuid,text),
  public.photogram_battle_comment_delete(uuid),public.photogram_battle_comment_report(uuid,text),
  public.photogram_battle_voter_badge(uuid)
to authenticated;

commit;
