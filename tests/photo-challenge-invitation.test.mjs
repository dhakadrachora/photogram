import assert from 'node:assert/strict';
import test from 'node:test';
import { challengeInvitation, themes } from '../app/photo-challenge-ideas/themes.ts';
test('8 distinct portrait challenge themes with all three supported durations', () => {
  assert.equal(new Set(themes.map(theme => theme.name)).size, 8);
  for (const [i, theme] of themes.entries()) {
    for (const duration of ['1','6','24']) {
      const message = challengeInvitation(i,duration);
      assert.ok(message.includes('Theme: ' + theme.name));
      assert.ok(message.includes(theme.prompt));
      assert.ok(message.includes(theme.criterion));
      assert.ok(message.includes('Round: ' + duration + (duration === '1' ? ' hour after' : ' hours after')));
      assert.ok(message.endsWith('https://photogramweb.online/battle'));
      const share = new URL('https://wa.me/?text=' + encodeURIComponent(message));
      assert.equal(share.searchParams.get('text'),message);
    }
  }
});
