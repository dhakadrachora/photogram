begin;
set local lock_timeout='3s';
-- Prevent new self-follows while leaving existing rows untouched for separate review.
alter table public.follows add constraint photogram_follows_no_self check (follower_id <> following_id) not valid;
create table public.profile_completion_badges (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  claimed_at timestamptz not null default now()
);
alter table public.profile_completion_badges enable row level security;
revoke all on public.profile_completion_badges from public, anon, authenticated;
grant select (user_id) on public.profile_completion_badges to anon, authenticated;
grant insert (user_id) on public.profile_completion_badges to authenticated;

-- A badge is visible only while the profile meets the same criteria.
create policy "Read complete profile badges"
on public.profile_completion_badges for select to anon, authenticated
using (exists (select 1 from public.profiles p
  where p.id = profile_completion_badges.user_id
    and p.username ~ '^[a-z0-9._]{3,30}$'
    and p.username !~ '^user_[a-f0-9]{20}$'
    and char_length(btrim(coalesce(p.full_name,''))) >= 2
    and lower(btrim(coalesce(p.full_name,''))) <> 'photogram user'
    and btrim(coalesce(p.avatar_url,'')) ~* '^https://[^[:space:]]+$'
    and char_length(btrim(coalesce(p.bio,''))) >= 10
    and (select count(distinct f.follower_id) from public.follows f
         where f.following_id = p.id and f.follower_id <> p.id) >= 100));
create policy "Claim own complete profile badge"
on public.profile_completion_badges for insert to authenticated
with check ((select auth.uid()) = user_id and exists (select 1 from public.profiles p
  where p.id = profile_completion_badges.user_id
    and p.username ~ '^[a-z0-9._]{3,30}$'
    and p.username !~ '^user_[a-f0-9]{20}$'
    and char_length(btrim(coalesce(p.full_name,''))) >= 2
    and lower(btrim(coalesce(p.full_name,''))) <> 'photogram user'
    and btrim(coalesce(p.avatar_url,'')) ~* '^https://[^[:space:]]+$'
    and char_length(btrim(coalesce(p.bio,''))) >= 10
    and (select count(distinct f.follower_id) from public.follows f
         where f.following_id = p.id and f.follower_id <> p.id) >= 100));
commit;
