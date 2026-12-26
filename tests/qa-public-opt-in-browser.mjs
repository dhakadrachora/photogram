// Build before running with NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:3917
// and NEXT_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_fixture. No prod calls.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import puppeteer from 'puppeteer-core';
const api='http://127.0.0.1:3917',origin='http://127.0.0.1:3918';
assert.equal(process.env.NEXT_PUBLIC_SUPABASE_URL,api);
assert.equal(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,'sb_publishable_fixture');
const creator='1'.repeat(32),result='2'.repeat(32);
let published=true;
const calls=[];
const note='This synthetic creator fixture enjoys architectural photographs and studies original lighting and composition techniques.';
const fixture=createServer(async(req,res)=>{
 try{
   assert.equal(req.headers.apikey,'sb_publishable_fixture');assert.equal(req.method,'POST');
   let body='';for await(const chunk of req)body+=chunk;
   const args=JSON.parse(body||'{}');const method=req.url.split('/').at(-1);calls.push(method);
   let out=null;
   if(method==='photogram_public_creator_get'&&published&&args.p_slug===creator)out={alias:'SyntheticCreator',note};
   if(method==='photogram_public_result_get'&&published&&args.p_slug===result)out={left:9,right:4,outcome:'left'};
   if(method==='photogram_public_share_index')out=published?[{kind:'creator',slug:creator},{kind:'result',slug:result}]:[];
   res.setHeader('content-type','application/json');res.end(JSON.stringify(out));
 }catch{res.statusCode=500;res.end('fixture failure');}
});
await new Promise(r=>fixture.listen(3917,'127.0.0.1',r));
const child=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-p','3918','-H','127.0.0.1'],{stdio:'ignore',env:process.env});
let browser;
const get=path=>fetch(origin+path,{cache:'no-store',headers:{'User-Agent':'Googlebot'}});
try{
 for(let n=0;n<40;n++){try{if((await fetch(origin+'/robots.txt')).ok)break;}catch{}await new Promise(r=>setTimeout(r,500));}
 for(const [kind,slug,label] of [['creator',creator,'SyntheticCreator'],['result',result,'Final Battle result']]){
   const path='/public/'+kind+'/'+slug;
   const res=await get(path);assert.equal(res.status,200);assert.match(res.headers.get('cache-control')||'',/no-store/);
   const html=await res.text();assert.ok(html.includes(label));assert.ok(html.includes('https://photogramweb.online'+path));assert.doesNotMatch(html,/Private Fixture|private\.example|member0|my_vote/);
 }
 let html=await(await get('/sitemap.xml')).text();assert.ok(html.includes('/public/creator/'+creator)&&html.includes('/public/result/'+result));
 const og=await get('/public/result/'+result+'/opengraph-image');
 assert.equal(og.status,200);assert.match(og.headers.get('content-type')||'',/image\/png/);assert.match(og.headers.get('cache-control')||'',/no-store/);
 const bytes=Buffer.from(await og.arrayBuffer());assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');assert.equal(bytes.readUInt32BE(16),1200);assert.equal(bytes.readUInt32BE(20),630);
 browser=await puppeteer.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 const page=await browser.newPage();await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});await page.setRequestInterception(true);
 const memberRequests=[],errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('request',r=>{const u=new URL(r.url());if(/\/auth\/v1|\/rest\/v1\/(profiles|posts|post_media|comments|follows|likes)(?:\/|$)/.test(u.pathname))memberRequests.push(u.pathname);if(u.origin!==origin&&!['data:','blob:'].includes(u.protocol))void r.abort();else void r.continue();});
 await page.goto(origin+'/public/creator/'+creator,{waitUntil:'domcontentloaded'});await page.waitForSelector('h1');
 assert.equal(await page.$eval('h1',x=>x.textContent),'SyntheticCreator');assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await page.goto(origin+'/public/result/'+result,{waitUntil:'domcontentloaded'});await page.waitForSelector('h1');
 const text=await page.$eval('main',x=>x.textContent);assert.match(text,/Player A wins by 5 votes/);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));assert.deepEqual(memberRequests,[]);assert.deepEqual(errors,[]);
 published=false;
 for(const path of ['/public/creator/'+creator,'/public/result/'+result,'/public/creator/not-a-valid-slug']){
  const res=await get(path);assert.equal(res.status,404,path);const content=await res.text();assert.doesNotMatch(content,/SyntheticCreator|Player A wins by 5 votes/);assert.match(content,/noindex/);
 }
 const gone=await get('/public/result/'+result+'/opengraph-image');assert.equal(gone.status,404);assert.match(gone.headers.get('cache-control')||'',/no-store/);
 html=await(await get('/sitemap.xml')).text();assert.doesNotMatch(html,/\/public\/(creator|result)\//);
 assert.ok(calls.every(x=>['photogram_public_creator_get','photogram_public_result_get','photogram_public_share_index'].includes(x)));
 console.log('PASS actual responsive public SSR/OG with synthetic fixture: 1200×630 result PNG, self canonical, no-store, no member auth/rows, withdrawal 404/noindex/OG disabled/sitemap removed.');
}finally{if(browser)await browser.close();child.kill();fixture.close();}
