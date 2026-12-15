import fs from 'node:fs';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
const {PGlite}=createRequire(resolve(process.env.PHOTOGRAM_QA_DEPS || './package.json'))('@electric-sql/pglite');
const db=new PGlite();
await db.exec(`
create role anon; create role authenticated; create role service_role bypassrls;
create schema auth;
create function auth.uid() returns uuid language sql stable as
  'select nullif(current_setting(''request.jwt.claim.sub'',true),'''')::uuid';
grant usage on schema auth to anon,authenticated;
create table profiles(id uuid primary key);
create table posts(id uuid primary key,user_id uuid not null);
create table post_media(post_id uuid);
create table comments(post_id uuid,user_id uuid);
create table likes(post_id uuid,user_id uuid);
create table follows(follower_id uuid,following_id uuid);
create table messages(sender_id uuid,receiver_id uuid);
create table notifications(user_id uuid,actor_id uuid);
create table world_messages(user_id uuid);
grant usage on schema public to anon,authenticated,service_role;
grant select,insert,update,delete on all tables in schema public to authenticated;
grant select on all tables in schema public to anon;
insert into world_messages values ('00000000-0000-0000-0000-000000000002');
insert into profiles values ('00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000002'),('00000000-0000-0000-0000-000000000003');
insert into posts values ('00000000-0000-0000-0000-000000000101','00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000102','00000000-0000-0000-0000-000000000002'),('00000000-0000-0000-0000-000000000103','00000000-0000-0000-0000-000000000003');
`);
for(const table of ['profiles','posts','post_media','comments','likes','follows','messages','notifications','world_messages']){
  await db.exec(`alter table ${table} enable row level security; create policy fixture_select on ${table} for select to authenticated,anon using (true); create policy fixture_insert on ${table} for insert to authenticated with check (true);`);
}
await db.exec(fs.readFileSync(process.argv[2],'utf8'));
const ids=['00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000003'];
const post='00000000-0000-0000-0000-000000000102';
const [a,b,c]=ids;
async function as(role,id){await db.exec(`reset role; set request.jwt.claim.sub = '${id||''}'; set role ${role}`);}
async function n(sql){const r=await db.query(sql); return Number(r.rows[0].n);}
await as('authenticated',a);
assert.equal(await n('select count(*) n from posts'),3);
await db.query('insert into content_reports (post_id,reason) values (\$1,\$2)',[post,'spam']);
await assert.rejects(db.query('select * from content_reports'));
await db.query('insert into user_blocks (blocked_id,blocked_username) values (\$1,\$2)',[b,'test_b']);
assert.equal(await n('select count(*) n from user_blocks'),1);
assert.equal(await n('select count(*) n from world_messages'),0);
assert.equal(await n('select count(*) n from posts'),2);
await assert.rejects(db.query('insert into messages values (\$1,\$2)',[a,b]));
await as('authenticated',b);
assert.equal(await n('select count(*) n from user_blocks'),0);
assert.equal(await n('select count(*) n from posts'),2);
await assert.rejects(db.query('insert into messages values (\$1,\$2)',[b,a]));
await as('authenticated',c);
assert.equal(await n('select count(*) n from world_messages'),1);
assert.equal(await n('select count(*) n from posts'),3);
await db.query('insert into messages values (\$1,\$2)',[c,a]);
await as('service_role');
assert.equal(await n('select count(*) n from content_reports'),1);
await as('anon');
await assert.rejects(db.query('select * from user_blocks'));
await as('authenticated',a);
await db.query('delete from user_blocks where blocked_id=\$1',[b]);
assert.equal(await n('select count(*) n from posts'),3);
console.log('Local PostgreSQL checks passed: report confidentiality, 3 member identities, two-way block and unblock; no production access.');
await db.close();
