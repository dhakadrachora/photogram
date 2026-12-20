-- Coordinate rollout with the new client. Existing third-party public URLs are
-- not revoked by this migration; see docs/private-dm-attachment-cutover.md.
begin;

alter table public.messages add column if not exists media_path text;
create index if not exists pg_messages_media_path_idx
  on public.messages (media_path) where media_path is not null;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('pg-private-dm', 'pg-private-dm', false, 2097152, array['image/webp'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- The old receiver UPDATE policy was broader than its read-receipt intent.
-- Updating a participant or path must not grant access to a different object.
create or replace function public.pg_guard_dm_attachment()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if TG_OP = 'UPDATE' then
    if current_user in ('anon','authenticated') and
      (new.sender_id, new.receiver_id, new.media_path, new.media_url) is distinct from
      (old.sender_id, old.receiver_id, old.media_path, old.media_url) then
      raise exception 'Message participants and attachments cannot be changed' using errcode = '42501';
    end if;
  elsif new.media_url is not null then
    raise exception 'Public direct-message attachments are no longer accepted' using errcode = '42501';
  end if;

  if new.media_path is not null and (
    new.sender_id = new.receiver_id or
    new.media_path not like new.sender_id::text || '/' || new.receiver_id::text || '/%' or
    new.media_path !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}[.]webp$'
  ) then
    raise exception 'Private attachment is not scoped to this conversation' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists pg_guard_dm_attachment on public.messages;
create trigger pg_guard_dm_attachment before insert or update of sender_id, receiver_id, media_url, media_path
  on public.messages for each row execute function public.pg_guard_dm_attachment();

-- Restrictive policies also constrain older wildcard permissive policies.
-- The messages SELECT policies continue to enforce existing blocking rules.
create policy pg_dm_attachment_read_guard on storage.objects as restrictive for select to anon, authenticated using (
  bucket_id <> 'pg-private-dm' or (
    storage.allow_only_operation('storage.object.get_authenticated') and exists (
    select 1 from public.messages m where m.media_path = storage.objects.name
      and ((select auth.uid()) = m.sender_id or (select auth.uid()) = m.receiver_id)
    )
  )
);
create policy pg_dm_attachment_read on storage.objects for select to authenticated using (bucket_id = 'pg-private-dm');

create policy pg_dm_attachment_insert_guard on storage.objects as restrictive for insert to anon, authenticated with check (
  bucket_id <> 'pg-private-dm' or (
    (select auth.uid()) is not null
    and split_part(name, '/', 1) = (select auth.uid())::text
    and split_part(name, '/', 2) <> (select auth.uid())::text
    and name ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}[.]webp$'
  )
);
create policy pg_dm_attachment_insert on storage.objects for insert to authenticated with check (bucket_id = 'pg-private-dm');
create policy pg_dm_attachment_no_update on storage.objects as restrictive for update to anon, authenticated
  using (bucket_id <> 'pg-private-dm') with check (bucket_id <> 'pg-private-dm');
create policy pg_dm_attachment_no_delete on storage.objects as restrictive for delete to anon, authenticated
  using (bucket_id <> 'pg-private-dm');

commit;
