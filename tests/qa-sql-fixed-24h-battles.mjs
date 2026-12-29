// Disposable Postgres fixture; never create votes or invitations on production.
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {createRequire} from 'node:module';
const {PGlite}=createRequire(process.env.PHOTOGRAM_QA_DEPS||import.meta.url)('@electric-sql/pglite');
const db=new PGlite();
const dir=new URL('../supabase/migrations/',import.meta.url);
const files=readdirSync(dir);
const ids=Array.from({length:5},(_,i)=>'00000000-0000-4000-8000-'+String(i+1).padStart(12,'0'));
const [a,b,c,d,e]=ids;
const as=async(id='',role='authenticated')=>db.exec(`reset role;set request.jwt.claim.sub='${id}';set role ${role};`);
const admin=()=>db.exec("reset role;set request.jwt.claim.sub='';");
const rpc=async(name,...args)=>(await db.query(`select public.photogram_battle_${name}(${args.map((_,i)=>'$'+(i+1)).join(',')}) as result`,args)).rows[0].result;
const migrate=async(name)=>db.exec(readFileSync(new URL(files.find(x=>x.endsWith('_photogram_'+name+'.sql')),dir),'utf8'));
const row=async(id)=>(await db.query("select status,duration_minutes,ends_at,accepted_at,extract(epoch from ends_at-accepted_at)::int seconds from photogram_battle_private.battles where id=$1",[id])).rows[0];
try {
 await db.exec(`create role authenticated;create role anon;create schema auth;
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 grant usage on schema auth to authenticated,anon;
 create table auth.users (id uuid primary key,email text,phone text,email_confirmed_at timestamptz,phone_confirmed_at timestamptz,created_at timestamptz);
 create table public.profiles(id uuid primary key,username text,full_name text,avatar_url text,is_verified boolean);
 create table public.follows(follower_id uuid,following_id uuid,primary key(follower_id,following_id));
 create table public.user_blocks(blocker_id uuid,blocked_id uuid,primary key(blocker_id,blocked_id));`);
 for(const [i,id] of ids.entries()){
   await db.query('insert into profiles values($1,$2,$2,$3,true)',[id,'fixture'+i,'https://example.test/'+i+'.webp']);
   await db.query("insert into auth.users(id,email,email_confirmed_at,created_at) values($1,$2,now(),now()-interval '2 hour')",[id,'fixture'+i+'@example.test']);
   if(id!==a)await db.query('insert into follows values($1,$2),($2,$1)',[a,id]);
 }
 for(const name of ['friend_battles','battle_inbox','battle_pagination','public_battle_voting','battle_leaderboard','battle_live_feed','fair_battle_core'])await migrate(name);
 await as(a); const oldPending=await rpc('invite_fair',b,60), oldActive=await rpc('invite_fair',c,360);
 await as(c); await rpc('accept_public',oldActive);
 await admin();const activeBefore=await row(oldActive), pendingBefore=await row(oldPending);
 await migrate('fixed_24h_battles');
 assert.deepEqual(await row(oldActive),activeBefore,'started round unchanged');
 const pendingAfter=await row(oldPending);assert.equal(pendingAfter.duration_minutes,1440);assert.deepEqual(pendingAfter.ends_at,pendingBefore.ends_at);
 await as(b);await rpc('accept_public',oldPending);
 await as(a);for(const duration of [null,0,60,360,1439,1441])await assert.rejects(rpc('invite_fair',d,duration),/New Battles must last 24 hours/);
 const next=await rpc('invite_fair',d,1440);const compat=await rpc('invite_with_visibility',e,'public');
 await as(d); await rpc('accept_public',next); await as(e); await rpc('accept_public',compat);
 await as(b);await rpc('vote',next,a);
 await admin();for(const id of [oldPending,next,compat]){let r=await row(id);assert.equal(r.seconds,86400);assert.equal(r.duration_minutes,1440);}
 // Locking and expiry are enforced by the existing vote RPC. No vote past deadline.
 await db.query("update photogram_battle_private.battles set ends_at=now()-interval '1 second' where id=$1",[next]);
 await as(b);await assert.rejects(rpc('vote',next,d),/unavailable/);assert.equal((await rpc('get',next)).status,'completed');
 await as('','anon');await assert.rejects(rpc('invite_fair',d,1440),/permission denied/);
 console.log('PASS fixed 24-hour SQL: old active deadline preserved, pending expiry preserved, all new RPC paths fixed at 86400 seconds, short and anonymous invites rejected, expired voting blocked.');
}finally{await db.close();}
