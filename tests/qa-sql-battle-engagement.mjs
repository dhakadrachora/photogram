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
  const active='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1';
  const pending='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2';
  const privateBattle='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3';
  const list=(battle=active,size=20)=>rpc('comments_list',battle,size);
  const add=(content,battle=active)=>rpc('comment_add',battle,content);
  const badge=(profile)=>rpc('voter_badge',profile);
  await db.query(`insert into photogram_battle_private.battles(id,challenger_id,opponent_id,status,visibility)
    values ($1,$4,$5,'active','public'),($2,$4,$6,'pending','public'),($3,$4,$7,'active','private')`,[active,pending,privateBattle,a,b,e,g]);
  await db.query('update photogram_battle_private.battles set rules_version=2 where id=$1',[active]);
  await db.query("insert into auth.users(id,created_at) values ($1,now()-interval '2 hours'),($2,now()-interval '2 hours')",[d,c]);
  await identify('', 'anon');
  await assert.rejects(list(),/permission denied/);
  await assert.rejects(badge(d),/permission denied/);
  await identify(withoutProfile);
  assert.deepEqual(await list(),[]);
  await assert.rejects(add('hello'),/vote/i);
  await identify(d);
  assert.deepEqual(await list(),[]);
  await assert.rejects(add('hello'),/vote/i);
  await assert.rejects(db.query('select * from photogram_battle_private.battle_comments'),/permission denied/);
  await admin();
  await db.query(`insert into photogram_battle_private.votes(battle_id,voter_id,player_id,cast_at)
    values ($1,$3,$4,now()),($2,$3,$4,now())`,[pending,privateBattle,d,a]);
  await identify(c);
  assert.equal(await rpc('vote',active,a),active);
  await identify(d);
  assert.equal(await rpc('vote',active,a),active);
  await admin();
  const firstCast=(await db.query("select cast_at::text as original from photogram_battle_private.votes where battle_id=$1 and voter_id=$2",[active,d])).rows[0].original;
  await identify(d);
  assert.equal(await rpc('vote',active,b),active);
  await admin();
  assert.deepEqual((await db.query("select cast_at::text as original,player_id from photogram_battle_private.votes where battle_id=$1 and voter_id=$2",[active,d])).rows[0],{original:firstCast,player_id:b});
  await identify(d);
  await assert.rejects(add('hello',privateBattle),/vote/i);
  await assert.rejects(add('hello',pending),/vote/i);
  await assert.rejects(add(' \n\t '),/280 characters/);
  await assert.rejects(add('🙂'.repeat(281)),/280 characters/);
  const first=await add(' नमस्ते <img onerror="alert(1)"> ');
  const own=(await list())[0];
  assert.equal(own.id,first);
  assert.equal(own.mine,true);
  assert.equal(own.body,'नमस्ते <img onerror="alert(1)">');
  assert.equal(own.author.id,d);
  assert.equal(Object.hasOwn(own.author,'email'),false);
  await identify(c);
  assert.equal((await list())[0].mine,false);
  assert.equal(await rpc('comment_delete',first),false);
  assert.equal(await rpc('comment_report',first,'harassment'),true);
  assert.equal(await rpc('comment_report',first,'spam'),false);
  await admin();
  assert.equal((await db.query('select count(*)::int n from photogram_battle_private.battle_comment_reports')).rows[0].n,1);
  for(const [x,y] of [[c,d],[d,c],[a,c]]) {
    await db.query('insert into public.user_blocks values ($1,$2)',[x,y]);
    await identify(c);
    assert.deepEqual(await list(),[]);
    assert.equal(await rpc('comment_report',first,'other'),false);
    await admin();
    await db.query('delete from public.user_blocks where blocker_id=$1 and blocked_id=$2',[x,y]);
  }
  await identify(d);
  assert.equal(await rpc('comment_report',first,'spam'),false);
  await add('second'); await add('third'); await add('fourth');
  assert.equal((await list(active,2)).length,2);
  await assert.rejects(add('fifth'),/comment limit/i);
  assert.equal(await rpc('comment_delete',first),true);
  assert.equal(await rpc('comment_delete',first),false);
  await assert.rejects(add('fifth'),/comment limit/i);
  await admin();
  await db.query("update photogram_battle_private.battle_comment_rate set window_start=clock_timestamp()-interval '2 minutes' where author_id=$1",[d]);
  await identify(d);
  await add('after the limit resets');
  await identify(h);
  assert.deepEqual(await list(),[]);

  await admin();
  await db.query(`
    insert into photogram_battle_private.battles(id,challenger_id,opponent_id,status,visibility,rules_version)
    select md5('badge '||n)::uuid,$1,$2,'completed','public',2 from generate_series(0,13) n;
  `,[a,b]);
  const fillDays=(from,to)=>db.query(`
    insert into photogram_battle_private.votes(battle_id,voter_id,player_id,cast_at)
    select md5('badge '||n)::uuid,$1,$2,date_trunc('day',now() at time zone 'UTC') at time zone 'UTC'
      -least(n,6)*interval '1 day' from generate_series($3::int,$4::int) n
  `,[d,a,from,to]);
  await fillDays(0,2);
  await identify(d);
  assert.equal(await badge(d),'active_voter');
  assert.equal(await badge(a),null);
  await admin();
  await fillDays(3,6);
  await fillDays(7,13);
  await db.query(`insert into photogram_battle_private.votes(battle_id,voter_id,player_id,cast_at)
    select md5('badge '||n)::uuid,$1,$2,date_trunc('day',now() at time zone 'UTC') at time zone 'UTC'
    -n*interval '1 day' from generate_series(0,6) n`,[a,b]);
  await identify(c);
  assert.equal(await badge(d),'top_judge');
  assert.equal(await badge(a),null); // Participating in the battle never earns spectator badge credit.
  await admin();
  await db.query(`update photogram_battle_private.votes set player_id=$1 
    where battle_id=md5('badge 0')::uuid and voter_id=$2`,[b,d]);
  await identify(d);
  assert.equal(await badge(d),'top_judge');
  await admin();
  await db.query('insert into public.user_blocks values ($1,$2)',[d,c]);
  await identify(c);
  assert.equal(await badge(d),null);
  await admin();
  await db.query(`delete from photogram_battle_private.votes where voter_id=$1 and battle_id=md5('badge 1')::uuid`,[d]);
  await identify(d);
  assert.equal(await badge(d),null);
  console.log('PASS engagement RPCs: comment access, payload, block/privacy boundaries, reporting, actor-only deletion, rate budget, and consecutive UTC spectator-vote badges.');
} finally {
  await db.close();
}
