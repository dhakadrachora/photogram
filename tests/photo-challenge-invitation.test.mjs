import assert from 'node:assert/strict';
import test from 'node:test';
import { challengeInvitation, themes } from '../app/photo-challenge-ideas/themes.ts';
test('8 distinct portrait challenge themes with fixed 24-hour duration', () => {
  assert.equal(new Set(themes.map(theme => theme.name)).size, 8);
  for (const [i, theme] of themes.entries()) {
      const message = challengeInvitation(i);
      assert.ok(message.includes('Theme: ' + theme.name));
      assert.ok(message.includes(theme.prompt));
      assert.ok(message.includes(theme.criterion));
      assert.ok(message.includes('Round: 24 hours after'));
      assert.ok(message.endsWith('https://photogramweb.online/battle'));
      const share = new URL('https://wa.me/?text=' + encodeURIComponent(message));
      assert.equal(share.searchParams.get('text'),message);
  }
});
