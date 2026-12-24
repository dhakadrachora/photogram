import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';

const origin = new URL(process.env.PHOTOGRAM_TEST_ORIGIN || 'http://localhost:3108');
assert.ok(['localhost', '127.0.0.1'].includes(origin.hostname), 'Only use this test with a local fixture server');
const id = '89c20ae0-9a96-4a02-bc68-5068a26c1b08';
const profile = { id, username: 'qa_fixture', full_name: 'Fixture Account', avatar_url: '/avatar-default.svg', bio: '', website: null, is_verified: false };
const user = { id, aud: 'authenticated', role: 'authenticated', email: 'test@example.invalid', app_metadata: {}, user_metadata: {} };
const session = {
  user, access_token: 'local-fixture', refresh_token: 'local-fixture', token_type: 'bearer',
  expires_at: Math.floor(Date.now() / 1000) + 3600, expires_in: 3600,
};
const item = {
  id:'f95a4143-8385-44ec-8a53-a11ef0976ae9', user_id:id, profiles:profile,
  caption:'Local feed regression fixture', created_at:new Date().toISOString(), likes:[], comments:[], saved_posts:[],
  post_media:[{id:'fixture-media', media_url:'/icon-512.png', media_type:'image', display_order:0}]
};

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_BIN || '/usr/bin/chromium', headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});
try {
  for (const scenario of [{width:320,height:720,touch:true},{width:390,height:844,touch:true},{width:980,height:1500,touch:true},{width:1440,height:900,touch:false}]) {
    const context = await browser.createBrowserContext();
    try {
      const page = await context.newPage();
      await page.setViewport({width:scenario.width,height:scenario.height,isMobile:scenario.touch,hasTouch:scenario.touch});
      await page.setRequestInterception(true);
      page.on('request', (request) => {
        const url = new URL(request.url());
        if (url.origin === origin.origin || url.protocol === 'data:') return void request.continue();
        if (!url.hostname.endsWith('.supabase.co')) return void request.abort();
        const headers = {'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET, HEAD, OPTIONS, PATCH, POST, DELETE','access-control-expose-headers':'content-range','content-range':'0-0/1'};
        let value = [];
        if (url.pathname === '/auth/v1/token') value = session;
        else if (url.pathname === '/auth/v1/user') value = user;
        else if (url.pathname.endsWith('/profiles')) value = request.headers().accept?.includes('object') ? profile : [profile];
        else if (url.pathname.endsWith('/posts')) value = [item];
        void request.respond({status:request.method()==='OPTIONS'?204:200,headers,contentType:'application/json',body:JSON.stringify(value)});
      });
      await page.goto(new URL('/login?next=%2F%3Flaunch%3Dapp',origin).href, {waitUntil:'domcontentloaded'});
      async function login() {
        await page.waitForSelector('input[type=email]',{visible:true});
        await page.locator('input[type=email]').fill(user.email);
        await page.locator('input[type=password]').fill('local-fixture-password');
        const agreement=await page.$('input[type=checkbox]');
        if(!(await agreement.evaluate(e=>e.checked)))await agreement.click();
        await page.waitForFunction(()=>document.querySelector('input[type=checkbox]')?.checked && !document.querySelector('button[type=submit]')?.disabled, {timeout:15_000});
        await page.locator('button[type=submit]').click();
        await page.waitForSelector('.pg-studio-feed article', {timeout:17000});
      }
      await login();
      await page.goto(new URL('/settings',origin).href,{waitUntil:'domcontentloaded'});
      await page.locator('::-p-text(Log out)').click();
      await page.waitForFunction(() => location.pathname === '/login');
      await login();
      const geometry = await page.evaluate(() => {
        const feed = document.querySelector('.pg-studio-feed');
        return {
          width: innerWidth, column: feed.querySelector('section').getBoundingClientRect().width,
          card: feed.querySelector('article').getBoundingClientRect().width,
          dock: getComputedStyle(document.querySelector('.pg-studio-dock')).display,
          sidebar: getComputedStyle(document.querySelector('.pg-studio-sidebar')).display,
          overflow: document.documentElement.scrollWidth > innerWidth + 1,
        };
      });
      if (scenario.touch) {
        assert.equal(geometry.sidebar,'none');
        assert.notEqual(geometry.dock,'none');
        assert.ok(geometry.card >= geometry.width - 32, JSON.stringify(geometry));
      } else {
        assert.notEqual(geometry.sidebar,'none');
        assert.ok(geometry.column <= 540, JSON.stringify(geometry));
      }
      assert.equal(geometry.overflow,false,JSON.stringify(geometry));
      console.log('PASS sign-out/sign-in', scenario.width, geometry);
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
