// Isolated, disposable database. No access to production or real profile images.
import assert from 'node:assert/strict';
import {readdirSync,readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const {PGlite}=createRequire(process.env.PHOTOGRAM_QA_DEPS||import.meta.url)('@electric-sql/pglite');
const db=new PGlite();
const dir=new URL('../supabase/migrations/',import.meta.url);
const files=readdirSync(dir);
const [a,b,c]=[1,2,3].map(i=>'00000000-0000-4000-8000-'+String(i).padStart(12,'0'));
const path=(id,hash='a')=>'allow_profile_photos/'+id+'/'+hash.repeat(64)+'.webp';
const url=(id,hash='a')=>'https://negjfiphkawgzoyyrqog.supabase.co/storage/v1/object/public/media/'+path(id,hash);
const as=async(id='',role='authenticated')=>db.exec(`reset role;set request.jwt.claim.sub='${id}';set role ${role};`);
const reset=()=>db.exec("reset role;set request.jwt.claim.sub='';");
const rpc=async(name,...args)=>(await db.query(`select public.photogram_battle_${name}(${args.map((_,i)=>'$'+(i+1)).join(',')}) as value`,args)).rows[0].value;
const count=async(table)=>Number((await db.query(`select count(*) n from ${table}`)).rows[0].n);
const update=(id,avatar)=>db.query('update public.profiles set avatar_url=$2 where id=$1',[id,avatar]);
const put=(name,mime='image/webp',bucket='media')=>db.query("insert into storage.objects(bucket_id,name,metadata) values($1,$2,jsonb_build_object('mimetype',$3::text,'size',1024))",[bucket,name,mime]);
try{
 await db.exec(`
  create role anon;create role authenticated;create schema auth;create schema storage;
  grant usage on schema auth,storage to anon,authenticated;
  create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
  create table auth.users(id uuid primary key,email text,phone text,email_confirmed_at timestamptz,phone_confirmed_at timestamptz,created_at timestamptz);
  create table public.profiles(id uuid primary key,username text,full_name text,avatar_url text,is_verified boolean,email text);
  create table public.follows(follower_id uuid,following_id uuid,primary key(follower_id,following_id));
  create table public.user_blocks(blocker_id uuid,blocked_id uuid,primary key(blocker_id,blocked_id));
  create table public.messages(id integer generated always as identity,sender_id uuid,receiver_id uuid,media_path text,media_url text);
  create table storage.objects(bucket_id text,name text,metadata jsonb,primary key(bucket_id,name));
  grant select,update on profiles to authenticated;
  grant select,insert,update on messages,storage.objects to anon,authenticated;
  alter table messages enable row level security;
  alter table storage.objects enable row level security;
  create policy prior_messages on messages for all to anon,authenticated using(true) with check(true);
  create policy prior_storage on storage.objects for all to anon,authenticated using(true) with check(true);
 `);
 for(const table of ['posts','post_media','likes','comments','saved_posts']){
  await db.exec(`create table public.${table}(id integer);insert into public.${table} values(1);grant select,insert,update,delete on public.${table} to anon,authenticated;alter table public.${table} enable row level security;create policy prior_access on public.${table} for all to anon,authenticated using(true) with check(true);`);
 }
 for(const [i,id] of [a,b,c].entries()){
  await db.query("insert into profiles values($1,$2,$2,'/avatar-default.svg',true,null)",[id,'fixture'+i]);
  await db.query("insert into auth.users(id,email,email_confirmed_at,created_at) values($1,$2,now(),now()-interval '2 hours')",[id,'fixture'+i+'@example.test']);
 }
 await db.query('insert into follows values($1,$2),($2,$1)',[a,b]);
 for(const suffix of ['friend_battles','battle_inbox','battle_pagination','public_battle_voting','battle_leaderboard','battle_live_feed','fair_battle_core','battle_engagement','battle_dp_only']){
  const matching=files.filter(f=>f.endsWith('_photogram_'+suffix+'.sql'));assert.equal(matching.length,1);
  await db.exec(readFileSync(new URL(matching[0],dir),'utf8'));
 }
 await as(a);
 for(const table of ['posts','post_media','likes','comments','saved_posts']){
  assert.equal(await count('public.'+table),0);
  await assert.rejects(db.query(`insert into public.${table} values(2)`),/row-level security/);
 }
 await assert.rejects(rpc('comments_list',a,20),/permission denied/);
 await assert.rejects(put(path(b)),/row-level security/);
 await assert.rejects(put('allow_image_posts/'+a+'/foo.webp'),/row-level security/);
 await assert.rejects(put(path(a).replace('.webp','.png')),/row-level security/);
 await assert.rejects(put('legacy/photo.webp','image/webp','pg-private-dm'),/row-level security/);
 await assert.rejects(update(a,url(a)),/Upload a profile photo/);
 await put(path(a,'b'),'image/png');
 await assert.rejects(update(a,url(a,'b')),/Upload a profile photo/);
 await put(path(a));
 await update(a,url(a));
 await assert.rejects(update(a,'https://example.invalid/other.webp'),/Upload a profile photo/);
 await assert.rejects(update(b,url(a)),/Upload a profile photo/);
 await assert.rejects(db.query("insert into messages(sender_id,receiver_id,media_path) values($1,$2,'legacy')",[a,b]),/row-level security/);
 await db.query('insert into messages(sender_id,receiver_id) values($1,$2)',[a,b]);
 await assert.rejects(rpc('invite_fair',b,60),/Both players must upload/);
 await as(b);
 await put(path(b));
 await update(b,url(b));
 await as(a);
 const battle=await rpc('invite_fair',b,60);
 await as(b);
 await rpc('accept_public',battle);
 await as(c);
 await rpc('vote',battle,a);
 await reset();
 assert.equal(await count('photogram_battle_private.votes'),1);
 for(const table of ['posts','post_media','likes','comments','saved_posts'])assert.equal(await count('public.'+table),1,'archived records retained');
 await as('', 'anon');
 await assert.rejects(put(path(c)),/row-level security/);
 console.log('PASS DP-only SQL: storage ownership, real object provenance, avatar guard, both-player DP requirement, text-only messages, archived content, and spectator vote.');
}finally{await db.close();}
