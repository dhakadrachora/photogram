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
const page=(before=null,id=null,size=null)=>rpc('page',before,id,size);
const get=id=>rpc('get',id);
const open=(friend,scope='public')=>rpc('invite_with_visibility',friend,scope);
const accept=id=>rpc('accept_public',id);
const respond=(id,value)=>rpc('respond',id,value);
const vote=(id,player)=>rpc('vote',id,player);
const find=(rows,id)=>rows.some(x=>x.id===id);
async function migrate(suffix){
  const matching=files.filter(x=>x.endsWith(suffix)); assert.equal(matching.length,1);
  await db.exec(readFileSync(new URL(matching[0],dir),'utf8'));
}
try {
  await db.exec(`
    create role authenticated;create role anon;create schema auth;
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
  await identify(a);
  const old=await rpc('invite',b);
  await admin();
  await migrate('_photogram_public_battle_voting.sql');

  await identify('', 'anon');
  for(const fn of [page(),get(old),open(a),accept(old),vote(old,a),rpc('invite',b),rpc('list'),rpc('pending_invites')]){
    await assert.rejects(fn,/permission denied/);
  }

  await identify(a);
  assert.equal((await get(old)).visibility,'private');
  await assert.rejects(rpc('invite',e),/Refresh Photogram/);
  await assert.rejects(open(e,'private'),/require explicit public visibility/);
  await assert.rejects(open(e,null),/require explicit public visibility/);
  await assert.rejects(open(d),/only invite a friend/);
  await assert.rejects(db.query('select photogram_battle_private.invite($1)',[e]),/permission denied/);
  const pending=await open(e);
  await assert.rejects(open(e),/already open/);
  await assert.rejects(accept(pending),/unavailable/);
  assert.equal((await get(pending)).visibility,'public');
  assert.equal((await get(pending)).can_vote,false);
  await assert.rejects(vote(pending,a),/unavailable/);

  await identify(d);
  assert.equal(await get(old),null);
  assert.equal(await get(pending),null);
  assert.deepEqual(await rpc('list'),[]);
  assert.deepEqual(await page(),{items:[],has_more:false});
  await assert.rejects(respond(pending,true),/Invitation unavailable/);
  await assert.rejects(vote(pending,a),/unavailable/);

  await identify(b);
  await assert.rejects(accept(old),/unavailable/);
  assert.equal(await respond(old,true),old);
  await assert.rejects(vote(old,b),/unavailable/); // legacy non-player rule
  await identify(c);
  assert.equal((await get(old)).can_vote,true);
  assert.equal(await vote(old,a),old);
  await identify(d);
  assert.equal(await get(old),null);
  await assert.rejects(vote(old,a),/unavailable/);

  await identify(e);
  assert.deepEqual((await rpc('pending_invites')).map(x=>[x.id,x.visibility]),[[pending,'public']]);
  await assert.rejects(respond(pending,true),/Refresh Photogram/);
  assert.equal((await get(pending)).status,'pending');
  assert.equal(await accept(pending),pending);
  await assert.rejects(accept(pending),/unavailable/);
  assert.deepEqual(await rpc('pending_invites'),[]);
  let match=await get(pending);
  assert.equal(match.viewer_role,'opponent');
  assert.equal(match.can_vote,true);
  assert.equal(await vote(pending,e),pending);
  await assert.rejects(vote(pending,a),/already voted/);

  await identify(a);
  assert.equal((await get(pending)).viewer_role,'challenger');
  assert.equal(await vote(pending,a),pending);
  await identify(d);
  match=await get(pending);
  assert.equal(match.visibility,'public');
  assert.equal(match.viewer_role,'spectator');
  assert.equal(match.can_vote,true);
  assert.deepEqual(Object.keys(match.challenger).sort(),['avatar_url','full_name','id','username']);
  assert.deepEqual((await page()).items,[match]);
  assert.deepEqual(await rpc('list'),[match]);
  assert.equal(await vote(pending,a),pending);
  assert.deepEqual([(await get(pending)).challenger_votes,(await get(pending)).opponent_votes],[2,1]);
  assert.equal((await get(pending)).can_vote,false);
  await assert.rejects(vote(pending,e),/already voted/);
  await assert.rejects(vote(pending,d),/unavailable/);

  await identify(withoutProfile);
  assert.equal(await get(pending),null);
  assert.deepEqual(await page(),{items:[],has_more:false});
  await assert.rejects(vote(pending,a),/unavailable/);

  for(const [blocker,blocked] of [[e,d],[d,a],[e,a]]){
    await admin();
    await db.query('insert into user_blocks values ($1,$2)',[blocker,blocked]);
    await identify(d);
    assert.equal(await get(pending),null);
    assert.equal(find((await page()).items,pending),false);
    await assert.rejects(vote(pending,a),/unavailable/);
    await admin();
    await db.query('delete from user_blocks where blocker_id=$1 and blocked_id=$2',[blocker,blocked]);
  }

  await admin();
  await db.query("update photogram_battle_private.battles set ends_at=now()-interval '1 minute' where id=$1",[pending]);
  await identify(d);
  assert.equal((await get(pending)).status,'completed');
  assert.equal((await get(pending)).can_vote,false);
  assert.equal((await page()).items[0].status,'completed');
  await assert.rejects(vote(pending,e),/unavailable/);

  await identify(a);
  const declined=await open(f), cancelled=await open(g), expired=await open(h);
  await rpc('cancel',cancelled);
  await identify(f);
  assert.equal(await respond(declined,false),declined);
  await admin();
  await db.query("update photogram_battle_private.battles set ends_at=now()-interval '1 minute' where id=$1",[expired]);
  await identify(h);
  assert.equal((await get(expired)).status,'expired');
  await assert.rejects(accept(expired),/unavailable/);
  await identify(d);
  for(const id of [declined,cancelled,expired]) {
    assert.equal(await get(id),null);
    assert.equal(find((await page()).items,id),false);
    await assert.rejects(vote(id,a),/unavailable/);
  }

  // History must continue after a short page, including ties, and must never
  // use inaccessible rows as a next-page signal.
  await admin();
  await db.query(`
    insert into photogram_battle_private.battles(id,challenger_id,opponent_id,status,visibility,created_at)
    select md5('public history '||n)::uuid,$1,$2,'completed','public',
      '2026-12-20T00:00:00.000001Z'::timestamptz from generate_series(1,53) n
  `,[a,e]);
  await identify(d);
  const p1=await page(null,null,25), q=p1.items.at(-1);
  const p2=await page(q.created_at,q.id,25), r=p2.items.at(-1);
  const p3=await page(r.created_at,r.id,25);
  assert.deepEqual([p1.items.length,p2.items.length,p3.items.length],[25,25,4]);
  assert.deepEqual([p1.has_more,p2.has_more,p3.has_more],[true,true,false]);
  assert.equal(new Set([...p1.items,...p2.items,...p3.items].map(x=>x.id)).size,54);
  assert.equal([...p1.items,...p2.items,...p3.items].every(x=>x.visibility==='public'&&x.status==='completed'),true);

  console.log('PASS public Battle: explicit invite and acceptance, legacy private consent, signed-out and outsiders before acceptance, signed-in guest/player one vote, bilateral blocks, no pending/declined/cancelled/expired invite disclosure, public completed history, data minimization and pagination.');
} finally {
  await db.close();
}
