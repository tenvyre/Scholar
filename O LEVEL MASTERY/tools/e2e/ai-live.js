/*
 * Live AI marking smoke test (Playwright, headless Chromium).
 *
 * Requires a running OLM server and a working AI model. It exercises the real
 * /api/feedback path through the browser UI, not the paused fallback.
 *
 *   NODE_PATH=/tmp/olm-test/node_modules OLM_BASE=http://127.0.0.1:8767 \
 *     node tools/e2e/ai-live.js
 */
const { chromium } = require('playwright-core');

const EXE = process.env.OLM_CHROMIUM || '/home/tawhid/.cache/ms-playwright/chromium-1254/chrome-linux64/chrome';
const BASE = process.env.OLM_BASE || 'http://127.0.0.1:8767';

(async () => {
  const browser = await chromium.launch({ executablePath: EXE, headless: true, args: ['--no-sandbox'] });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await context.newPage();
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('requestfailed', r => errors.push('failed: ' + r.url()));

  await page.goto(BASE + '/#home', { waitUntil: 'networkidle' });
  await page.waitForSelector('.hero');
  const model = await page.evaluate(async () => {
    const r = await fetch('/api/ai-status');
    const d = await r.json();
    return d.ai.providerID + '/' + d.ai.modelID + ' · ' + d.ai.variant;
  });
  console.log('active model:', model);

  // Settings model selector should list choices and mark exactly one current.
  await page.click('.header-tools [data-action="open-settings"]');
  await page.waitForSelector('#ai-model-selector input[name="ai-model-choice"]', { timeout: 10000 });
  const choices = await page.locator('#ai-model-selector input[name="ai-model-choice"]').count();
  const checked = await page.locator('#ai-model-selector input[name="ai-model-choice"]:checked').count();
  console.log('model choices:', choices, 'checked:', checked);
  const originalKey = await page.locator('#ai-model-selector input[name="ai-model-choice"]:checked').getAttribute('value');
  console.log('original model:', originalKey);
  // Click-through: switch to another configured model, confirm the server
  // persisted it, then switch back. No live marking on the other model; the
  // feedback test below runs on the original, live-verified model.
  const other = page.locator('#ai-model-selector input[name="ai-model-choice"]:not(:checked)').first();
  const otherKey = await other.getAttribute('value');
  await other.check();
  await page.waitForFunction(async (key) => {
    const d = await (await fetch('/api/ai-status')).json();
    return `${d.ai.providerID}/${d.ai.modelID}#${d.ai.variant}` === key;
  }, otherKey, { timeout: 20000 });
  console.log('switched to:', otherKey);
  const checkAfterSwitch = await page.locator('#ai-model-selector input[name="ai-model-choice"]:checked').count();
  const currentAfterSwitch = await page.locator('#ai-model-selector input[name="ai-model-choice"]:checked').getAttribute('value');
  console.log('checked after switch:', checkAfterSwitch, '·', currentAfterSwitch);
  await page.locator(`#ai-model-selector input[name="ai-model-choice"][value="${originalKey}"]`).check();
  await page.waitForFunction(async (key) => {
    const d = await (await fetch('/api/ai-status')).json();
    return `${d.ai.providerID}/${d.ai.modelID}#${d.ai.variant}` === key;
  }, originalKey, { timeout: 20000 });
  const currentAfterRestore = await page.locator('#ai-model-selector input[name="ai-model-choice"]:checked').getAttribute('value');
  console.log('restored model:', currentAfterRestore);
  if (checkAfterSwitch !== 1 || currentAfterSwitch !== otherKey || currentAfterRestore !== originalKey) {
    console.log('MODEL SWITCH TEST FAILED');
    await browser.close();
    process.exit(1);
  }
  await page.click('.modal [data-action="close-modal"]');

  const start = page.locator('[data-action="start-next"]').first();
  await start.click();
  await page.waitForSelector('#qcard', { timeout: 15000 });
  const ta = page.locator('#answer-input');
  const answer = 'Water moves into the root hair cell by osmosis, down a water potential gradient, across a partially permeable membrane.';
  await ta.click();
  await page.keyboard.type(answer);
  const aiButton = page.locator('.answer-tools .btn-secondary').first();
  const action = await aiButton.getAttribute('data-action');
  console.log('AI action:', action, '·', (await aiButton.innerText()).replace(/\s+/g, ' '));
  if (action !== 'check-ai') {
    console.log('SKIPPED: model is paused or offline; this test needs a live model.');
    await browser.close();
    process.exit(2);
  }
  await aiButton.click();
  await page.waitForSelector('#ai-feedback, #ai-inline-error', { timeout: 180000 });
  const failed = await page.locator('#ai-inline-error').count();
  if (failed) {
    console.log('AI ERROR:', (await page.locator('#ai-inline-error').innerText()).replace(/\s+/g, ' ').slice(0, 300));
  } else {
    console.log('AI feedback:', (await page.locator('#ai-feedback').innerText()).replace(/\s+/g, ' ').slice(0, 300));
  }
  console.log('textarea kept:', (await ta.inputValue()) === answer);
  console.log('errors:', errors.length ? errors.join(' | ') : 'none');
  await browser.close();
  if (failed || errors.length) process.exit(1);
  console.log('AI LIVE OK');
})().catch(e => { console.error('AI LIVE FAILED', e); process.exit(1); });
