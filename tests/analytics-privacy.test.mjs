import test from 'node:test';
import assert from 'node:assert/strict';
import { anonymizePageview } from '../lib/analyticsPrivacy.ts';
const origin = 'https://photogramweb.online';
for (const [input, expected] of [
  ['/','/'], ['/battle-guide?ref=private#faq','/battle-guide'], ['/photo-challenge-ideas?theme=private#start','/photo-challenge-ideas'], ['/battle?match=private-id#rules','/battle'],
  ['/profile/user-123?ref=private','/profile'], ['/settings/rewards','/settings'],
  ['/public/creator/'+'1'.repeat(32)+'?ref=private','/public/creator'], ['/public/result/'+'2'.repeat(32)+'#private','/public/result'], ['/public/creator/invalid',null],
  ['/direct?thread=private','/direct'], ['/login?next=%2Fdirect','/login'],
  ['/accounts/password/reset?token=secret',null], ['/auth/callback?code=secret',null],
  ['/not-a-known-route',null],
]) test(`Sanitize ${input}`,()=>assert.deepEqual(anonymizePageview({type:'pageview',url:origin+input}),expected===null?null:{type:'pageview',url:origin+expected}));
test('Reject non-production URLs and custom events',()=>{
  assert.equal(anonymizePageview({type:'pageview',url:'https://preview.vercel.app/'}),null);
  assert.equal(anonymizePageview({type:'event',url:origin+'/'}),null);
});
