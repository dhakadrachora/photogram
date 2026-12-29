import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { indexableInformationPaths, isPublicInformationPath, isOptInSharePath } from '../lib/publicRoutes.ts';
const read = p => readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('crawler information is accessible without opening member pages', () => {
  for (const path of indexableInformationPaths) assert.equal(isPublicInformationPath(path), path !== '/');
  assert.equal(isPublicInformationPath('/report'), true);
  for (const path of ['/battle','/profile','/profile/user','/direct','/settings','/login','/about/x','/api/x','/']) {
    assert.equal(isPublicInformationPath(path),false);
    assert.equal(isOptInSharePath(path),false);
    if (path!=='/') assert.ok(!indexableInformationPaths.includes(path));
  }
  assert.equal(isOptInSharePath('/public/result/example'),true);
  assert.equal(isOptInSharePath('/public/creator/example'),true);
  assert.equal(isOptInSharePath('/public/result/example/private'),false);
  assert.match(read('app/sitemap.ts'),/indexableInformationPaths\.map/);
  assert.match(read('app/battle/layout.tsx'),/index: false/);
  assert.match(read('app/providers.tsx'),/isPublicInformationPath\(path\)/);
});
test('metadata, login and guide accurately describe the same current product', () => {
  assert.match(read('components/auth/SignInIntro.tsx'),/<h1.*Photogram<\/h1>/);
  assert.match(read('components/auth/GoogleSignIn.tsx'),/<SignInIntro/);
  assert.match(read('app/layout.tsx'),/<SiteIdentitySchema/);
  assert.match(read('app/battle-guide/page.tsx'),/<PublicFaq items=\{questions\}/);
  assert.match(read('app/battle-guide/page.tsx'),/exactly 24 hours/);
  assert.match(read('app/battle-guide/page.tsx'),/battlePrizes\.map/);
  const ai = read('public/llms.txt');
  assert.match(ai,/exactly 24 hours/);
  assert.match(ai,/There is no post feed/);
  assert.match(ai,/\/battle-guide/);
  assert.doesNotMatch(ai,/\/instagram-alternative|\/kota-photo/);
});
