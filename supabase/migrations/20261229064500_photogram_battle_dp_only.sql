begin;

-- Retire the old content system without dropping tables or deleting anyone's history.
-- Restrictive policies deny access even to stale client builds.
create policy pg_battle_only_archive on public.posts as restrictive for all to anon,authenticated using (false) with check (false);
create policy pg_battle_only_archive on public.post_media as restrictive for all to anon,authenticated using (false) with check (false);
create policy pg_battle_only_archive on public.likes as restrictive for all to anon,authenticated using (false) with check (false);
create policy pg_battle_only_archive on public.comments as restrictive for all to anon,authenticated using (false) with check (false);
create policy pg_battle_only_archive on public.saved_posts as restrictive for all to anon,authenticated using (false) with check (false);

revoke execute on function public.photogram_battle_comments_list(uuid,integer),
  public.photogram_battle_comment_add(uuid,text), public.photogram_battle_comment_delete(uuid),
  public.photogram_battle_comment_report(uuid,text),
  photogram_battle_private.comments_list(uuid,integer), photogram_battle_private.comment_add(uuid,text),
  photogram_battle_private.comment_delete(uuid), photogram_battle_private.comment_report(uuid,text)
  from public,anon,authenticated;

-- Old clients cannot send new photo attachments. Existing text conversations,
-- private legacy media reads, account moderation and deletion are preserved.
create policy pg_dp_only_message_insert on public.messages as restrictive for insert to anon,authenticated
with check (media_path is null and media_url is null);

-- Only a person's own immutable WebP DP object can be uploaded in app buckets.
create policy pg_dp_only_upload on storage.objects as restrictive for insert to anon,authenticated
with check (
  bucket_id not in ('media','pg-private-dm') or
  (bucket_id='media' and (select auth.uid()) is not null and
  name ~ ('^allow_profile_photos/' || (select auth.uid())::text || '/[a-f0-9]{64}[.]webp$'))
);
create policy pg_dp_only_no_media_rewrite on storage.objects as restrictive for update to anon,authenticated
using (bucket_id not in ('media','pg-private-dm'))
with check (bucket_id not in ('media','pg-private-dm'));

-- A Battle entry must refer to a real uploaded storage object belonging to
-- the member. This checks object provenance, NOT whether a face is authentic.
create function photogram_battle_private.has_uploaded_dp(p_id uuid,p_url text)
returns boolean language sql stable security definer set search_path='' as $$
 select coalesce(p_url like 'https://negjfiphkawgzoyyrqog.supabase.co/storage/v1/object/public/media/allow_profile_photos/' || p_id::text || '/%',false)
  and exists (
   select 1 from storage.objects o
   where o.bucket_id='media' and o.name ~ ('^allow_profile_photos/' || p_id::text || '/[a-f0-9]{64}[.]webp$')
   and p_url='https://negjfiphkawgzoyyrqog.supabase.co/storage/v1/object/public/media/' || o.name
   and o.metadata->>'mimetype'='image/webp'
  );
$$;
revoke all on function photogram_battle_private.has_uploaded_dp(uuid,text) from public,anon,authenticated;

create function photogram_battle_private.guard_dp_change()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if old.avatar_url is distinct from new.avatar_url and auth.uid() is not null then
   if auth.uid() <> new.id or not photogram_battle_private.has_uploaded_dp(new.id,new.avatar_url) then
     raise exception 'Upload a profile photo from your own device.';
   end if;
 end if;
 return new;
end;
$$;
revoke all on function photogram_battle_private.guard_dp_change() from public,anon,authenticated;
create trigger pg_guard_dp_change before update of avatar_url on public.profiles
for each row execute function photogram_battle_private.guard_dp_change();

create function photogram_battle_private.guard_battle_dp()
returns trigger language plpgsql security definer set search_path='' as $$
declare left_dp text; right_dp text;
begin
 if tg_op='INSERT' or (new.status='active' and old.status is distinct from 'active') then
   if auth.uid() is not null and auth.uid() not in (new.challenger_id,new.opponent_id) then
     raise exception 'Invitation unavailable.';
   end if;
   select avatar_url into left_dp from public.profiles where id=new.challenger_id;
   select avatar_url into right_dp from public.profiles where id=new.opponent_id;
   if not photogram_battle_private.has_uploaded_dp(new.challenger_id,left_dp)
      or not photogram_battle_private.has_uploaded_dp(new.opponent_id,right_dp) then
     raise exception 'Both players must upload a real profile photo before starting a Battle.';
   end if;
 end if;
 return new;
end;
$$;
revoke all on function photogram_battle_private.guard_battle_dp() from public,anon,authenticated;
create trigger pg_guard_battle_dp before insert or update of status on photogram_battle_private.battles
for each row execute function photogram_battle_private.guard_battle_dp();

commit;
