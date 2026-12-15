import { test } from 'node:test';
import assert from 'node:assert/strict';
import { demoProfiles } from '../app/demo/data.ts';

test('the demo uses 100 distinct demo-only handles with an even split', () => {
  assert.equal(demoProfiles.length, 100);
  assert.equal(demoProfiles.filter(p => p.group === 'men').length, 50);
  assert.equal(demoProfiles.filter(p => p.group === 'women').length, 50);
  assert.equal(new Set(demoProfiles.map(p => p.handle)).size, 100);
  assert(demoProfiles.every(p => /^demo_\d{3}$/.test(p.handle)));
});

test('all sample relationships reference existing fictional IDs, with no self-links', () => {
  const ids = new Set(demoProfiles.map(p => p.id));
  const verify = (id, references) => {
    assert.equal(new Set(references).size, references.length);
    for (const other of references) assert(ids.has(other) && other !== id);
  };
  const posts = demoProfiles.flatMap(p => p.posts);
  assert.equal(posts.length, 200);
  assert.equal(new Set(posts.map(p => p.id)).size, 200);
  for (const profile of demoProfiles) {
    assert.equal(profile.follows.length, 3);
    verify(profile.id, profile.follows);
    for (const post of profile.posts) {
      assert(post.likesFrom.length >= 4);
      assert.equal(post.comments.length, 2);
      verify(profile.id, post.likesFrom);
      verify(profile.id, post.comments.map(c => c.who));
    }
  }
});
