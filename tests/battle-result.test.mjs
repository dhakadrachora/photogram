import assert from 'node:assert/strict';
import { battleMatchesFilter, battleVotingOpen, battleResult, leaderboardResult, mysteryBoxWinner } from '../lib/friendBattles.ts';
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

const fair = {...match, rules_version:2, results_visible:true};
assert.equal(mysteryBoxWinner({...fair,challenger_votes:150,opponent_votes:50}),challenger);
assert.equal(mysteryBoxWinner({...fair,challenger_votes:50,opponent_votes:150}),opponent);
assert.equal(mysteryBoxWinner({...fair,challenger_votes:151,opponent_votes:50}),challenger);
assert.equal(mysteryBoxWinner({...fair,challenger_votes:150,opponent_votes:51}),challenger);
assert.equal(mysteryBoxWinner({...fair,challenger_votes:100,opponent_votes:25}),challenger);
assert.equal(mysteryBoxWinner({...fair,challenger_votes:100,opponent_votes:0}),challenger);
assert.equal(mysteryBoxWinner({...fair,challenger_votes:100,opponent_votes:100}),null);
for (const status of ['active','pending','declined','expired','cancelled']) assert.equal(mysteryBoxWinner({...fair,status,challenger_votes:150,opponent_votes:50}),null);
assert.equal(mysteryBoxWinner({...fair,visibility:'private',challenger_votes:150,opponent_votes:50}),null);
assert.equal(mysteryBoxWinner({...fair,rules_version:1,challenger_votes:150,opponent_votes:50}),null);
assert.equal(mysteryBoxWinner({...fair,results_visible:false,challenger_votes:150,opponent_votes:50}),null);
assert.equal(mysteryBoxWinner({...fair,challenger_votes:null,opponent_votes:0}),null);
assert.equal(mysteryBoxWinner({...fair,challenger_votes:100.5,opponent_votes:0}),null);
assert.equal(mysteryBoxWinner({...fair,challenger_votes:100,opponent_votes:99}),challenger);
assert.equal(mysteryBoxWinner({...fair,challenger_votes:99,opponent_votes:100}),opponent);
assert.equal(mysteryBoxWinner({...fair,challenger_votes:99,opponent_votes:0}),null);
assert.equal(mysteryBoxWinner({...fair,challenger_votes:1,opponent_votes:101}),opponent);
assert.equal(mysteryBoxWinner({...fair,challenger_votes:101,opponent_votes:100}),challenger);
console.log('PASS: Mystery Box final public fair results, threshold, both winners, invalid/private/legacy/hidden/unfinished results.');

const before = Date.parse('2026-12-20T23:59:59.999Z');
const atDeadline = Date.parse(match.ends_at);
const active = {...match, status:'active', can_vote:true};
assert.equal(battleVotingOpen(active,before),true);
assert.equal(battleMatchesFilter(active,'open',before),true);
assert.equal(battleMatchesFilter(active,'active',before),true);
assert.equal(battleMatchesFilter(active,'ended',before),false);
assert.equal(battleVotingOpen(active,atDeadline),false);
assert.equal(battleMatchesFilter(active,'open',atDeadline),false);
assert.equal(battleMatchesFilter(active,'active',atDeadline),false);
assert.equal(battleMatchesFilter(active,'ended',atDeadline),true);
assert.equal(battleResult(active),null,'deadline alone does not certify the final result');
assert.equal(battleMatchesFilter(match,'ended',atDeadline),true);
assert.equal(battleMatchesFilter(match,'open',atDeadline),false);
assert.equal(battleMatchesFilter(match,'active',atDeadline),false);
for (const status of ['declined','cancelled','expired']) assert.equal(battleMatchesFilter({...match,status},'ended',atDeadline),true);
const pending = {...match,status:'pending',ends_at:null};
assert.equal(battleMatchesFilter(pending,'open',atDeadline),true);
assert.equal(battleMatchesFilter(pending,'pending',atDeadline),true);
assert.equal(battleMatchesFilter(pending,'ended',atDeadline),false);
assert.equal(battleMatchesFilter({...active,ends_at:null},'active',before),false);
assert.equal(battleMatchesFilter({...active,ends_at:'invalid'},'open',before),false);
assert.deepEqual(battleResult({...match,challenger_votes:2,opponent_votes:0}),{kind:'winner',winner:challenger,winnerVotes:2,otherVotes:0,margin:2});
console.log('PASS: exact-deadline removal, separate history, invitation visibility and final 2–0 result.');


assert.equal(leaderboardResult({...fair,challenger_votes:2,opponent_votes:0}),null);
assert.equal(leaderboardResult({...fair,challenger_votes:99,opponent_votes:0}),null);
assert.equal(leaderboardResult({...fair,challenger_votes:60,opponent_votes:40}),null);
assert.equal(leaderboardResult({...fair,challenger_votes:100,opponent_votes:100}),null);
assert.equal(leaderboardResult({...fair,challenger_votes:100,opponent_votes:99}).winner,challenger);
assert.equal(leaderboardResult({...fair,challenger_votes:99,opponent_votes:100}).winner,opponent);
assert.equal(leaderboardResult({...fair,rules_version:1,challenger_votes:101,opponent_votes:100}).winner,challenger);
for (const patch of [{status:'active'},{status:'pending'},{visibility:'private'},{visibility:undefined},{results_visible:false},{results_visible:undefined},{challenger_votes:null},{challenger_votes:100.5}]) {
  assert.equal(leaderboardResult({...fair,challenger_votes:100,opponent_votes:0,...patch}),null);
}
console.log('PASS: leaderboard only admits completed visible public winners with 100+ own votes, never ties, private, invalid or under-threshold results.');
