# Friend Battles

A signed-in member can invite a mutual follow from the feed's Friend Battles link,
desktop navigation or a profile. The recipient accepts or declines in the hub.
Pending invitations are visible to the two participants only. Accepted matches
show both current profile photos, without copying either image. Shared mutual
friends can see an accepted match and vote once during the 24-hour window.
Participants cannot vote; an absent or broken avatar uses the stock avatar.
Block relationships are checked in both directions.

## Release order

1. Test the migration on a project with the existing profile, follow and block
   schema. Verify that only the five intended authenticated RPCs are exposed.
2. Build a preview with `NEXT_PUBLIC_FRIEND_BATTLES=true` and a non-production
   Supabase URL. Use two test participants, a shared mutual friend and an
   unrelated account to check invite, accept, voting and visibility.
3. Apply the migration before setting that variable on production. The
   feature flag is opt-in at build time. Redeploy with it unset to turn off
   the entry points and page without deleting the battles table or votes.

## Local QA

Run the SQL test with PGlite available and `PHOTOGRAM_QA_DEPS` pointing to
the isolated project package.json if it is installed outside the app.
For interactive QA, run a local app instance with
`NEXT_PUBLIC_FRIEND_BATTLES=true`,
`NEXT_PUBLIC_SUPABASE_URL=https://battle-fixture.invalid` and
`NEXT_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_localtest`. Then run:

```sh
PHOTOGRAM_DB_FIXTURE_MODULE=/path/to/fixture-project/package.json \
CHROME_BIN=/path/to/chromium node tests/qa-friend-battles-ui.mjs
```

The browser test intercepts fixture HTTP calls and runs the actual migration
and RPC logic on an isolated PGlite database. It does not use live accounts.

The Battles hub embeds the same World Chat component and room as /world.
Pending invites also appear in the recipient's in-app notification bell;
no browser push or external notifications are sent. Only the sender can
withdraw an unaccepted invitation. Match links require login and do not
grant access; the same participant/shared-friend checks apply on every read.
Apply the later battle_inbox migration before deploying these UI changes.

Older matches use keyset pagination ordered by match creation time and ID.
The browser loads 25 matches per page; “Load more battles” has no total cap.
The server checks authentication, block status and audience on each page.
When the tab comes back into view or the member requests Refresh, the hub
starts from recent results again instead of keeping stale access to old pages.
Apply the Battle pagination migration before deploying the new hub.
