import test from 'node:test';
import assert from 'node:assert/strict';
import { popularPosts } from '../lib/popularPosts.ts';
const post=(id,likes,comments,created,media=[{media_type:'image',media_url:'/fake-fixture.png'}])=>({id,likes_count:likes,comments_count:comments,created_at:created,media});
test('real liked older photos remain in Popular, ranked by likes then date and stable id',()=>{
 const old=post('old',4,0,'2026-11-01T00:00:00Z');
 const recent=post('recent',2,0,'2026-12-24T10:00:00Z');
 const tieA=post('a',2,0,'2026-12-24T10:00:00Z');
 const commentsOnly=post('commented',0,3,'2026-12-25T10:00:00Z');
 const empty=post('empty',0,0,'2026-12-25T10:00:00Z');
 const input=[empty,recent,old,commentsOnly,tieA];
 assert.deepEqual(popularPosts(input).map(p=>p.id),['old','a','recent','commented']);
 assert.deepEqual(input.map(p=>p.id),['empty','recent','old','commented','a']);
});
test('no synthetic counts or posts with no eligible images are invented',()=>{
 const p=[post('no-engagement',0,0,'2026-12-25'),
 post('bad-count',Infinity,-2,'2026-12-25'),post('video',5,2,'2026-12-25',[{media_type:'video',media_url:'/fixture.mp4'}]),
 post('no-media',5,5,'2026-12-25',[]),post('blank-url',9,0,'2026-12-25',[{media_type:'image',media_url:''}])];
 assert.deepEqual(popularPosts(p),[]);
});
