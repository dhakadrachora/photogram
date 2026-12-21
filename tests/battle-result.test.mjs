import assert from 'node:assert/strict';
import { battleResult } from '../lib/friendBattles.ts';
const challenger={id:'a',username:'alice',full_name:'Alice',avatar_url:null};
const opponent={id:'b',username:'bob',full_name:'Bob',avatar_url:null};
const match={id:'fixture',status:'completed',visibility:'public',challenger,opponent,ends_at:'2026-12-21T00:00:00Z',created_at:'2026-12-20T00:00:00Z',challenger_votes:12,opponent_votes:8,my_vote:null,can_vote:false,viewer_role:'spectator'};
assert.deepEqual(battleResult(match),{kind:'winner',winner:challenger,winnerVotes:12,otherVotes:8,margin:4});
assert.deepEqual(battleResult({...match,challenger_votes:7,opponent_votes:8}),{kind:'winner',winner:opponent,winnerVotes:8,otherVotes:7,margin:1});
assert.equal(battleResult({...match,challenger_votes:8}).kind,'tie');
assert.equal(battleResult({...match,challenger_votes:0,opponent_votes:0}).kind,'no-votes');
for (const status of ['active','pending','declined','expired','cancelled']) assert.equal(battleResult({...match,status}),null);
console.log('PASS: winner on either side, vote margin, tie, zero votes and no premature result.');

assert.equal(battleResult({...match, challenger_votes:null, opponent_votes:null, results_visible:false}), null);
