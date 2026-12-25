import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';

const origin = process.env.PHOTOGRAM_TEST_ORIGIN || 'http://localhost:3108';
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_BIN || '/usr/bin/chromium',
  headless: true,
  args: ['--no-sandbox'],
});
try {
  for (const scenario of [
    { name: 'anonymous web', path: '/', standalone: false, login: false },
    { name: 'existing installed shortcut', path: '/', standalone: true, login: true },
    { name: 'Android Trusted Web Activity', path: '/', twa: true, login: true },
    { name: 'new installed entry', path: '/?launch=app', standalone: false, login: true },
  ]) {
    const context = await browser.createBrowserContext();
    try {
      const page = await context.newPage();
      await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
      await page.evaluateOnNewDocument(({ standalone, twa }) => {
        if (twa) Object.defineProperty(document, 'referrer', { value: 'android-app://online.photogramweb.twa' });
        if (standalone) {
          const matchMedia = window.matchMedia.bind(window);
          window.matchMedia = (query) => {
            const result = matchMedia(query);
            if (query.includes('(display-mode: standalone)')) {
              Object.defineProperty(result, 'matches', { value: true });
            }
            return result;
          };
        }
        window.__publicHomePaints = 0;
        const inspect = () => {
          const heading = Array.from(document.querySelectorAll('h1')).find(
            (e) => e.textContent.includes('Photogram Web Online: photo sharing'),
          );
          if (heading && heading.getClientRects().length > 0) ++window.__publicHomePaints;
          requestAnimationFrame(inspect);
        };
        requestAnimationFrame(inspect);
      }, scenario);
      await page.goto(new URL(scenario.path, origin).href, { waitUntil: 'domcontentloaded' });
      if (scenario.login) {
        await page.waitForFunction(() => location.pathname === '/login');
        const result = new URL(page.url());
        assert.equal(result.searchParams.get('next'), scenario.path);
        assert.equal(await page.evaluate(() => window.__publicHomePaints), 0,
          'the web marketing homepage must not paint during installed app startup');
      } else {
        await page.waitForFunction(() => Array.from(document.querySelectorAll('h1')).some(
          (e) => e.getClientRects().length > 0 && e.textContent.includes('Photogram Web Online: photo sharing'),
        ));
        assert.equal(new URL(page.url()).pathname, '/');
      }
      console.log('PASS', scenario.name);
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
