import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const { PGlite } = createRequire(process.env.PHOTOGRAM_QA_DEPS || import.meta.url)('@electric-sql/pglite');
const db = new PGlite();
const dir = new URL('../supabase/migrations/',import.meta.url);
const ids = [1,2,3,4,5].map(n=>`00000000-0000-4000-8000-00000000000${n}`);
const [alice,bob,cara,dana,erin] = ids;
const login = (id,role='authenticated') => db.exec(`reset role;set request.jwt.claim.sub='${id}';set role ${role}`);
const admin = () => db.exec('reset role');
const scalar = async (sql,args) => (await db.query(sql,args)).rows[0]?.value;
const getPage = (before=null,id=null,size=null) => scalar('select public.photogram_battle_page($1,$2,$3) as value',[before,id,size]);
const after = (p,size) => getPage(p.items.at(-1).created_at,p.items.at(-1).id,size);
const detail = id => scalar('select public.photogram_battle_get($1) as value',[id]);

try {
  await db.exec(`create role authenticated;create role anon;create schema auth;
    create function auth.uid() returns uuid language sql stable as
      $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    grant usage on schema auth to authenticated,anon;
    create table public.profiles(id uuid primary key,username text,full_name text,avatar_url text);
    create table public.follows(follower_id uuid,following_id uuid,primary key(follower_id,following_id));
    create table public.user_blocks(blocker_id uuid,blocked_id uuid,primary key(blocker_id,blocked_id));`);
  for (const [n,id] of ids.entries()) {
    await db.query('insert into profiles values ($1,$2,$2,$3)',[id,`member${n}`,`https://img.example.test/${n}.jpg`]);
  }
  for (const [a,b] of [[alice,bob],[alice,cara],[bob,cara],[alice,dana],[alice,erin]]) {
    await db.query('insert into follows values ($1,$2),($2,$1)',[a,b]);
  }
  await db.query('insert into user_blocks values ($1,$2)',[erin,alice]);
  const files = readdirSync(dir);
  for (const suffix of ['_photogram_friend_battles.sql','_photogram_battle_inbox.sql','_photogram_battle_pagination.sql']) {
    const path = files.filter(name=>name.endsWith(suffix));
    assert.equal(path.length,1);
    await db.exec(readFileSync(new URL(path[0],dir),'utf8'));
  }

  // The dominant half of the rows share one exact timestamp, so using only
  // a time cursor would skip some of these. UUID is the stable tie-breaker.
  await db.query(`
    insert into photogram_battle_private.battles (id,challenger_id,opponent_id,status,created_at,ends_at)
    select md5('history '||g)::uuid, case when g%2=0 then $1::uuid else $2::uuid end,
      case when g%2=1 then $1::uuid else $2::uuid end, 'completed',
      '2026-12-20T07:00:01.235461Z'::timestamptz - make_interval(secs=>case when g<90 then 0 else g end),
      '2026-12-20T09:00:01Z'::timestamptz
    from generate_series(1,129) g`,[alice,bob]);
  const sorted = (await db.query('select id from photogram_battle_private.battles order by created_at desc,id desc')).rows.map(x=>x.id);
  const pending = await scalar(`insert into photogram_battle_private.battles (challenger_id,opponent_id, status)
    values ($1,$2,'pending') returning id as value`,[alice,bob]);
  const blocked = await scalar(`insert into photogram_battle_private.battles (challenger_id,opponent_id,status)
    values ($1,$2,'completed') returning id as value`,[alice,erin]);
  const oneSide = await scalar(`insert into photogram_battle_private.battles (challenger_id,opponent_id,status)
    values ($1,$2,'completed') returning id as value`,[alice,dana]);

  await login('', 'anon');
  await assert.rejects(getPage(),/permission denied/);
  await login('');
  assert.deepEqual(await getPage(), {items:[],has_more:false});
  await login(erin);
  assert.deepEqual(await getPage(), {items:[],has_more:false});
  await login(dana);
  assert.deepEqual((await getPage()).items.map(x=>x.id),[oneSide]);
  assert.equal((await getPage()).has_more,false);

  await login(cara);
  await assert.rejects(getPage('2026-12-20T07:00:01Z',null),/Both battle cursor fields/);
  await assert.rejects(getPage(null,sorted[0]),/Both battle cursor fields/);
  const byDefaults = await scalar('select public.photogram_battle_page() as value');
  assert.equal(byDefaults.items.length,25);
  assert.equal(byDefaults.has_more,true);
  assert.equal(byDefaults.items[0].viewer_role,'spectator');
  assert.deepEqual(byDefaults.items[0],await detail(sorted[0]));
  assert.ok(byDefaults.items[0].created_at.includes('.235461')); // keep DB timestamp precision
  assert.equal((await getPage(null,null,0)).items.length,1);
  const p1 = await getPage(null,null,999);
  assert.equal(p1.items.length,50);
  assert.equal(p1.has_more,true);
  const p2 = await after(p1,50);
  assert.equal(p2.items.length,50);
  assert.equal(p2.has_more,true);
  const p3 = await after(p2,50);
  assert.equal(p3.items.length,29);
  assert.equal(p3.has_more,false);
  assert.deepEqual(await after(p3,50),{items:[],has_more:false});
  assert.deepEqual([...p1.items,...p2.items,...p3.items].map(x=>x.id),sorted);
  assert.equal((await scalar('select public.photogram_battle_list() as value')).length,100);

  await login(bob);
  assert.deepEqual((await getPage(null,null,1)).items.map(x=>x.id),[pending]);
  assert.equal((await getPage(null,null,1)).items[0].viewer_role,'opponent');
  await login(alice);
  assert.deepEqual((await getPage(null,null,3)).items.slice(0,2).map(x=>x.id),[oneSide,pending]);
  assert.equal((await getPage(null,null,3)).items.some(x=>x.id===blocked),false);

  // A revoked relation hides old history from spectators and might eliminate the
  // peek row, but must never create a false has_more signal.
  await admin();
  await db.query('insert into user_blocks values ($1,$2)',[bob,cara]);
  await login(cara);
  assert.deepEqual(await getPage(null,null,1),{items:[],has_more:false});
  await login(alice);
  const exactTail = await getPage(p2.items.at(-1).created_at,p2.items.at(-1).id,29);
  assert.equal(exactTail.items.length,29);
  assert.equal(exactTail.has_more,false);

  console.log('Battle pagination SQL passed: 129 real rows, microsecond timestamp ties, stable exclusive cursor, no overflow rows, exact has_more and bounds, roles/blocks/profiles, legacy RPC intact.');
} finally {
  await db.close();
}
