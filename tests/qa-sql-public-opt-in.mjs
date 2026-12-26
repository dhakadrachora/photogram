import assert from 'node:assert/strict';
import {readdirSync,readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const {PGlite}=createRequire(process.env.PHOTOGRAM_QA_DEPS||import.meta.url)('@electric-sql/pglite');
const db=new PGlite();const dir=new URL('../supabase/migrations/',import.meta.url);
const uid=i=>`00000000-0000-4000-8000-${String(i).padStart(12,'0')}`;
const [a,b,c,d,e,f]=[1,2,3,4,5,6].map(uid);
const identify=(id='',role='authenticated')=>db.exec(`reset role;set request.jwt.claim.sub='${id}';set role ${role};`);
const admin=()=>db.exec('reset role;set request.jwt.claim.sub=\'\'');
const rpc=async(name,...args)=>(await db.query(`select public.photogram_public_${name}(${args.map((_,i)=>'$'+(i+1)).join(',')}) as result`,args)).rows[0].result;
const readResult=slug=>rpc('result_get',slug);
const index=()=>rpc('share_index');
const note='I enjoy making creative photographs of architecture and landscapes, exploring different lighting and composition techniques.';
try{
 await db.exec(`create role authenticated;create role anon;create schema auth;
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 grant usage on schema auth to authenticated,anon;
 create table auth.users(id uuid primary key,email text,phone text,email_confirmed_at timestamptz,phone_confirmed_at timestamptz,created_at timestamptz);
 create table public.profiles(id uuid primary key,username text,full_name text,avatar_url text,is_verified boolean);
 create table public.follows(follower_id uuid,following_id uuid,primary key(follower_id,following_id));
 create table public.user_blocks(blocker_id uuid,blocked_id uuid,primary key(blocker_id,blocked_id));`);
 for(const [i,id] of [a,b,c,d,e,f].entries()){
  await db.query('insert into public.profiles values($1,$2,$3,$4,true)',[id,'member'+i,'Private Fixture '+i,'https://private.example.test/'+i]);
  await db.query('insert into auth.users values($1,$2,null,now(),null,now()-interval \'2 hours\')',[id,'private'+i+'@example.test']);
 }
 await db.query('insert into follows values ($1,$2),($2,$1)',[a,b]);
 for(const suffix of ['friend_battles','battle_inbox','battle_pagination','public_battle_voting','battle_leaderboard','battle_live_feed','fair_battle_core','public_opt_in']){
  const f=readdirSync(dir).find(x=>x.endsWith('_photogram_'+suffix+'.sql'));assert.ok(f);await db.exec(readFileSync(new URL(f,dir),'utf8'));
 }
 await identify('','anon');assert.deepEqual(await index(),[]);assert.equal(await rpc('creator_get','0'.repeat(32)),null);await assert.rejects(rpc('creator_set','CloudSketcher',note,true),/permission denied/);await assert.rejects(db.query('select * from photogram_public_share_private.creators'),/permission denied/);
 await identify(a);assert.equal(await rpc('creator_mine'),null);
 for(const [name,text,consent] of [['CloudSketcher',note,null],['Official','name',true],['CloudSketcher','short',true],['CloudSketcher',note+' person@example.test',true]])await assert.rejects(rpc('creator_set',name,text,consent));
 const creator=await rpc('creator_set','CloudSketcher',note,true);assert.match(creator.slug,/^[0-9a-f]{32}$/);
 await identify('','anon');assert.deepEqual(await rpc('creator_get',creator.slug),{alias:'CloudSketcher',note});assert.deepEqual(await index(),[{kind:'creator',slug:creator.slug}]);await assert.rejects(rpc('creator_mine'),/permission denied/);
 await identify(b);assert.equal(await rpc('creator_mine'),null);await rpc('creator_set',null,null,false);assert.deepEqual(await rpc('creator_get',creator.slug),{alias:'CloudSketcher',note});
 await identify(a);const renewed=await rpc('creator_set','NewCreator',note,true);assert.notEqual(renewed.slug,creator.slug);assert.equal(await rpc('creator_get',creator.slug),null);
 await rpc('creator_set',null,null,false);await identify('','anon');assert.equal(await rpc('creator_get',renewed.slug),null);assert.deepEqual(await index(),[]);
 await admin();
 const seed=async({status='completed',age=1,version=2,visibility='public',withVotes=true}={})=>{
 const {rows:[r]}=await db.query(`insert into photogram_battle_private.battles(challenger_id,opponent_id,status,created_at,ends_at,visibility,rules_version,duration_minutes,accepted_at)
 values($1,$2,$3,now()-make_interval(hours=>$4+1),now()-make_interval(hours=>$4),$5,$6,60,now()-make_interval(hours=>$4+1)) returning id,ends_at,accepted_at`,[a,b,status,age,visibility,version]);
 if(withVotes)await db.query(`insert into photogram_battle_private.votes(battle_id,voter_id,player_id,cast_at) values($1,$2,$3,$5::timestamptz-interval '1 minute'),($1,$4,$6,$5::timestamptz-interval '1 minute'),($1,$3,$3,$5::timestamptz-interval '1 minute'),($1,$7,$3,null),($1,$8,$3,$5::timestamptz+interval '1 minute')`,[r.id,c,a,d,r.ends_at,b,e,f]);
 return r.id;};
 const complete=await seed(),privateMatch=await seed({version:1,visibility:'private'}),zero=await seed({withVotes:false}),live=await seed({status:'active',age:-1});
 await identify(a);for(const bad of [privateMatch,zero,live])await assert.rejects(rpc('battle_set',bad,true),/completed eligible/);
 await identify(c);assert.equal(await rpc('battle_mine',complete),null);await assert.rejects(rpc('battle_set',complete,true),/unavailable/);
 await identify(a);const one=await rpc('battle_set',complete,true);assert.equal(one.mine,true);assert.equal(one.published,false);assert.equal(one.slug,null);
 await admin();const {rows:[draft]}=await db.query('select slug from photogram_public_share_private.results where battle_id=$1',[complete]);
 await identify('','anon');assert.equal(await readResult(draft.slug),null);assert.deepEqual(await index(),[]);await assert.rejects(rpc('battle_set',complete,true),/permission denied/);
 await identify(b);const both=await rpc('battle_set',complete,true);assert.equal(both.published,true);assert.equal(both.slug,draft.slug);
 await identify('','anon');assert.deepEqual(await readResult(both.slug),{left:1,right:1,outcome:'draw'});assert.deepEqual(await index(),[{kind:'result',slug:both.slug}]);
 // Invalid self/null/late votes not counted; projection never contains person, URL or member IDs.
 await identify(c);assert.equal(await rpc('battle_mine',complete),null);
 await identify(a);await rpc('battle_set',complete,false);await identify('','anon');assert.equal(await readResult(both.slug),null);assert.deepEqual(await index(),[]);
 await identify(a);await rpc('battle_set',complete,true);await identify(b);const fresh=await rpc('battle_set',complete,true);assert.notEqual(fresh.slug,both.slug);
 await admin();await db.query('insert into user_blocks values($1,$2)',[a,b]);await identify('','anon');assert.equal(await readResult(fresh.slug),null);assert.deepEqual(await index(),[]);
 await admin();await db.query('delete from user_blocks where blocker_id=$1 and blocked_id=$2',[a,b]);await identify('','anon');assert.equal(await readResult(fresh.slug),null,'unblocking cannot revive consent');
 await identify(a);await rpc('battle_set',complete,true);await identify(b);const again=await rpc('battle_set',complete,true);await admin();await db.query('delete from follows where follower_id=$1 and following_id=$2',[a,b]);await identify('','anon');assert.equal(await readResult(again.slug),null);
 console.log('PASS opt-in SQL: no initial data, creator own alias/note only, invalid/anonymous denied, republish rotates/revoke, private/live/zero/third-party denied, one approval hidden, two exact valid totals, revoke/block/unfollow permanent withdrawal; no private fields.');
}finally{await db.close();}
