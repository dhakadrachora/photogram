import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('route fallback and connection-aware warmup keep navigation responsive without loading user data',()=>{
 const warm=read('hooks/useRouteWarmup.ts');
 assert.match(warm,/navigator\.onLine && !document\.hidden && !connection\?\.saveData/);
 assert.match(warm,/slow-2g/);
 assert.match(warm,/router\.prefetch\(next\)/);
 assert.match(warm,/requestIdleCallback/);
 assert.match(read('components/layout/AppLayout.tsx'),/useRouteWarmup\(viewerId, !isLoading && !isAuthPage && !sessionError\)/);
 assert.match(read('app/loading.tsx'),/role="status".*aria-busy="true"/);
 assert.match(read('components/layout/SidebarItem.tsx'),/useLinkStatus/);
});
test('profile dialogs load only when opened, first avatar has priority',()=>{
 const profile=read('app/profile/page.tsx');
 assert.match(profile,/const EditProfileModal = dynamic\(/);
 assert.match(profile,/\{isQrModalOpen && <ProfileQrModal/);
 assert.match(profile,/\{peopleMode && <FollowingListModal/);
 assert.match(profile,/height=\{84\} priority/);
});
test('people, inbox and world chat distinguish loading/errors and retain retry paths',()=>{
 const explore=read('app/explore/page.tsx'), inbox=read('app/direct/page.tsx');
 assert.match(explore,/suggestionStatus==='error'/);
 assert.match(explore,/retrySuggestions/);
 assert.match(explore,/prefetch=\{false\}/);
 assert.match(inbox,/inboxEmpty && inboxStatus !== 'ready'/);
 assert.match(inbox,/partnerRequest = supabase/);
 assert.match(inbox,/await partnerRequest/);
 assert.match(inbox,/retryInbox/);
 assert.match(read('components/world/WorldChat.tsx'),/abortSignal\(controller.signal\)/);
});

test('on-demand modal imports cannot hide the authenticated app shell',()=>{
 const layout=read('components/layout/AppLayout.tsx');
 assert.match(layout,/Suspense fallback=\{isSearchOpen \? <PanelLoading/);
 assert.match(layout,/Suspense fallback=\{isNotificationsOpen \? <PanelLoading/);
 assert.match(layout,/AnnouncementAlerts.*loading: \(\) => null/);
});
