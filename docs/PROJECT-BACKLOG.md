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

## Free Profile Complete badge
- [x] Five-step progress card (including 100 distinct followers) and fail-closed claim UI; separate from identity verification.
- [ ] Review and test docs/profile-completion-badge-draft.sql in a development database, generate a migration with Supabase CLI, verify RLS/grants, apply with authorized project access and test own claim, incomplete/other-user claim denial, 99 vs 100 followers, self-follow exclusion, badge visibility after falling below 100, duplicate claim, and hiding after profile edit. Until then, no badge is granted or shown from the new table. Existing verified badges unchanged.

## Android profile restoration incident
- [x] Replace AbortSignal.timeout with compatible bounded AbortController requests; retry transient profile reads; recover same-account insert races and username conflicts without overwriting an existing profile; provide local sign-out on the recovery screen.
- [ ] Verify affected device and actual authenticated Supabase profile reads/permissions. Project connector is not authorized; do not assert the root cause is confirmed or loosen RLS to bypass the error.
