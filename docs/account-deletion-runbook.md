# Photogram account deletion request

The public web entry point is `/delete-account`. Settings and the Privacy Policy link to the same page. The member must authenticate again if the current server-registered Supabase session started more than ten minutes ago, type the exact confirmation phrase and submit. One verified account maps to one pending request and one receipt even on retry. The table is outside the exposed API schema. **Receiving a request is not deleting an account.**

## Production release gate

1. Assign a real authorized operator, a backup operator and an approved private support channel. Decide and document the actual handling and audit retention periods. The queue itself does not email or notify operators. Establish a recurring owner review before promoting the entry point.
2. Apply the reviewed migration to an isolated Supabase test project first. Using two disposable users, test the real web route in signed-out, distinct-account, old/refreshed session and recent-session states. Verify one visible receipt, no account deletion, and no direct table read/write by an ordinary client. Verify the live Auth schema's `auth.sessions` has `id`, `user_id`, `created_at` and `not_after`.
3. Confirm the actual use of public media, chat attachments, profile images, upload providers, active sessions, backups and content/report retention. A deletion plan must identify which records/content an operator may lawfully remove and which must be retained, not promise immediate erasure or imply copies held by other people can be deleted.
4. The production migration defaults to refusing submissions. Leave `PHOTOGRAM_ACCOUNT_DELETION_ENABLED` unset until the queue is staffed and the release gate is met. Enabling the UI requires setting that server-side environment variable to `true` and enabling the database gate with `update photogram_account_private.deletion_queue_config set accepting_requests = true where singleton;` in the verified project. Reverse both to close intake. Existing registered members can still read a queued receipt from the page while intake is disabled. Seeing a published information page or privacy-policy link does not mean requests are being accepted.
5. Test the actual processing and deletion verification procedures on controlled accounts and content in staging. The owner must explicitly authorize production operations and verify the exact target; this feature patch does not authorize an operator to delete any existing real account on the user's behalf. No service-role secrets belong in the browser.

## What a staging operator must prove before opening intake

- Verify the deployed foreign-key behavior, not just the repository schema. The repository has cascading Auth → profile → photos, comments, follows, Direct Messages and other records. Audit reports can also cascade from reporter or accused-profile IDs; check approved retention and lawful exceptions *before* triggering any cascade. Inventory provider objects and references first, because the cascade can remove the information needed to locate the object.
- Inventory the project’s `media` bucket (account-prefixed post/avatar uploads, legacy and attachment paths) and any enabled historic or current Cloudinary assets. Confirm the exact owner and check for any authorized shared references before deleting bytes. For Supabase Storage, an account can own objects that prevent Auth deletion until appropriately resolved; run provider removal only with scoped operator authorization. Supabase also notes that already-issued access JWTs stay valid until expiry: verify the actual access/revocation behavior using two staged client sessions, not just a failed new login. [Supabase Auth user management](https://supabase.com/docs/guides/auth/managing-user-data).
- Check optional push subscriptions, battle/World Chat and reports against the deployed database, and document backups, hosted object versions and cached copies. Confirm a tested access-stop method, provider-side object removal, and post-processing verification before claiming completion. A missing row in the photo feed is not evidence that a public URL stopped working.
- Agree the intake fallback for users unable to sign in, a private reference-only operational channel, handling/audit retention and the recurring queue monitor. Do not expose raw request details or ask requesters to email passwords or identity documents. Sign-off requires a named authorized primary and backup plus one fully reconciled disposable staging case; the repository does not contain a deletion worker or a staffed queue.

## Triage

Use an authorized privileged database session limited to Photogram. Do not expose this listing publicly or export unrelated accounts. For example, review the oldest pending receipts:

```sql
select id, user_id, requested_at, status
from photogram_account_private.deletion_requests
where status in ('pending', 'processing')
order by requested_at
limit 25;
```

When taking a case, bind it to the receipt and account returned by the private queue. Never accept a different user ID from a message or rely solely on a profile name. Confirm the exact deletion scope and approved retention obligations. Triage state may be changed to `processing` by the operator when review actually starts. Avoid a second operator processing the same case.

Before any actual deletion, reconcile foreign-key dependencies against the deployed schema, inventory media/storage objects with verified ownership (including shared/conversation media), preserve lawful/required records, revoke active sessions where permitted, and plan separately for each configured media provider or CDN. Use supported Supabase Auth and Storage APIs, not direct storage table deletes. Required exceptions or partial results must be recorded and communicated somewhere private. Confirm that the account can no longer sign in and that the data scheduled for deletion no longer appears through the app or through its originating storage/provider paths. Remove or de-identify completed receipt records after the approved audit retention period. If account deletion completes, the Auth foreign key automatically clears the request's user reference; the privileged operator can still update completion using the receipt ID. Do not mark a case complete while scope or processing is unverified.

## No production deletion was tested by this change

The bundled PGlite test simulates the Auth-side session table/claims in an isolated local database. It validates the request security and persistence logic, not Supabase production roles/configuration, operator processing, cloud erasure, legal compliance or store approval.

## Rolled-back integration rehearsal

Run `PHOTOGRAM_QA_DEPS=/path/to/pglite/package.json node tests/qa-deletion-lifecycle.mjs`
from the repo. It loads the production-version repository schema, moderation,
private chat photos, Battle and one-post migrations into a fresh disposable
Postgres fixture. It verifies that intake starts no deletion; models a local
Auth row removal inside a rolled-back transaction; and verifies that another
profile and post survive. It also demonstrates two launch blockers:
reports filed by the account and reports filed by others about its post
both cascade, and removing a message row does not remove its private
attachment object. A live operator must resolve report retention and remove
approved provider objects before Auth removal. This test is not hosted Auth,
actual object-byte deletion, email delivery, or a production sign-off.
