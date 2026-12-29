import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';

const origin = new URL(process.env.PHOTOGRAM_TEST_ORIGIN || 'http://localhost:3108');
assert.ok(['localhost','127.0.0.1'].includes(origin.hostname), 'Local test fixtures only');
const browser = await puppeteer.launch({executablePath:process.env.CHROME_BIN || '/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
try {
  for (const width of [390,1440]) {
    const ctx=await browser.createBrowserContext();
    try {
      const page=await ctx.newPage();
      await page.setViewport({width,height:844,isMobile:width===390,hasTouch:width===390});
      await page.setRequestInterception(true);
      let oauth;
      page.on('request',req=>{
        const u=new URL(req.url());
        if(u.origin===origin.origin || u.protocol==='data:') return void req.continue();
        if(u.hostname.endsWith('.supabase.co') && u.pathname==='/auth/v1/authorize'){
          oauth=u;
          return void req.respond({status:200,contentType:'text/html',body:'<title>Google OAuth fixture</title>'});
        }
        return void req.abort();
      });
      for(const path of ['/','/login?mode=signup','/login?mode=forgot','/battle?match=fixture','/explore']){
        await page.goto(new URL(path,origin).href,{waitUntil:'domcontentloaded'});
        await page.waitForFunction(()=>Array.from(document.querySelectorAll('button')).some(b=>b.textContent?.trim()==='Continue with Google'),{timeout:20000});
        const result=await page.evaluate(()=>({title:document.querySelector('h1')?.textContent,body:document.body.innerText,
          passwords:document.querySelectorAll('input[type=password],input[type=email]').length,overflow:document.documentElement.scrollWidth>innerWidth+1,
          cta:Array.from(document.querySelectorAll('button')).find(b=>b.textContent?.trim()==='Continue with Google')?.getBoundingClientRect().width}));
        assert.equal(result.title,'Photogram',path);
        assert.equal(result.passwords,0,path);
        assert.equal(result.overflow,false,path);
        assert.ok(result.cta>200,path);
        assert.ok(!result.body.includes('Photogram at a glance')&&!result.body.includes('Real photos. Real Battles.'),path);
        console.log('PASS guest Google gate',width,path);
      }
      await page.goto(new URL('/battle?match=fixture',origin).href,{waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>Array.from(document.querySelectorAll('button')).some(b=>b.textContent?.trim()==='Continue with Google'));
      await page.locator('::-p-text(Continue with Google)').click();
      await page.waitForFunction(()=>location.pathname==='/auth/v1/authorize');
      assert.equal(oauth.searchParams.get('provider'),'google');
      assert.ok(oauth.searchParams.get('code_challenge'));
      assert.equal(oauth.searchParams.get('code_challenge_method'),'s256');
      assert.equal(oauth.searchParams.get('redirect_to'),new URL('/',origin).href);
      await page.goto(origin.href,{waitUntil:'domcontentloaded'});
      assert.equal(await page.evaluate(()=>sessionStorage.getItem('pg-google-sign-in-return-v1')),'/battle?match=fixture');
      console.log('PASS one-click Google OAuth and safe return destination',width);
    } finally { await ctx.close(); }
  }
} finally { await browser.close(); }
