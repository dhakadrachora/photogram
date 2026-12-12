# Photogram UGC rollout (staging first)

This patch implements authenticated post and profile reports, a private moderator queue, post hiding and two-way user blocks. A moderator's hide removes a post and its media rows from signed-in and signed-out app reads. It does not erase the storage object or an already shared CDN URL; permanent removal and takedown requests require an authorized storage/backend workflow. Blocking affects signed-in account interactions, not the public web viewed while signed out.

## Apply safely

1. Compare the target's tables, grants, role names and existing RLS policies with the checked-in schema. Check that production-specific endpoints and views respect the visibility rules. Take a backup and apply the migration to a staging project first. Leave production unchanged until it passes.
2. Provision the minimum set of moderators in the private `photogram_safety.moderators` allowlist, using the actual verified Auth UUIDs. Do not expose this schema in the API or derive privileges from a client-controlled field.
3. Test with two disposable member accounts and a moderator in a staging app. Confirm reports persist, the ordinary user cannot open the queue, the moderator can see and hide an offending post, and members cannot use follows or DMs to contact each other after blocking. Check home, Explore, profile links, saved posts, comments, stories and World Chat; verify both refresh and existing sessions. Test full photo upload quotas against the actual storage provider and independently test production OAuth and notification delivery.
4. Confirm there is a real ongoing review process and a safe way to contact the moderation team, including child safety reporting. Add policy acceptance before users submit content, reporting for remaining UGC surfaces, and functional account deletion before store submission. Keep ads off uploaded content pending verified moderation and a safe ad placement decision. Automated image/copyright screening is not included.
5. Promote after real-device and staging acceptance. No production player data should be used in development fixtures. Do not claim a hidden item is permanently deleted or a store review is approved until separately verified.

See [Google Play UGC policy](https://support.google.com/googleplay/android-developer/answer/9876937) and [AdMob app readiness](https://support.google.com/admob/answer/10564477).
