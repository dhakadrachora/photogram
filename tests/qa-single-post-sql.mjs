import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
const { PGlite } = createRequire(process.env.PHOTOGRAM_DB_FIXTURE_MODULE || import.meta.url)('@electric-sql/pglite');
const db = new PGlite();
const a = '00000000-0000-4000-8000-000000000001';
const b = '00000000-0000-4000-8000-000000000002';
const c = '00000000-0000-4000-8000-000000000003';
const insert = (id, owner) => db.query('insert into public.posts(id,user_id) values($1,$2)',[id,owner]);
const remove = id => db.query('delete from public.posts where id=$1',[id]);
const denied = (id, owner) => assert.rejects(insert(id, owner), /PHOTO_POST_LIMIT_REACHED/);
try {
  await db.exec('create role anon; create role authenticated; create table public.posts (id integer primary key,user_id uuid,caption text); grant insert,select,update,delete on public.posts to authenticated;');
  await insert(1,a); await insert(2,a);
  const sql = await readFile(new URL('../supabase/migrations/20261221115500_photogram_one_active_post.sql',import.meta.url),'utf8');
  await db.exec(sql);
  await db.exec('set role authenticated;');
  assert.equal((await db.query('select count(*)::int as n from public.posts')).rows[0].n, 2);
  await assert.rejects(db.query('select * from photogram_post_private.post_slots'),/permission denied/);
  await denied(3,a);
  await db.query("update public.posts set caption='edited' where id=1");
  await remove(1); await denied(3,a);
  await remove(2); await insert(3,a); await denied(4,a);
  await insert(4,b);
  await assert.rejects(db.query('update public.posts set user_id=$1 where id=3',[b]),/PHOTO_POST_LIMIT_REACHED/);
  await db.query('insert into public.posts values(4,$1) on conflict do nothing',[c]);
  await assert.rejects(db.transaction(async tx => {
    await tx.query('insert into public.posts values(5,$1)',[c]);
    throw Error('roll back post and slot');
  }), /roll back post and slot/);
  await insert(5,c);
  await remove(5);
  const results = await Promise.allSettled([insert(6,c),insert(7,c)]);
  assert.equal(results.filter(x=>x.status==='fulfilled').length,1);
  assert.match(results.find(x=>x.status==='rejected').reason.message,/PHOTO_POST_LIMIT_REACHED/);
  console.log('PASS first post, second blocked, users isolated, historical posts retained, deletion and replacement, simultaneous attempts, rollback, and internal state not readable');
} finally { await db.close(); }
