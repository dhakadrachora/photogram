import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {test} from 'node:test';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const code=ts.transpileModule(read('lib/profilePhoto.ts'),{compilerOptions:{module:ts.ModuleKind.ESNext}}).outputText;
const {isUploadedDp}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
const id='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';const path='https://negjfiphkawgzoyyrqog.supabase.co/storage/v1/object/public/media/allow_profile_photos/'+id+'/'+ 'f'.repeat(64)+'.webp';
test('only uploader-owned DP storage path qualifies',()=>{
 assert.equal(isUploadedDp(path,id),true);
 assert.equal(isUploadedDp(path,'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'),false);
 assert.equal(isUploadedDp('https://lh3.googleusercontent.com/profile',id),false);
 assert.equal(isUploadedDp('/avatar-default.svg',id),false);
 assert.equal(isUploadedDp(path.replace('.webp','.svg'),id),false);
});
test('active UI routes no longer render a post feed or comment controls',()=>{
 assert.ok(!read('components/feed/MemberHome.tsx').includes('PostCard'));
 assert.ok(!read('components/layout/AppLayout.tsx').includes('CreateModal'));
 assert.ok(!read('app/profile/page.tsx').includes('ProfilePostDialog'));
 assert.ok(!read('app/profile/[username]/page.tsx').includes('ProfilePostDialog'));
 assert.ok(!read('app/battle/page.tsx').includes('<BattleComments'));
});
test('DB migration archives without deleting data and protects DP upload',()=>{
 let sql=read('supabase/migrations/20261229064500_photogram_battle_dp_only.sql');
 assert.equal((sql.match(/create policy pg_battle_only_archive/g)||[]).length,5);
 assert.ok(sql.includes('pg_dp_only_upload'));
 assert.ok(sql.includes('pg_guard_battle_dp'));
 assert.ok(!/\b(?:drop\s+table|truncate|delete\s+from)\b/i.test(sql));
});
