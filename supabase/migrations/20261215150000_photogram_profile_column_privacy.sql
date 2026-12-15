-- Deploy the explicit profile projection/email login before applying this migration.
begin;
revoke select, insert, update on public.profiles from public, anon, authenticated;
revoke select (email), insert (email, is_verified), update (email, is_verified, id, created_at)
  on public.profiles from public, anon, authenticated;
grant select (id, username, full_name, avatar_url, bio, website, is_verified, public_key, created_at, updated_at)
  on public.profiles to anon, authenticated;
grant insert (id, username, full_name, avatar_url, bio, website, updated_at)
  on public.profiles to authenticated;
grant update (username, full_name, avatar_url, bio, website, public_key, updated_at)
  on public.profiles to authenticated;

-- Authentication owns email; public profile creation does not copy it.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare suggested text := lower(coalesce(new.raw_user_meta_data->>'username',''));
begin
  if suggested !~ '^[a-z0-9._]{3,30}$' then
    suggested := 'user_' || substr(replace(new.id::text, '-', ''), 1, 20);
  end if;
  begin
    insert into public.profiles (id, username, full_name, avatar_url)
    values (new.id, suggested,
      left(coalesce(new.raw_user_meta_data->>'full_name','Photogram User'),100),
      coalesce(new.raw_user_meta_data->>'avatar_url','/avatar-default.svg'))
    on conflict (id) do nothing;
  exception when unique_violation then
    insert into public.profiles (id,username,full_name,avatar_url)
    values (new.id,'user_' || substr(replace(new.id::text, '-', ''), 1, 20),'Photogram User','/avatar-default.svg')
    on conflict (id) do nothing;
  end;
  return new;
end;
$$;
revoke all on function public.handle_new_user() from public, anon, authenticated;
commit;
