import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const { PGlite } = createRequire(resolve(process.env.PHOTOGRAM_QA_DEPS || './package.json'))('@electric-sql/pglite');
const db = new PGlite();
const a = '00000000-0000-0000-0000-000000000001';
const b = '00000000-0000-0000-0000-000000000002';
const fresh = '00000000-0000-0000-0000-000000000003';
const stale = '00000000-0000-0000-0000-000000000004';
const other = '00000000-0000-0000-0000-000000000005';
const reauth = '00000000-0000-0000-0000-000000000006';
await db.exec(`
create role anon;
create role authenticated;
create schema auth;
create table auth.users(id uuid primary key);
create table auth.sessions(
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null,
  not_after timestamptz
);
create function auth.jwt() returns jsonb language sql stable as
  'select coalesce(nullif(current_setting(''request.jwt.claims'', true), '''')::jsonb, ''{}''::jsonb)';
create function auth.uid() returns uuid language sql stable as
  'select (auth.jwt() ->> ''sub'')::uuid';
insert into auth.users values ('${a}'), ('${b}');
insert into auth.sessions values
 ('${fresh}', '${a}', now(), null),
 ('${stale}', '${a}', now() - interval '25 minutes', null),
 ('${other}', '${b}', now(), null),
 ('${reauth}', '${a}', now(), now() + interval '30 minutes');
`);
await db.exec(fs.readFileSync(new URL('../supabase/migrations/20261220172000_photogram_account_deletion_requests.sql', import.meta.url), 'utf8'));
async function as(role, user, sid) {
  await db.exec('reset role;');
  await db.query("select set_config('request.jwt.claims', $1, false)", [JSON.stringify({ sub: user, session_id: sid, iat: Math.floor(Date.now() / 1000) })]);
  await db.exec(`set role ${role};`);
}
const phrase = 'DELETE MY ACCOUNT';
const request = (account, confirm = phrase) => db.query('select * from public.photogram_request_account_deletion($1,$2)', [confirm, account]);
const status = () => db.query('select * from public.photogram_deletion_request_status()');

await as('anon', a, fresh);
await assert.rejects(request(a));
await assert.rejects(status());
await as('authenticated', a, 'not-a-uuid');
await assert.rejects(request(a), /sign_in_required/);
await as('authenticated', a, stale);
await assert.rejects(request(a), /recent_sign_in_required/); // fresh JWT iat is not fresh sign-in
await as('authenticated', a, other);
await assert.rejects(request(a), /recent_sign_in_required/);
await assert.rejects(status(), /sign_in_required/);
await as('authenticated', a, fresh);
await assert.rejects(request(b), /sign_in_required/);
await assert.rejects(request(a, 'delete'), /confirmation_required/);
await assert.rejects(db.query('select * from photogram_account_private.deletion_requests'));
await assert.rejects(request(a), /request_queue_unavailable/);
await db.exec('reset role; update photogram_account_private.deletion_queue_config set accepting_requests = true');
await as('authenticated', a, fresh);
const first = (await request(a)).rows[0];
assert.match(first.receipt_id, /^[a-f0-9-]{36}$/iu);
assert.equal(first.status, 'pending');
assert.deepEqual((await request(a)).rows[0], first);
assert.deepEqual((await status()).rows[0], first);
await as('authenticated', b, other);
assert.deepEqual((await status()).rows, []);
await assert.rejects(db.query('update photogram_account_private.deletion_requests set status = $1', ['processing']));
await as('authenticated', a, reauth);
assert.deepEqual((await request(a)).rows[0], first);
await db.exec('reset role; update photogram_account_private.deletion_queue_config set accepting_requests = false');
await as('authenticated', a, reauth);
await assert.rejects(request(a), /request_queue_unavailable/);
assert.deepEqual((await status()).rows[0], first, 'existing receipts remain readable with intake disabled');

await db.exec(`reset role; delete from auth.sessions where id = '${fresh}'`);
await as('authenticated', a, fresh);
await assert.rejects(status(), /sign_in_required/);  // signed-out access token cannot read
await assert.rejects(request(a), /recent_sign_in_required/); // or submit
await db.exec('reset role');
assert.equal((await db.query('select count(*)::int as n from auth.users')).rows[0].n, 2, 'queue must not delete a user');
assert.equal((await db.query('select count(*)::int as n from photogram_account_private.deletion_requests')).rows[0].n, 1);
console.log('Account-deletion queue passed isolated SQL checks: anonymous, cross-account, invalid/revoked and stale sessions, wrong phrase, no raw table access, stable receipt, no account deletion.');
await db.close();
