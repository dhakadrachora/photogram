// Browser/UI and request regressions using the local fixture only. Set
// NEXT_PUBLIC_SUPABASE_URL=https://battle-fixture.invalid in the local server.
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
const origin = new URL(process.env.PHOTOGRAM_TEST_ORIGIN || 'http://127.0.0.1:3116');
assert.ok(['localhost','127.0.0.1'].includes(origin.hostname));
const fixture = 'https://battle-fixture.invalid';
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
let stall=false;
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
      if(stall)return;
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
  if(auth)await p.evaluateOnNewDocument(s=>localStorage.setItem('sb-battle-fixture-auth-token',JSON.stringify(s)),session);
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
 const {p}=await open(true,390,844);
 await route(p,'/?launch=app','.pg-studio-feed article');
 for(const [width,height,phone] of [[390,844,true],[844,390,true],[980,540,true],[980,1500,true],[1280,850,false],[360,740,true]]){
  await p.setViewport({width,height,isMobile:phone,hasTouch:phone,isLandscape:width>height});
  await p.waitForSelector('.pg-studio-feed article');
  const metrics=await p.evaluate(()=>{const dock=document.querySelector('.pg-studio-dock');return [getComputedStyle(dock).display,getComputedStyle(document.querySelector('.pg-studio-sidebar')).display,document.documentElement.scrollWidth,Array.from(dock.children).map(el=>{const b=el.getBoundingClientRect();return el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))})]});
  console.log(width,height,metrics);
  assert.equal(metrics[0],phone?"flex":"none");
  assert.equal(metrics[1],phone?"none":"flex");
  assert.ok(metrics[2]<=width+1);
  if(phone)assert.ok(metrics[3].every(Boolean));
 }
 for(const path of ['/explore','/battle','/profile','/']){
  await p.tap('.pg-studio-dock a[href="'+path+'"]');
  await p.waitForFunction(x=>location.pathname===x,{timeout:7000},path);
  console.log('tap ok',path);
 }
 await p.tap('.pg-studio-dock button');
 await p.waitForSelector('input[type=file]',{timeout:6000});
 console.log('upload opened',errors);
 assert.equal(errors.length,0);
 stall=true;
 const {p:slow}=await open(true);
 await slow.goto(origin.origin+'/?launch=app',{waitUntil:'domcontentloaded'});
 await slow.waitForSelector('[role=alert] button',{timeout:14000});
 stall=false;
 await slow.tap('[role=alert] button');
 await slow.waitForSelector('.pg-studio-feed article',{timeout:8000});
 console.log('PASS stalled session recovery');

}finally{await browser.close()}
