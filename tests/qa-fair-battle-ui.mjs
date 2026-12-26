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
const coreFiles = (await readdir(fixture)).filter(name => /_(?:friend_battles|battle_inbox|battle_pagination|battle_public|public_battle|public_battles|battle_public_voting|public_battle_voting|battle_leaderboard|battle_live_feed)\.sql$/.test(name)).sort();
assert.equal(coreFiles.length, 6);
const fairFiles = (await readdir(fixture)).filter(name => /_(?:fair_battle_core|battle_engagement)\.sql$/.test(name)).sort();
assert.ok(fairFiles.length, 'Supply additive fair migrations in install order');
const rewardFiles=(await readdir(fixture)).filter(name=>/_(?:photogram_push_scoped|photogram_reward_claims)\.sql$/.test(name)).sort();
assert.equal(rewardFiles.length,2);
const migrations = [...coreFiles, ...fairFiles,...rewardFiles];
const worldMessages = [];
let rejectNextCaraVote=true;
let releaseRejectedVote;
let releaseCaraFriends;
let holdCaraFriends=true;
const people = ['alice', 'bob', 'cara', 'outsider'].map((username, i) => ({
  id: `00000000-0000-4000-8000-00000000000${i + 1}`, username,
  full_name: username[0].toUpperCase() + username.slice(1),
  avatar_url: `https://battle-fixture.invalid/${username}.png`,
}));
await db.exec(`create role authenticated; create role anon; create schema auth;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
grant usage on schema auth to authenticated,anon;
create table auth.users (id uuid primary key, created_at timestamptz not null, email text, phone text, email_confirmed_at timestamptz, phone_confirmed_at timestamptz);
create table public.profiles (id uuid primary key, username text, full_name text, avatar_url text);
create table public.follows (follower_id uuid, following_id uuid, primary key(follower_id,following_id));
create table public.user_blocks (blocker_id uuid, blocked_id uuid, primary key(blocker_id,blocked_id));`);
for (const p of people) {
  await db.query('insert into profiles values ($1,$2,$3,$4)', Object.values(p));
  await db.query("insert into auth.users (id,created_at,email,email_confirmed_at) values ($1,now()-interval '2 hours',$2,now())",[p.id,p.username+'@example.test']);
}
for (const a of people.slice(0, 3)) for (const b of people.slice(0, 3)) {
  if (a.id !== b.id) await db.query('insert into follows values ($1,$2)', [a.id,b.id]);
}
for (const migration of migrations) await db.exec(await readFile(new URL(migration, fixture), 'utf8'));
await db.query('insert into photogram_push_internal.owner_accounts values($1)',[people[3].id]);
const rpcArgs = {
  photogram_battle_invite_fair: ['p_friend','p_duration_minutes'],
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
  photogram_battle_comments_list: ['p_battle','p_limit'],
  photogram_battle_comment_add: ['p_battle','p_body'],
  photogram_battle_comment_delete: ['p_comment'],
  photogram_battle_comment_report: ['p_comment','p_reason'],
  photogram_battle_voter_badge: ['p_profile'],
  photogram_battle_reward_claim: ['p_battle','p_submit'],
  photogram_battle_reward_admin_list: ['p_status','p_offset'],
  photogram_battle_reward_mark_delivered: ['p_battle'],
  photogram_push_can_broadcast: [],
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
    if(name==='photogram_battle_friends'&&person?.username==='cara'&&holdCaraFriends){
      holdCaraFriends=false;
      await new Promise(resolve=>{releaseCaraFriends=resolve;});
    }
    if(name==='photogram_battle_vote'&&person?.username==='cara'&&rejectNextCaraVote){
      rejectNextCaraVote=false;releaseRejectedVote=()=>send({message:'fixture rejection'},400);return;
    }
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
const hit = async (page,el) => {
  await page.bringToFront();
  await el.evaluate(node => node.scrollIntoView({behavior:'instant',block:'center'}));
  await new Promise(r=>setTimeout(r,350));
  const [x,y,valid] = await el.evaluate(node => {
    const rect=node.getBoundingClientRect(), x=rect.x+rect.width/2,y=rect.y+rect.height/2;
    return [x,y,node.contains(document.elementFromPoint(x,y))];
  });
  assert.ok(valid, 'The control must be visible and unobstructed');
  await page.mouse.click(x,y);
};
const click = async (page, text) => {
  await page.bringToFront();
  const el = await page.waitForFunction(label => [...document.querySelectorAll('button,a')].find(x => x.innerText.trim() === label && x.getClientRects().length && !x.disabled), {}, text);
  await el.evaluate(node => node.scrollIntoView({block:'center', inline:'center'}));
  await hit(page,el);
};


try {
  const [alice,bob,cara,viewer]=await Promise.all([open(people[0],true),open(people[1]),open(people[2],true),open(people[3])]);
  await alice.goto(new URL('/battle',origin).href);
  await alice.waitForSelector('#battle-rules summary');
  await alice.$eval('#battle-rules summary', summary => summary.click());
  await seen(alice,'One vote per account');
  await seen(alice,'100-vote margin is not required');
  await seen(alice,'Pending invites stay private');
  assert.ok(await alice.evaluate(() => document.documentElement.scrollWidth <= innerWidth),'Battle rules fit mobile viewport');
  await alice.$eval('#battle-rules summary', summary => summary.click());
  await alice.waitForFunction(id => [...document.querySelectorAll('#battle-friend option')].some(option=>option.value===id), {}, people[1].id);
  await alice.select('#battle-friend', people[1].id);
  await click(alice,'1 hour');
  await alice.waitForSelector('button[data-battle-duration="60"][aria-pressed="true"]');
  await hit(alice,await alice.$('#battle-public-send-consent'));
  await click(alice,'Send public Battle invite');
  await seen(alice,'Waiting for acceptance');
  const [{id}] = (await db.query("select id from photogram_battle_private.battles where status='pending'")).rows;
  const battleUrl=new URL('/battle?match='+id,origin).href;
  await bob.goto(battleUrl);
  await bob.waitForSelector('article input[type=checkbox]');
  await hit(bob,await bob.$('article input[type=checkbox]'));
  await click(bob,'Accept public Battle');
  await bob.waitForSelector('section[aria-label="Fair voting"]');
  await bob.waitForSelector('time[aria-label^="Time left:"]');
  const [{duration}] = (await db.query("select extract(epoch from (ends_at-now()))::int as duration from photogram_battle_private.battles where id=$1",[id])).rows;
  assert.ok(duration > 3540 && duration <= 3600,'chosen 1-hour round starts at acceptance');
  await cara.goto(battleUrl);
  await cara.waitForFunction(()=>[...document.querySelectorAll('article button')].some(b=>/vote/i.test(b.textContent)&&!b.disabled));
  assert.ok(releaseCaraFriends,'independent friend request has not returned yet');
  const profileLinks=await cara.$$eval('section[aria-label="Fair voting"] a[aria-label^="View profile"]',links=>links.map(link=>[link.getAttribute('href'),link.getAttribute('aria-label')]));
  assert.deepEqual(profileLinks,[['/profile/alice','View profile @alice'],['/profile/bob','View profile @bob']]);
  assert.ok(await cara.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'both accessible profile links fit mobile');
  releaseCaraFriends();
  console.log('PASS: shared Battle rendered before a slow friend-list RPC; both member profiles have direct accessible links.');
  const getResultBar=page=>page.$(process.env.PHOTOGRAM_FAIR_RESULT_SELECTOR || 'section[aria-label="Fair voting"] [role=progressbar]');
  assert.equal(await getResultBar(cara),null,'totals hidden until first vote');
  const clickSide=async (page,side)=> {
    await page.bringToFront();
    const sel='article button';
    await page.waitForFunction((sel,side)=>[...document.querySelectorAll(sel)].some(b=>!b.disabled && /vote|switch/i.test(b.textContent+' '+b.getAttribute('aria-label')) && (b.textContent+' '+b.getAttribute('aria-label')).toLowerCase().includes(side)),{},sel,side);
    await page.$$eval(sel,(buttons,side)=>buttons.find(b=>!b.disabled && /vote|switch/i.test(b.textContent+' '+b.getAttribute('aria-label')) && (b.textContent+' '+b.getAttribute('aria-label')).toLowerCase().includes(side)).click(),side);
  };
  await cara.evaluate(()=>Object.defineProperty(navigator,'share',{value:async data=>{window.__nativeShare=data;},configurable:true}));
  await click(cara,'Share link');
  const nativeShare=await cara.evaluate(()=>window.__nativeShare);
  assert.equal(nativeShare.url,origin.origin+'/battle?match='+id);
  assert.doesNotMatch(JSON.stringify(nativeShare),/alice|bob/i);
  console.log('PASS native share points to the exact match without exposing names');
  // Generic poster has no member names or scores; no external sharing is performed in QA.
  await cara.evaluate(()=>{
    Object.defineProperty(navigator,'share',{value:undefined,configurable:true});
    const original=HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click=function(){if(this.download==='photogram-battle-invite.png'){window.__fixturePoster=this.href;return;}return original.call(this);};
    window.open=(href)=>{window.__fixtureShare=href;return null;};
  });
  await click(cara,'Share VS poster');
  const png=await cara.evaluate(async()=>{const blob=await(await fetch(window.__fixturePoster)).blob(),im=await createImageBitmap(blob);return {mime:blob.type,width:im.width,height:im.height,bytes:blob.size};});
  assert.equal(png.mime,'image/png');assert.equal(png.width,1080);assert.equal(png.height,1080);assert(png.bytes>1000);
  await click(cara,'WhatsApp');
  const share=await cara.evaluate(()=>window.__fixtureShare);
  assert(share.includes('api.whatsapp.com'));assert(decodeURIComponent(share).includes('/battle?match='+id));assert(!decodeURIComponent(share).includes('alice'));assert(!decodeURIComponent(share).includes('bob'));
  await clickSide(cara,'alice');
  await seen(cara,'Sending your selection');
  assert.equal(await getResultBar(cara),null,'no vote totals before server confirmation');
  assert.equal((await db.query('select count(*)::int n from photogram_battle_private.votes where battle_id=$1',[id])).rows[0].n,0);
  for(let n=0;n<50&&!releaseRejectedVote;n++)await new Promise(r=>setTimeout(r,50));
  assert.ok(releaseRejectedVote);releaseRejectedVote();
  await seen(cara,'Could not complete that action');
  assert.equal(await getResultBar(cara),null,'failed vote never unlocks totals');
  await clickSide(cara,'alice');
  await seen(cara,'You voted for @alice');
  await cara.waitForSelector(process.env.PHOTOGRAM_FAIR_RESULT_SELECTOR || 'section[aria-label="Fair voting"] [role=progressbar]');
  await clickSide(cara,'bob');
  await seen(cara,'You voted for @bob');
  await viewer.goto(battleUrl);
  await viewer.waitForSelector('article');
  assert.equal(await getResultBar(viewer),null,'another voter cannot see the first vote yet');
  const {rows: votes}=await db.query('select * from photogram_battle_private.votes where battle_id=$1',[id]);
  assert.equal(votes.length,1,'switch changes one row, never adds a second vote');
  const comments='section[aria-label="Battle comments"]';
  assert.equal(await viewer.$(comments+' textarea'), null, 'comment form hidden without vote');
  await cara.waitForSelector(comments+' textarea',{visible:true});
  await cara.type(comments+' textarea','Local fixture: I like this photo.');
  await click(cara,'Post comment');
  await seen(cara,'Local fixture: I like this photo.');
  const {rows:[record]}=await db.query('select count(*)::int n from photogram_battle_private.battle_comments where battle_id=$1',[id]);
  assert.equal(record.n,1);
  await bob.goto(battleUrl);
  await bob.waitForFunction(()=>[...document.querySelectorAll('article button')].some(b=>b.disabled&&b.getAttribute('aria-label')?.includes('No self-vote: @bob')));
  await clickSide(bob,'alice');
  await seen(bob,'You voted for @alice');
  await db.query("update photogram_battle_private.battles set ends_at=now()-interval '1 second' where id=$1",[id]);
  await viewer.goto(battleUrl);
  await seen(viewer,'Draw');
  assert.equal(await viewer.$('section[aria-label="Fair voting"] button'),null);
  assert.equal(await viewer.$eval('article', article => article.innerText.includes('Copy public Battle link')),false);
  await click(viewer,'Live');
  await viewer.waitForFunction(id => !document.getElementById('battle-match-'+id),{},id);
  await click(viewer,'Past');
  await seen(viewer,'Draw');
  await viewer.waitForSelector('article');
  // Isolated local SQL fixtures: never create or modify production votes.
  await viewer.waitForFunction(() => document.querySelector('[aria-labelledby="battle-leaderboard"]')?.innerText.includes('No qualifying winners yet.'));
  const fixtureVoters = (await db.query("insert into profiles select gen_random_uuid(),'fixture_voter_'||i,'Fixture voter '||i,null from generate_series(1,200) i returning id")).rows;
  const seedBattle = async (left, right, age, visibility = 'public') => {
    const { rows:[row] } = await db.query(`insert into photogram_battle_private.battles
      (challenger_id,opponent_id,status,created_at,ends_at,visibility,rules_version)
      values ($1,$2,'completed',now()-make_interval(days=>$3+1),now()-make_interval(days=>$3),$4,1) returning id`, [people[0].id,people[1].id,age,visibility]);
    if (left+right) await db.query(`insert into photogram_battle_private.votes(battle_id,voter_id,player_id)
      select $1,uid,case when ord <= $4::integer then $2::uuid else $3::uuid end
      from unnest($5::uuid[]) with ordinality as x(uid,ord)`, [row.id,people[0].id,people[1].id,left,fixtureVoters.slice(0,left+right).map(v=>v.id)]);
    return row.id;
  };
  const qualifying = await seedBattle(100,99,1);
  const tooFew = await seedBattle(99,0,1);
  const tied = await seedBattle(100,100,1);
  const olderWinner = await seedBattle(99,100,90);
  await seedBattle(100,0,1,'private');
  for (let index=0; index<51; index++) await seedBattle(0,0,2+index);
  await viewer.goto(new URL('/battle',origin).href);
  await viewer.waitForSelector(`[data-leaderboard-battle="${qualifying}"]`);
  const winningCard = await viewer.$eval(`[data-leaderboard-battle="${qualifying}"]`, el=>el.innerText);
  assert.ok(winningCard.includes('100 votes') && winningCard.includes('Won by 1 vote') && winningCard.includes('@alice'));
  assert.ok(!winningCard.includes('@bob'),'only the winner profile is shown');
  for (const notEligible of [id,tooFew,tied,olderWinner]) assert.equal(await viewer.$(`[data-leaderboard-battle="${notEligible}"]`), null);
  await click(viewer,'Find older qualifying winners');
  await viewer.waitForSelector(`[data-leaderboard-battle="${olderWinner}"]`);
  assert.equal((await viewer.$$('[data-leaderboard-battle]')).length,2);
  assert.ok((await viewer.$eval(`[data-leaderboard-battle="${olderWinner}"]`,el=>el.innerText)).includes('@bob'));
  console.log('PASS: actual local SQL result totals, 100–99 winner, 99–0 and 100–100 exclusions, winner-only card, older qualifying winner beyond 50 results.');
  // New Fair Battle reward with valid timestamped votes, local only.
  const rewardBattle=await seedBattle(100,99,1);
  await db.query("update photogram_battle_private.battles set rules_version=2,accepted_at=ends_at-interval '1 hour',duration_minutes=60 where id=$1",[rewardBattle]);
  await db.query("update photogram_battle_private.votes v set cast_at=b.ends_at-interval '1 minute' from photogram_battle_private.battles b where v.battle_id=b.id and b.id=$1",[rewardBattle]);
  const rewardURL=new URL('/battle?match='+rewardBattle,origin).href;
  const expandReward=async page=>{
    await page.waitForFunction(()=>[...document.querySelectorAll('summary')].some(el=>el.textContent.includes('Mystery Box unlocked')));
    await page.evaluate(()=>[...document.querySelectorAll('summary')].find(el=>el.textContent.includes('Mystery Box unlocked')).click());
  };
  await alice.goto(rewardURL);await expandReward(alice);
  await click(alice,'Claim Mystery Box');
  await seen(alice,'Request received');
  await alice.reload();await expandReward(alice);await seen(alice,'Request received');
  assert.equal((await db.query('select count(*)::int n from photogram_battle_private.reward_claims')).rows[0].n,1);
  await bob.goto(rewardURL);await seen(bob,'Mystery Box earned');
  assert.equal(await bob.$('button[data-reward-claim]'),null);
  assert.ok(!(await bob.$eval('body',n=>n.innerText)).includes('Claim Mystery Box'));
  await bob.goto(new URL('/settings/rewards',origin).href);await seen(bob,'not authorized');
  await viewer.goto(new URL('/settings/rewards',origin).href);await seen(viewer,'@alice');
  assert.ok(await viewer.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await click(viewer,'Mark delivered');await seen(viewer,'Confirm only if the gift');
  await click(viewer,'Cancel');
  assert.equal((await db.query('select status from photogram_battle_private.reward_claims')).rows[0].status,'requested');
  await click(viewer,'Mark delivered');await click(viewer,'Confirm delivery');
  await seen(viewer,'Gift marked as delivered');
  await click(viewer,'Delivered');await seen(viewer,'@alice');
  await alice.goto(rewardURL);await expandReward(alice);await seen(alice,'marked your gift as delivered');
  console.log('PASS browser → actual local SQL: qualifying winner claim, reload persistence, loser/other member denial, owner confirmation and delivered state.');
  const guest = await open(null,true);
  await guest.goto(new URL('/battle',origin).href);
  await guest.waitForSelector('#battle-rules summary');
  await guest.$eval('#battle-rules summary', summary => summary.click());
  await seen(guest,'Read all Battle rules');
  await seen(guest,'Vote before commenting');
  console.log('PASS mobile rules, guest rules, history/excluded Live view, no ended share link.');
  console.log('PASS protected comments persist after vote; self-side disabled; equal final totals show Draw without vote controls.');
  console.log('PASS integrated mobile/browser → actual local SQL: challenge, one-hour acceptance, hidden totals, vote result bar, vote switch, and selective cross-account visibility.');
} finally {
  await browser.close(); await db.close();
}
