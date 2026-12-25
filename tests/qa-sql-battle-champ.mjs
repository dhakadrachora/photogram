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
  await migrate('_photogram_battle_champ.sql');
  const champ=id=>db.query('select photogram_battle_champ($1) as champ',[id]).then(r=>r.rows[0].champ);
  await identify('', 'anon');await assert.rejects(champ(a),/permission denied/);await admin();
  async function seed(visibility='public',tie=false,invalid=false){const id=(await db.query("insert into photogram_battle_private.battles(challenger_id,opponent_id,status,visibility,rules_version,accepted_at,ends_at) values($1,$2,'completed',$3,case when $3='private' then 1 else 2 end,now()-interval '2 days',now()-interval '1 day') returning id",[a,b,visibility])).rows[0].id;await db.query("insert into photogram_battle_private.votes(battle_id,voter_id,player_id,cast_at) values($1,$2,$3,now()-interval '30 hours')",[id,invalid?a:c,a]);if(tie)await db.query("insert into photogram_battle_private.votes(battle_id,voter_id,player_id,cast_at) values($1,$2,$3,now()-interval '30 hours')",[id,d,b]);return id;}
  await seed();await seed();await seed('private');await seed('public',true);await seed('public',false,true);
  await identify(a);assert.equal(await champ(a),false);await admin();await seed();await identify(a);assert.equal(await champ(a),true);assert.equal(await champ(b),false);await identify(c);assert.equal(await champ(a),true);
  await identify(f);assert.equal(await champ(a),false,'block with opponent excludes hidden match');
  console.log('PASS complete authorized 3-wins badge; no fake/private/tied/blocked/self-vote credit');
} finally {await db.close();}
