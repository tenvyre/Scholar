/*
 * Stale-limit recovery test.
 *
 * Simulates a tab/browser carrying a cached rate limit after the server has
 * become ready. The app must ask the server, clear the stale local limit, show
 * the real model and re-enable AI generation.
 *
 *   NODE_PATH=/tmp/olm-test/node_modules OLM_BASE=http://127.0.0.1:8767 \
 *     node /tmp/olm-test/stale-limit.js
 */
const { chromium } = require('playwright-core');

const EXE = process.env.OLM_CHROMIUM || '/home/tawhid/.cache/ms-playwright/chromium-1254/chrome-linux64/chrome';
const BASE = process.env.OLM_BASE || 'http://127.0.0.1:8767';

(async () => {
  const browser = await chromium.launch({ executablePath: EXE, headless: true, args: ['--no-sandbox'] });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));

  await page.goto(BASE + '/#mocks', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => document.querySelector('#ai-pill-text')?.textContent?.trim() === 'AI ready', { timeout: 15000 });
  const model = await page.evaluate(() => window.__OLM.data().ai.model);
  console.log('static model:', model);

  // Inject a stale limit on the next boot, before the app reads localStorage.
  await context.addInitScript(() => {
    const original = Storage.prototype.getItem;
    Storage.prototype.getItem = function (key) {
      const value = original.call(this, key);
      if (key === 'olm.v1.state' && value && !sessionStorage.getItem('__olm_stale_patched')) {
        try {
          const snapshot = JSON.parse(value);
          snapshot.ai = snapshot.ai || {};
          snapshot.ai.rateUntil = Date.now() + 3600000;
          snapshot.ai.successes = 0;
          sessionStorage.setItem('__olm_stale_patched', '1');
          return JSON.stringify(snapshot);
        } catch { /* fall through */ }
      }
      return value;
    };
  });
  await page.reload({ waitUntil: 'networkidle' });
  console.log('after reload, pill:', await page.locator('#ai-pill-text').innerText());

  await page.waitForFunction(() => document.querySelector('#ai-pill-text')?.textContent?.trim() === 'AI ready', { timeout: 15000 });
  const bannerHidden = await page.locator('#ai-banner').evaluate(el => el.hidden);
  await page.click('[data-action="mock-source"][data-source="ai"]');
  await page.waitForTimeout(300);
  const startEnabled = await page.locator('#mock-start').isEnabled();
  const note = await page.locator('#mock-ready-note').innerText();
  console.log('banner hidden:', bannerHidden, '· start enabled:', startEnabled);
  console.log('note:', note.replace(/\s+/g, ' '));

  await page.click('.header-tools [data-action="open-settings"]');
  await page.waitForSelector('#ai-model-selector input[name="ai-model-choice"]');
  const shownModel = await page.locator('#settings-ai-status').innerText();
  const currentChoice = await page.locator('#ai-model-selector input[name="ai-model-choice"]:checked').getAttribute('value');
  console.log('settings model line:', shownModel.replace(/\s+/g, ' ').slice(0, 180));
  console.log('current choice:', currentChoice);

  const ok = bannerHidden && startEnabled && shownModel.includes('Muse Ember 1.1') && currentChoice.includes('muse-ember-1.1');
  console.log('errors:', errors.length ? errors.join(' | ') : 'none');
  await browser.close();
  if (!ok || errors.length) {
    console.error('STALE LIMIT TEST FAILED');
    process.exit(1);
  }
  console.log('STALE LIMIT OK');
})().catch(e => { console.error('STALE LIMIT FAILED', e); process.exit(1); });
