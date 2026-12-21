begin;
set local lock_timeout = '5s';
-- Block concurrent post writes briefly while taking the initial count.
lock table public.posts in share row exclusive mode;
create schema if not exists photogram_post_private;
revoke all on schema photogram_post_private from public, anon, authenticated;

create table photogram_post_private.post_slots (
  user_id uuid primary key,
  post_count bigint not null check (post_count >= 0)
);
alter table photogram_post_private.post_slots enable row level security;
revoke all on table photogram_post_private.post_slots from public, anon, authenticated;
insert into photogram_post_private.post_slots (user_id, post_count)
select user_id, count(*) from public.posts where user_id is not null group by user_id;

create function photogram_post_private.sync_post_slot()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.user_id is not distinct from old.user_id then
    return null;
  end if;

  if tg_op = 'INSERT' or tg_op = 'UPDATE' then
    if new.user_id is not null then
      insert into photogram_post_private.post_slots (user_id, post_count)
      values (new.user_id, 1)
      on conflict (user_id) do nothing;
      if not found then
        raise exception 'PHOTO_POST_LIMIT_REACHED' using errcode = '23514';
      end if;
    end if;
  end if;

  if tg_op = 'DELETE' or tg_op = 'UPDATE' then
    if old.user_id is not null then
      update photogram_post_private.post_slots
      set post_count = post_count - 1 where user_id = old.user_id;
      delete from photogram_post_private.post_slots
      where user_id = old.user_id and post_count = 0;
    end if;
  end if;
  return null;
end;
$$;
revoke all on function photogram_post_private.sync_post_slot() from public, anon, authenticated;
create trigger photogram_one_active_post
after insert or delete or update of user_id on public.posts
for each row execute function photogram_post_private.sync_post_slot();
commit;
