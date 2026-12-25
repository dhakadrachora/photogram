// Local-only regression covering same-route recipient changes and draft isolation.
// Run using the full-fixture Supabase URL and a local Next server.
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
const origin = new URL(process.env.PHOTOGRAM_TEST_ORIGIN||'http://127.0.0.1:3116');
assert.ok(['localhost','127.0.0.1'].includes(origin.hostname));
const fixture='https://full-fixture.supabase.co';
const id=i=>'10000000-0000-4000-8000-'+String(i).padStart(12,'0');
const profiles=['ownerfixture','alicefixture','bobfixture'].map((username,i)=>({id:id(i+1),username,full_name:username,avatar_url:'/avatar-default.svg',bio:'',is_verified:false}));
const [owner,alice,bob]=profiles;
const user={id:owner.id,aud:'authenticated',role:'authenticated',email:'owner@example.invalid',user_metadata:{},app_metadata:{}};
const session={user,access_token:'local-full-fixture',refresh_token:'local-full-fixture',token_type:'bearer',expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600};
const browser=await puppeteer.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
try {
 const context=await browser.createBrowserContext(),page=await context.newPage();
 await page.setBypassServiceWorker(true);
 await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
 await page.evaluateOnNewDocument(s=>localStorage.setItem('sb-full-fixture-auth-token',JSON.stringify(s)),session);
 await page.setRequestInterception(true);
 page.on('request',rq=>{
  const url=new URL(rq.url());
  if(url.origin===origin.origin||['data:','blob:'].includes(url.protocol))return void rq.continue();
  if(url.origin!==fixture)return void rq.abort();
  const headers={'access-control-allow-origin':'*','access-control-allow-headers':rq.headers()['access-control-request-headers']||'*','access-control-allow-methods':'GET,HEAD,OPTIONS,PATCH,POST,DELETE','content-range':'0-0/1'};
  const reply=(value,status=200)=>void rq.respond({status,headers,contentType:'application/json',body:status===204?'':JSON.stringify(value)});
  if(rq.method()==='OPTIONS')return reply(null,204);
  if(url.pathname==='/auth/v1/user')return reply(user);
  if(url.pathname==='/auth/v1/token')return reply(session);
  if(url.pathname.endsWith('/profiles')){
   const idFilter=url.searchParams.get('id'),usernameFilter=url.searchParams.get('username');
   const selected=idFilter?.startsWith('eq.')?profiles.find(p=>('eq.'+p.id)===idFilter):usernameFilter?profiles.find(p=>usernameFilter.endsWith(p.username)):owner;
   if(rq.method()==='PATCH')return reply(null,204);
   return reply(rq.headers().accept?.includes('object')?selected??null:selected?[selected]:[]);
  }
  return reply([]);
 });
 await page.goto(new URL('/direct?user='+alice.id,origin).href,{waitUntil:'domcontentloaded'});
 const visibleChat=async(username)=>page.waitForFunction((name)=>document.querySelector('a[aria-label="View profile"]')?.getAttribute('href')==='/profile/'+name,{timeout:10000},username);
 await visibleChat(alice.username);
 await page.locator('input[placeholder="Message..."]').fill('Private draft intended only for Alice');
 async function navigate(path){await page.evaluate(p=>history.pushState(null,'',p),path);}
 await navigate('/direct?user='+bob.id);
 await visibleChat(bob.username);
 assert.equal(await page.$eval('input[placeholder="Message..."]',el=>el.value),'','Alice draft must not appear in Bob conversation');
 await page.locator('input[placeholder="Message..."]').fill('Separate Bob draft');
 await navigate('/direct?user='+alice.id);
 await visibleChat(alice.username);
 assert.equal(await page.$eval('input[placeholder="Message..."]',el=>el.value),'Private draft intended only for Alice');
 await navigate('/direct?user='+bob.id);
 await visibleChat(bob.username);
 assert.equal(await page.$eval('input[placeholder="Message..."]',el=>el.value),'Separate Bob draft');
 await navigate('/direct?user='+alice.id+'&username='+bob.username);
 await page.waitForFunction(()=>!document.querySelector('a[aria-label="View profile"]'),{timeout:10000});
 await navigate('/direct?user='+alice.id);
 await visibleChat(alice.username);
 assert.equal(await page.$eval('input[placeholder="Message..."]',el=>el.value),'Private draft intended only for Alice');
 console.log('PASS same-route URL changes select correct member; each conversation keeps only its own draft (no messages sent).');
}finally{await browser.close();}
