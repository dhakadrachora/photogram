import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const { PGlite } = createRequire(process.env.PHOTOGRAM_QA_DEPS || import.meta.url)('@electric-sql/pglite');
const db = new PGlite();
const migrationDir = new URL('../supabase/migrations/',import.meta.url);
async function migrate(suffix) {
  const matches = readdirSync(migrationDir).filter(name=>name.endsWith(suffix));
  assert.equal(matches.length,1);
  await db.exec(readFileSync(new URL(matches[0],migrationDir),'utf8'));
}
const [alice,bob,cara,outsider] = [1,2,3,4].map(n=>`00000000-0000-4000-8000-00000000000${n}`);
const scalar = async (sql,args) => (await db.query(sql,args)).rows[0]?.value;
const user = (id,role='authenticated') => db.exec(`reset role;set request.jwt.claim.sub='${id}';set role ${role}`);
const admin = () => db.exec('reset role');
const invite = id => scalar('select public.photogram_battle_invite($1) as value',[id]);
const respond = (id,ok) => scalar('select public.photogram_battle_respond($1,$2) as value',[id,ok]);
const cancel = id => scalar('select public.photogram_battle_cancel($1) as value',[id]);
const detail = id => scalar('select public.photogram_battle_get($1) as value',[id]);
const list = () => scalar('select public.photogram_battle_list() as value');
const inbox = () => scalar('select public.photogram_battle_pending_invites() as value');
const matches = async id => assert.deepEqual(await detail(id),(await list()).find(b=>b.id===id));

try {
  await db.exec(`create role authenticated; create role anon; create schema auth;
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    grant usage on schema auth to authenticated,anon;
    create table public.profiles (id uuid primary key,username text,full_name text,avatar_url text);
    create table public.follows (follower_id uuid,following_id uuid, primary key (follower_id, following_id));
    create table public.user_blocks (blocker_id uuid,blocked_id uuid, primary key (blocker_id, blocked_id));`);
  for (const [n,id] of [alice,bob,cara,outsider].entries()) {
    await db.query('insert into profiles values ($1,$2,$2,$3)',[id,`member${n}`,`https://img.example.test/${n}.jpg`]);
  }
  for (const [a,b] of [[alice,bob],[alice,cara],[bob,cara]]) {
    await db.query('insert into follows values ($1,$2),($2,$1)',[a,b]);
  }
  await migrate('_photogram_friend_battles.sql');
  await user(alice);
  const original = await invite(bob);
  await admin();
  await migrate('_photogram_battle_inbox.sql');

  await user('', 'anon');
  await assert.rejects(detail(original),/permission denied/);
  await assert.rejects(inbox(),/permission denied/);
  await assert.rejects(cancel(original),/permission denied/);
  await user('');
  assert.equal(await detail(original),null);
  assert.deepEqual(await inbox(),[]);
  await assert.rejects(cancel(original),/unavailable/);

  await user(alice);
  await matches(original); // Legacy row created before migration.
  assert.deepEqual(await inbox(),[]);
  assert.equal((await detail(original)).status,'pending');
  await user(cara);
  assert.equal(await detail(original),null); // Shared friends cannot see pending.
  await user(outsider);
  assert.equal(await detail(original),null);
  assert.deepEqual(await inbox(),[]);
  await assert.rejects(cancel(original),/unavailable/);

  await user(bob);
  assert.equal((await inbox()).length,1);
  assert.deepEqual((await inbox())[0],await detail(original));
  await matches(original);
  await assert.rejects(cancel(original),/unavailable/);

  await user(alice);
  assert.equal(await cancel(original),original);
  assert.equal((await detail(original)).status,'cancelled');
  await matches(original);
  await assert.rejects(cancel(original),/unavailable/);
  await user(bob);
  assert.deepEqual(await inbox(),[]);
  await assert.rejects(respond(original,true),/unavailable/);

  await user(alice);
  const active = await invite(bob); // Cancellation correctly releases open-pair slot.
  await user(bob);
  await respond(active,true);
  assert.deepEqual(await inbox(),[]);
  await user(alice);
  await assert.rejects(cancel(active),/unavailable/);
  await user(cara);
  await matches(active);
  assert.equal((await detail(active)).can_vote,true);
  await scalar('select public.photogram_battle_vote($1,$2) as value',[active,bob]);
  assert.equal((await detail(active)).my_vote,bob);
  assert.equal((await detail(active)).can_vote,false);
  await admin();
  await db.query('update profiles set avatar_url=$1 where id=$2',['https://img.example.test/latest.jpg',bob]);
  await user(cara);
  assert.equal((await detail(active)).opponent.avatar_url,'https://img.example.test/latest.jpg');
  await user(outsider);
  assert.equal(await detail(active),null);
  await admin();
  await db.query('insert into user_blocks values ($1,$2)',[bob,cara]);
  await user(cara);
  assert.equal(await detail(active),null);

  await admin();
  await db.query("update photogram_battle_private.battles set ends_at=now()-interval '1 minute' where id=$1",[active]);
  await user(bob);
  assert.equal((await detail(active)).status,'completed');

  await user(alice);
  const expired = await invite(bob);
  await admin();
  await db.query("update photogram_battle_private.battles set ends_at=now()-interval '1 minute' where id=$1",[expired]);
  await user(alice);
  await assert.rejects(cancel(expired),/unavailable/);
  assert.equal((await detail(expired)).status,'expired');
  await user(bob);
  assert.deepEqual(await inbox(),[]);
  await user(alice);
  const blocked = await invite(bob);
  await admin();
  await db.query('insert into user_blocks values ($1,$2)',[bob,alice]);
  await user(bob);
  assert.deepEqual(await inbox(),[]);
  assert.equal(await detail(blocked),null);
  await user(alice);
  assert.equal(await cancel(blocked),blocked); // A sender can retract their own hidden request.

  // Prove an authorized deep link and inbox remain useful beyond feed's 100-row cap.
  await admin();
  await db.exec(`
    insert into profiles (id,username) select md5('synthetic sender '||x)::uuid,'sender'||x from generate_series(1,101) x;
    insert into follows select p.id,'${bob}' from profiles p where p.username like 'sender%'
    union all select '${bob}',p.id from profiles p where p.username like 'sender%';
    insert into photogram_battle_private.battles (challenger_id,opponent_id,created_at)
      select p.id,'${bob}',now()-make_interval(mins=>substr(p.username,7)::integer)
      from profiles p where p.username like 'sender%';
  `);
  await user(bob);
  assert.equal((await list()).length,100);
  const all = await inbox();
  assert.equal(all.length,101);
  const last = all.at(-1);
  assert.equal(last.challenger.username,'sender101');
  assert.equal((await list()).some(b=>b.id===last.id),false);
  assert.deepEqual(await detail(last.id),last);
  await user(outsider);
  assert.equal(await detail(last.id),null);
  console.log('Battle inbox/detail/cancel SQL passed: oldest 101st invite, pre-migration row, same safe detail and list payloads, ownership, eligibility, expiry, block and cancel/accept transitions.');
} finally {
  await db.close();
}
