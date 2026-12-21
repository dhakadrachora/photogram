import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const { PGlite } = createRequire(resolve(process.env.PHOTOGRAM_QA_DEPS || './package.json'))('@electric-sql/pglite');
const db = new PGlite();
const target = '10000000-0000-4000-8000-000000000001';
const other = '20000000-0000-4000-8000-000000000002';
const session = '30000000-0000-4000-8000-000000000003';
const attachment = target + '/' + other + '/40000000-0000-4000-8000-000000000004.webp';
const dir = resolve('supabase');
const count = async (sql, args = []) => Number((await db.query(sql, args)).rows[0].n);
const sql = p => fs.readFileSync(resolve(dir, p), 'utf8');

try {
  // All rows, session claims, and object metadata belong to this disposable DB.
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth; create schema storage;
    grant usage on schema auth,storage to anon,authenticated,service_role;
    create table auth.users(id uuid primary key, email text, raw_user_meta_data jsonb);
    create table auth.sessions(id uuid primary key, user_id uuid references auth.users(id) on delete cascade, created_at timestamptz, not_after timestamptz);
    create function auth.jwt() returns jsonb language sql stable as
      'select coalesce(nullif(current_setting(''request.jwt.claims'',true),'''')::jsonb,''{}''::jsonb)';
    create function auth.uid() returns uuid language sql stable as 'select (auth.jwt()->>''sub'')::uuid';
    create function public.uuid_generate_v4() returns uuid language sql volatile as 'select gen_random_uuid()';
    create publication supabase_realtime;
    create table storage.buckets(id text primary key,name text,public boolean,file_size_limit int,allowed_mime_types text[]);
    create table storage.objects(bucket_id text, name text primary key, owner_id uuid);
    alter table storage.objects enable row level security;
    create function storage.allow_only_operation(expected text) returns boolean language sql stable as
      'select current_setting(''storage.operation'',true) = expected';
  `);
  await db.exec(sql('schema.sql').replace('CREATE EXTENSION IF NOT EXISTS "uuid-ossp";', ''));
  for (const m of [
    '20261215143000_photogram_moderation.sql',
    '20261220171500_photogram_private_dm_attachments.sql',
    '20261220172000_photogram_account_deletion_requests.sql',
    '20261221100124_photogram_friend_battles.sql',
    '20261221115500_photogram_one_active_post.sql',
  ]) await db.exec(sql('migrations/' + m));
  await db.query('insert into auth.users(id,email) values ($1,$2),($3,$4)', [target,'deletion-target@example.test',other,'untouched@example.test']);
  await db.query('insert into auth.sessions values ($1,$2,now(),null)',[session,target]);
  const ownPost = (await db.query('insert into public.posts(user_id) values($1) returning id',[target])).rows[0].id;
  const otherPost = (await db.query('insert into public.posts(user_id) values($1) returning id',[other])).rows[0].id;
  await db.query("insert into public.post_media(post_id,media_url) values ($1,'https://example.test/test-photo.webp')",[ownPost]);
  await db.query("insert into public.messages(sender_id,receiver_id,encrypted_text,media_path) values ($1,$2,'fixture',$3)",[target,other,attachment]);
  await db.query("insert into storage.objects values ('pg-private-dm',$1,$2)",[attachment,target]);
  await db.query('insert into photogram_battle_private.battles(challenger_id,opponent_id) values ($1,$2)',[target,other]);
  await db.query("insert into public.content_reports(reporter_id,post_id,reason) values ($1,$2,'harassment')",[other,ownPost]);
  await db.query("insert into public.content_reports(reporter_id,post_id,reason) values ($1,$2,'spam')",[target,otherPost]);

  await db.exec('update photogram_account_private.deletion_queue_config set accepting_requests=true');
  await db.query("select set_config('request.jwt.claims',$1,false)",[JSON.stringify({sub:target,session_id:session})]);
  await db.exec('set role authenticated');
  const receipt = (await db.query('select * from public.photogram_request_account_deletion($1,$2)',['DELETE MY ACCOUNT',target])).rows[0];
  assert.equal(receipt.status,'pending');
  await db.exec('reset role');
  assert.equal(await count('select count(*) n from auth.users'),2);
  assert.equal(await count('select count(*) n from public.content_reports'),2);

  // A rolled-back rehearsal makes collateral effects explicit. In production a
  // case with affected reports needs a retention decision, not blind cascading.
  await db.exec('begin');
  await db.query('delete from auth.users where id=$1',[target]);
  for(const [table,col] of [['auth.users','id'],['auth.sessions','user_id'],['public.profiles','id'],['public.posts','user_id'],['photogram_post_private.post_slots','user_id'],['public.messages','sender_id'],['photogram_battle_private.battles','challenger_id']])
    assert.equal(await count('select count(*) n from '+table+' where '+col+'=$1',[target]),0,table);
  assert.equal(await count('select count(*) n from public.post_media where post_id=$1',[ownPost]),0);
  assert.equal(await count('select count(*) n from public.content_reports'),0,'reports from either side cascade');
  assert.equal(await count('select count(*) n from storage.objects where name=$1',[attachment]),1,'storage bytes are not erased by relational cascade');
  assert.equal(await count('select count(*) n from public.posts where id=$1',[otherPost]),1);
  assert.equal(await count('select count(*) n from public.profiles where id=$1',[other]),1);
  assert.equal(await count('select count(*) n from photogram_account_private.deletion_requests where id=$1 and user_id is null',[receipt.receipt_id]),1);
  await db.exec('set role authenticated');
  await assert.rejects(db.query('select * from public.photogram_deletion_request_status()'), /sign_in_required/);
  // A failed statement marks the current transaction aborted; rollback restores
  // the entire rehearsal, including the two moderation reports.
  await db.exec('rollback; reset role');
  assert.equal(await count('select count(*) n from auth.users'),2);
  assert.equal(await count('select count(*) n from public.content_reports'),2);
  assert.equal(await count('select count(*) n from storage.objects'),1);
  console.log('PASS: real Photogram schema + private chat and one-post migrations. Deletion request alone removed nothing. Rolled-back SQL cascade removed test profile, post/media rows, Battles, chats, and the test session; unrelated profile/post remained. Two moderation reports would be lost and private object still existed in the storage fixture. No production/hosted provider was contacted.');
} finally {
  await db.close();
}
