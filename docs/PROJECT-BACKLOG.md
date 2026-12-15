# Photogram backlog — 15 December 2026
Deferred at the owner's request. Do not treat unchecked items as complete.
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
