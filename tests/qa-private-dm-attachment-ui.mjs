import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import puppeteer from 'puppeteer-core';

const origin = new URL(process.env.PHOTOGRAM_TEST_ORIGIN || 'http://127.0.0.1:3158');
assert.ok(['localhost', '127.0.0.1'].includes(origin.hostname), 'Exercise only a local fixture app.');
const fixtureSupabase = new URL('https://dm-fixture.invalid');
const a = '00000000-0000-0000-0000-000000000001', b = '00000000-0000-0000-0000-000000000002';
const older = {
  id:'00000000-0000-0000-0000-000000000020', sender_id:b, receiver_id:a,
  encrypted_text:Buffer.from('Legacy fixture').toString('base64'), iv:'plain',
  media_url:'https://example.invalid/old-photo.webp', is_read:true, created_at:new Date(1).toISOString()
};
const subtle = webcrypto.subtle;
const fixture = async (id, username) => {
  const keys = await subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveKey']);
  const localKeys={publicKey:Buffer.from(await subtle.exportKey('spki',keys.publicKey)).toString('base64'),
    privateKey:Buffer.from(await subtle.exportKey('pkcs8',keys.privateKey)).toString('base64')};
  const profile = {id, username, full_name:username, public_key:localKeys.publicKey, avatar_url:'/avatar-default.svg'};
  const user = {id, aud:'authenticated',role:'authenticated',email:`${username}@example.invalid`,app_metadata:{},user_metadata:{}};
  const session={user,access_token:`fixture-${username}`,refresh_token:`fixture-${username}`,token_type:'bearer',expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600};
  return {id, username, profile, user, session, localKeys};
};
const one=await fixture(a,'ownerfixture'), two=await fixture(b,'recipientfixture');
// Real WebP produced by a local browser from a tiny blue canvas.
const browser=await puppeteer.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/chromium',headless:true,
  args:['--no-sandbox','--disable-dev-shm-usage']});
const render=await browser.newPage();
await render.goto('about:blank');
const webp=await render.evaluate(() => {
  const canvas=document.createElement('canvas');
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='blue'; ctx.fillRect(0,0,canvas.width,canvas.height);
  return canvas.toDataURL('image/webp').split(',')[1];
});
await render.close();
const asset=Buffer.from(webp,'base64');
const uploaded=new Set(), requests=[];
let created = null;
try {
  const start = async (me, peer) => {
    const context=await browser.createBrowserContext();
    const page=await context.newPage();
    await page.setViewport({width:390,height:820,isMobile:true,hasTouch:true});
    await page.evaluateOnNewDocument((f) => {
      localStorage.setItem('sb-dm-fixture-auth-token',JSON.stringify(f.session));
      localStorage.setItem(`photogram_e2ee_${f.id}`,JSON.stringify(f.localKeys));
    }, {session:me.session,localKeys:me.localKeys,id:me.id});
    await page.setRequestInterception(true);
    page.on('request', (request) => {
      const url = new URL(request.url());
      if (url.origin===origin.origin || url.protocol==='blob:' || url.protocol==='data:') return void request.continue();
      const method=request.method(), headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET, HEAD, OPTIONS, PATCH, POST, DELETE'};
      const reply=(data=[], status=200, image=false) => void request.respond({status,headers,
        contentType:image?'image/webp':'application/json',body:status===204?'':(image?data:JSON.stringify(data))});
      if (url.origin !== fixtureSupabase.origin) {
        if (url.hostname === 'example.invalid' || url.hostname.includes('cloudinary') || url.hostname.endsWith('.supabase.co')) requests.push(['UNEXPECTED',url.href]);
        return void request.abort();
      }
      if (method==='OPTIONS') return reply(null,204);
      if (url.pathname==='/auth/v1/user') return reply(me.user);
      if (url.pathname.endsWith('/profiles')) {
        const single=request.headers().accept?.includes('object');
        const owner=url.searchParams.get('id')===`eq.${me.id}`;
        return reply(single ? (owner ? me.profile : peer.profile) : [owner ? me.profile : peer.profile]);
      }
      if (url.pathname.endsWith('/messages')) {
        if (method==='POST') {
          created={...JSON.parse(request.postData()),id:'00000000-0000-0000-0000-000000000030',created_at:new Date().toISOString()};
          return reply({id:created.id,created_at:created.created_at},201);
        }
        if (method==='GET') return reply([...(created?[created]:[]),older]);
        return reply(null,204);
      }
      if (url.pathname.includes('/storage/v1/object/pg-private-dm/')) {
        const path=url.pathname.split('/pg-private-dm/')[1];
        requests.push([method,path,request.headers().authorization,request.headers()['cache-control'], request.headers()['x-upsert']]);
        if(method==='POST'){uploaded.add(path); return reply({Key:`pg-private-dm/${path}`,Id:path},200);}
        if(method==='GET' && uploaded.has(path)) return reply(asset,200,true);
        return reply({},404);
      }
      return reply([]);
    });
    await page.goto(new URL(`/direct?user=${peer.id}`,origin).href,{waitUntil:'domcontentloaded'});
    return {context,page};
  };
  const sender=await start(one,two);
  const file=await sender.page.waitForSelector('input[type=file]',{timeout:45000});
  await sender.page.waitForFunction(() => document.body.innerText.includes('Older attachment unavailable.'));
  await file.uploadFile('public/icon-192.png');
  await sender.page.waitForFunction(() => [...document.images].some(img=>img.alt==='Private chat photo' && img.naturalWidth>0));
  assert.ok(created?.media_path?.startsWith(`${a}/${b}/`));
  assert.ok(!created.media_url);
  assert.ok(requests.some(([method,path,auth,,upsert])=>method==='POST' && path===created.media_path &&
    auth==='Bearer fixture-ownerfixture' && upsert==='false'));
  assert.match(await sender.page.$eval('img[alt="Private chat photo"]', img=>img.getAttribute('src')), /^blob:/);
  const recipient=await start(two,one);
  await recipient.page.waitForFunction(() => [...document.images].some(img=>img.alt==='Private chat photo' && img.naturalWidth>0));
  for (const token of ['fixture-ownerfixture','fixture-recipientfixture']) {
    assert.ok(requests.some(([method,path,auth])=>method==='GET' && path===created.media_path && auth===`Bearer ${token}`));
  }
  assert.equal(requests.filter(([verb])=>verb==='UNEXPECTED').length,0);
  await sender.context.close();
  await recipient.context.close();
  console.log('Private DM UI fixture passed: sender upload, recipient display, authenticated GET, local blobs, no legacy URL request.');
} finally {
  await browser.close();
}
