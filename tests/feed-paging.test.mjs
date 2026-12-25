import assert from 'node:assert/strict';import test from 'node:test';
import {FEED_PAGE_SIZE,feedCursorFilter,splitFeedPage,appendFeedPosts,withReaction} from '../lib/feedPaging.ts';
import {fitPhotoDimensions,FEED_MAX_PHOTO_DIMENSION,FEED_TARGET_PHOTO_BYTES} from '../lib/photoCompression.ts';
test('eight photos plus sentinel, stable keyset and fail closed on bad cursor',()=>{
 assert.equal(FEED_PAGE_SIZE,8);const items=Array.from({length:9},(_,i)=>({id:'00000000-0000-4000-8000-'+String(i+1).padStart(12,'0'),created_at:'2026-12-25T00:00:00.000Z'}));
 const p=splitFeedPage(items);assert.equal(p.items.length,8);assert(p.hasMore);assert.deepEqual(p.cursor,items[7]);
 assert.equal(feedCursorFilter(p.cursor),'created_at.lt.'+p.cursor.created_at+',and(created_at.eq.'+p.cursor.created_at+',id.lt.'+p.cursor.id+')');
 assert.throws(()=>feedCursorFilter({...p.cursor,id:'1,other.eq.2'}));assert.throws(()=>feedCursorFilter({...p.cursor,created_at:'invalid'}));
 assert.deepEqual(appendFeedPosts(items.slice(0,8),[items[7],items[8],items[8]]),items);
});
test('optimistic reaction is idempotent, rollback removes only the applied local change',()=>{
 const original={id:'one',likes_count:2,has_liked:false,has_saved:false};
 const liked=withReaction(original,'like',true);assert.equal(liked.likes_count,3);assert.equal(liked.has_liked,true);
 assert.equal(withReaction(liked,'like',true),liked);
 assert.deepEqual(withReaction(liked,'like',false),original);
 const saved=withReaction(original,'save',true);assert.equal(saved.likes_count,2);assert.equal(saved.has_saved,true);
});
test('photo compression dimensions preserve aspect ratio without enlarging',()=>{
 assert.equal(FEED_MAX_PHOTO_DIMENSION,1080);assert.equal(FEED_TARGET_PHOTO_BYTES,112640);
 assert.deepEqual(fitPhotoDimensions(2400,1600),{width:1080,height:720});
 assert.deepEqual(fitPhotoDimensions(1200,2400),{width:540,height:1080});
 assert.deepEqual(fitPhotoDimensions(50,100),{width:50,height:100});
 assert.deepEqual(fitPhotoDimensions(900,900,448),{width:448,height:448});
 assert.throws(()=>fitPhotoDimensions(10000,10000));assert.throws(()=>fitPhotoDimensions(0,20));assert.throws(()=>fitPhotoDimensions(2000,1000,1280));
});
