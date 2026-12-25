// Only local synthetic HTTP fixtures. No production Supabase or account mutations.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import puppeteer from 'puppeteer-core';
const origin=new URL(process.env.PHOTOGRAM_TEST_ORIGIN||'http://127.0.0.1:3116');
assert.ok(['localhost','127.0.0.1'].includes(origin.hostname));
const fixture='https://full-fixture.supabase.co';
const id='10000000-0000-4000-8000-000000000001';
const peerId='10000000-0000-4000-8000-000000000002';
const profile={id,username:'feedfixture',full_name:'Fixture Member',avatar_url:'/avatar-default.svg',bio:'Local QA',website:null,is_verified:false};
const peer={...profile,id:peerId,username:'fixturepeer',full_name:'Fixture Peer'};
const user={id,aud:'authenticated',role:'authenticated',email:'fixture@example.invalid',user_metadata:{},app_metadata:{}};
const session={user,access_token:'local-full-fixture',refresh_token:'local-full-fixture',token_type:'bearer',expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600};
const mk=(n,days,likes,comments=[])=>({id:'10000000-0000-4000-8000-'+String(n).padStart(12,'0'),user_id:peerId,profiles:peer,caption:'Local QA photo '+n,
 created_at:new Date(Date.now()-days*86400000).toISOString(),likes:Array.from({length:likes},(_,x)=>({user_id:'fixture-like-'+x})),comments,saved_posts:[],
 post_media:[{id:'fixture-media-'+n,media_url:'/icon-512.png?feed-fixture='+n,media_type:'image',display_order:0}]});
const photos=[mk(3,0,1),mk(4,1,0),mk(5,12,4),mk(6,20,4),mk(7,30,0)];
const png=await readFile(new URL('../public/icon-512.png',import.meta.url));
const browser=await puppeteer.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const errors=[];const unexpectedWrites=[];const imageRequests=[];
let firstReleased=false;
let failSecond=true;
const heldFirst=[];
const heldSecond=[];
try{
 const context=await browser.createBrowserContext();
 const page=await context.newPage();
 await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
 await page.setBypassServiceWorker(true);
 await page.setCacheEnabled(false);
 await page.evaluateOnNewDocument(s=>localStorage.setItem('sb-full-fixture-auth-token',JSON.stringify(s)),session);
 page.on('pageerror',e=>errors.push(e.message));
 await page.setRequestInterception(true);
 page.on('request',rq=>{
  const u=new URL(rq.url());
  if(u.origin===origin.origin){
   const imageUrl=u.searchParams.get('url')||u.pathname+u.search;
   const m=imageUrl.match(/feed-fixture=(\d+)/);
   if(m&&(u.pathname==='/_next/image'||u.pathname==='/icon-512.png')){
    const n=Number(m[1]);
    imageRequests.push(n);
    const success=()=>void rq.respond({status:200,headers:{'cache-control':'no-store'},contentType:'image/png',body:png}).catch(()=>{});
    const failure=()=>void rq.respond({status:503,headers:{'cache-control':'no-store'},body:'Synthetic media failure'}).catch(()=>{});
    if(n===3&&!firstReleased){heldFirst.push(success);return;}
    if(n===4&&failSecond){heldSecond.push(failure);return;}
    return success();
   }
   return void rq.continue();
  }
  if(['data:','blob:'].includes(u.protocol))return void rq.continue();
  if(u.origin!==fixture)return void rq.abort();
  const method=rq.method(),table=u.pathname.split('/').at(-1);
  const headers={'access-control-allow-origin':'*','access-control-allow-headers':rq.headers()['access-control-request-headers']||'*','access-control-allow-methods':'GET,HEAD,OPTIONS,PATCH,POST,DELETE','access-control-expose-headers':'content-range','content-range':'0-4/5'};
  const reply=(v,status=200)=>void rq.respond({status,headers,contentType:'application/json',body:status===204?'':JSON.stringify(v)});
  if(method==='OPTIONS')return reply(null,204);
  if(u.pathname==='/auth/v1/user')return reply(user);
  if(u.pathname==='/auth/v1/token')return reply(session);
  if(table==='profiles'){
   const found=u.searchParams.get('id')==='eq.'+id?profile:peer;
   return reply(rq.headers().accept?.includes('object')?found:[found]);
  }
  if(['posts','likes','comments','saved_posts'].includes(table)&&!['GET','HEAD'].includes(method))unexpectedWrites.push([table,method]);
  if(table==='posts')return reply(photos);
  if(table==='photogram_battle_page')return reply({items:[],has_more:false});
  if(table==='photogram_battle_unread_count')return reply(0);
  return reply([]);
 });
 await page.goto(origin.href,{waitUntil:'domcontentloaded'});
 await page.waitForSelector('.pg-studio-feed article',{timeout:25000});
 const selectors=photos.map(post=>'article[id="'+post.id+'"]');
 try { await page.waitForFunction(()=>document.querySelector('.pg-studio-feed article .pg-post-media [role=status]')?.textContent.includes('Loading photo'),{timeout:6000}); } catch(e) {console.log('Fixture diagnostic',imageRequests,await page.$$eval('.pg-post-media',els=>els.map(x=>x.innerHTML.slice(0,600))),errors);throw e;}
 assert.ok(await page.$eval(selectors[0]+' .pg-post-media img',img=>img.loading==='eager'&&img.fetchPriority==='high'));
 assert.ok(await page.$eval(selectors[1]+' .pg-post-media img',img=>img.loading==='eager'&&img.fetchPriority==='high'), 'second image eager');
 assert.ok(await page.$eval(selectors[2]+' .pg-post-media img',img=>img.loading==='lazy'));
 for(let i=0;i<50&&!heldFirst.length;i++)await new Promise(r=>setTimeout(r,100));
 assert.ok(heldFirst.length,'First image requested without scrolling');
 const firstBefore=await page.$eval(selectors[0]+' .pg-post-media',e=>({height:e.clientHeight,width:e.clientWidth}));
 assert.equal(firstBefore.height,firstBefore.width);
 firstReleased=true;heldFirst.splice(0).forEach(fn=>fn());
 for(let i=0;i<50&&!heldSecond.length;i++)await new Promise(r=>setTimeout(r,100));
 assert.ok(heldSecond.length,'Second image requested eagerly');heldSecond.splice(0).forEach(fn=>fn());
 await page.waitForFunction(sel=>{const img=document.querySelector(sel);return img?.complete&&img.naturalWidth>0&&!img.classList.contains('opacity-0');},{timeout:15000},selectors[0]+' .pg-post-media img');
 assert.deepEqual(await page.$eval(selectors[0]+' .pg-post-media',e=>({height:e.clientHeight,width:e.clientWidth})),firstBefore);
 // A real failed image displays an explicit retry, and a successful retry clears it.
 await page.waitForSelector(selectors[1]+' button', {timeout:15000});
 await page.waitForFunction(sel=>document.querySelector(sel+' .pg-post-media')?.textContent.includes('Photo could not load'),{},selectors[1]);
 failSecond=false;heldSecond.splice(0).forEach(fn=>fn());
 await page.locator(selectors[1]+' ::-p-text(Retry photo)').click();
 await page.waitForFunction(sel=>{const img=document.querySelector(sel);return img?.complete&&img.naturalWidth>0&&!img.classList.contains('opacity-0');},{timeout:15000},selectors[1]+' .pg-post-media img');
 assert.ok(imageRequests.filter(n=>n===4).length>=2);
 async function focusComment(sel){
  const action=sel+' button[aria-label="Comment on post"]';
  const button=await page.waitForSelector(action,{visible:true});
  await button.evaluate(e=>e.scrollIntoView({block:'center',inline:'center'}));
  await page.waitForFunction(sel=>{const e=document.querySelector(sel);const r=e.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return hit===e||e.contains(hit);},{timeout:10000},action);
  await button.click();
  await page.waitForFunction(s=>document.activeElement===document.querySelector(s+' dialog[open] input[aria-label="Add a comment"]'),{timeout:10000},sel);
  const aria=await page.$eval(action,e=>({expanded:e.getAttribute('aria-expanded'),panel:e.getAttribute('aria-controls')}));
  assert.equal(aria.expanded,'true');
  assert.ok(await page.evaluate(id=>document.getElementById(id)?.open,aria.panel));
  return aria.panel;
 }
 const firstPanel=await focusComment(selectors[0]);assert.ok(await page.$eval(selectors[0],e=>e.innerText.includes('No comments yet')));
 const firstInput=await page.waitForSelector(selectors[0]+' dialog[open] input');
 await firstInput.type('Hello @fix');
 await page.waitForSelector(selectors[0]+' dialog[open] button::-p-text(@fixturepeer)');
 await page.locator(selectors[0]+' dialog[open] button::-p-text(@fixturepeer)').click();
 assert.equal(await firstInput.evaluate(e=>e.value),'Hello @fixturepeer ');
 await page.locator('dialog[open] button[aria-label="Close comments"]').click();
 assert.equal(await page.evaluate(()=>document.activeElement?.getAttribute('aria-label')),'Comment on post');
 const secondPanel=await focusComment(selectors[1]);assert.notEqual(firstPanel,secondPanel);
 assert.equal(await page.$eval(selectors[1]+' dialog[open] input',e=>e.value),'');
 await page.keyboard.press('Escape');await page.waitForFunction(()=>!document.querySelector('dialog[open]'));
 await page.locator('button[aria-pressed="false"]::-p-text(Popular)').click();
 const expected=[photos[2].id,photos[3].id,photos[0].id];
 await page.waitForFunction(expected=>Array.from(document.querySelectorAll('.pg-studio-feed article'),e=>e.id).join()===expected.join(),{timeout:15000},expected);
 assert.equal(await page.$eval('body',e=>e.innerText.includes('No popular photos')),false);
 assert.ok(await page.$eval('body',e=>e.innerText.includes('including older photos')));
 await page.goto(new URL('/explore',origin).href,{waitUntil:'domcontentloaded'});
 await page.waitForSelector('.pg-explore-grid button');
 await page.locator('summary::-p-text(Discover people & hashtags)').click();await page.waitForSelector('h3::-p-text(Weekly top creators)');assert.ok(await page.$eval('body',e=>e.innerText.includes('@fixturepeer · 1 like')));
 await page.locator('button::-p-text(Popular)').click();
 await page.waitForFunction(()=>Array.from(document.querySelectorAll('.pg-explore-grid button'),e=>e.getAttribute('aria-label')).join()===['Open post: Local QA photo 5','Open post: Local QA photo 6','Open post: Local QA photo 3'].join());
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
 assert.deepEqual(unexpectedWrites,[]);assert.deepEqual(errors,[]);
 console.log('PASS first two eager, reserved media size, delayed image and retry, own comment input focus/expanded panel, old genuinely liked posts in Home/Explore Popular, no writes, 390px mobile.');
 await context.close();
}finally{await browser.close();}
