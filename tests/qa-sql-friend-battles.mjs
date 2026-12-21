import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';

const { PGlite } = createRequire(process.env.PHOTOGRAM_QA_DEPS || process.cwd() + '/package.json')('@electric-sql/pglite');
const db = new PGlite();
const uid = n => `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`;
const [alice,bob,shared,stranger,oneWay,blocked] = Array.from({length: 6}, (_, i) => uid(i+1));
const say = async (sql,args) => (await db.query(sql,args)).rows[0]?.result;
const identify = (role,id='') => db.exec(`reset role;set request.jwt.claim.sub='${id}';set role ${role};`);
const root = () => db.exec('reset role');
const list = () => say('select public.photogram_battle_list() as result');
const friends = () => say('select public.photogram_battle_friends() as result');
const invite = id => say('select public.photogram_battle_invite($1) as result',[id]);
const respond = (id,accepted) => say('select public.photogram_battle_respond($1,$2) as result',[id,accepted]);
const vote = (id,player) => say('select public.photogram_battle_vote($1,$2) as result',[id,player]);

try {
  await db.exec(`
    create role anon; create role authenticated; create schema auth;
    create function auth.uid() returns uuid language sql stable as
      'select nullif(current_setting(''request.jwt.claim.sub'',true),'''')::uuid';
    grant usage on schema auth to anon,authenticated;
    create table profiles(id uuid primary key,username text,full_name text,avatar_url text,email text);
    create table follows(follower_id uuid not null,following_id uuid not null,primary key(follower_id,following_id));
    create table user_blocks(blocker_id uuid not null,blocked_id uuid not null,primary key(blocker_id,blocked_id));
    alter table user_blocks enable row level security;
    grant select on user_blocks to authenticated;
    create policy only_seen_by_blocker on user_blocks to authenticated using (blocker_id=auth.uid());
  `);
  for (const [i,id] of [alice,bob,shared,stranger,oneWay,blocked].entries()) {
    await db.query('insert into profiles values ($1,$2,$2,$3,$4)',[id,`friend${i}`,i===1?null:`https://images.example.test/${i}.png`,'private@example.test']);
  }
  for (const [a,b] of [[alice,bob],[alice,shared],[bob,shared],[alice,blocked],[alice,stranger]]) {
    await db.query('insert into follows values ($1,$2),($2,$1)',[a,b]);
  }
  await db.query('insert into follows values ($1,$2)',[alice,oneWay]);
  await db.query('insert into user_blocks values ($1,$2)',[blocked,alice]);
  await db.exec(fs.readFileSync(process.argv[2] || new URL('../supabase/migrations/',import.meta.url).pathname + fs.readdirSync('supabase/migrations').find(name=>name.endsWith('_photogram_friend_battles.sql')),'utf8'));

  await identify('anon');
  await assert.rejects(list(),/permission denied/);
  await assert.rejects(invite(bob),/permission denied/);
  await identify('authenticated');
  assert.deepEqual(await list(),[]);
  await assert.rejects(invite(bob),/only invite/);

  await identify('authenticated',alice);
  assert.deepEqual((await friends()).map(x=>x.id),[bob,shared,stranger]);
  assert.equal((await friends())[0].avatar_url,'/avatar-default.svg');
  assert.equal((await friends())[0].email,undefined);
  await assert.rejects(db.query('select * from photogram_battle_private.battles'),/permission denied/);
  await assert.rejects(invite(alice),/only invite/);
  await assert.rejects(invite(oneWay),/only invite/);
  await assert.rejects(invite(blocked),/only invite/);
  const id = await invite(bob);
  await assert.rejects(invite(bob),/already open/);
  await assert.rejects(respond(id,true),/unavailable/);

  await identify('authenticated',shared);
  assert.deepEqual(await list(),[]);
  await assert.rejects(vote(id,bob),/unavailable/);
  await assert.rejects(respond(id,true),/unavailable/);

  await identify('authenticated',bob);
  let [b] = await list();
  assert.equal(b.status,'pending');
  assert.equal(b.viewer_role,'opponent');
  assert.equal(b.challenger.avatar_url,'https://images.example.test/0.png');
  assert.equal(b.opponent.avatar_url,'/avatar-default.svg');
  assert.deepEqual(Object.keys(b.opponent).sort(),['avatar_url','full_name','id','username']);
  await assert.rejects(invite(alice),/already open/);
  await assert.rejects(respond(id,null),/unavailable/);
  assert.equal(await respond(id,true),id);
  await assert.rejects(respond(id,false),/unavailable/);
  await assert.rejects(vote(id,bob),/unavailable/);

  await identify('authenticated',stranger);
  assert.deepEqual(await list(),[]); // friends with only Alice
  await assert.rejects(vote(id,alice),/unavailable/);
  await identify('authenticated',shared);
  [b] = await list();
  assert.equal(b.status,'active');
  assert.equal(b.can_vote,true);
  assert.equal(b.viewer_role,'spectator');
  assert.ok(Date.parse(b.ends_at)-Date.now()>23.9*3600000);
  await assert.rejects(vote(id,shared),/unavailable/);
  await assert.rejects(vote(id,null),/unavailable/);
  assert.equal(await vote(id,bob),id);
  await assert.rejects(vote(id,alice),/already voted/);
  [b] = await list();
  assert.equal(b.my_vote,bob);
  assert.equal(b.can_vote,false);
  assert.equal(b.opponent_votes,1);
  assert.equal(b.challenger_votes,0);

  await root();
  await db.query('update profiles set avatar_url=$1 where id=$2',['https://images.example.test/current.png',bob]);
  await identify('authenticated',alice);
  assert.equal((await list())[0].opponent.avatar_url,'https://images.example.test/current.png');
  await root();
  await db.query('insert into user_blocks values ($1,$2)',[bob,shared]);
  await identify('authenticated',shared);
  assert.deepEqual(await list(),[]);
  await root();
  await db.query('delete from user_blocks where blocker_id=$1 and blocked_id=$2',[bob,shared]);
  await db.query('insert into user_blocks values ($1,$2)',[alice,bob]);
  await identify('authenticated',bob);
  assert.deepEqual(await list(),[]);
  await assert.rejects(invite(alice),/only invite/);
  await identify('authenticated',shared);
  assert.deepEqual(await list(),[]);
  await root();
  await db.query('delete from user_blocks where blocker_id=$1 and blocked_id=$2',[alice,bob]);
  await db.query("update photogram_battle_private.battles set ends_at=now()-interval '1 hour' where id=$1",[id]);
  await identify('authenticated',shared);
  assert.equal((await list())[0].status,'completed');
  await assert.rejects(vote(id,alice),/unavailable/);

  await identify('authenticated',alice);
  const next = await invite(bob);
  assert.notEqual(id,next);
  await identify('authenticated',bob);
  await respond(next,false);
  assert.equal((await list()).find(x=>x.id===next).status,'declined');
  await identify('authenticated',alice);
  await assert.rejects(invite(bob),/wait 24 hours/);
  await root();
  await db.query("update photogram_battle_private.battles set ends_at=now()-interval '25 hours' where id=$1",[next]);
  await identify('authenticated',alice);
  const pending = await invite(bob);
  await root();
  await db.query("update photogram_battle_private.battles set ends_at=now()-interval '1 minute' where id=$1",[pending]);
  await identify('authenticated',bob);
  assert.equal((await list()).find(x=>x.id===pending).status,'expired');
  await assert.rejects(respond(pending,true),/unavailable/);
  await root();
  await db.query('delete from profiles where id=$1',[bob]);
  await identify('authenticated',alice);
  assert.deepEqual(await list(),[]);
  console.log('Friend battle isolated SQL passed: privacy, mutual-follow/block, invite/duplicate/consent/decline, vote eligibility + once, expiry, current DP + fallback, profile deletion.');
} finally {
  await db.close();
}
