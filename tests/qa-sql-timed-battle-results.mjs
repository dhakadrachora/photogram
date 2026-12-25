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
  await migrate('_photogram_timed_battle_results.sql');
  for(const id of [a,b,c,d,e,f,g,h]) await db.query("insert into auth.users(id,created_at) values($1,now()-interval '2 hours')",[id]);
  const key='c'.repeat(64),health=(s=key)=>db.query('select photogram_timed_battle_results_health($1) as result',[s]).then(r=>r.rows[0].result);
  const claim=(s=key)=>db.query('select * from photogram_claim_timed_battle_results($1)',[s]).then(r=>r.rows);
  const endpoint=id=>'https://fcm.googleapis.com/send/'+id;
  await db.query("insert into photogram_push_internal.owner_accounts values($1)",[a]);
  await identify(a);await assert.rejects(claim(),/permission denied/);
  await identify('', 'anon');assert.deepEqual(await health(),{ready:false,enabled:false});await assert.rejects(claim(),/Not authorized/);
  await assert.rejects(db.query('select * from photogram_push_internal.battle_result_scheduler'),/permission denied/);
  await admin();await db.query("update photogram_push_internal.battle_result_scheduler set secret_hash=sha256(convert_to($1,'UTF8'))",[key]);
  await identify('', 'anon');assert.deepEqual(await health(),{ready:true,enabled:false});await assert.rejects(claim(),/disabled/);await assert.rejects(claim('x'.repeat(64)),/Not authorized/);
  await admin();
  for(const id of [a,b,c]) await db.query("insert into photogram_push_subscriptions(endpoint,user_id,p256dh,auth_key,battle_events_enabled,battle_events_enabled_at) values($1,$2,$3,$4,$5,now()-interval '3 hours')",[endpoint(id),id,'a'.repeat(87),'b'.repeat(22),id!==c]);
  await db.exec("update photogram_push_internal.battle_event_installation set enabled=true,installed_at=now()-interval '2 hours';update photogram_push_internal.battle_result_scheduler set enabled=true,installed_at=now()-interval '1 hour'");
  const seed=async (p,q,status,visibility,minutes,rules=2)=>{
   const {rows:[row]}=await db.query("insert into photogram_battle_private.battles(challenger_id,opponent_id,status,visibility,rules_version,accepted_at,ends_at) values($1,$2,$3,$4,$5,now()-interval '4 hours',now()-make_interval(mins=>$6)) returning id",[p,q,status,visibility,rules,minutes]);return row.id;
  };
  const closed=await seed(a,b,'completed','public',5),before=await seed(a,b,'completed','public',90),future=await seed(a,b,'active','public',-10);
  await seed(a,b,'completed','private',10,1);await seed(a,b,'completed','public',10,1);
  const activeExpired=await seed(a,c,'active','public',4);
  // Actor event in same match must not be selected by timed claim.
  await db.query("insert into photogram_push_internal.battle_events(battle_id,recipient_id,kind,actor_id,occurred_at) values($1,$2,'vote',$3,now()-interval '2 minutes')",[closed,b,c]);
  await identify('', 'anon');assert.deepEqual(await health(),{ready:true,enabled:true});
  const rows=await claim();assert.equal(rows.length,3);assert.ok(rows.every(r=>r.kind==='result'));
  assert.equal(rows.filter(r=>r.event_id.startsWith(closed.replaceAll('-',''))).length,2);
  assert.equal(rows.filter(r=>r.event_id.startsWith(activeExpired.replaceAll('-',''))).length,1);
  assert.ok(!rows.some(r=>[before,future].some(id=>r.event_id.startsWith(id.replaceAll('-','')))));
  assert.equal((await claim()).length,0,'duplicate run suppressed');
  await admin();assert.equal((await db.query('select last_claimed from photogram_push_internal.battle_result_scheduler')).rows[0].last_claimed,3);
  await db.exec("update photogram_push_internal.battle_result_scheduler set last_run_at=now()-interval '10 minutes'");
  await identify('', 'anon');assert.equal((await claim()).length,0,'at-most-once even after cooldown');
  await admin();const nowEligible=await seed(b,c,'completed','public',2);
  await db.query('update photogram_push_subscriptions set battle_events_enabled=false where user_id=$1',[b]);await db.exec("update photogram_push_internal.battle_result_scheduler set last_run_at=now()-interval '10 minutes'");
  await identify('', 'anon');assert.equal((await claim()).length,0,'opt-out or never opted in excluded');
  console.log('PASS timed claim: disabled/wrong/ordinary grants denied, post-cutoff ended fair public only, active expired included, opted-in true, no actor events, duplicate/opt-out excluded, audit count.');
} finally {await db.close();}
