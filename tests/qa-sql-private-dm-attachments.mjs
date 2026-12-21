import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
const { PGlite } = createRequire(resolve(process.env.PHOTOGRAM_QA_DEPS || './package.json'))('@electric-sql/pglite');
const db = new PGlite();
await db.exec(`
  create role anon; create role authenticated;
  create schema auth; create schema storage;
  grant usage on schema auth, storage to anon, authenticated;
  create function auth.uid() returns uuid language sql stable as
    'select nullif(current_setting(''request.jwt.claim.sub'', true), '''')::uuid';
  create function storage.allow_only_operation(expected text) returns boolean language sql stable as
    'select expected = current_setting(''storage.operation'', true)';
  create table public.messages (sender_id uuid not null, receiver_id uuid not null,
    media_url text, is_read boolean default false);
  create table storage.buckets (id text primary key, name text, public bool, file_size_limit int, allowed_mime_types text[]);
  create table storage.objects (bucket_id text not null, name text primary key);
  create table public.dm_block_fixture (viewer uuid, other uuid);
  grant select on public.dm_block_fixture to authenticated;
  grant select on public.messages to anon;
  grant select,insert,update on public.messages to authenticated;
  grant select,insert,update,delete on storage.objects to authenticated, anon;
  alter table public.messages enable row level security;
  alter table storage.objects enable row level security;
  create policy message_read on public.messages for select to authenticated
    using (auth.uid() in (sender_id,receiver_id));
  create policy message_block on public.messages as restrictive for select to authenticated
    using (not exists (select 1 from public.dm_block_fixture b where b.viewer = auth.uid()
      and b.other = case when sender_id = auth.uid() then receiver_id else sender_id end));
  create policy message_send on public.messages for insert to authenticated with check (sender_id = auth.uid());
  create policy message_mark_read on public.messages for update to authenticated using (auth.uid() = receiver_id);
  create policy prior_wildcard on storage.objects for all to anon,authenticated using (true) with check (true);
`);
const a = '00000000-0000-0000-0000-000000000001', b = '00000000-0000-0000-0000-000000000002', c = '00000000-0000-0000-0000-000000000003';
const path = `${a}/${b}/${c}.webp`;
const privateBucket = 'pg-private-dm';
const count = async (sql, params = []) => Number((await db.query(sql,params)).rows[0].n);
const as = async (role, id = '', operation = 'storage.object.get_authenticated') => {
  await db.exec(`reset role; set role ${role};`);
  await db.query("select set_config('request.jwt.claim.sub',$1,false),set_config('storage.operation',$2,false)", [id, operation]);
};
const inspect = () => count('select count(*) n from storage.objects where bucket_id = $1',[privateBucket]);
await db.exec(fs.readFileSync('supabase/migrations/20261220171500_photogram_private_dm_attachments.sql','utf8'));
assert.equal((await db.query("select public from storage.buckets where id='pg-private-dm'")).rows[0].public,false);
await as('authenticated', a, 'storage.object.upload');
await db.query('insert into storage.objects values ($1,$2)',[privateBucket,path]);
await db.query("insert into storage.objects values ('public-media','avatar.webp')");
assert.equal(await inspect(),0);
await assert.rejects(db.query('insert into public.messages(sender_id,receiver_id,media_url) values($1,$2,$3)',[a,b,'https://example.com/old.webp']), {code:'42501'});
await assert.rejects(db.query('insert into public.messages(sender_id,receiver_id,media_path) values($1,$2,$3)',[a,c,path]), {code:'42501'});
await db.query('insert into public.messages(sender_id,receiver_id,media_path) values($1,$2,$3)',[a,b,path]);
await as('authenticated',a);
assert.equal(await inspect(),1,'sender downloads');
await as('authenticated',b);
assert.equal(await inspect(),1,'recipient downloads');
await db.query('update public.messages set is_read = true where media_path=$1',[path]);
assert.equal((await db.query('select is_read from messages where media_path=$1',[path])).rows[0].is_read,true);
await assert.rejects(db.query('update public.messages set sender_id=$2 where media_path=$1',[path,c]), {code:'42501'});
assert.equal((await db.query("delete from storage.objects where bucket_id='pg-private-dm'")).affectedRows,0);
await as('authenticated',b,'storage.object.sign');
assert.equal(await inspect(),0,'recipient cannot mint a signed bearer link');
await as('authenticated',b,'storage.object.list');
assert.equal(await inspect(),0,'recipient cannot list private storage');
await as('authenticated',c);
assert.equal(await inspect(),0,'unrelated member is denied');
await assert.rejects(db.query('insert into storage.objects values ($1,$2)',[privateBucket,`${a}/${b}/${b}.webp`]), {code:'42501'});
await as('anon');
assert.equal(await inspect(),0,'anonymous is denied');
await assert.rejects(db.query('insert into storage.objects values ($1,$2)',[privateBucket,`${a}/${b}/${b}.webp`]), {code:'42501'});
assert.equal(await count("select count(*) n from storage.objects where bucket_id='public-media'"),1,'public storage unaffected');
await db.exec('reset role;');
await db.query('insert into public.dm_block_fixture values ($1,$2)',[b,a]);
await as('authenticated',b);
assert.equal(await inspect(),0,'blocked thread follows message visibility');
await db.close();
console.log('Private DM SQL fixture passed: participants, strangers, anonymous, signed links, read receipt, isolation and blocking.');
