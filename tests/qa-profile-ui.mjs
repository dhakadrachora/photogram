import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';

const browser = await puppeteer.launch({executablePath:process.env.CHROME_BIN || '/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const origin = new URL(process.env.PHOTOGRAM_TEST_ORIGIN || 'http://127.0.0.1:3097');
assert.ok(['localhost','127.0.0.1'].includes(origin.hostname), 'Use only an isolated local app');
const url=origin.origin;
const fixtureHost='full-fixture.supabase.co';
const id='89c20ae0-9a96-4a02-bc68-5068a26c1b08';
const fallback='user_bb3453f960a442a09972';
const fakeUser={id,aud:'authenticated',role:'authenticated',email:'test@example.invalid',app_metadata:{},user_metadata:{}};
const stored={user:fakeUser,access_token:'local-fixture',refresh_token:'local-fixture',expires_at:Math.floor(Date.now()/1000)+3600};
try {
 for(const width of [320,390,1280]) {
 const page=await browser.newPage();
 await page.setViewport({width,height:840,isMobile:width<768,hasTouch:width<768});
 await page.setRequestInterception(true);
 page.on('request', req=>{
   const u=new URL(req.url());
   if (u.origin===new URL(url).origin || u.protocol==='data:') return req.continue();
   if (u.hostname!==fixtureHost) return req.abort();
   let json=[];
   let status=200;
   if (u.pathname.endsWith('/profiles') && u.searchParams.get('id')==='eq.'+id) {
     json=[{id,username:fallback,full_name:'Test Photo User',avatar_url:'/avatar-default.svg',bio:'',website:null,is_verified:false}];
     if(req.headers().accept?.includes('object')) json=json[0];
   }
   if(req.method()==='OPTIONS') status=204;
   const headers={'access-control-allow-origin':'*','access-control-allow-headers':req.headers()['access-control-request-headers']||'*','access-control-allow-methods':'GET, HEAD, OPTIONS, PATCH','access-control-expose-headers':'content-range','content-range':'*/0'};
   void req.respond({status,headers,contentType:'application/json',body:JSON.stringify(json)});
 });
 await page.evaluateOnNewDocument(s=>localStorage.setItem('sb-full-fixture-auth-token',JSON.stringify(s)),stored);
 await page.goto(url+'/profile');
 await page.waitForSelector('.pg-owner-card', {timeout:12000});
 const report=await page.evaluate(()=>{
   const txt=document.querySelector('.pg-owner-card').textContent;
   const bar=document.querySelector('.pg-completion [role="progressbar"]');
   const hasClearHeading=document.querySelector('.pg-owner-identity h1').getBoundingClientRect().top >= document.querySelector('.pg-owner-banner').getBoundingClientRect().bottom;
   return {txt, hasClearHeading, max:bar.getAttribute('aria-valuemax'),value:bar.getAttribute('aria-valuenow'), fits:document.documentElement.scrollWidth<=window.innerWidth, closed:!document.querySelector('.pg-completion-details').open};
 });
 assert.match(report.txt,/Choose a username/);
 assert.doesNotMatch(report.txt,new RegExp(fallback));
 assert.equal(report.max,'4'); assert.equal(report.value,'1'); assert.ok(report.fits); assert.ok(report.hasClearHeading); assert.ok(report.closed);
 await page.click('.pg-completion-details summary');
 assert.equal(await page.$$eval('.pg-completion-details li', els=>els.length),4);
 await page.click('.pg-completion .pg-secondary-action');
 await page.waitForFunction(()=>Array.from(document.querySelectorAll('h2')).some(el=>el.textContent.includes('Edit profile')||el.textContent.includes('Edit Profile')));
 const modalFits=await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth);
 assert.ok(modalFits);
 await page.goto(url+'/profile');
 await page.waitForSelector('.pg-owner-more summary');
 await page.click('.pg-owner-more summary');
 assert.equal(await page.$eval('.pg-owner-more',el=>el.open),true);
 await page.click('.pg-owner-more summary');
 await page.click('button[aria-pressed="false"]');
 await page.waitForFunction(()=>document.querySelector('.pg-gallery-tabs [aria-pressed="true"]').textContent.includes('Saved'));
 if(width===390){
   await page.screenshot({path:'/tmp/photogram-new-profile.png'});
   await page.goto(url+'/');
   await page.waitForSelector('.pg-feed-heading');
   assert.match(await page.$eval('.pg-feed-heading h1',el=>el.textContent),/Photo feed/);
   const labels=await page.$eval('.pg-studio-dock',el=>el.textContent);
   assert.match(labels,/HomeExploreUpload(?:Battles|Inbox)Profile/);
   assert.equal(await page.$eval('.pg-studio-sidebar', el=>getComputedStyle(el).display),'none');
   assert.notEqual(await page.$eval('.pg-studio-dock', el=>getComputedStyle(el).display),'none');
   await page.setViewport({width:980,height:1400,isMobile:true,hasTouch:true});
   await page.waitForFunction(()=>getComputedStyle(document.querySelector('.pg-studio-sidebar')).display==='none'&&getComputedStyle(document.querySelector('.pg-studio-dock')).display!=='none');
   await page.click('.pg-studio-dock a[href="/explore"]');
   const search = 'input[aria-label="Search Photogram by name, username or hashtag"]';
   await page.waitForSelector(search);
   await page.type(search,'#KotaPhoto');
   const clear = 'button[aria-label="Clear search"]';
   await page.waitForSelector(clear);
   assert.ok(await page.$eval(clear,button=>button.getBoundingClientRect().width>=44));
   await page.click(clear);
   assert.equal(await page.$eval(search, input=>input.value),'');
   await page.goto(url+'/world');
   await page.waitForSelector('input[aria-label="World message"]');
   assert.ok(await page.$eval('input[aria-label="World message"]', e=>e.getBoundingClientRect().bottom <= document.querySelector('.pg-bottom-bar').getBoundingClientRect().top+1));
   await page.goto(url+'/direct');
   await page.waitForSelector('.pg-chat');
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
 }
 await page.close();
 console.log('PASS',width,'px: profile, progress, checklist, edit, share menu and saved tab');
 }
} finally { await browser.close(); }
