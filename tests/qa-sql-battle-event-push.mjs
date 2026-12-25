import assert from 'node:assert/strict';
import {readdirSync,readFileSync} from 'node:fs';
import {createRequire} from 'node:module';

const {PGlite}=createRequire(process.env.PHOTOGRAM_QA_DEPS||import.meta.url)('@electric-sql/pglite');
const db=new PGlite();
const dir=new URL('../supabase/migrations/',import.meta.url);
const files=readdirSync(dir);
const [a,b,c,d,e,f,g,h,withoutProfile]=Array.from({length:9},(_,i)=>`00000000-0000-4000-8000-00000000000${i+1}`);
const identify=(id='',role='authenticated')=>db.exec(`reset role;set request.jwt.claim.sub='${id}';set role ${role};`);
const admin=()=>db.exec('reset role');
const rpc=async(name,...args)=>(await db.query(`select public.photogram_battle_${name}(${args.map((_,i)=>'$'+(i+1)).join(',')}) as result`,args)).rows[0].result;

async function migrate(suffix){
  const matching=files.filter(x=>x.endsWith(suffix)); assert.equal(matching.length,1);
  await db.exec(readFileSync(new URL(matching[0],dir),'utf8'));
}
try {
  await db.exec(`
    create role authenticated;create role anon;create schema auth;
    create table auth.users(id uuid primary key,created_at timestamptz,email text,email_confirmed_at timestamptz,phone text,phone_confirmed_at timestamptz);
    create function auth.uid() returns uuid language sql stable as
      $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    grant usage on schema auth to authenticated,anon;
    create table public.profiles(id uuid primary key,username text,full_name text,avatar_url text,email text);
    create table public.follows(follower_id uuid, following_id uuid, primary key(follower_id,following_id));
    create table public.user_blocks(blocker_id uuid, blocked_id uuid, primary key(blocker_id,blocked_id));`);
  for(const [i,id] of [a,b,c,d,e,f,g,h].entries()){
    await db.query('insert into public.profiles values ($1,$2,$2,$3,$4)',[id,`Member${i}`,`https://images.example.test/${i}.jpg`,'never expose']);
  }
  for(const [x,y] of [[a,b],[a,c],[b,c],[a,e],[a,f],[a,g],[a,h]]){
    await db.query('insert into public.follows values ($1,$2),($2,$1)',[x,y]);
  }
  await db.query('insert into public.user_blocks values ($1,$2)',[f,b]);
  for(const suffix of ['_photogram_friend_battles.sql','_photogram_battle_inbox.sql','_photogram_battle_pagination.sql']) await migrate(suffix);
  await migrate('_photogram_public_battle_voting.sql');
  await migrate('_photogram_battle_leaderboard.sql');
  await migrate('_photogram_battle_live_feed.sql');
  await migrate('_photogram_fair_battle_core.sql');
  await migrate('_photogram_battle_engagement.sql');
  await migrate('_photogram_push_scoped.sql');
  await migrate('_photogram_battle_champ.sql');
  await migrate('_photogram_battle_event_push.sql');
  await migrate('_photogram_battle_event_health.sql');
  for(const id of [a,b,c,d,e,f,g,h]) await db.query("insert into auth.users(id,created_at) values($1,now()-interval '2 hours')",[id]);
  const endpoint=id=>'https://fcm.googleapis.com/send/'+id;
  await db.query("insert into photogram_push_internal.owner_accounts values($1)",[a]);
  const pref=(id,enabled)=>db.query("select photogram_battle_push_preference($1,$2) as enabled",[endpoint(id),enabled]).then(r=>r.rows[0].enabled);
  const health=(key='a'.repeat(64))=>db.query('select photogram_battle_event_health($1) as result',[key]).then(r=>r.rows[0].result);
  const actorClaim=(id,secret='a'.repeat(64))=>db.query('select * from photogram_claim_actor_battle_push($1,$2)',[id,secret]).then(r=>r.rows);
  const claim=()=>db.query('select * from photogram_claim_battle_event_push()').then(r=>r.rows);
  const champ=id=>db.query('select photogram_battle_champ($1) as champ',[id]).then(r=>r.rows[0].champ);
  await identify('', 'anon');await assert.rejects(health(),/permission denied/);await assert.rejects(champ(a),/permission denied/);await assert.rejects(claim(),/permission denied/);
  for(const id of [a,b,c]){
    await identify(id);
    await db.query('insert into photogram_push_subscriptions(endpoint,user_id,p256dh,auth_key) values($1,$2,$3,$4)',[endpoint(id),id,'a'.repeat(87),'b'.repeat(22)]);
    assert.equal(await pref(id,null),false);
  }
  await identify(b);await assert.rejects(db.query('select * from photogram_push_internal.battle_events'),/permission denied/);await assert.rejects(db.query('select dispatch_hash from photogram_push_internal.battle_event_installation'),/permission denied/);assert.equal(await pref(a,true),false);assert.equal(await pref(b,true),true);await assert.rejects(claim(),/Not authorized/);
  await identify(a);assert.equal(await pref(a,true),true);
  assert.deepEqual(await health(),{ready:false,enabled:false});
  await assert.rejects(claim(),/disabled/);
  await admin();await db.exec("update photogram_push_internal.battle_event_installation set installed_at=now(),dispatch_hash=sha256(convert_to(repeat('a',64),'UTF8'))");await identify(a);assert.deepEqual(await health(),{ready:true,enabled:false});assert.deepEqual(await health('bad'),{ready:false,enabled:false});await admin();await db.exec('update photogram_push_internal.battle_event_installation set enabled=true');await identify(a);assert.deepEqual(await health(),{ready:true,enabled:true});await admin();
  // Permit deterministic fixture timestamps after explicit opt-in. No production rows.
  await db.query("update photogram_push_subscriptions set battle_events_enabled_at=now()-interval '2 hours' where battle_events_enabled");
  const pending=(await db.query("insert into photogram_battle_private.battles(challenger_id,opponent_id,status,visibility,rules_version) values($1,$2,'pending','public',2) returning id",[a,b])).rows[0].id;
  await identify(c);assert.equal((await actorClaim(pending)).length,0);await assert.rejects(actorClaim(pending,'bad'),/Not authorized/);
  await identify(a);let rows=await actorClaim(pending);assert.equal(rows.length,1);assert.equal(rows[0].kind,'invite');assert.equal(rows[0].user_id,b);assert.equal((await claim()).length,0);
  await admin();await db.query("update photogram_battle_private.battles set status='active',accepted_at=now(),ends_at=now()+interval '1 hour' where id=$1",[pending]);
  await identify(b);rows=await actorClaim(pending);assert.equal(rows.length,1);assert.equal(rows[0].kind,'accepted');assert.equal(rows[0].user_id,a);assert.equal((await actorClaim(pending)).length,0);
  await identify(c);assert.equal(await rpc('vote',pending,a),pending);
  rows=await actorClaim(pending);assert.equal(rows.length,2);assert.ok(rows.every(r=>r.kind==='vote'));assert.equal((await actorClaim(pending)).length,0);
  await rpc('vote',pending,b);assert.equal((await actorClaim(pending)).length,0,'vote switch does not notify again');
  await rpc('comment_add',pending,'Local test comment');rows=await actorClaim(pending);assert.equal(rows.length,2);assert.ok(rows.every(r=>r.kind==='comment'));await rpc('comment_add',pending,'Local repeat');assert.equal((await actorClaim(pending)).length,0);

  await admin();await db.query("update photogram_battle_private.battles set status='completed',accepted_at=now()-interval '2 hours',ends_at=now()-interval '1 minute' where id=$1",[pending]);
  await db.query("update photogram_push_internal.battle_event_installation set installed_at=now()-interval '2 hours'");
  await identify(a);rows=await claim();assert.equal(rows.length,2);assert.deepEqual(new Set(rows.map(r=>r.user_id)),new Set([a,b]));assert.ok(rows.every(r=>r.kind==='result'));assert.equal((await claim()).length,0);
  await admin();
  async function seed(visibility='public',tie=false,invalid=false){const id=(await db.query("insert into photogram_battle_private.battles(challenger_id,opponent_id,status,visibility,rules_version,accepted_at,ends_at) values($1,$2,'completed',$3,case when $3='private' then 1 else 2 end,now()-interval '2 days',now()-interval '1 day') returning id",[a,b,visibility])).rows[0].id;await db.query("insert into photogram_battle_private.votes(battle_id,voter_id,player_id,cast_at) values($1,$2,$3,now()-interval '30 hours')",[id,invalid?a:c,a]);if(tie)await db.query("insert into photogram_battle_private.votes(battle_id,voter_id,player_id,cast_at) values($1,$2,$3,now()-interval '30 hours')",[id,d,b]);return id;}
  await seed();await seed();await seed('private');await seed('public',true);await seed('public',false,true);
  await identify(a);assert.equal(await champ(a),false);await admin();await seed();await identify(a);assert.equal(await champ(a),true);assert.equal(await champ(b),false);await identify(c);assert.equal(await champ(a),true);
  await identify(f);assert.equal(await champ(a),false,'block with opponent excludes hidden match');
  await identify(b);assert.equal(await pref(b,false),false);await admin();
  await db.query("insert into photogram_battle_private.battles(challenger_id,opponent_id,status,visibility,rules_version) values($1,$2,'pending','public',2)",[a,b]);await identify(a);assert.equal((await claim()).length,0);
  console.log('PASS additive SQL: opt-in own device only, owner-only bounded event claims, invite/accepted/result once, opt-out, 3 real wins, private/tie/self vote/blocked excluded; no production');
} finally {await db.close();}
