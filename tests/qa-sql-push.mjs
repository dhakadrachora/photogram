import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
const {PGlite}=createRequire(resolve(process.env.PHOTOGRAM_QA_DEPS||'./package.json'))('@electric-sql/pglite');
const db=new PGlite();
const a='00000000-0000-0000-0000-000000000001',b='00000000-0000-0000-0000-000000000002';
await db.exec(`
create role anon; create role authenticated; create schema auth; create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as 'select nullif(current_setting(''request.jwt.claim.sub'',true),'''')::uuid';
grant usage on schema auth to anon,authenticated;
insert into auth.users values ('${a}'),('${b}');`);
await db.exec(fs.readFileSync(process.argv[2],'utf8'));
const x='https://fcm.googleapis.com/send/test-a', y='https://fcm.googleapis.com/send/test-b';
async function identity(id){await db.exec(`reset role; set request.jwt.claim.sub='${id}'; set role authenticated;`);}
async function sub(endpoint,uid){await db.query('insert into photogram_push_subscriptions (endpoint,user_id,p256dh,auth_key) values (\$1,\$2,\$3,\$4)',[endpoint,uid,'a'.repeat(87),'b'.repeat(22)]);}
await identity(a); await sub(x,a);
assert.equal((await db.query('select photogram_push_can_broadcast() as yes')).rows[0].yes,false);
assert.equal((await db.query('select endpoint from photogram_claim_push_test(\$1)',[x])).rows.length,1);
assert.equal((await db.query('select endpoint from photogram_claim_push_test(\$1)',[x])).rows.length,0);
await assert.rejects(db.query("insert into photogram_push_broadcasts(announcement_id) values ('qa')"));
await identity(b); await sub(y,b);
assert.equal((await db.query('select endpoint from photogram_push_subscriptions')).rows.length,1);
assert.equal((await db.query('select endpoint from photogram_claim_push_test(\$1)',[x])).rows.length,0);
await db.exec(`reset role; insert into photogram_push_internal.owner_accounts values ('${a}');`);
await identity(a);
assert.equal((await db.query('select photogram_push_can_broadcast() as yes')).rows[0].yes,true);
assert.equal((await db.query('select endpoint from photogram_push_subscriptions')).rows.length,2);
await db.query("insert into photogram_push_broadcasts(announcement_id) values ('qa')");
await db.exec('reset role; set role anon;');
await assert.rejects(db.query('select endpoint from photogram_push_subscriptions'));
console.log('Local Push SQL passed: own-device isolation, opt-in keys, one-minute test cooldown, owner-only broadcast and anonymous denial.');
await db.close();
