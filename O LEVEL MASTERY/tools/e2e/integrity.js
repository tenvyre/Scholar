const { chromium } = require('playwright-core');
const BASE = process.env.OLM_BASE || 'http://127.0.0.1:8767';
const CHROME = process.env.OLM_CHROMIUM || `${process.env.HOME}/.cache/ms-playwright/chromium-1254/chrome-linux64/chrome`;
const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
}

(async () => {
  const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
  const errors = [];
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
  page.on('pageerror', err => errors.push(String(err)));
  await page.goto(BASE + '/#home', { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.removeItem('olm.v1.state'));
  await page.reload({ waitUntil: 'networkidle' });

  await page.click('[data-action="open-settings"]');
  await page.waitForSelector('[data-field="setting-sound"]', { state: 'attached' });
  check('sound setting exists', await page.locator('[data-field="setting-sound"]').isChecked());
  await page.evaluate(() => document.querySelector('[data-field="setting-sound"]').click());
  await page.waitForTimeout(150);
  let soundOff = await page.evaluate(() => window.__OLM.state.settings.sound);
  check('sound can be muted', soundOff === false);
  await page.evaluate(() => document.querySelector('[data-field="setting-sound"]').click());
  await page.waitForTimeout(250);
  let soundOn = await page.evaluate(() => window.__OLM.state.settings.sound);
  check('sound can be re-enabled', soundOn === true);
  await page.click('[data-action="close-modal"]');
  await page.waitForTimeout(150);

  await page.goto(BASE + '/#mocks', { waitUntil: 'networkidle' });
  await page.waitForSelector('[data-action="start-custom-mock"]');
  await page.click('[data-action="start-custom-mock"]');
  await page.waitForSelector('#answer-input', { timeout: 15000 });
  check('mock session starts', await page.locator('.timer-box').count() === 1);

  const timer = await page.evaluate(() => {
    const s = window.__OLM.state.sessions.find(x => x.id === window.__OLM.state.activeSessionId);
    return { mode: s.mode, totalSec: s.timer.totalSec };
  });
  check('session is a mock', timer.mode === 'mock', JSON.stringify(timer));
  check('no +5 in mock', await page.locator('[data-action="timer-extend"]').count() === 0);
  check('no manual pause in mock', await page.locator('[data-action="pause-timer"]').count() === 0);

  const original = 'Four metres per second, because distance divided by time is 20 divided by 5.';
  await page.fill('#answer-input', original);
  await page.waitForTimeout(150);
  check('answer editable before mark', await page.locator('#answer-input').isEditable());

  await page.click('[data-action="show-scheme"]');
  await page.waitForTimeout(300);
  check('scheme appears', await page.locator('#scheme').count() === 1);
  check('answer locked after reveal', !(await page.locator('#answer-input').isEditable()));
  check('lock note shown', ((await page.locator('.lock-note').textContent()) || '').includes('mark scheme'));
  check('AI disabled after reveal', await page.locator('#ai-check-btn').isDisabled());

  const afterForcedEdit = await page.evaluate(() => {
    const input = document.querySelector('#answer-input');
    input.removeAttribute('readonly');
    input.value = 'CHANGED AFTER THE SCHEME';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    return input.value;
  });
  check('forced edit rejected', afterForcedEdit !== 'CHANGED AFTER THE SCHEME', afterForcedEdit.slice(0, 40));

  await page.click('[data-action="hide-scheme"]');
  await page.waitForTimeout(250);
  check('hide scheme stays locked', !(await page.locator('#answer-input').isEditable()));

  await page.click('[data-action="show-scheme"]');
  await page.waitForTimeout(250);
  await page.locator('[data-action="score-pick"]').last().click();
  await page.waitForTimeout(120);
  await page.locator('[data-action="save-mark"]').first().click();
  await page.waitForTimeout(300);
  check('answer locked after self-mark', !(await page.locator('#answer-input').isEditable()));
  check('recorded chip', /recorded/.test(await page.locator('#recorded-chip').textContent()));
  check('mark history shown', (await page.locator('.mark-history').count()) === 1 && /self-mark/.test(await page.locator('.mark-history').textContent()));

  await page.locator('[data-action="score-pick"]').first().click();
  await page.waitForTimeout(120);
  await page.locator('[data-action="save-mark"]').first().click();
  await page.waitForTimeout(300);
  const markHistory = await page.evaluate(() => {
    const state = window.__OLM.state;
    const session = state.sessions.find(x => x.id === state.activeSessionId);
    const attempt = state.attempts.find(a => a.sessionId === session.id && Number.isFinite(a.awarded));
    return attempt ? attempt.markHistory : null;
  });
  check('mark override audited', Array.isArray(markHistory) && markHistory.length === 2 && markHistory[1].from === markHistory[0].to, JSON.stringify(markHistory));
  const historyText = (await page.locator('.mark-history').textContent()) || '';
  check('mark override visible', historyText.includes('No mark') && historyText.includes('self-mark') && /0\/\d+/.test(historyText), historyText.replace(/\s+/g, ' ').trim());

  await page.evaluate(() => {
    const state = window.__OLM.state;
    const session = state.sessions.find(x => x.id === state.activeSessionId);
    session.timer.totalSec = 1800;
    session.timer.leftSec = 0;
    session.timer.running = false;
    session.timer.endAt = null;
    localStorage.setItem('olm.v1.state', JSON.stringify(state));
  });
  await page.reload({ waitUntil: 'networkidle' });
  await page.goto(BASE + '/#session', { waitUntil: 'networkidle' });
  await page.waitForSelector('#answer-input', { timeout: 15000 });
  await page.click('[data-action="palette-goto"][data-index="1"]');
  await page.waitForTimeout(300);
  check('time-up locks answer', !(await page.locator('#answer-input').isEditable()));
  check('time-up lock note', ((await page.locator('.lock-note').textContent()) || '').includes('clock reached zero'));
  check('time-up no +5', await page.locator('[data-action="timer-extend"]').count() === 0);

  check('no console errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await browser.close();
  const failed = results.filter(r => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  process.exit(failed.length ? 1 : 0);
})().catch(err => { console.error(err); process.exit(1); });
