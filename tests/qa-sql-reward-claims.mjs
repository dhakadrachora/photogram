import assert from 'node:assert/strict';
import {readdirSync,readFileSync} from 'node:fs';
import {createRequire} from 'node:module';

const {PGlite}=createRequire(process.env.PHOTOGRAM_QA_DEPS||import.meta.url)('@electric-sql/pglite');
const db=new PGlite();
const dir=new URL('../supabase/migrations/',import.meta.url);
const uid=i=>`00000000-0000-4000-8000-${String(i).padStart(12,'0')}`;
const [a,b,c,owner]=[1,2,3,4].map(uid);
const identify=(id='',role='authenticated')=>db.exec(`reset role;set request.jwt.claim.sub='${id}';set role ${role};`);
const rpc=async(name,...args)=>(await db.query(`select public.photogram_battle_reward_${name}(${args.map((_,i)=>'$'+(i+1)).join(',')}) as result`,args)).rows[0].result;
const link='https://instagram.com/reel/ABCDE123/?igsh=tracking';
const canonical='https://www.instagram.com/reel/ABCDE123/';
const claim=(id,submit=false,reel=submit?link:null)=>rpc('claim_reel',id,submit,reel);
try{
  await db.exec(`create role authenticated; create role anon; create schema auth;
    create function auth.uid() returns uuid language sql stable as
      $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    grant usage on schema auth to authenticated,anon;
    create table auth.users(id uuid primary key,email text,phone text,email_confirmed_at timestamptz,phone_confirmed_at timestamptz,created_at timestamptz);
    create table public.profiles(id uuid primary key,username text,full_name text,avatar_url text,is_verified boolean);
    create table public.follows(follower_id uuid,following_id uuid,primary key(follower_id,following_id));
    create table public.user_blocks(blocker_id uuid,blocked_id uuid,primary key(blocker_id,blocked_id));`);
  const all=[a,b,c,owner,...Array.from({length:1200},(_,i)=>uid(i+10))];
  await db.query(`insert into profiles select id,'fixture_'||ord,'Fixture',null,false from unnest($1::uuid[]) with ordinality as x(id,ord)`,[all]);
  await db.query("insert into auth.users select id,'fixture_'||ord||'@example.test',null,now(),null,now()-interval '2 hours' from unnest($1::uuid[]) with ordinality as x(id,ord)",[all]);
  await db.query('insert into follows values($1,$2),($2,$1)',[a,b]);
  const suffixes=['friend_battles','battle_inbox','battle_pagination','public_battle_voting','battle_leaderboard','battle_live_feed','fair_battle_core','push_scoped','launch_hardening','reward_claims','battle_prize_tiers'];
  for(const suffix of suffixes){
    const matching=readdirSync(dir).filter(x=>x.endsWith('_photogram_'+suffix+'.sql'));assert.equal(matching.length,1);
    await db.exec(readFileSync(new URL(matching[0],dir),'utf8'));
  }
  await db.query('insert into photogram_push_internal.owner_accounts values($1)',[owner]);
  const seed=async(left,right,{status='completed',age=1,version=2,visibility='public',valid=true}={})=>{
    const {rows:[row]}=await db.query(`insert into photogram_battle_private.battles
      (challenger_id,opponent_id,status,created_at,ends_at,visibility,rules_version,duration_minutes,accepted_at)
      values($1,$2,$3,now()-make_interval(hours=>$4+1),now()-make_interval(hours=>$4),$5,$6,60,now()-make_interval(hours=>$4+1)) returning id,ends_at`,[a,b,status,age,visibility,version]);
    await db.query(`insert into photogram_battle_private.votes(battle_id,voter_id,player_id,cast_at)
      select $1,id,case when ord <= $4::integer then $2::uuid else $3::uuid end,
      case when $6::boolean then $7::timestamptz-interval '1 minute' else null end
      from unnest($5::uuid[]) with ordinality as x(id,ord)`,[row.id,a,b,left,all.slice(4,4+left+right),valid,row.ends_at]);
    return row.id;
  };
  const win=await seed(125,25), otherWin=await seed(25,525), low=await seed(99,0), close=await seed(100,99), top=await seed(1000,0),
    tied=await seed(100,100), old=await seed(100,0,{version:1}),
    privateMatch=await seed(100,0,{visibility:'private',version:1}),
    invalid=await seed(100,0,{valid:false}), live=await seed(100,0,{status:'active',age:-1});
  // Create a pre-existing request before the link migration, then preserve it.
  await identify(a);
  assert.equal((await rpc('claim',top,true)).status,'requested');
  await db.exec('reset role');
  const migration=readdirSync(dir).find(x=>x.endsWith('_photogram_reward_reel_claim.sql'));
  await db.exec(readFileSync(new URL(migration,dir),'utf8'));
  await identify(owner);
  assert.equal(await rpc('mark_delivered',top),false);
  await identify(a);
  assert.equal((await claim(top)).reel_url,null);
  assert.equal((await claim(top,true)).reel_url,canonical);
  assert.equal((await claim(win)).status,'eligible');
  assert.equal((await rpc('claim',win,true)).error,'invalid_reel');
  for (const invalid of [null,'https://instagram.com.evil.test/reel/abcde/','https://instagram.com@evil.test/reel/abcde/','https://instagram.com/p/abcde/']) assert.equal((await claim(win,true,invalid)).error,'invalid_reel');
  assert.equal((await claim(win)).prize_tier,100);
  assert.equal((await claim(top)).prize_tier,1000);
  assert.equal((await rpc('admin_list','requested',0)).allowed,false);
  await assert.rejects(db.query('select * from photogram_battle_private.reward_claims'),/permission denied/);
  for(const excluded of [low,close,tied,old,privateMatch,live,invalid,otherWin])assert.equal(await claim(excluded,true),null);
  await identify(c);
  assert.equal(await claim(win,true),null);
  assert.equal(await rpc('mark_delivered',win),false);
  await identify(b);
  assert.equal(await claim(win,true),null);
  assert.equal((await claim(otherWin,true)).status,'requested');
  assert.equal((await claim(otherWin)).prize_tier,500);
  await identify(a);
  const first=await claim(win,true);assert.equal(first.status,'requested');assert.ok(first.requested_at);assert.equal(first.reel_url,canonical);
  assert.equal((await claim(win,true,'https://www.instagram.com/reel/OTHER123/')).reel_url,canonical);
  assert.deepEqual(await claim(win,true),first);assert.deepEqual(await claim(win),first);
  assert.equal(await rpc('mark_delivered',win),false);
  await identify(c);
  assert.equal(await claim(win),null);
  await identify(owner);
  const q=await rpc('admin_list','requested',0);assert.equal(q.allowed,true);assert.equal(q.items.length,3);
  assert.equal(q.items.find(r=>r.battle_id===win).winner_votes,125);
  assert.equal(q.items.find(r=>r.battle_id===win).prize_tier,100);
  assert.equal(q.items.find(r=>r.battle_id===win).reel_url,canonical);
  assert.equal(q.items.find(r=>r.battle_id===otherWin).prize_tier,500);
  assert.equal(await rpc('mark_delivered',low),false);
  assert.equal(await rpc('mark_delivered',win),true);
  assert.equal(await rpc('mark_delivered',win),true);
  assert.equal((await rpc('admin_list','requested',0)).items.length,2);
  assert.equal((await rpc('admin_list','delivered',0)).items[0].battle_id,win);
  await identify(a);
  const done=await claim(win);assert.equal(done.status,'delivered');assert.ok(done.delivered_at);
  assert.equal((await claim(win,true)).delivered_at,done.delivered_at);
  await identify(b);assert.equal(await claim(win),null);
  await identify('', 'anon');
  for(const run of [()=>claim(win),()=>claim(win,true),()=>rpc('admin_list','requested',0),()=>rpc('mark_delivered',win)])await assert.rejects(run(),/permission denied/);
  await db.exec('reset role');
  assert.equal((await db.query('select count(*)::int n from photogram_battle_private.reward_claims')).rows[0].n,3);
  const {rows:[audit]}=await db.query('select delivered_by from photogram_battle_private.reward_claims where battle_id=$1',[win]);assert.equal(audit.delivered_by,owner);
  console.log('PASS reward SQL: validated private Reel destinations, immutable links, legacy requests, blocked delivery without link, winning margin tiers 100/500/1000, both players, valid final votes, no duplicates, private/live/low/tied/legacy denied, nonowners/anon denied, owner queue, manual delivery transition and persistent winner status.');
}finally{await db.close();}
