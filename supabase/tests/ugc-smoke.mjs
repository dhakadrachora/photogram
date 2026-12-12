import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const db = new PGlite()
const existing=readFileSync(process.argv[2], 'utf8');
const ugc=readFileSync(new URL('../migrations/20261212135000_ugc_safety.sql',import.meta.url),'utf8')
const a='735a0000-0000-4000-8000-000000000001', b='735b0000-0000-4000-8000-000000000002', m='735c0000-0000-4000-8000-000000000003', p='735d0000-0000-4000-8000-000000000004'
let passed=0;
async function q(s, params){return (await db.query(s,params)).rows}
const run=(title,fn)=>fn().then(()=>{console.log('PASS',title);passed++});
const scalar=async (s, params)=>Object.values((await q(s,params))[0])[0]
async function as(role,id=''){await db.exec('RESET ROLE'); await q("SELECT set_config('request.jwt.claim.sub',$1,false)",[id]);await db.exec('SET ROLE '+role)}
const n=async (s,v,params)=>assert.equal(await scalar(s,params),v)
const rejects=(s,params)=>assert.rejects(()=>db.query(s,params))
await db.exec(`create role anon; create role authenticated; create schema auth; grant usage on schema auth to public;
create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb);
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
create function public.uuid_generate_v4() returns uuid language sql as $$select gen_random_uuid()$$;`)
await db.exec(existing.replace(/^CREATE EXTENSION .*;$/gm,'').replace(/^ALTER PUBLICATION .*;$/gm,''))
await db.exec(`create table public.world_messages(id uuid default gen_random_uuid(), user_id uuid references public.profiles(id), body text);
alter table public.world_messages enable row level security;
grant select on public.world_messages to anon,authenticated;
create policy world_read on public.world_messages for select using(true);`)
await db.exec(ugc)
await db.exec(`insert into auth.users(id,email,raw_user_meta_data) values ('${a}','member1@example.invalid','{"username":"reporter"}'),('${b}','member2@example.invalid','{"username":"photographer"}'),('${m}','moderator@example.invalid','{"username":"reviewer"}');
insert into photogram_safety.moderators values ('${m}');
insert into public.posts(id,user_id,caption) values ('${p}','${b}','Sample test photo');
insert into public.post_media(post_id,media_url) values ('${p}','https://res.cloudinary.com/test/image/sample.jpg');
insert into public.world_messages(user_id,body) values ('${b}','Test chat only');
insert into public.messages(sender_id,receiver_id,encrypted_text) values ('${a}','${b}','fixture');`)
await run('anonymous may see ordinary photo; cannot report or read safety records',async()=>{
 await as('anon'); await n('select count(*)::int from public.posts',1); await rejects('select public.report_post($1,$2)',[p,'spam']);
 await rejects('select * from photogram_safety.reports');});
await run('members submit reports and cannot elevate/report as others',async()=>{
 await as('authenticated',a); await q('select public.report_post($1,$2)',[p,'copyright']); await q('select public.report_post($1,$2)',[p,'spam']);
 await q('select public.report_user($1,$2)',[b,'harassment']); await rejects('select public.report_user($1,$2)',[a,'other']);
 await rejects('select public.report_post($1,$2)',[p,'invalid']); await n('select public.can_moderate()',false); await rejects('select * from public.moderation_list_reports()');});
await run('block is mutual for profiles, posts, media and chat, and blocks new DMs',async()=>{
 await q('select public.set_user_block($1,$2)',[b,true]); await n('select public.is_user_blocked($1)',true,[b]); await n('select count(*)::int from public.list_blocked_users()',1);
 for(const table of ['posts','post_media','messages','world_messages'])await n('select count(*)::int from public.'+table,0);
 await n('select count(*)::int from public.profiles where id=$1',0,[b]);
 await rejects('insert into public.messages(sender_id,receiver_id,encrypted_text) values ($1,$2,$3)',[a,b,'fixture']);
 await rejects('insert into public.follows(follower_id,following_id) values ($1,$2)',[a,b]);
 await rejects('insert into public.comments(post_id,user_id,text) values ($1,$2,$3)',[p,a,'fixture']);
 await as('authenticated',b); await n('select public.is_user_blocked($1)',false,[a]); await n('select count(*)::int from public.profiles where id=$1',0,[a]);
 await n('select count(*)::int from public.posts where id=$1',1,[p]); await rejects('insert into public.messages(sender_id,receiver_id,encrypted_text) values ($1,$2,$3)',[b,a,'fixture']);});
await run('unblock restores normal visibility without deleting content',async()=>{
 await as('authenticated',a); await q('select public.set_user_block($1,$2)',[b,false]); await n('select public.is_user_blocked($1)',false,[b]);
 for(const table of ['posts','post_media','messages','world_messages'])await n('select count(*)::int from public.'+table,1);
});
await run('only moderator can review and hide; duplicates are collapsed and actions recorded',async()=>{
 await as('authenticated',m); await n('select public.can_moderate()',true); const items=await q('select * from public.moderation_list_reports()');
 assert.equal(items.length,2);const post=items.find(x=>x.target_type==='post'),user=items.find(x=>x.target_type==='user');assert.equal(post.reason,'copyright');assert.equal(post.target_excerpt,'Sample test photo');assert.equal(post.target_username,'photographer');assert(post.target_media_url.startsWith('https://'));
 await as('authenticated',a); await rejects('select public.moderation_resolve_report($1,$2)',[post.id,'hide_post']);
 await as('authenticated',m); await rejects('select public.moderation_resolve_report($1,$2)',[user.id,'hide_post']);
 await q('select public.moderation_resolve_report($1,$2)',[user.id,'dismiss']);await q('select public.moderation_resolve_report($1,$2)',[post.id,'hide_post']);
 await n('select count(*)::int from public.moderation_list_reports()',0);await rejects('select public.moderation_resolve_report($1,$2)',[post.id,'hide_post']);
 await db.exec('RESET ROLE');await n("select count(*)::int from photogram_safety.reports where state='actioned' and resolved_by=$1",1,[m]);});
await run('hidden post and nested media are absent for author, member and anonymous',async()=>{
 for(const [r,id] of [['authenticated',b],['authenticated',a],['anon','']]){await as(r,id);
  for(const table of ['posts','post_media'])await n('select count(*)::int from public.'+table,0);}
});
console.log(passed+' scenarios passed on an isolated fixture database; no production data or credentials used')
await db.close()
