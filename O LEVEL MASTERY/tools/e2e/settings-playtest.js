/*
 * Settings, AI toggles, name persistence, model list, corrupt-state recovery.
 */
const { chromium } = require('playwright-core');

const EXE = process.env.OLM_CHROMIUM || '/home/tawhid/.cache/ms-playwright/chromium-1254/chrome-linux64/chrome';
const BASE = process.env.OLM_BASE || 'http://127.0.0.1:8767';

const checks = [];
function ok(name, cond, detail = '') {
  checks.push({ name, cond, detail });
  console.log((cond ? 'PASS' : 'FAIL'), '·', name, detail ? '· ' + detail : '');
}

(async () => {
  const browser = await chromium.launch({ executablePath: EXE, headless: true, args: ['--no-sandbox'] });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await context.newPage();
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('requestfailed', r => errors.push('failed: ' + r.url()));

  const goto = async (route) => { await page.goto(BASE + '/' + route, { waitUntil: 'networkidle' }); await page.waitForTimeout(300); };
  const openSettings = async () => {
    await page.click('.header-tools [data-action="open-settings"]');
    await page.waitForSelector('.modal #profile-name');
    await page.waitForSelector('#ai-model-selector input[name="ai-model-choice"]', { timeout: 15000 });
  };
  const closeSettings = async () => {
    await page.click('.modal [data-action="close-modal"]');
    await page.waitForTimeout(250);
  };

  await goto('#home');
  const liveModels = await page.evaluate(async () => {
    const res = await fetch('/api/ai-models', { cache: 'no-store' });
    return res.json();
  });
  const liveCurrent = liveModels.current || {};
  const liveKey = `${liveCurrent.providerID}/${liveCurrent.modelID}#${liveCurrent.variant}`;
  await openSettings();
  superChecks: {
    ok('settings opens', await page.locator('.modal h2, .modal .modal-title').first().isVisible());
    ok('model list has 8', (await page.locator('#ai-model-selector input[name="ai-model-choice"]').count()) === 8);
    const current = await page.locator('#ai-model-selector input[name="ai-model-choice"]:checked').getAttribute('value');
    ok('current model matches the live server selection', current === liveKey, `${current} vs ${liveKey}`);
    const status = (await page.locator('#settings-ai-status').innerText()).replace(/\s+/g, ' ');
    ok('settings shows live status', /Bridge ready/.test(status) && Boolean(liveCurrent.name) && status.includes(liveCurrent.name), status.slice(0, 120));
  }
  await page.fill('#profile-name', 'Playtest Student');
  await page.locator('#profile-name').blur();
  await page.waitForTimeout(500);
  await closeSettings();

  await goto('#progress');
  ok('name appears in progress', /Playtest Student/.test(await page.locator('.view-head h1').innerText()), await page.locator('.view-head h1').innerText());

  // AI feedback off
  await openSettings();
  const feedback = page.locator('[data-field="setting-ai-feedback"]');
  if (await feedback.isChecked()) await page.locator('label.switch:has([data-field="setting-ai-feedback"])').click();
  await page.waitForTimeout(400);
  await closeSettings();
  await goto('#practice');
  await page.locator('[data-action="start-practice"]').last().click();
  await page.waitForSelector('#qcard');
  const toolsText = (await page.locator('.answer-tools').innerText()).replace(/\s+/g, ' ');
  ok('AI feedback off removes Check with AI', !/Check with AI/i.test(toolsText), toolsText.slice(0, 80));
  await page.locator('#answer-input').fill('Self-marking only answer.');
  await page.locator('[data-action="finish-open"]').click();
  await page.waitForSelector('.modal');
  await page.click('[data-action="confirm-finish"]');
  await page.waitForFunction(() => location.hash.startsWith('#review/'), null, { timeout: 15000 });
  await page.waitForSelector('.review-item', { timeout: 15000 });

  // AI questions off
  await openSettings();
  const questions = page.locator('[data-field="setting-ai-questions"]');
  if (await questions.isChecked()) await page.locator('label.switch:has([data-field="setting-ai-questions"])').click();
  await page.waitForTimeout(400);
  // restore feedback on for the rest of the playtest
  const feedback2 = page.locator('[data-field="setting-ai-feedback"]');
  if (!(await feedback2.isChecked())) await page.locator('label.switch:has([data-field="setting-ai-feedback"])').click();
  await page.waitForTimeout(300);
  await closeSettings();
  await goto('#mocks');
  await page.click('[data-action="mock-source"][data-source="ai"]');
  await page.waitForTimeout(300);
  ok('AI questions off disables start', await page.locator('#mock-start').isDisabled());
  const aiNote = (await page.locator('#mock-setup').innerText()).replace(/\s+/g, ' ');
  ok('AI questions off explains', /switched off|Settings|verified bank/i.test(aiNote), aiNote.slice(0, 120));

  // re-enable
  await openSettings();
  if (!(await page.locator('[data-field="setting-ai-questions"]').isChecked())) await page.locator('label.switch:has([data-field="setting-ai-questions"])').click();
  await page.waitForTimeout(400);
  await closeSettings();
  await goto('#mocks');
  await page.click('[data-action="mock-source"][data-source="ai"]');
  await page.waitForTimeout(500);
  ok('AI questions re-enabled start', !(await page.locator('#mock-start').isDisabled()));

  // corrupt state recovery
  await page.evaluate(() => localStorage.setItem('olm.v1.state', '{broken json'));
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  ok('corrupt state recovers (mocks still renders)', await page.locator('#mock-setup').isVisible());
  await page.goto(BASE + '/#home', { waitUntil: 'networkidle' });
  await page.waitForTimeout(400);
  ok('corrupt state recovers to home', /highest paper/.test(await page.locator('.hero h1').innerText()));
  const recovered = await page.evaluate(() => { try { return JSON.parse(localStorage.getItem('olm.v1.state')); } catch { return null; } });
  ok('corrupt state repaired on next save', Boolean(recovered && Array.isArray(recovered.sessions)), recovered ? `sessions=${recovered.sessions.length}` : 'still corrupt');
  ok('settings still usable after recovery', await page.locator('.header-tools [data-action="open-settings"]').isVisible());

  console.log('errors:', errors.length ? errors.join(' | ') : 'none');
  const failed = checks.filter(c => !c.cond);
  console.log(`CHECKS: ${checks.length - failed.length}/${checks.length} passed`);
  await page.screenshot({ path: '/tmp/olm-settings-recovered.png', fullPage: true });
  await browser.close();
  if (failed.length || errors.length) {
    console.error('FAILED:', failed.map(f => f.name).join(', ') || 'browser errors');
    process.exit(1);
  }
  console.log('SETTINGS PLAYTEST OK');
})().catch(e => { console.error('SETTINGS PLAYTEST FAILED', e); process.exit(1); });
