// Local browser test. Never click or send email, and never delete an account.
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
const origin=new URL(process.env.PHOTOGRAM_TEST_ORIGIN||'http://127.0.0.1:3116');
assert.ok(['localhost','127.0.0.1'].includes(origin.hostname));
const fixture='https://full-fixture.supabase.co';
const id='10000000-0000-4000-8000-000000000001';
const user={id,aud:'authenticated',role:'authenticated',email:'fixture@example.invalid',user_metadata:{},app_metadata:{}};
const profile={id,username:'fullfixture',full_name:'Fixture Member',avatar_url:'/avatar-default.svg',bio:'Local QA',website:null,is_verified:false};
const session={user,access_token:'local-full-fixture',refresh_token:'local-full-fixture',token_type:'bearer',expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600};
const browser=await puppeteer.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
async function open(auth){
  const context=await browser.createBrowserContext();
  const page=await context.newPage();
  await page.setBypassServiceWorker(true);
  await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
  await page.setRequestInterception(true);
  page.on('request',r=>{
    const u=new URL(r.url());
    if(u.origin===origin.origin||['data:','blob:'].includes(u.protocol))return void r.continue();
    if(u.origin!==fixture)return void r.abort();
    const headers={'access-control-allow-origin':'*','access-control-allow-headers':r.headers()['access-control-request-headers']||'*','access-control-allow-methods':'GET,HEAD,OPTIONS,POST','content-range':'0-0/1'};
    if(r.method()==='OPTIONS')return void r.respond({status:204,headers});
    const table=u.pathname.split('/').at(-1);
    const data=u.pathname==='/auth/v1/user'?user:u.pathname==='/auth/v1/token'?session:table==='profiles'?(r.headers().accept?.includes('object')?profile:[profile]):[];
    return void r.respond({status:200,headers,contentType:'application/json',body:JSON.stringify(data)});
  });
  if(auth)await page.evaluateOnNewDocument(s=>localStorage.setItem('sb-full-fixture-auth-token',JSON.stringify(s)),session);
  return page;
}
async function visit(page,path,sel){
  const r=await page.goto(new URL(path,origin).href,{waitUntil:'domcontentloaded',timeout:60000});
  assert.ok(r.status()<400);
  await page.waitForSelector(sel,{visible:true,timeout:30000});
}
try{
  const guest=await open(false);
  await visit(guest,'/report#account-deletion','#account-deletion h2');
  const link=await guest.$eval('#account-deletion a',a=>({href:a.getAttribute('href'),text:a.innerText}));
  assert.equal(link.href,'mailto:safety@example.com?subject=Photogram%20account%20deletion%20request');
  assert.match(link.text,/Email account deletion request/);
  assert.match(await guest.$eval('#account-deletion',n=>n.innerText),/does not delete your account automatically/);
  for(const path of ['/privacy','/help']) await visit(guest,path,'a[href="/report#account-deletion"]');
  const member=await open(true);
  await visit(member,'/settings','.pg-settings');
  await member.locator('::-p-text(Account Privacy)').click();
  await member.waitForSelector('a[href="/report#account-deletion"]',{visible:true});
  await member.click('a[href="/report#account-deletion"]');
  await member.waitForSelector('#account-deletion h2',{visible:true});
  assert.ok(member.url().includes('/report#account-deletion'));
  console.log('PASS account deletion request: guest report, valid mailto (not sent), Privacy/Help links, signed-in mobile Settings navigation.');
}finally{await browser.close();}
