import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';

const base = process.env.PHOTOGRAM_QA_URL || 'http://127.0.0.1:3098';
assert.match(new URL(base).hostname, /^(localhost|127\.0\.0\.1)$/u, 'Only test a local app');
const intakeEnabled = process.env.PHOTOGRAM_ACCOUNT_DELETION_ENABLED === 'true';
const fixtureHost = 'photogram-deletion-fixture.invalid';
const uuid = '89c20ae0-9a96-4a02-bc68-5068a26c1b08';
const ref = '9d8f1c00-75c2-46ab-9f98-4e2eafcb4066';
const fixture = {
  user: { id: uuid, aud: 'authenticated', role: 'authenticated', email: 'deletion@example.invalid', app_metadata: {}, user_metadata: {} },
  access_token: 'local-fixture', refresh_token: 'local-fixture', expires_at: Math.floor(Date.now() / 1000) + 3600
};
const receipt = { receipt_id: ref, requested_at: '2026-12-20T11:43:00Z', status: 'pending' };
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_BIN || '/usr/bin/chromium',
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(30000);
  page.setDefaultNavigationTimeout(90000);
  let stale = true, submitted = 0, saved = null, queueOpen = false;
  let requestBody;
  await page.setViewport({ width: 390, height: 800, isMobile: true, hasTouch: true });
  await page.setRequestInterception(true);
  page.on('request', req => {
    const url = new URL(req.url());
    if (url.origin === base || url.protocol === 'data:') return void req.continue();
    if (url.hostname !== fixtureHost) return void req.abort();
    let data = [];
    let status = 200;
    if (req.method() === 'OPTIONS') status = 204;
    else if (url.pathname.endsWith('/profiles') && url.searchParams.get('id') === 'eq.' + uuid) {
      const row = { id: uuid, username: 'qa_deletion', full_name: 'QA Deletion', avatar_url: '/avatar-default.svg', bio: '', website: null, is_verified: false };
      data = req.headers().accept?.includes('object') ? row : [row];
    } else if (url.pathname.endsWith('/photogram_deletion_request_status')) {
      data = saved ? [saved] : [];
    } else if (url.pathname.endsWith('/photogram_request_account_deletion')) {
      submitted++;
      requestBody = JSON.parse(req.postData());
      if (stale) {
        status = 403;
        data = { message: 'recent_sign_in_required', code: '42501' };
      } else if (!queueOpen) {
        status = 503;
        data = { message: 'request_queue_unavailable', code: '55000' };
      } else {
        saved = receipt;
        data = receipt;
      }
    }
    const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': req.headers()['access-control-request-headers'] || '*', 'access-control-allow-methods': 'GET,HEAD,OPTIONS,POST', 'access-control-expose-headers': 'content-range', 'content-range': '*/0' };
    void req.respond({ status, headers, contentType: 'application/json', body: status === 204 ? '' : JSON.stringify(data) });
  });
  await page.goto(base + '/privacy', {waitUntil: 'domcontentloaded'});
  await page.waitForSelector('a[href="/delete-account"]');
  await page.click('a[href="/delete-account"]');
  await page.waitForSelector('[href="/login?mode=login&next=%2Fdelete-account"]');
  assert.match(await page.$eval('h1', n => n.innerText), /Request account deletion/);
  assert.equal(submitted, 0);

  await page.evaluateOnNewDocument(s => localStorage.setItem('sb-photogram-deletion-fixture-auth-token', JSON.stringify(s)), fixture);
  if (!intakeEnabled) {
    await page.waitForFunction(() => document.body.innerText.includes('Online deletion requests aren’t open yet'));
    assert.equal(await page.$('#pg-deletion-confirmation'), null);
    saved = receipt;
    await page.reload();
    await page.waitForFunction(ref => document.body.innerText.includes(ref), {}, ref);
    assert.equal(await page.$('#pg-deletion-confirmation'), null);
    assert.equal(submitted, 0);
    console.log('Closed intake UI passed: no submission control, existing receipt remains readable.');
  } else {
    await page.goto(base + '/settings');
    await page.waitForSelector('a[href="/delete-account"]');
    await page.click('a[href="/delete-account"]');
    const input = '#pg-deletion-confirmation';
    await page.waitForSelector(input);
    assert.equal(await page.$eval('button[type="submit"]', n => n.disabled), true);
    await page.type(input, 'DELETE MY ACCOUNT');
    await page.click('button[type="submit"]');
    await page.waitForFunction(() => document.body.innerText.includes('within 10 minutes'));
    assert.equal(submitted, 1);
    assert.equal(saved, null);

    stale = false;
    await page.reload();
    await page.waitForSelector(input);
    await page.type(input, 'DELETE MY ACCOUNT');
    await page.click('button[type="submit"]');
    await page.waitForFunction(() => document.body.innerText.includes('No request was created.'));
    assert.equal(submitted, 2);
    assert.equal(saved, null);
    assert.equal(await page.$eval('button[type="submit"]', n => n.disabled), true);
    queueOpen = true;
    await page.reload();
    await page.waitForSelector(input);
    await page.type(input, 'DELETE MY ACCOUNT');
    await page.click('button[type="submit"]');
    await page.waitForFunction(ref => document.body.innerText.includes(ref), {}, ref);
    assert.deepEqual(requestBody, { confirmation: 'DELETE MY ACCOUNT', expected_account: uuid });
    assert.equal(submitted, 3);
    assert.match(await page.$eval('article', n => n.innerText), /Your account has not been deleted yet/);
    await page.reload();
    await page.waitForFunction(ref => document.body.innerText.includes(ref), {}, ref);
    assert.equal(submitted, 3, 'refresh should not resubmit');
    console.log('Account deletion UI passed: signed-out entry, Settings link, confirmation, reauthentication warning, closed DB gate, receipt and persisted status. Local HTTP fixtures only.');
  }
} finally {
  await browser.close();
}
