import {registerHooks} from 'node:module';
import assert from 'node:assert/strict';
import test from 'node:test';
const hook=registerHooks({resolve(spec,ctx,next){if(ctx.parentURL?.endsWith('/lib/weeklyActivity.ts')&&['./friendBattles','./discovery'].includes(spec))return next(spec+'.ts',ctx);return next(spec,ctx);}});
const {weeklyBattles,weeklyCreators,mentionMatches,insertMention}=await import('../lib/weeklyActivity.ts');hook.deregister();
const now=Date.parse('2026-12-25T00:00:00Z'),date=n=>new Date(now-n*86400000).toISOString();
const player=(n)=>({id:'member'+n,username:'member'+n,full_name:'Member '+n,avatar_url:null});
const match=(id,extra={})=>({id,visibility:'public',status:'completed',results_visible:true,ends_at:date(1),challenger:player(1),opponent:player(2),challenger_votes:4,opponent_votes:3,...extra});
test('weekly Battle activity never includes masked, private, active, stale, zero, future or QA results',()=>{
 const list=[match('a'),match('b',{challenger_votes:8}),match('c',{visibility:'private'}),match('d',{results_visible:false}),match('e',{status:'active'}),match('f',{ends_at:date(8)}),match('g',{challenger_votes:0,opponent_votes:0}),match('h',{ends_at:date(-1)}),match('i',{challenger_votes:null}),match('j',{challenger:{...player(1),id:'47d08e02-5c33-48ab-9161-5ccd45bb6698'}}),match('a')];
 assert.deepEqual(weeklyBattles(list,now).map(x=>[x.match.id,x.votes]),[['b',11],['a',7]]);
});
const post=(id,extra={})=>({id,user_id:'member1',user:player(1),created_at:date(1),media:[{media_type:'image'}],likes_count:3,...extra});
test('weekly creators count genuine loaded recent photo likes, not repeat rows or video/old/future/placeholder posts',()=>{
 const list=[post('a'),post('a'),post('b',{likes_count:4}),post('c',{user_id:'member2',user:player(2),likes_count:8}),post('d',{created_at:date(8)}),post('e',{created_at:date(-1)}),post('f',{media:[{media_type:'video'}]}),post('g',{likes_count:0}),post('h',{user_id:'wrong'}),post('i',{user:{...player(1),full_name:'Photogram User'}})];
 assert.deepEqual(weeklyCreators(list,now).map(x=>[x.username,x.likes,x.posts]),[['member2',8,1],['member1',7,2]]);
 assert.deepEqual(mentionMatches(list,'Hello @mem'),['member1','member2']);
 assert.deepEqual(mentionMatches(list,'email@mem'),[]);
 assert.equal(insertMention('Hello @mem','member1'),'Hello @member1 ');
 assert.equal(insertMention('Hello @mem','<script>'),'Hello @mem');
});
