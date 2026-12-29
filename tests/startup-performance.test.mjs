import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('critical arena opens before background tasks without bypassing Google login',()=>{
  const layout=read('components/layout/AppLayout.tsx'), auth=read('context/AuthContext.tsx'), root=read('app/layout.tsx');
  assert.match(layout,/setTimeout\(\(\) => setBackgroundReady\(true\), 1500\)/);
  assert.match(layout,/backgroundReady \|\| isNotificationsOpen/);
  assert.match(layout,/backgroundReady && pathname === '\/'/);
  assert.match(layout,/if \(!user\) return <GoogleSignIn/);
  assert.match(auth,/window\.location\.pathname\.startsWith\('\/direct'\) \? 0 : 1800/);
  assert.match(root,/rel="preconnect".*NEXT_PUBLIC_SUPABASE_URL/);
});

test('battle history waits for viewport or user action; immediate live polling remains',()=>{
  const battle=read('app/battle/page.tsx');
  assert.match(battle,/if \(!leaderboardStarted\) return;\s*const requests = leaderboardRequest/);
  assert.match(battle,/window\.location\.hash === '#battle-leaderboard'/);
  assert.match(battle,/observer\.observe\(leaderboardSection\.current\)/);
  assert.match(battle,/onClick=\{\(\)=>setLeaderboardStarted\(true\)\}/);
  assert.match(battle,/void refresh\(\);/);
  assert.match(battle,/rootMargin:'120px'/);
  assert.match(battle,/loading=\{priority \? "eager" : "lazy"\}/);
  assert.match(read('components/battle/FairBattleVoting.tsx'),/loading=\{priority \? "eager" : "lazy"\}/);
});

test('follow-list reads only on profile routes, live feed distinguishes loading and errors',()=>{
  const follows=read('context/PostsContext.tsx'), feed=read('components/feed/LiveBattlesFeed.tsx');
  assert.match(follows,/path === '\/profile' \|\| path\.startsWith\('\/profile\/'\)/);
  assert.match(follows,/!viewerId \|\| isLoading \|\| !needsFollowing/);
  assert.match(feed,/if \(!loaded\) return/);
  assert.match(feed,/Could not load live Battles\. Retrying shortly/);
});
