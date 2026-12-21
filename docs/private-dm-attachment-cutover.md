# Private direct-message attachment rollout

New direct-message photos use the private `pg-private-dm` bucket, with random object names under the sender and recipient IDs. A signed-in participant downloads bytes under their own session. The app uses a browser-local blob, not a public URL or signed bearer link. Public post/avatar storage is unchanged. Photos are access-controlled, **not end-to-end encrypted**.

## Launch and verification

1. On the assigned Supabase project, check `to_regprocedure('storage.allow_only_operation(text)')` and verify that the direct-message RLS policies include both participant visibility and blocking. Do not use an unrestricted replacement if the Storage helper is absent. Inventory legacy rows with counts only (below). Smoke-test the migration and app together with disposable accounts in a non-production project.
2. Apply **only** the reviewed `20261220171500_photogram_private_dm_attachments.sql` transaction, if not already applied. Its version sorts before several already shipped migrations: don't use a blanket migration push or history repair to force it through. Confirm the private bucket flag, 2 MiB limits, WebP restriction, the new nullable `messages.media_path` column and all six named Storage policies. Do not loosen existing policies or touch the public `media` bucket.
3. Deploy the matching app immediately after the migration. Old cached app tabs can send text but cannot send a photo with a legacy public URL; refresh the app. New code requires the new column, so do not promote the app first. If SQL or storage preflight fails, stop the rollout. If the new app fails smoke tests, roll back application traffic only as necessary; **keep the private bucket private and leave the guard in place**. A rollback to an older app build can display old links again; avoid using that as a long-term rollback.
4. On the deployed build, use a disposable photo and two consenting accounts. Send a plain text and a small WebP from one account; reload both views and confirm the photo and the read receipt. Confirm access is rejected for an unrelated signed-in account, signed out, and blocked participants. Verify the public endpoint and signed-link creation are denied, disabling a browser session ends new downloads, and the blob is not reusable by another browser. Verify public posts/avatars still work and old photo rows show a placeholder without requesting the old URL. Use separate sessions; never print tokens or capture private conversations. Verify the installed app after refreshing its cached version.
5. Update product disclosure together with launch: distinguish new private storage from older links that may remain accessible. Never claim old asset revocation or end-to-end encryption for photos. Object paths and moderation access are still operational data; participant-only product access does not prevent authorized service operators from accessing storage.

## Legacy inventory and cleanup

Hiding an older attachment in the app **does not revoke** source/CDN links already issued, shared, or saved. Neither this migration nor an app rollback deletes any existing file. As an authorized operator, inventory only aggregate counts before deciding whether any cleanup is necessary:

```sql
select
  count(*) filter (where media_url is not null and btrim(media_url) <> '') as legacy_rows,
  count(*) filter (where media_url ~ '^https://res[.]cloudinary[.]com/') as cloudinary_rows,
  count(*) filter (where media_url ~ '^https://[a-z0-9-]+[.]supabase[.]co/storage/v1/(object|render/image)/public/') as supabase_public_rows,
  count(*) filter (where media_url ~* '^data:') as inline_data_rows
from public.messages;
```

Counts are not distinct objects and do not prove the provider owns every URL. Do not paste URLs or photo data into issue/CI logs or public notes. For nonzero hosted sources:

1. **Resolve the exact provider asset** inside the authorized provider account using metadata/identifier lookups. Cloudinary uploads can share the `photogram_uploads` folder across posts and chats; stripping transformations or matching a filename is not evidence of exclusive use. Supabase may have legacy `media/allow_chat_images` objects; confirm exact bucket and path. Do not fetch unverified URLs or interpret inline data as a remote object.
2. Cross-check exact provider identity against all active public post/carousel/avatar/story/chat references, derived variants, and shared assets. Escalate ambiguity to the owner; never delete shared or unverified objects. Keep any mapping in an access-restricted audit record; don't include private URLs in tickets.
3. If preserving a historical photo is approved, copy only confirmed DM-only assets through provider APIs, validate accepted format/size, use a unique per-message private path, test participant/outsider access after linking the verified database row, and leave the original until the authorized cutover checks pass. Inline data needs a separate, explicitly approved archival/removal policy.
4. After explicit deletion authorization, remove only confirmed DM-only legacy sources via the provider's authenticated Storage/asset API. For Cloudinary request invalidation for relevant known delivery variants ([provider guidance](https://cloudinary.com/documentation/invalidate_cached_media_assets_on_the_cdn)). For Supabase use the Storage remove API, not SQL against `storage.objects`, and account for [CDN/browser caching](https://supabase.com/docs/guides/storage/cdn/smart-cdn). Verify deleted originals and known variants from fresh anonymous requests, without opening private content in shared tooling. Never claim that prior downloads, forwarded copies, independent caches, or all edge variants were erased.

Failed sends can leave an unlinked private object. Use an authorized Storage API cleanup after a grace period and recheck the current message reference before removing it. Coordinate with account deletion: hosted Storage objects owned by a user can prevent deletion of their auth account, so handle the recipient-copy and retention policy first. Do not bulk-remove objects by prefix alone.

## Local QA

Run the SQL fixture against the exact migration with `PHOTOGRAM_QA_DEPS` pointing at a module-resolution path for PGlite. Run the browser fixture only against a local Next.js app built with `NEXT_PUBLIC_SUPABASE_URL=https://dm-fixture.invalid` and a dummy publishable key. It intercepts auth, upload, messages and download at that dedicated origin; no production credentials or photo data are needed. These fixtures test application behavior and SQL policies in isolation, not a hosted Storage service or CDN invalidation.
