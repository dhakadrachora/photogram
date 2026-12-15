-- Already executed and verified on the Photogram production project on 2026-12-15.
-- Keep the same protection when building a separate environment from this repository.
begin;
revoke insert, update on public.profiles from public, anon, authenticated;
revoke insert (is_verified), update (is_verified) on public.profiles from public, anon, authenticated;
grant insert (id,username,full_name,avatar_url,bio,website,public_key,created_at,updated_at,email),
      update (id,username,full_name,avatar_url,bio,website,public_key,created_at,updated_at,email)
      on public.profiles to anon, authenticated;
commit;
