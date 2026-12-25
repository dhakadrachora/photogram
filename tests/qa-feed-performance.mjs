// Local fixture only: all Supabase requests intercepted, no real accounts/reactions.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import ts from 'typescript';
import puppeteer from 'puppeteer-core';
const origin=new URL(process.env.PHOTOGRAM_TEST_ORIGIN||'http://127.0.0.1:3116');
assert.ok(['localhost','127.0.0.1'].includes(origin.hostname));
const fixture='https://full-fixture.supabase.co';
const id='10000000-0000-4000-8000-000000000001',peerId='10000000-0000-4000-8000-000000000002';
const profile={id,username:'feedfixture',full_name:'Fixture Member',avatar_url:'/avatar-default.svg',bio:'Local QA',website:null,is_verified:false},peer={...profile,id:peerId,username:'fixturepeer',full_name:'Fixture Peer'};
const user={id,aud:'authenticated',role:'authenticated',email:'fixture@example.invalid',user_metadata:{},app_metadata:{}};
const session={user,access_token:'local-full-fixture',refresh_token:'local-full-fixture',token_type:'bearer',expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600};
const photos=Array.from({length:18},(_,i)=>({id:'10000000-0000-4000-8000-'+String(100-i).padStart(12,'0'),user_id:peerId,profiles:peer,caption:'Fixture '+i,created_at:new Date(Date.now()-Math.floor(i/2)*86400000).toISOString(),likes:[],comments:[],saved_posts:[],post_media:[{id:'fixture-media-'+i,media_url:'/icon-512.png',media_type:'image',display_order:0}]}));
const browser=await puppeteer.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const queryLog=[];let heldReaction;let reactionAttempts=0;
try{
 const context=await browser.createBrowserContext(),page=await context.newPage();const errors=[];
 await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});await page.setBypassServiceWorker(true);
 await page.evaluateOnNewDocument(s=>localStorage.setItem('sb-full-fixture-auth-token',JSON.stringify(s)),session);
 page.on('pageerror',e=>errors.push(e.message));await page.setRequestInterception(true);
 page.on('request',rq=>{
  const u=new URL(rq.url());if(u.origin===origin.origin||['blob:','data:'].includes(u.protocol))return void rq.continue();
  if(u.origin!==fixture)return void rq.abort();
  const table=u.pathname.split('/').at(-1),method=rq.method();
  const headers={'access-control-allow-origin':'*','access-control-allow-headers':rq.headers()['access-control-request-headers']||'*','access-control-allow-methods':'GET,HEAD,OPTIONS,PATCH,POST,DELETE','access-control-expose-headers':'content-range','content-range':'0-8/9'};
  const reply=(value,status=200)=>void rq.respond({status,headers,contentType:'application/json',body:status===204?'':JSON.stringify(value)});
  if(method==='OPTIONS')return reply(null,204);
  if(u.pathname==='/auth/v1/user')return reply(user);if(u.pathname==='/auth/v1/token')return reply(session);
  if(table==='profiles'){const value=u.searchParams.get('id')==='eq.'+id?profile:peer;return reply(rq.headers().accept?.includes('object')?value:[value]);}
  if(table==='posts'&&method==='GET'){
   if(!u.searchParams.get('select')?.includes('post_media'))return reply([]);
   const limit=Number(u.searchParams.get('limit')),filter=u.searchParams.get('or');queryLog.push({limit,filter,order:u.searchParams.get('order')});
   let rows=photos;
   if(filter){const match=filter.match(/^\(created_at\.lt\.([^,]+),and\(created_at\.eq\.([^,]+),id\.lt\.([^)]+)\)\)$/);
    if(!match||match[1]!==match[2])return reply({message:'bad cursor'},400);
    rows=rows.filter(p=>p.created_at<match[1]||p.created_at===match[1]&&p.id<match[3]);}
   return reply(rows.slice(0,limit));
  }
  if(table==='likes'&&method==='POST'){reactionAttempts++;heldReaction=()=>{if(reactionAttempts===1)reply({message:'fixture rejection'},403);else{photos[0].likes=[{user_id:id}];reply(null,204);}};return;}
  if(table==='photogram_battle_page')return reply({items:[],has_more:false});
  if(table==='photogram_battle_unread_count')return reply(0);
  return reply([]);
 });
 await page.goto(origin.href,{waitUntil:'domcontentloaded'});await page.waitForSelector('.pg-studio-feed article');
 const count=()=>page.$$eval('.pg-studio-feed article',a=>a.length);
 assert.equal(await count(),8);assert.equal(queryLog[0].limit,9);assert.equal(queryLog[0].filter,null);
 assert.deepEqual(await page.$$eval('.pg-studio-dock .pg-studio-nav-item',e=>e.map(x=>x.innerText.trim())),['Home','Explore','Upload','Battles','Profile']);
 assert.ok(await page.$('.pg-studio-top a[aria-label="Inbox"]'));
 const card=await page.$eval('.pg-studio-feed article',e=>e.getBoundingClientRect().width);assert(card>=389&&card<=391,card);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
 async function load(n){await page.locator('::-p-text(Load more posts)').click();await page.waitForFunction(n=>document.querySelectorAll('.pg-studio-feed article').length===n,{timeout:15000},n);}
 await load(16);await load(18);
 assert(queryLog.every(q=>q.limit===9));assert.equal(queryLog.length,3);
 assert(queryLog[1].filter?.includes(photos[7].id));assert(queryLog[2].filter?.includes(photos[15].id));
 assert.deepEqual(await page.$$eval('.pg-studio-feed article',e=>e.map(x=>x.id)),photos.map(p=>p.id));
 const first='article[id="'+photos[0].id+'"]';
 async function clickLike(){const button=await page.waitForSelector(first+' button[aria-label="Like post"]');await button.evaluate(e=>e.scrollIntoView({block:'center'}));await button.click();await page.waitForSelector(first+' button[aria-label="Unlike post"][aria-pressed=true]');}
 await clickLike();assert.equal(photos[0].likes.length,0);for(let i=0;i<50&&!heldReaction;i++)await new Promise(r=>setTimeout(r,50));assert.ok(heldReaction);heldReaction();heldReaction=undefined;
 await page.waitForSelector(first+' button[aria-label="Like post"][aria-pressed=false]');
 await page.waitForFunction(s=>document.querySelector(s)?.innerText.includes('Could not update this post'),{},first);
 await clickLike();assert.equal(photos[0].likes.length,0);for(let i=0;i<50&&!heldReaction;i++)await new Promise(r=>setTimeout(r,50));assert.ok(heldReaction);heldReaction();await page.waitForFunction(s=>document.querySelector(s)?.innerText.includes('1 like'),{},first);
 assert.equal(photos[0].likes.length,1);
 assert(queryLog.every(q=>q.limit===9));
 // The very same production compressor module, run on actual browser canvas/pixels.
 const source=await readFile(new URL('../lib/photoCompression.ts',import.meta.url),'utf8');
 const js=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ES2022}}).outputText;
 const result=await page.evaluate(async moduleText=>{
  const url=URL.createObjectURL(new Blob([moduleText],{type:'text/javascript'}));
  try{
   const {compressImageToWebP}=await import(url),c=document.createElement('canvas');c.width=1800;c.height=1200;const ctx=c.getContext('2d');
   const img=ctx.createImageData(c.width,c.height);let seed=123;for(let i=0;i<img.data.length;i+=4){for(let j=0;j<3;j++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;img.data[i+j]=seed>>>24;}img.data[i+3]=255;}
   ctx.putImageData(img,0,0);const original=await new Promise(r=>c.toBlob(r,'image/jpeg',.6));
   const out=await compressImageToWebP(new File([original],'fixture.jpg',{type:'image/jpeg'}));
   const bitmap=await createImageBitmap(out.blob);const signature=Array.from(new Uint8Array(await out.blob.slice(0,12).arrayBuffer()));
   return {inBytes:original.size,bytes:out.blob.size,width:out.width,height:out.height,actual:[bitmap.width,bitmap.height],mime:out.blob.type,signature};
  }finally{URL.revokeObjectURL(url);}
 },js);
 assert(result.inBytes<=2*1024*1024);assert.equal(result.mime,'image/webp');assert(result.bytes<=112640);assert(Math.max(result.width,result.height)<=1080);assert.deepEqual(result.actual,[result.width,result.height]);assert.equal(String.fromCharCode(...result.signature.slice(8,12)),'WEBP');
 assert.deepEqual(errors,[]);
 console.log('PASS REST page sizes 9 including sentinel; visible 8+8+2; optimistic like immediate, rejected rollback and accepted reconcile; five tabs and edge photo width; actual WebP '+result.bytes+' bytes '+result.width+'×'+result.height+'.');
 await context.close();
}finally{await browser.close();}
