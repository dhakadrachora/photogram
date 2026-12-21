// Run against a local build with NEXT_PUBLIC_FRIEND_BATTLES=true and
// NEXT_PUBLIC_SUPABASE_URL=https://battle-fixture.invalid. No production requests.
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import puppeteer from 'puppeteer-core';

const requireFixture = createRequire(process.env.PHOTOGRAM_DB_FIXTURE_MODULE || import.meta.url);
const { PGlite } = requireFixture('@electric-sql/pglite');
const origin = new URL(process.env.PHOTOGRAM_TEST_ORIGIN || 'http://127.0.0.1:3116');
assert(['localhost', '127.0.0.1'].includes(origin.hostname), 'Test must not run against production');
const db = new PGlite();
const fixture = new URL('../supabase/migrations/', import.meta.url);
const migrations = (await readdir(fixture)).filter(name => name.endsWith('_friend_battles.sql'));
assert.equal(migrations.length, 1);
const people = ['alice', 'bob', 'cara', 'outsider'].map((username, i) => ({
  id: `00000000-0000-4000-8000-00000000000${i + 1}`, username,
  full_name: username[0].toUpperCase() + username.slice(1),
  avatar_url: `https://battle-fixture.invalid/${username}.png`,
}));
await db.exec(`create role authenticated; create role anon; create schema auth;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
grant usage on schema auth to authenticated,anon;
create table public.profiles (id uuid primary key, username text, full_name text, avatar_url text);
create table public.follows (follower_id uuid, following_id uuid, primary key(follower_id,following_id));
create table public.user_blocks (blocker_id uuid, blocked_id uuid, primary key(blocker_id,blocked_id));`);
for (const p of people) await db.query('insert into profiles values ($1,$2,$3,$4)', Object.values(p));
for (const a of people.slice(0, 3)) for (const b of people.slice(0, 3)) {
  if (a.id !== b.id) await db.query('insert into follows values ($1,$2)', [a.id,b.id]);
}
await db.exec(await readFile(new URL(migrations[0], fixture), 'utf8'));
const rpcArgs = {
  photogram_battle_invite: ['p_friend'],
  photogram_battle_respond: ['p_battle','p_accept'],
  photogram_battle_vote: ['p_battle','p_player'],
  photogram_battle_list: [],
  photogram_battle_friends: [],
};
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_BIN || '/usr/bin/chromium', headless: true, args: ['--no-sandbox','--disable-background-timer-throttling','--disable-renderer-backgrounding'],
});

async function open(person, mobile = false) {
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  page.setDefaultNavigationTimeout(45000);
  if (process.env.PHOTOGRAM_QA_DEBUG) {
    page.on('console', msg => console.error(person?.username, msg.type(), msg.text()));
    page.on('pageerror', err => console.error(person?.username, err.message));
  }
  if (mobile) await page.setViewport({ width: 390,height: 844,isMobile: true,hasTouch: true });
  await page.setRequestInterception(true);
  page.on('request', async request => {
    const target = new URL(request.url());
    if (target.origin === origin.origin || target.protocol === 'data:') return request.continue();
    if (target.hostname !== 'battle-fixture.invalid') return request.abort();
    const cors = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*'};
    const send = (data, status = 200) => request.respond({status, headers:cors,contentType:'application/json',body:JSON.stringify(data)});
    if (request.method() === 'OPTIONS') return send(null);
    if (target.pathname.endsWith('.png')) {
      return request.respond({ status: 200, headers: cors, contentType: 'image/png', body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC', 'base64') });
    }
    if (target.pathname === '/rest/v1/profiles') return send(target.searchParams.has('id') && person ? [{ ...person, avatar_url: '/avatar-default.svg' }] : []);
    if (target.pathname === '/auth/v1/user') return send(person);
    const name = target.pathname.replace('/rest/v1/rpc/','');
    if (!Object.hasOwn(rpcArgs,name)) return send([]);
    const params = JSON.parse(request.postData() || '{}');
    try {
      const value = await db.transaction(async tx => {
        await tx.exec('set local role authenticated');
        await tx.query('select set_config(\'request.jwt.claim.sub\',$1,true)', [person.id]);
        const { rows } = await tx.query(`select public.${name}(${rpcArgs[name].map((_,i)=>'$'+(i+1)).join(',')}) as value`, rpcArgs[name].map(key=>params[key]));
        return rows[0].value;
      });
      return send(value);
    } catch(error) { return send({ message:error.message },400); }
  });
  if (person) await page.evaluateOnNewDocument(user => {
    const payload = btoa(JSON.stringify({ sub:user.id,exp:Math.floor(Date.now()/1000)+7200 })).replace(/=+$/,'');
    const data = { access_token:'eyJhbGciOiJIUzI1NiJ9.'+payload+'.fixture', refresh_token:'fixture',
      token_type:'bearer', expires_at:Math.floor(Date.now()/1000)+7200, user:{...user,aud:'authenticated',user_metadata:{}} };
    localStorage.setItem('sb-battle-fixture-auth-token', JSON.stringify(data));
  }, person);
  return page;
}

const seen = async (page, value) => {
  await page.bringToFront();
  try { await page.waitForFunction(text => document.body.innerText.toLowerCase().includes(text.toLowerCase()), {}, value); }
  catch (error) { throw new Error(`Expected ${value} at ${page.url()}: ${(await page.$eval('body', node => node.innerText)).slice(0,650)}`, { cause:error }); }
};
const click = async (page, text) => {
  await page.bringToFront();
  const el = await page.waitForFunction(label => [...document.querySelectorAll('button,a')].find(x => x.innerText.trim() === label && x.getClientRects().length && !x.disabled), {}, text);
  await el.asElement().click();
};

try {
  const alice = await open(people[0], true), bob = await open(people[1]), cara = await open(people[2]), outsider = await open(people[3]);
  await alice.bringToFront();
  await alice.goto(origin.href);
  await alice.waitForSelector('section[aria-label="Photo feed"] a[href="/battle"]', { visible:true });
  await alice.click('section[aria-label="Photo feed"] a[href="/battle"]');
  await seen(alice,'Choose a friend');
  await alice.select('#battle-friend',people[1].id);
  await click(alice,'Send Battle invite');
  await seen(alice,'Waiting for acceptance');
  for (const [page, status] of [[bob,'Invite received'],[cara,'No invites or matches yet.'],[outsider,'No invites or matches yet.']]) {
    await page.bringToFront();
    await page.goto(new URL('/battle',origin).href);
    await seen(page,status);
  }
  await click(bob,'Accept Battle');
  await seen(bob,'Voting open');
  await bob.waitForFunction(() => [...document.querySelectorAll('article img')].filter(img => img.complete && img.naturalWidth > 0).length === 2);
  assert.deepEqual(await bob.$$eval('article img', imgs => imgs.map(x => x.getAttribute('src'))), people.slice(0,2).map(p => p.avatar_url));
  assert.equal(await bob.$$eval('article button', buttons => buttons.length), 0);
  await click(cara,'Refresh');
  await click(cara,'Vote for @alice');
  await seen(cara,'You voted for @alice');
  await seen(cara,'1 vote');
  await click(alice,'Refresh');
  await seen(alice,'1 vote');
  await click(outsider,'Refresh');
  await seen(outsider,'No invites or matches yet.');
  assert.equal(await outsider.$$('article').then(x=>x.length),0);
  await click(alice,'Past');
  await seen(alice,'No battles in this view.');
  await click(alice,'Live');
  await seen(alice,'Voting open');
  assert.ok(await alice.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'Battle must fit mobile viewport');
  const guest = await open(null);
  await guest.goto(new URL('/battle', origin).href);
  await guest.waitForFunction(() => location.pathname === '/login');
  console.log('PASS mobile invite, private pending match, desktop acceptance, two profile photos, eligible friend voting, score refresh, outsider isolation and signed-out redirect');
} finally {
  await browser.close();
  await db.close();
}
