import fs from 'node:fs';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const {PGlite}=createRequire(process.env.PHOTOGRAM_QA_DEPS || process.cwd() + "/package.json")('@electric-sql/pglite');
const db=new PGlite();
await db.exec(`
create role anon;create role authenticated;create schema auth;
create function auth.uid() returns uuid language sql stable as
 'select nullif(current_setting(''request.jwt.claim.sub'',true),'''')::uuid';
grant usage on schema auth to anon,authenticated;
create table profiles(id uuid primary key,username text,full_name text,avatar_url text,bio text,is_verified boolean default false);
create table follows(follower_id uuid not null,following_id uuid not null,unique(follower_id,following_id));
grant select on profiles,follows to anon,authenticated;
grant insert on follows to authenticated;
insert into profiles values ('00000000-0000-0000-0000-000000000001','test_creator','Test Creator','https://images.example.test/a.jpg','A full profile bio'),('00000000-0000-0000-0000-000000000002','test_other','Test Other','https://images.example.test/b.jpg','A full profile bio');
insert into follows select md5(s::text)::uuid,'00000000-0000-0000-0000-000000000001'::uuid from generate_series(1,99) s;
`);
await db.exec(fs.readFileSync(process.argv[2],'utf8'));
const a='00000000-0000-0000-0000-000000000001',b='00000000-0000-0000-0000-000000000002'; 
async function identify(role,id){await db.exec(`reset role;set request.jwt.claim.sub='${id||''}';set role ${role};`);}
await identify('authenticated',a);
await assert.rejects(db.query('insert into profile_completion_badges(user_id) values ($1)',[a]));
await assert.rejects(db.query('insert into follows values ($1,$1)',[a]));
await db.exec(`reset role;insert into follows values (md5('100')::uuid,'${a}')`);
await identify('authenticated',b);
await assert.rejects(db.query('insert into profile_completion_badges(user_id) values ($1)',[a]));
await identify('authenticated',a);
await db.query('insert into profile_completion_badges(user_id) values ($1)',[a]);
assert.equal((await db.query('select user_id from profile_completion_badges')).rows.length,1);
assert.equal((await db.query('select is_verified from profiles where id=$1',[a])).rows[0].is_verified,false);
await assert.rejects(db.query('insert into profile_completion_badges(user_id) values ($1)',[a]));
await identify('anon');
assert.equal((await db.query('select user_id from profile_completion_badges')).rows.length,1);
await db.exec("reset role; delete from follows where follower_id=md5('100')::uuid;");
await identify('anon');
assert.equal((await db.query('select user_id from profile_completion_badges')).rows.length,0);
console.log('Local badge checks: 99 denied, 100 distinct accepted, own account only, duplicate and self-follow denied, badge hides below threshold, verification flag unchanged.');
await db.close();
