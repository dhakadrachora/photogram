import assert from 'node:assert/strict';
import {readdirSync,readFileSync} from 'node:fs';
import {createRequire} from 'node:module';

const {PGlite}=createRequire(process.env.PHOTOGRAM_QA_DEPS||import.meta.url)('@electric-sql/pglite');
const db=new PGlite();
const dir=new URL('../supabase/migrations/',import.meta.url);
const files=readdirSync(dir);
const uid=i=>`00000000-0000-4000-8000-${String(i).padStart(12,'0')}`;
const [a,b,c,d,e,f,g,h,i]=Array.from({length:9},(_,n)=>uid(n+1));
const noAccount=uid(10);
const identify=(id='',role='authenticated')=>db.exec(`reset role;set request.jwt.claim.sub='${id}';set role ${role};`);
const admin=()=>db.exec('reset role');
const rpc=async(name,...args)=>(await db.query(`select public.photogram_battle_${name}(${args.map((_,i)=>'$'+(i+1)).join(',')}) as result`,args)).rows[0].result;
const get=id=>rpc('get',id);
const vote=(id,p)=>rpc('vote',id,p);
const invite=(id,duration)=>rpc('invite_fair',id,duration);
const accept=id=>rpc('accept_public',id);
const find=(rows,id)=>rows.find(b=>b.id===id);
async function migrate(suffix){
  const matching=files.filter(x=>x.endsWith(suffix)); assert.equal(matching.length,1);
  await db.exec(readFileSync(new URL(matching[0],dir),'utf8'));
}
async function assertSurfacesHidden(id){
  const from=[await get(id),find((await rpc('page')).items,id),find(await rpc('list'),id),find(await rpc('live_feed',12),id)];
  for(const b of from){
    assert.ok(b);
    assert.equal(b.results_visible,false);
    assert.equal(b.challenger_votes,null);
    assert.equal(b.opponent_votes,null);
    assert.equal(b.result_kind,null);
    assert.equal(b.winner_id,null);
  }
  assert.equal(find(await rpc('leaderboard',50),id),undefined);
}
async function checkDuration(id,minutes) {
  const {rows:[row]}=await db.query(`select extract(epoch from (ends_at-accepted_at))::int as seconds
    from photogram_battle_private.battles where id=$1`,[id]);
  assert.equal(row.seconds,minutes*60);
}
async function visibleScore(id) {
  const item=await get(id);
  assert.equal(item.results_visible,true);
  return [item.challenger_votes,item.opponent_votes];
}

try {
  await db.exec(`create role authenticated;create role anon;create schema auth;
    create function auth.uid() returns uuid language sql stable as
      $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    grant usage on schema auth to authenticated,anon;
    create table auth.users (id uuid primary key,email text,phone text,email_confirmed_at timestamptz,phone_confirmed_at timestamptz,created_at timestamptz);
    create table public.profiles(id uuid primary key,username text,full_name text,avatar_url text,is_verified boolean);
    create table public.follows(follower_id uuid,following_id uuid,primary key(follower_id,following_id));
    create table public.user_blocks(blocker_id uuid,blocked_id uuid,primary key(blocker_id,blocked_id));`);
  for (const [index,id] of [a,b,c,d,e,f,g,h,i,noAccount].entries()) {
    await db.query('insert into public.profiles values ($1,$2,$2,$3,true)',[id,`member${index}`,`https://image.example.test/${index}.webp`]);
    if (id===noAccount) continue;
    await db.query(`insert into auth.users values($1,$2,$3,
      case when $4 then now() end,case when $5 then now() end,now()-make_interval(mins=>$6))`,
      [id,`member${index}@local.test`,id===e?'+15550100002':null,id===a||id===f||id===g,id===e,id===b||id===d||id===h||id===i?61:1]);
  }
  for(const [x,y] of [[a,b],[a,f],[a,g],[a,h],[a,i]]){
    await db.query('insert into public.follows values ($1,$2),($2,$1)',[x,y]);
  }
  for(const suffix of ['_photogram_friend_battles.sql','_photogram_battle_inbox.sql','_photogram_battle_pagination.sql',
    '_photogram_public_battle_voting.sql','_photogram_battle_leaderboard.sql','_photogram_battle_live_feed.sql']) await migrate(suffix);

  await identify(a);
  const legacy=await rpc('invite_with_visibility',f,'public');
  await identify(f);await accept(legacy);await vote(legacy,f); // Legacy player self-vote, retained
  await admin();
  await migrate('_photogram_fair_battle_core.sql');
  const {rows:[oldVote]}=await db.query('select * from photogram_battle_private.votes where battle_id=$1',[legacy]);
  assert.equal(oldVote.cast_at,null); // No historical time fabricated.

  await identify('', 'anon');
  for(const run of [()=>invite(a,60),()=>get(legacy),()=>vote(legacy,f),()=>rpc('page'),()=>rpc('live_feed'),()=>rpc('leaderboard')])
    await assert.rejects(run(),/permission denied/);
  await identify(f);
  assert.equal((await get(legacy)).rules_version,1);
  assert.deepEqual(await visibleScore(legacy),[0,1]);
  await assert.rejects(vote(legacy,a),/already voted/);
  await identify(a);
  for(const duration of [null,0,61,999,1441]) await assert.rejects(invite(b,duration),/Choose a 1 hour/);
  await assert.rejects(rpc('invite',b),/Refresh Photogram/);
  await assert.rejects(rpc('invite_with_visibility',b,'private'),/explicit public/);
  const short=await invite(b,60), medium=await invite(g,360), compat=await rpc('invite_with_visibility',h,'public');
  await assert.rejects(invite(b,1440),/already open/);
  await assert.rejects(accept(short),/unavailable/);
  const pending=await get(short);
  assert.equal(pending.status,'pending');
  assert.equal(pending.duration_minutes,60);
  assert.equal(pending.rules_version,2);
  assert.equal(pending.results_visible,false);
  assert.ok(Date.parse(pending.ends_at)-Date.now()>23.9*3600000,'pending invite still expires after 24h, not after selected duration');

  await identify(c);
  assert.equal(await get(short),null);
  assert.equal(find((await rpc('page')).items,short),undefined);
  await identify(h);await accept(compat);
  await identify(g);await accept(medium);
  await identify(b);
  await assert.rejects(rpc('respond',short,true),/Refresh Photogram/);
  await accept(short); // Latest accepted, shortest duration.
  await admin();
  for(const [id,duration] of [[short,60],[medium,360],[compat,1440]]) await checkDuration(id,duration);
  await identify(c);
  assert.equal((await rpc('live_feed',12))[0].id,short);
  for(const id of [short,medium,compat]) await assertSurfacesHidden(id);

  const young=await get(short);
  assert.equal(young.vote_block_reason,'account_age_or_verification');
  assert.equal(young.can_vote,false);
  await assert.rejects(vote(short,a),/Verify your email or phone/);
  await identify(noAccount);
  await assert.rejects(vote(short,a),/Verify your email or phone/);
  await identify(a);
  assert.equal((await get(short)).can_vote,true);
  await assert.rejects(vote(short,a),/cannot vote for your own side/);
  assert.equal(await vote(short,b),short);
  assert.deepEqual(await visibleScore(short),[0,1]);
  await identify(b); // Server-aged account, no verification.
  await assert.rejects(vote(short,b),/own side/);
  await vote(short,a);
  assert.deepEqual(await visibleScore(short),[1,1]);

  await identify(d); // Server-aged spectator, still no score before voting.
  assert.equal((await get(short)).can_vote,true);
  await assertSurfacesHidden(short);
  await vote(short,b);
  await admin();
  const selectMine=async()=> (await db.query('select player_id,cast_at from photogram_battle_private.votes where battle_id=$1 and voter_id=$2',[short,d])).rows[0];
  const firstTimestamp=(await selectMine()).cast_at;
  assert.ok(firstTimestamp);
  await identify(d);
  await vote(short,a);
  await vote(short,a); // Same choice is idempotent.
  assert.equal((await get(short)).can_vote,true);
  assert.equal((await get(short)).my_vote,a);
  assert.deepEqual(await visibleScore(short),[2,1]);
  await admin();
  assert.equal((await selectMine()).cast_at.toISOString(),firstTimestamp.toISOString());
  const {rows:[counts]}=await db.query('select count(*)::int as count from photogram_battle_private.votes where battle_id=$1',[short]);
  assert.equal(counts.count,3);

  await identify(e); // Timely verified phone, under one hour old.
  assert.equal((await get(short)).can_vote,true);
  await assertSurfacesHidden(short);
  await vote(short,b);
  assert.deepEqual(await visibleScore(short),[2,2]); // Draw.
  await identify(c);await assertSurfacesHidden(short);
  await admin();
  await db.query('insert into public.user_blocks values ($1,$2)',[b,d]);
  await identify(d);
  assert.equal(await get(short),null);
  await assert.rejects(vote(short,b),/unavailable/);
  await admin();
  await db.query("update photogram_battle_private.battles set ends_at=now()-interval '1 second' where id=$1",[short]);
  await db.query("update photogram_battle_private.battles set ends_at=now()-interval '2 second' where id=$1",[medium]);
  await identify(i); // Did not vote, may now see final totals.
  const final=await get(short);
  assert.equal(final.status,'completed');
  assert.equal(final.can_vote,false);
  assert.equal(final.result_kind,'draw');
  assert.equal(final.winner_id,null);
  assert.deepEqual(await visibleScore(short),[2,2]);
  assert.equal((await get(medium)).result_kind,'draw'); // 0–0 is still a draw.
  assert.deepEqual(await visibleScore(medium),[0,0]);
  const ranked=find(await rpc('leaderboard',50),short);
  assert.deepEqual(ranked,final);
  assert.equal(find(await rpc('live_feed',12),short),undefined);
  await assert.rejects(vote(short,a),/unavailable/);
  await identify(a);await assert.rejects(vote(short,b),/unavailable/);

  await identify(i);await vote(compat,a);
  await admin();
  await db.query("update photogram_battle_private.battles set ends_at=now()-interval '1 second' where id=$1",[compat]);
  await identify(c);
  const winner=await get(compat);
  assert.equal(winner.result_kind,'winner');
  assert.equal(winner.winner_id,a);
  assert.deepEqual(await visibleScore(compat),[1,0]);
  assert.equal(winner.challenger.full_name.startsWith('member'),true);
  await assert.rejects(db.query('select * from photogram_battle_private.votes'),/permission denied/);
  await assert.rejects(db.query('select photogram_battle_private.account_can_vote($1,now())',[a]),/permission denied/);
  console.log('PASS fair Battle SQL: 1/6/24h after acceptance, legacy soft compatibility, 1h/verified/phone eligibility, own-side rejection, cast/switch and first vote time, masked all reads, blocks, expiry, 0–0 and 2–2 draws, winner, latest acceptance, final leaderboard.');
} finally { await db.close(); }
