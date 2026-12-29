import assert from 'node:assert/strict';
import { test } from 'node:test';
import { normalizeInstagramReel } from '../lib/instagramReel.ts';
test('direct Reel URL normalization strips tracking', () => {
  const canonical='https://www.instagram.com/reel/ABCde_123/';
  assert.equal(normalizeInstagramReel('https://instagram.com/reel/ABCde_123?igsh=abc'),canonical);
  assert.equal(normalizeInstagramReel(canonical),canonical);
  assert.equal(normalizeInstagramReel(canonical+'#foo'),canonical);
});
test('invalid and adversarial Reel URLs are rejected', () => {
  for (const invalid of [null,undefined,'https://instagram.com.evil.test/reel/abcde/','https://instagram.com@evil.test/reel/abcde/','http://instagram.com/reel/abcde/','https://instagram.com/p/abcde/','https://instagram.com/reel/ab/','https://instagram.com/reel/abcde/evil','javascript:alert(1)','https://instagram.com:443/reel/abcde/','https://instagram.com/reel/abcde/?x='+ 'a'.repeat(2048), 'https://instagram.com/reel/abcde/?a b']) assert.equal(normalizeInstagramReel(invalid),null);
});
