// Browser/UI and request regressions using the local fixture only. Set
// NEXT_PUBLIC_SUPABASE_URL=https://full-fixture.supabase.co in the local server.
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
const origin = new URL(process.env.PHOTOGRAM_TEST_ORIGIN || 'http://127.0.0.1:3116');
assert.ok(['localhost','127.0.0.1'].includes(origin.hostname));
const fixture = 'https://full-fixture.supabase.co';
const id = '10000000-0000-4000-8000-000000000001';
const peerId = '10000000-0000-4000-8000-000000000002';
const profile = {id,username:'fullfixture',full_name:'Fixture Member',avatar_url:'/avatar-default.svg',bio:'Local QA',website:null,is_verified:false};
const peer = {...profile,id:peerId,username:'fixturepeer',full_name:'Fixture Peer'};
const user = {id,aud:'authenticated',role:'authenticated',email:'fixture@example.invalid',user_metadata:{},app_metadata:{}};
const session = {user,access_token:'local-full-fixture',refresh_token:'local-full-fixture',token_type:'bearer',expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600};
const post = {id:'10000000-0000-4000-8000-000000000003',user_id:peerId,profiles:peer,caption:'Fixture photo',created_at:new Date().toISOString(),likes:[],comments:[],saved_posts:[],post_media:[{id:'fixture-media',media_url:'/avatar-default.svg',media_type:'image',display_order:0}]};
const makeMessage = (index, age=index*60_000) => ({id:'20000000-0000-4000-8000-'+String(index).padStart(12,'0'),user_id:peerId,created_at:new Date(Date.now()-age).toISOString(),body:'Fixture message '+index,profiles:{username:peer.username}});
let messages=Array.from({length:62},(_,i)=>makeMessage(i+1));
messages.push({...makeMessage(999,25*60*60*1000),body:'Expired fixture text'});
const requests=[];
const browser=await puppeteer.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const errors=[];
async function open(auth,width=390,height=844) {
  const context=await browser.createBrowserContext();
  const p=await context.newPage();
  await p.setBypassServiceWorker(true);
  await p.setViewport({width,height,isMobile:width<768,hasTouch:width<768});
  p.on('pageerror',e=>errors.push(e.message));
  await p.setRequestInterception(true);
  p.on('request',rq=>{
    const u=new URL(rq.url());
    if(u.origin===origin.origin||['data:','blob:'].includes(u.protocol))return void rq.continue();
    if(u.origin!==fixture)return void rq.abort();
    const method=rq.method(), table=u.pathname.split('/').at(-1);
    const headers={'access-control-allow-origin':'*','access-control-allow-headers':rq.headers()['access-control-request-headers']||'*','access-control-allow-methods':'GET,HEAD,OPTIONS,PATCH,POST,DELETE','access-control-expose-headers':'content-range','content-range':'0-0/1'};
    const reply=(value,status=200)=>void rq.respond({status,headers,contentType:'application/json',body:status===204?'':JSON.stringify(value)});
    if(method==='OPTIONS')return reply(null,204);
    const body=()=>JSON.parse(rq.postData()||'{}');
    if(u.pathname==='/auth/v1/user')return reply(user);
    if(u.pathname==='/auth/v1/token')return reply(session);
    if(table==='profiles'){
      const found=u.searchParams.get('id')==='eq.'+id ? profile : peer;
      return reply(rq.headers().accept?.includes('object')?found:[found]);
    }
    if(table==='posts')return reply([post]);
    if(table==='likes'||table==='saved_posts'){
      requests.push([table,method]);post[table]=method==='DELETE'?[]:[{user_id:id}];return reply(null,204);
    }
    if(table==='comments'&&method==='POST'){
      requests.push([table,method]);post.comments.push({...body(),created_at:new Date().toISOString(),profiles:profile});return reply(null,204);
    }
    if(table==='world_messages'){
      if(method==='POST'){
        requests.push([table,method]);const row={...makeMessage(1000,0),user_id:id,body:body().body,profiles:{username:profile.username}};messages.unshift(row);return reply(row,201);
      }
      const lower=u.searchParams.get('created_at')?.slice(4)||'';
      const before=u.searchParams.get('or')?.match(/created_at\.lt\.([^,]+)/)?.[1];
      const filtered=messages.filter(m=>(!lower||m.created_at>=lower)&&(!before||m.created_at<before)).sort((a,b)=>b.created_at.localeCompare(a.created_at));
      return reply(filtered.slice(0,Number(u.searchParams.get('limit')||60)));
    }
    if(table==='photogram_battle_page')return reply({items:[],has_more:false});
    if(table==='photogram_battle_unread_count')return reply(0);
    return reply([]);
  });
  if(auth)await p.evaluateOnNewDocument(s=>localStorage.setItem('sb-full-fixture-auth-token',JSON.stringify(s)),session);
  return {context,p};
}
async function route(p,path,selector){
  const response=await p.goto(new URL(path,origin).href,{waitUntil:'domcontentloaded'});
  assert.ok(response && response.status()<400,path);
  await p.waitForSelector(selector,{visible:true,timeout:25_000});
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),path+' has horizontal overflow');
}
async function click(p,selector) {
  const el=await p.waitForSelector(selector,{visible:true,timeout:15_000});
  await el.evaluate(e=>e.scrollIntoView({block:'center',inline:'center'}));
  await p.waitForFunction(sel=>{
    const e=document.querySelector(sel);if(!e)return false;
    const r=e.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
    return e===hit||e.contains(hit);
  },{timeout:10_000},selector);
  await el.click();
}
async function text(p,value){
  await p.waitForFunction(s=>document.body.innerText.includes(s),{timeout:15_000},value);
}
try {
  if(process.env.PHOTOGRAM_SMOKE_MEMBER_ONLY!=='1'){
  const {context:guest,p:g}=await open(false);
  const publicRoutes=[['/','h1'],['/login','input[type=email]'],['/login?mode=signup','input[type=email]'],['/login?mode=forgot','input[type=email]'],['/about','h1'],['/terms','h1'],['/privacy','h1'],['/help','h1'],['/report','h1'],['/announcements','h1'],['/invite','h1'],['/kota-photo','h1'],['/instagram-alternative','h1'],['/battle','h1']];
  for(const [path,sel] of publicRoutes){await route(g,path,sel);console.log('PASS guest route',path);}
  await g.goto(new URL('/direct',origin).href);
  await g.waitForFunction(()=>location.pathname==='/login'&&new URL(location.href).searchParams.get('next')==='/direct');
  await guest.close();
  }
  const {context,p}=await open(true);
  await route(p,'/','.pg-studio-feed article');
  await click(p,'button[aria-label="Like post"]');
  try{await p.waitForSelector('button[aria-label="Unlike post"][aria-pressed="true"]',{timeout:12_000});}catch(e){console.log('Reaction diagnostic',requests,await p.$eval('body',n=>n.innerText.slice(-1100)));throw e;}
  await click(p,'button[aria-label="Unlike post"]');
  await p.waitForSelector('button[aria-label="Like post"]');
  await click(p,'button[aria-label="Save post"]');
  await p.waitForSelector('button[aria-label="Save post"][aria-pressed="true"]');
  await p.type('input[aria-label="Add a comment"]','Local fixture comment');
  await click(p,'article form button[type=submit]');
  await text(p,'Local fixture comment');
  assert.ok(requests.some(([t,m])=>t==='comments'&&m==='POST'));
  console.log('PASS like, unlike, save, comment against isolated fixture');
  for(const [path,sel] of [['/explore','h1'],['/profile','.pg-owner-card'],['/profile/fixturepeer','h1'],['/direct','.pg-chat'],['/settings','.pg-settings'],['/settings/blocked','h1'],['/battle','#battle-rules'],['/world','#world-chat-heading']]){
    await route(p,path,sel);console.log('PASS signed-in route',path);
  }
  const log=p.locator('[role=log]');
  await text(p,'Fixture message 1');
  assert.ok(!(await p.$eval('[role=log]',n=>n.innerText)).includes('Expired fixture text'));
  await p.locator('::-p-text(Earlier messages)').click();
  await p.waitForFunction(()=>document.querySelector('[role=log]').innerText.includes('Fixture message 62'));
  // Simulate moderation/deletion while the realtime connection was unavailable.
  const removed=new Set([messages[0].id,messages.find(m=>m.body==='Fixture message 62').id]);
  messages=messages.filter(m=>!removed.has(m.id));
  await p.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
  await p.waitForFunction(()=>[...document.querySelectorAll('[role=log] article p')].every(n=>!['Fixture message 1','Fixture message 62'].includes(n.textContent.trim())));
  await p.type('input[aria-label="World message"]','Local world chat reply');
  await click(p,'button[aria-label="Send to World Chat"]');
  await text(p,'Local world chat reply');
  assert.ok(requests.some(([t,m])=>t==='world_messages'&&m==='POST'));
  console.log('PASS World Chat send, pagination, 24-hour expiry and moderated latest/older messages disappear after reconnect');
  await context.close();
  assert.deepEqual(errors,[],'Unexpected browser runtime exceptions');
  const upload=new URL('/api/upload/check',origin);
  for(const [fileType,size,expected] of [['image/webp',2*1024*1024,200],['image/webp',2*1024*1024+1,400],['video/mp4',100,400],['image/webp',0,400]]){
    const r=await fetch(upload,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({category:'allow_image_posts',fileType,size})});
    assert.equal(r.status,expected);assert.equal((await r.json()).allowed,expected===200);
  }
  const terms=await fetch(new URL('/terms',origin));
  assert.equal(terms.headers.get('x-frame-options'),'DENY');assert.equal(terms.headers.get('x-content-type-options'),'nosniff');
  assert.ok((await terms.text()).includes('at least 100 valid votes'));
  console.log('PASS upload limits, non-photo rejection, security headers and current Battle rules');
}finally{await browser.close();}
