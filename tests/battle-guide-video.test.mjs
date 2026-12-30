import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
const root = new URL('../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
test('Hindi video guide is available from login, home and arena without loading video on those routes', () => {
  const guide = read('app/battle-guide/page.tsx');
  assert.match(guide, /id="video-guide"/);
  assert.match(guide, /<video[^>]*controls playsInline preload="none"/);
  assert.doesNotMatch(guide, /<video[^>]*autoPlay/i);
  assert.match(guide, /poster="\/battle-guide-hi-v1.webp"/);
  assert.match(guide, /<track kind="captions"[^>]*srcLang="hi"/);
  assert.match(guide, /views या likes की गारंटी नहीं/);
  for (const entry of ['components/auth/SignInIntro.tsx','components/feed/MemberHome.tsx','app/battle/page.tsx']) {
    assert.match(read(entry), /href="\/battle-guide#video-guide"/);
    assert.doesNotMatch(read(entry), /battle-guide-hi-v1\.mp4/);
  }
  const video = new URL('public/battle-guide-hi-v1.mp4', root);
  assert.ok(statSync(video).size < 3500000);
  assert.equal(readFileSync(video).subarray(4,8).toString(), 'ftyp');
  assert.match(read('public/battle-guide-hi-v1.vtt'), /^WEBVTT/);
});
