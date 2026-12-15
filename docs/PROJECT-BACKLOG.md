# Photogram backlog — 15 December 2026
Active implementation and verification checklist. Do not treat unchecked items as complete.
- [x] Terms and privacy agreement UI on login/sign-up; policy pages and password UI improvements deployed.
- [ ] Verify Google OAuth end-to-end.
- [ ] Audit live Supabase RLS, public profile columns, roles and storage access; restrict verified badge writes and private data.
- [ ] Implement real abuse reports, blocking, spam prevention, content moderation and account deletion.
- [ ] Verify email verification, password policy enforcement, consider 2FA.
- [ ] Real mobile tests: login, refresh, upload, followers, messaging, notifications, performance, app updates.
- [ ] AlternativeTo review status, Product Hunt launch, search ranking, AdMob approval, real user acquisition.
- [ ] Background push: opt-in subscriptions and secure server-side delivery, owner-only publishing authorization, uninstall/revocation cleanup and Android/iOS closed-app testing. Current foreground alerts are NOT background push.

## Publish an official announcement
Owner or authorized repository maintainer edits data/announcements.json, adds a unique id, title, body, and ISO publishedAt, then deploys main to production. Only public information. No passwords or personal data. Members cannot write to the read-only API. New notices appear in-app after next open/foreground poll. Device notification requires user permission and supported service worker. Closed-app delivery is not implemented.

## Community growth
- [x] First-post actions, photo challenge shortcut with hashtag, popular feed based on recent loaded engagement, notification permission controls.
- [ ] Verify real-device flows and measure first-post rate and returning active members; no fabricated numbers.
- [ ] Implement safe backend push delivery and report/block before broad promotion.

## Latest work
- [x] Explore: recent real hashtags including Hindi, active creators from loaded posts, exact hashtag links, same-route search updates.
- [x] Profile grid filters by immutable owner ID and handles clipboard errors. Existing QR and share controls retained.
- [ ] Verify on a signed-in Android device. Counts refer only to loaded posts, not global analytics.
- [ ] Verify external listing and monetization account access separately.

- [x] Daily photo challenge: daily rotating bilingual prompts at India midnight, date-specific hashtags, compose shortcut, share links and public landing page. Production and signed-in test still required for this commit.

## Background Push release candidate
Opt-in background browser alerts are implemented behind unconfigured server settings; the open-app notices continue without these settings. A signed-in member can enable, disable, and request a test for their device. The owner can broadcast the latest published public notice only after checking an explicit confirmation. Send is capped at 100 subscriptions and claimed once per announcement to avoid duplicate dispatch; partial delivery is reported, not automatically retried.

Before deploying/enabling: apply the Web Push migration on an authorized staging Supabase project; generate dedicated VAPID credentials and configure the server-only variables in `.env.example`; set the allowlist to the owner's verified account UUID. Do not set these variables in an untrusted preview or log subscription credentials. Test approval/revocation and closed-app delivery on a consenting Android device (and separately on an iOS installed web app if supported). Test non-owner denial and verify RLS in staging. Do not broadcast test data to real subscribers. Use npm with the `package-lock.json` when building this checkout. Confirm Google OAuth separately in Supabase and do not claim it is live before an end-to-end test.

## Report, block and public-profile privacy release candidate
The draft adds real report intake for posts/profiles, a member’s private block list, and signed-in database rules to hide blocked profiles and posts and prevent new direct conversations/follows between the pair. The existing owner must review reports from a trusted backend; this does not auto-remove content or privatize public posts. The production World Chat schema was checked read-only; the draft now includes signed-in World Chat visibility filtering. It still needs a signed-in realtime test. The privacy change restricts public profile columns and badge writes; password sign-in uses registered email without exposing the email through a username lookup. Usernames and old verified badges are retained.

Release order: verify the exact live schema and column privileges under the project owner first. Deploy/test the email-login and explicit-profile-projection frontend before enforcing profile-column restrictions, then apply reviewed migrations in staging and repeat the tests against production-shaped fixtures before promotion. Do not assume Google Sign-In, account deletion, visibility controls or report moderation are live from this draft.

Reproduce the isolated SQL checks:
```sh
npm install --prefix /tmp/photogram-qa @electric-sql/pglite
export PHOTOGRAM_QA_DEPS=/tmp/photogram-qa/package.json
node tests/qa-sql-moderation.mjs supabase/migrations/20261215143000_photogram_moderation.sql
node tests/qa-sql-profile-privacy.mjs supabase/migrations/20261215150000_photogram_profile_column_privacy.sql
```
