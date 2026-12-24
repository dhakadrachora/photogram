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
const migrations = (await readdir(fixture)).filter(name => /_(?:friend_battles|battle_inbox|battle_pagination|battle_public|public_battle|public_battles|battle_public_voting|public_battle_voting|battle_leaderboard|battle_live_feed)\.sql$/.test(name)).sort();
assert.equal(migrations.length, 6);
const worldMessages = [];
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
for (const migration of migrations) await db.exec(await readFile(new URL(migration, fixture), 'utf8'));
const rpcArgs = {
  photogram_battle_invite: ['p_friend'],
  photogram_battle_invite_with_visibility: ['p_friend','p_visibility'],
  photogram_battle_accept_public: ['p_battle'],
  photogram_battle_respond: ['p_battle','p_accept'],
  photogram_battle_vote: ['p_battle','p_player'],
  photogram_battle_list: [],
  photogram_battle_friends: [],
  photogram_battle_leaderboard: ['p_limit'],
  photogram_battle_live_feed: ['p_limit'],
  photogram_battle_pending_invites: [],
  photogram_battle_get: ['p_battle'],
  photogram_battle_cancel: ['p_battle'],
  photogram_battle_page: ['p_before','p_before_id','p_page_size'],
};
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_BIN || '/usr/bin/chromium', headless: true, args: ['--no-sandbox','--disable-dev-shm-usage','--disable-background-timer-throttling','--disable-renderer-backgrounding'],
});

async function open(person, mobile = false) {
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  page.setDefaultTimeout(22000);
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
    if (target.pathname === '/rest/v1/profiles') {
      if (target.searchParams.get('username')?.startsWith('imatch.')) {
        assert.ok(target.searchParams.getAll('username').some(v => v.startsWith('not.imatch.^user_')));
        assert.ok(target.searchParams.getAll('full_name').some(v => v.startsWith('match.')));
        return send([{...people[2],avatar_url:'/avatar-default.svg'}, {id:'placeholder-id',username:'user_c80f1122334455667788',full_name:'Photogram User',avatar_url:'/avatar-default.svg'}]);
      }
      return send(target.searchParams.has('id') && person ? [{ ...person, avatar_url: '/avatar-default.svg' }] : []);
    }
    if (target.pathname === '/auth/v1/user') return send(person);
    if (target.pathname === '/rest/v1/notifications' && request.method() === 'HEAD') {
      return request.respond({status:200,headers:{...cors,'content-range':'*/0'}});
    }
    if (target.pathname === '/rest/v1/world_messages') {
      if (request.method() === 'POST') {
        const { body } = JSON.parse(request.postData() || '{}');
        const msg = { id:'local-world-message',user_id:person.id,body,created_at:new Date().toISOString(),profiles:{username:person.username} };
        worldMessages.push(msg);
        return send(msg,201);
      }
      return send(worldMessages);
    }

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
  await el.evaluate(node => node.scrollIntoView({block:'center', inline:'center'}));
  await el.asElement().click();
};

async function checkMemberLayout(desktop) {
  // Member layout regressions: the real, signed-in page components in local Chromium.
  await desktop.setViewport({width:1440,height:900,isMobile:false,hasTouch:false});
  await desktop.bringToFront();
  const frameWidths = [];
  for (const path of ['/', '/battle', '/explore', '/direct', '/world', '/profile']) {
    await desktop.goto(new URL(path,origin).href);
    console.log('Checking member layout', path);
    await desktop.waitForSelector('main .pg-page-frame', {visible:true});
    frameWidths.push(await desktop.$eval('main .pg-page-frame', frame => Math.round(frame.getBoundingClientRect().width)));
    assert.ok(await desktop.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), path + ' has no page overflow');
    if (path === '/' || path === '/battle') {
      assert.equal(await desktop.$eval('main .pg-side-rail', rail => getComputedStyle(rail).position === 'sticky' && rail.getBoundingClientRect().width > 200),true);
      const palette = await desktop.evaluate(path => {
        const query = selector => getComputedStyle(document.querySelector(selector));
        const primary = query(path === '/' ? '.pg-feed-heading .pg-primary-action' : '.pg-battle-primary');
        const hero = query(path === '/' ? '.pg-battle-shortcut' : '.pg-battle-hero');
        return {surface:query('.pg-main').backgroundColor, primary:primary.backgroundColor, foreground:primary.color, hero:hero.backgroundColor};
      }, path);
      // Battle's invite button starts disabled; alpha dimming does not change its computed colors.
      assert.deepEqual(palette, {surface:'rgb(250, 250, 250)',primary:'rgb(23, 23, 23)',foreground:'rgb(255, 255, 255)',hero:path === '/'?'rgb(240, 240, 240)':'rgb(255, 255, 255)'});
      if (path === '/') {
        await desktop.waitForSelector('.pg-feed-suggestions a[href="/profile/cara"]',{visible:true});
        assert.equal(await desktop.$('.pg-feed-suggestions a[href*="user_c80f"]'),null);
      }
    }
    if (path === '/explore') {
      const edges = await desktop.evaluate(() => {
        const input = document.querySelector('input[aria-label="Search Photogram by name, username or hashtag"]');
        const details = [...document.querySelectorAll('details')].find(d => d.textContent.includes('Discover people & hashtags'));
        return [input.getBoundingClientRect().left, details.getBoundingClientRect().left].map(Math.round);
      });
      assert.equal(edges[0],edges[1], 'Explore search and discover edges align');
    }
    if (path === '/direct') {
      await seen(desktop,'New message');
      assert.equal(await desktop.$$eval('main button', bs=>bs.filter(b=>b.getClientRects().length && (b.textContent.trim() === 'New message' || b.getAttribute('aria-label') === 'New message')).length),1);
      await click(desktop,'New message');
      await desktop.waitForSelector('[role="dialog"][aria-label="New message"]',{visible:true});
    }
    if (path === '/world') {
      await desktop.waitForSelector('[role="log"] article',{visible:true});
      const world = await desktop.evaluate(() => {
        const header = document.querySelector('.pg-world header').getBoundingClientRect();
        const log = document.querySelector('.pg-world [role="log"]');
        return {pageY:window.scrollY,top:header.top,scroll:getComputedStyle(log).overflowY};
      });
      assert.ok(world.pageY === 0 && world.top >= 0 && world.scroll === 'auto');
    }
  }
  assert.equal(new Set(frameWidths).size, 1, 'The member routes share one desktop frame width');
  await desktop.setViewport({width:1024,height:540,isMobile:false,hasTouch:false});
  await desktop.goto(new URL('/battle',origin).href);
  await desktop.waitForSelector('button[aria-label="More"]',{visible:true});
  await desktop.click('button[aria-label="More"]');
  await desktop.waitForSelector('[aria-label="More options"]',{visible:true});
  assert.ok(await desktop.evaluate(() => {
    const r=document.querySelector('[aria-label="More options"]').getBoundingClientRect();
    const nav = document.querySelector('nav[aria-label="Main navigation"]').parentElement;
    return r.left>=76 && r.right<=innerWidth && r.top>=0 && r.bottom<=innerHeight
      && nav.scrollHeight <= nav.clientHeight + 1;
  }), 'Short desktop More opens outside the sidebar and fits the viewport');
  await desktop.keyboard.press('Escape');
  await desktop.waitForSelector('[aria-label="More options"]',{hidden:true});
  console.log('PASS common desktop width, sticky feed/Battle rails, Explore alignment, single Messages CTA and non-clipped More');
}

async function checkHomeBattleLifecycle() {
  const rpc = async (person, name, args) => db.transaction(async tx => {
    await tx.exec('set local role authenticated');
    await tx.query("select set_config('request.jwt.claim.sub',$1,true)",[person.id]);
    return (await tx.query(`select public.${name}(${args.map((_,i)=>'$'+(i+1)).join(',')}) value`,args)).rows[0].value;
  });
  const id = await rpc(people[0],'photogram_battle_invite_with_visibility',[people[1].id,'public']);
  const spectator = await open(people[3], true);
  await spectator.goto(origin.href);
  await seen(spectator,'Photo feed');
  const section = 'section[aria-label="Live Battles in Latest"]';
  const card = `${section} article[data-live-battle-id="${id}"]`;
  assert.equal(await spectator.$(card),null,'A pending invite must not appear in Latest');
  await rpc(people[1],'photogram_battle_accept_public',[id]);
  await spectator.waitForSelector(card,{visible:true});
  assert.ok(await spectator.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await click(spectator,'Following');
  await spectator.waitForSelector(section,{hidden:true});
  await click(spectator,'Latest');
  await spectator.waitForSelector(card,{visible:true});
  await click(spectator,'See all');
  await spectator.waitForFunction(()=>location.pathname==='/battle' && new URLSearchParams(location.search).get('tab')==='live');
  await spectator.waitForFunction(()=>[...document.querySelectorAll('button[aria-pressed="true"]')].some(b=>b.textContent.trim()==='Live'));
  await spectator.goto(origin.href);
  await spectator.waitForSelector(card,{visible:true});
  await click(spectator,'View & vote');
  await spectator.waitForFunction(id=>location.pathname==='/battle' && new URLSearchParams(location.search).get('match')===id,{},id);
  await click(spectator,'Vote for @alice');
  await seen(spectator,'You voted for @alice');
  await db.query("update photogram_battle_private.battles set ends_at=now()+interval '7 seconds' where id=$1",[id]);
  await spectator.goto(origin.href);
  await spectator.waitForSelector(card,{visible:true});
  await spectator.waitForSelector(card,{hidden:true,timeout:13000});
  assert.equal((await db.query("select count(*)::int n from photogram_battle_private.battles where id=$1",[id])).rows[0].n,1);
  console.log('PASS mobile Latest: pending hidden → auto appears on acceptance → other tabs hidden → exact match vote → expires from feed, history retained');
}

try {
  if (process.env.PHOTOGRAM_QA_HOME_BATTLES_ONLY === '1') {
    await checkHomeBattleLifecycle();
  } else if (process.env.PHOTOGRAM_QA_LAYOUT_ONLY === '1') {
    worldMessages.push({id:'local-layout-message',user_id:people[0].id,body:'Local layout check',created_at:new Date().toISOString(),profiles:{username:people[0].username}});
    await checkMemberLayout(await open(people[1]));
  } else {
  const alice = await open(people[0], true), bob = await open(people[1]), cara = await open(people[2]), outsider = await open(people[3]);
  await bob.goto(new URL('/battle',origin).href);
  await seen(bob,'No invites or matches yet.');
  await alice.bringToFront();
  await alice.goto(origin.href);
  await alice.waitForSelector('section[aria-label="Photo feed"] a[href="/battle"]', { visible:true });
  await alice.click('section[aria-label="Photo feed"] a[href="/battle"]');
  await seen(alice,'Choose a friend');
  const disabledButton = (page, label) => page.$$eval('button', (buttons, label) => buttons.find(button=>button.textContent.trim()===label)?.disabled, label);
  await alice.select('#battle-friend',people[1].id);
  assert.ok(await disabledButton(alice, 'Send public Battle invite'), 'Sender must first acknowledge public visibility');
  await alice.click('#battle-public-send-consent');
  await click(alice,'Send public Battle invite');
  await seen(alice,'Waiting for acceptance');
  await seen(bob,'Invite received');
  await bob.waitForSelector('aside[aria-label="Incoming Battle invites"] a', {visible:true});
  for (const [page, status] of [[cara,'No invites or matches yet.'],[outsider,'No invites or matches yet.']]) {
    await page.bringToFront();
    await page.goto(new URL('/battle',origin).href);
    await seen(page,status);
  }
  const [{id: publicId}] = (await db.query("select id from photogram_battle_private.battles where status = 'pending'")).rows;
  const publicUrl = new URL('/battle?match='+publicId,origin).href;
  await outsider.goto(publicUrl);
  await seen(outsider,'This match is not available to your account.');
  assert.equal(await outsider.$$('article img').then(x=>x.length),0);
  await bob.click('button[aria-label="Notifications"]');
  await bob.waitForSelector('section[aria-label="Battle invitations"] a[href^="/battle?match="]', {visible:true});
  await seen(bob,'challenged you to a public 1v1 Battle');
  await bob.click('section[aria-label="Battle invitations"] a[href^="/battle?match="]');
  await bob.waitForFunction(() => location.search.startsWith('?match='));
  await bob.waitForFunction(() => document.activeElement?.id.startsWith('battle-match-'));
  await seen(bob,'I agree that accepting lets any signed-in Photogram member see both players');
  assert.ok(await disabledButton(bob, 'Accept public Battle'), 'Recipient must first acknowledge public visibility');
  await bob.click('article input[type=checkbox]');
  await click(bob,'Accept public Battle');
  await seen(bob,'Voting open');
  await seen(bob,'Public to members');
  await bob.waitForFunction(() => [...document.querySelectorAll('article img')].filter(img => img.complete && img.naturalWidth > 0).length === 2);
  assert.deepEqual(await bob.$$eval('article img', imgs => imgs.map(x => x.getAttribute('src'))), people.slice(0,2).map(p => p.avatar_url));
  await click(bob,'Vote for @bob');
  await seen(bob,'You voted for @bob');
  await seen(outsider,'Public to members');
  await click(outsider,'Live');
  await click(outsider,'Vote for @alice');
  await seen(outsider,'You voted for @alice');
  assert.equal(await outsider.$$eval('article button', buttons => buttons.filter(x => /^Vote for/.test(x.innerText)).length), 0);
  await click(outsider,'Copy public Battle link');
  await outsider.waitForFunction(() => /Public Battle link/i.test(document.body.innerText));
  await click(outsider,'Invites');
  await seen(outsider,'No battles in this view.');
  await click(outsider,'Past');
  await seen(outsider,'No battles in this view.');
  await db.query("update photogram_battle_private.battles set ends_at = now()-interval '1 second' where id=$1",[publicId]);
  await click(outsider,'Live');
  await click(outsider,'Refresh');
  await outsider.waitForFunction(id => !document.getElementById(`battle-match-${id}`), {}, publicId);
  await click(outsider,'Past');
  await seen(outsider,'Battle ended');
  assert.equal(await outsider.$eval('article button', bs => bs.filter(b => b.innerText === 'Copy public Battle link').length),0);
  assert.equal(await outsider.$eval(`article[id="battle-match-${publicId}"]`, el => el.innerText.includes('You voted for')),false);
  assert.equal(await outsider.$$eval('article button', buttons => buttons.filter(x => /^Vote for/.test(x.innerText)).length),0);
  const {rows:[{id:privateId}]} = await db.query("insert into photogram_battle_private.battles(challenger_id,opponent_id,status,created_at) values($1,$2,'pending',now()) returning id", [people[0].id,people[2].id]);
  const privateMatch = new URL('/battle?match='+privateId,origin).href;
  await outsider.goto(privateMatch);
  await seen(outsider,'This match is not available to your account.');
  assert.equal(await outsider.$('article img').then(x=>x.length),0,'Neither inaccessible private invites nor ended battles appear in the default Open view');
  await cara.goto(privateMatch);
  await seen(cara,'Private Battle');
  await click(cara,'Accept private Battle');
  await seen(cara,'Voting open');
  assert.equal(await cara.$$eval('article button', buttons => buttons.filter(x => /^Vote for/.test(x.innerText)).length),0);
  await outsider.goto(privateMatch);
  await seen(outsider,'This match is not available to your account.');
  await alice.goto(new URL('/battle',origin).href);
  await seen(alice,'Private Battle');
  await alice.select('#battle-friend',people[1].id);
  await alice.click('#battle-public-send-consent');
  await click(alice,'Send public Battle invite');
  await seen(alice,'Waiting for acceptance');
  await click(alice,'Withdraw invite');
  await seen(alice,'Invite withdrawn');
  await alice.waitForSelector('#world-chat input[aria-label="World message"]');
  assert.ok(await alice.evaluate(() => {
    const battles = document.getElementById('battle-list');
    const chat = document.getElementById('world-chat');
    return !!(battles.compareDocumentPosition(chat) & Node.DOCUMENT_POSITION_FOLLOWING);
  }), 'World Chat should sit below matches');
  await click(alice,'Jump to World Chat');
  await alice.waitForFunction(() => location.hash === '#world-chat');
  await bob.goto(new URL('/battle', origin).href);
  for (const [page, width, isMobile] of [[alice, 320, true], [alice, 360, true], [alice, 390, true], [bob, 768, false], [bob, 1280, false]]) {
    await page.setViewport({ width, height: 844, isMobile, hasTouch: isMobile });
    await page.waitForSelector('#world-chat button[aria-label="Share World Chat"]');
    const layout = await page.evaluate(() => {
      const chat = document.querySelector('#world-chat');
      const title = chat.querySelector('h2');
      const controls = [...chat.querySelectorAll('header a[href="/world"], header button[aria-label="Share World Chat"], header input[type=search]')];
      const bounds = chat.getBoundingClientRect();
      return { viewport: window.innerWidth, scrollWidth: document.documentElement.scrollWidth,
        titleLines: Math.round(title.getBoundingClientRect().height / parseFloat(getComputedStyle(title).lineHeight)),
        visible: controls.length === 3 && controls.every(el => {
          const r = el.getBoundingClientRect();
          return r.width > 0 && r.left >= bounds.left && r.right <= bounds.right;
        }) };
    });
    assert.deepEqual(layout, { viewport: width, scrollWidth: width, titleLines: 1, visible: true });
  }
  await alice.bringToFront();
  await alice.type('#world-chat input[aria-label="World message"]','Local QA message, never sent to production');
  await alice.click('#world-chat button[aria-label="Send to World Chat"]');
  await seen(alice,'Local QA message, never sent to production');
  await bob.goto(new URL('/world',origin).href);
  await seen(bob,'Local QA message, never sent to production');
  assert.ok(await alice.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'Battle must fit mobile viewport');
  await db.query(`insert into photogram_battle_private.battles(challenger_id,opponent_id,status,created_at,ends_at)
    select $1,$2,'completed',now()-make_interval(days=>n+3),now()-make_interval(days=>n+2)
    from generate_series(1,103) n`, [people[0].id,people[1].id]);
  await alice.bringToFront();
  await alice.goto(new URL('/battle',origin).href);
  await click(alice,'Past');
  const countCards = (page, expected) => page.waitForFunction(n => document.querySelectorAll('section[aria-labelledby="battle-list"] article').length === n, {}, expected);
  // The open private Battle is skipped in the Past filter even though it occupies a page slot.
  await countCards(alice,24);
  for (const expected of [49,74,99,105]) {
    await click(alice,'Load more battles');
    await countCards(alice,expected);
  }
  const allMatchLinks = await alice.$$eval('article a[href^="/battle?match="]', links => links.map(link => link.href));
  assert.equal(new Set(allMatchLinks).size, 104);
  assert.ok(!(await alice.evaluate(() => [...document.querySelectorAll('button')].some(b=>b.innerText==='Load more battles'))), 'End of history hides Load more');
  await checkMemberLayout(bob);
  const guest = await open(null);
  await guest.goto(publicUrl);
  await guest.waitForFunction(() => location.pathname === '/login');
  assert.equal(new URL(guest.url()).searchParams.get('next'), '/battle?match='+publicId);
  assert.equal(await guest.$$('article img').then(x=>x.length),0);
  console.log('PASS mobile/desktop: two-sided public consent, pending privacy, both DPs, spectator and contestant vote, no repeat/post-deadline votes, legacy private accept, public tabs/share, World Chat below, pagination and guest sign-in');
  }
} finally {
  await browser.close();
  await db.close();
}
