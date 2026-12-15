import test from 'node:test';
import assert from 'node:assert/strict';
import { safeAuthReturnPath } from '../lib/authReturnPath.ts';

test('preserves safe local page destinations', () => {
  for (const path of ['/explore', '/profile/rohit', '/kota-photo?from=invite#join', '/announcements', '/direct/inbox?name=Hi%20there']) {
    assert.equal(safeAuthReturnPath(path), path);
  }
});

test('falls back to home for invalid or non-page destinations', () => {
  for (const path of [undefined, '', 'https://example.com/', '//example.com/', '/\\example.com/', '/%2Fexample.com', '/%5Cexample.com', '/bad%ZZ', '/foo/../login', '/api/example', '/_next/static', '/%0Dpath', '/login?next=/explore']) {
    assert.equal(safeAuthReturnPath(path), '/', String(path));
  }
});
