// Local data only: no Supabase or production requests.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {webcrypto} from 'node:crypto';
import ts from 'typescript';

async function load(path){
  const source=readFileSync(new URL('../'+path,import.meta.url),'utf8');
  const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
  return import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
}

test('profile DP type, 2 MB limit and aspect-ratio validation',async()=>{
  const {checkUploadPermission,MAX_PHOTO_BYTES}=await load('lib/uploadPermissions.ts');
  const {fitPhotoDimensions}=await load('lib/photoCompression.ts');
  for(const type of ['image/jpeg','image/png','image/webp']){
    const photo=new File([new Uint8Array(100)],'test',{type});
    assert.equal(checkUploadPermission('allow_profile_photos',photo).allowed,true);
    for(const category of ['allow_image_posts','allow_carousel_images','allow_chat_images']){
      assert.equal(checkUploadPermission(category,photo).allowed,false);
    }
  }
  for(const type of ['image/svg+xml','image/gif','video/mp4','text/html','application/octet-stream']){
    assert.equal(checkUploadPermission('allow_profile_photos',new File(['x'],'test',{type})).allowed,false);
  }
  assert.equal(checkUploadPermission('allow_profile_photos',new File([],'empty',{type:'image/png'})).allowed,false);
  assert.equal(checkUploadPermission('allow_profile_photos',new File([new Uint8Array(MAX_PHOTO_BYTES)],'limit',{type:'image/png'})).allowed,true);
  assert.equal(checkUploadPermission('allow_profile_photos',new File([new Uint8Array(MAX_PHOTO_BYTES+1)],'large',{type:'image/png'})).allowed,false);
  assert.deepEqual(fitPhotoDimensions(4000,3000,768),{width:768,height:576});
  assert.deepEqual(fitPhotoDimensions(3000,4000,768),{width:576,height:768});
  assert.deepEqual(fitPhotoDimensions(321,123,768),{width:321,height:123});
  for(const dims of [[0,5],[-1,9],[9000,9000],[NaN,300]])assert.throws(()=>fitPhotoDimensions(...dims,768));
});

test('encrypted private text roundtrip including Hindi, device isolation, concurrent key creation and tamper checks',async()=>{
  const map=new Map();
  const oldWindow=Object.getOwnPropertyDescriptor(globalThis,'window');
  const oldStorage=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  Object.defineProperty(globalThis,'window',{configurable:true,value:{crypto:webcrypto,btoa:globalThis.btoa,atob:globalThis.atob}});
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:key=>map.get(key)??null,setItem:(key,value)=>map.set(key,value)}});
  try{
    const {getOrCreateDeviceKeyPair,encryptTextMessage,decryptTextMessage}=await load('lib/crypto.ts');
    const [alice,again,bob,outsider]=await Promise.all(['alice','alice','bob','outsider'].map(getOrCreateDeviceKeyPair));
    assert.deepEqual(alice,again,'concurrent key creation uses one stored key');
    const message='नमस्ते! Private test message 🔒';
    const first=await encryptTextMessage(message,alice,bob.publicKey);
    const second=await encryptTextMessage(message,alice,bob.publicKey);
    assert.notEqual(first.iv,second.iv);
    assert.notEqual(first.encryptedText,second.encryptedText);
    assert.equal(await decryptTextMessage(first.encryptedText,first.iv,alice,true),message);
    assert.equal(await decryptTextMessage(first.encryptedText,first.iv,bob,false),message);
    assert.equal(await decryptTextMessage(first.encryptedText,first.iv,outsider,false),'This message cannot be opened on this device.');
    const corrupted=Buffer.from(first.encryptedText,'base64');corrupted[0]^=1;
    assert.equal(await decryptTextMessage(corrupted.toString('base64'),first.iv,bob,false),'This message cannot be opened on this device.');
  }finally{
    if(oldWindow)Object.defineProperty(globalThis,'window',oldWindow);else delete globalThis.window;
    if(oldStorage)Object.defineProperty(globalThis,'localStorage',oldStorage);else delete globalThis.localStorage;
  }
});

test('request deadline returns successful results and rejects a stalled SDK call without false success',async()=>{
  const {withDeadline}=await load('lib/requestDeadline.ts');
  assert.equal(await withDeadline(Promise.resolve('saved'),100,'timeout'),'saved');
  await assert.rejects(withDeadline(new Promise(()=>{}),15,'not confirmed'),/not confirmed/);
  await assert.rejects(withDeadline(Promise.reject(new Error('denied')),100,'timeout'),/denied/);
});

test('profile saves use bounded requests, immutable storage and a duplicate-submit lock',()=>{
  const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
  const upload=read('lib/cloudinary.ts');
  assert.match(upload,/withDeadline\(supabase\.storage/);
  assert.match(upload,/upsert: false/);
  assert.match(upload,/Retry the same photo/);
  assert.match(read('context/AuthContext.tsx'),/controller\.signal\.aborted.*Could not confirm profile changes/);
  assert.match(read('components/modals/EditProfileModal.tsx'),/if \(saveLock\.current \|\| saveSuccess\) return/);
});
