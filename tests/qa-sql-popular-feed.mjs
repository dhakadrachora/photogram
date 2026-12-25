// Local synthetic PostgreSQL fixture: exercise the actual restrictive moderation policy
// combined with a deliberately narrow fixture base SELECT policy. No production connection.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {popularPosts} from '../lib/popularPosts.ts';
const {PGlite}=createRequire(process.env.PHOTOGRAM_QA_DEPS||import.meta.url)('@electric-sql/pglite');
const db=new PGlite();
const ids=Array.from({length:5},(_,i)=>'00000000-0000-4000-8000-00000000000'+(i+1));
const [viewer,author,blocked,other,privateOwner]=ids;
const posts=Array.from({length:5},(_,i)=>'00000000-0000-4000-8000-00000000010'+(i+1));
await db.exec(`
create role anon;create role authenticated;create role service_role bypassrls;
create schema auth;create function auth.uid() returns uuid language sql stable as 'select nullif(current_setting(''request.jwt.claim.sub'',true),'''')::uuid';
grant usage on schema auth to anon,authenticated;
create table profiles(id uuid primary key);
create table posts(id uuid primary key,user_id uuid not null,created_at timestamptz not null,fixture_visible boolean not null);
create table post_media(post_id uuid,media_type text,media_url text);
create table comments(post_id uuid,user_id uuid);
create table likes(post_id uuid,user_id uuid,primary key(post_id,user_id));
create table follows(follower_id uuid,following_id uuid);
create table messages(sender_id uuid,receiver_id uuid);
create table notifications(user_id uuid,actor_id uuid);
grant usage on schema public to anon,authenticated,service_role;
grant select,insert,update,delete on all tables in schema public to authenticated;
grant select on all tables in schema public to anon;
`);
for(const name of ['profiles','posts','post_media','comments','likes','follows','messages','notifications']){
 await db.exec(`alter table ${name} enable row level security;create policy fixture_select on ${name} for select to authenticated using (${name==='posts'?'fixture_visible':'true'});create policy fixture_insert on ${name} for insert to authenticated with check(true);`);
}
for(const id of ids)await db.query('insert into profiles values($1)',[id]);
for(const [i,owner,date,visible] of [[0,author,'2026-11-01',true],[1,other,'2026-12-25',true],[2,blocked,'2026-11-02',true],[3,privateOwner,'2026-12-24',false],[4,other,'2026-12-23',true]]){
 await db.query('insert into posts values($1,$2,$3,$4)',[posts[i],owner,date,visible]);
 await db.query("insert into post_media values($1,'image','/fixture.png')",[posts[i]]);
}
for(const [i,likers] of [[0,[viewer,other]],[1,[viewer]],[2,[viewer,author,other]],[3,[viewer,author,other]],[4,[viewer,other]]])
 for(const liker of likers)await db.query('insert into likes values($1,$2)',[posts[i],liker]);
// Simulated deleted photo is absent from normal feed joins even if likes remain.
await db.query('delete from posts where id=$1',[posts[4]]);
await db.exec(readFileSync(new URL('../supabase/migrations/20261215143000_photogram_moderation.sql',import.meta.url),'utf8'));
await db.exec(`set request.jwt.claim.sub='${viewer}';set role authenticated`);
await db.query('insert into user_blocks (blocked_id,blocked_username) values($1,$2)',[blocked,'blocked_fixture']);
const r=await db.query(`select p.id,p.created_at,
 (select json_agg(json_build_object('media_type',m.media_type,'media_url',m.media_url)) from post_media m where m.post_id=p.id) media,
 (select count(*)::int from likes l where l.post_id=p.id) likes_count,
 (select count(*)::int from comments c where c.post_id=p.id) comments_count
 from posts p where exists(select 1 from post_media m where m.post_id=p.id and m.media_type='image')`);
assert.deepEqual(popularPosts(r.rows).map(p=>p.id),[posts[0],posts[1]]);
assert.equal(r.rows.length,2);
console.log('PASS local PostgreSQL genuine counts rank older photo first; existing moderation excludes blocked, fixture base policy excludes hidden, deleted photo absent.');
await db.close();
