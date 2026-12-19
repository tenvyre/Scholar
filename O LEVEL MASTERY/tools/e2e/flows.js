/*
 * O LEVEL MASTERY — end-to-end flows (Playwright, headless Chromium).
 *
 * Usage:
 *   mkdir -p /tmp/olm-test && cd /tmp/olm-test
 *   npm init -y && npm install playwright-core
 *   OLM_BASE=http://127.0.0.1:8767 node /path/to/flows.js
 *
 * The script expects a fresh browser profile, so localStorage starts empty.
 * It uses the real local server; the AI may be rate-limited (that path is
 * also checked here). A separate ai429.js injects a controlled 429.
 */
const { chromium } = require('playwright-core');
const fs = require('fs');

const EXE = process.env.OLM_CHROMIUM || '/home/tawhid/.cache/ms-playwright/chromium-1254/chrome-linux64/chrome';
const BASE = process.env.OLM_BASE || 'http://127.0.0.1:8767';

(async () => {
  const browser = await chromium.launch({ executablePath: EXE, headless: true, args: ['--no-sandbox'] });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
  const page = await context.newPage();
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('requestfailed', r => errors.push('failed: ' + r.url()));

  /* ---------- home / diagnostic ---------- */
  await page.goto(BASE + '/#home', { waitUntil: 'networkidle' });
  await page.waitForSelector('.hero');
  const start = page.locator('[data-action="start-next"]').first();
  console.log('home next:', (await start.innerText()).replace(/\s+/g, ' '));
  await start.click();
  await page.waitForSelector('#qcard', { timeout: 15000 });
  console.log('diagnostic kicker:', (await page.locator('.session-title .kicker').innerText()).replace(/\s+/g, ' '));
  console.log('diagnostic palette:', await page.locator('.palette-btn').count());
  await page.click('[data-action="finish-open"]');
  await page.waitForSelector('.modal');
  await page.click('[data-action="confirm-finish"]');
  await page.waitForSelector('.summary-hero', { timeout: 10000 });
  console.log('diagnostic summary:', await page.locator('.summary-hero h1').innerText());

  /* ---------- real AI chrome + custom bank mock ---------- */
  await page.goto(BASE + '/#mocks', { waitUntil: 'networkidle' });
  await page.waitForSelector('[data-action="start-full-mock"]');
  await page.waitForTimeout(400);
  console.log('AI banner visible:', await page.locator('#ai-banner').isVisible());
  console.log('AI pill:', await page.locator('#ai-pill-text').innerText());
  console.log('banner:', (await page.locator('#ai-banner').innerText()).replace(/\s+/g, ' ').slice(0, 140));

  await page.click('[data-action="subject"][data-subject="biology"]');
  await page.waitForTimeout(350);
  await page.locator('#mock-count').selectOption('5');
  await page.click('[data-action="mock-timer"][data-timer="20"]');
  const topic = page.locator('[data-field="mock-topic"]').first();
  if (await topic.count()) await topic.check();
  await page.click('[data-action="start-custom-mock"]');
  await page.waitForSelector('#qcard', { timeout: 15000 });
  console.log('custom mock kicker:', (await page.locator('.session-title .kicker').innerText()).replace(/\s+/g, ' '));
  console.log('custom timer:', await page.locator('#timer-display').innerText());
  console.log('custom palette:', await page.locator('.palette-btn').count());
  console.log('terms in mock:', await page.locator('#qcard .qbody .term').count());

  /* ---------- timer pause / resume / extend ---------- */
  const clockToSec = (text) => {
    const [m, s] = text.trim().split(':').map(Number);
    return m * 60 + s;
  };
  await page.click('[data-action="pause-timer"]');
  const pausedCaption = await page.locator('#timer-caption').innerText();
  const pausedDisplay = await page.locator('#timer-display').innerText();
  await page.waitForTimeout(1100);
  const pausedDisplay2 = await page.locator('#timer-display').innerText();
  await page.click('[data-action="resume-timer"]');
  const resumedCaption = await page.locator('#timer-caption').innerText();
  await page.waitForTimeout(2200);
  const resumedDisplay = await page.locator('#timer-display').innerText();
  await page.click('[data-action="pause-timer"]');
  const totalBefore = Number(await page.locator('#timer-box').getAttribute('data-total'));
  const displayBefore = await page.locator('#timer-display').innerText();
  await page.click('[data-action="timer-extend"]');
  const totalAfter = Number(await page.locator('#timer-box').getAttribute('data-total'));
  const displayAfter = await page.locator('#timer-display').innerText();
  console.log('timer pause:', pausedCaption, pausedDisplay, '→', pausedDisplay2);
  console.log('timer resume:', resumedCaption, resumedDisplay);
  console.log('timer +5:', displayBefore, '→', displayAfter, 'total', totalBefore, '→', totalAfter);
  if (!/Paused/i.test(pausedCaption)) throw new Error('timer pause caption');
  if (pausedDisplay2 !== pausedDisplay) throw new Error('timer moved while paused');
  if (!/Time left/i.test(resumedCaption)) throw new Error('timer resume caption');
  if (clockToSec(resumedDisplay) >= clockToSec(pausedDisplay)) throw new Error('timer did not resume');
  if (totalAfter - totalBefore !== 300) throw new Error('timer total not extended');
  if (clockToSec(displayAfter) < clockToSec(displayBefore) + 250) throw new Error('timer display not extended');
  await page.click('[data-action="resume-timer"]');

  const ta = page.locator('#answer-input');
  const typed = 'Water moves into the root hair cell by osmosis, down a water potential gradient.';
  await ta.click();
  await page.keyboard.type(typed);
  const aiButton = page.locator('.answer-tools .btn-secondary').first();
  console.log('AI button:', (await aiButton.innerText()).replace(/\s+/g, ' '));
  const aiAction = await aiButton.getAttribute('data-action');
  if (aiAction === 'self-mark-open') {
    await aiButton.click();
  } else {
    // Live AI is available. The dedicated ai-live.js test exercises it; keep
    // this flow deterministic and go straight to the mark scheme.
    await page.locator('.answer-tools [data-action="show-scheme"]').click();
  }
  await page.waitForSelector('#scheme');
  console.log('scheme visible:', await page.locator('#scheme').isVisible());
  console.log('scheme terms in active mock:', await page.locator('#scheme .term').count());
  console.log('textarea after scheme:', JSON.stringify(await ta.inputValue()), '== typed:', await ta.inputValue() === typed);
  await page.locator('#scheme .score-btn[data-action="score-pick"][data-score="1"]').first().click();
  await page.locator('#scheme [data-action="save-mark"]').first().click();
  await page.waitForTimeout(400);
  console.log('recorded chip:', await page.locator('#recorded-chip').innerText());
  console.log('textarea after self-mark:', JSON.stringify(await ta.inputValue()), '== typed:', await ta.inputValue() === typed);
  await ta.focus();
  await page.keyboard.press('Control+z');
  console.log('undo changed text:', (await ta.inputValue()) !== typed);
  await page.locator('#scheme').scrollIntoViewIfNeeded();
  await page.screenshot({ path: '/tmp/olm-flow-mock.png' });

  await page.click('[data-action="finish-open"]');
  await page.waitForSelector('.modal');
  await page.click('[data-action="confirm-finish"]');
  await page.waitForSelector('.summary-hero');
  await page.waitForTimeout(700);
  console.log('mock summary:', await page.locator('.summary-hero h1').innerText());
  await page.screenshot({ path: '/tmp/olm-flow-summary.png' });

  /* ---------- timer expiry ---------- */
  await page.goto(BASE + '/#mocks', { waitUntil: 'networkidle' });
  await page.waitForSelector('[data-action="start-custom-mock"]');
  await page.locator('#mock-count').selectOption('5');
  await page.click('[data-action="start-custom-mock"]');
  await page.waitForSelector('#qcard', { timeout: 15000 });
  // Patch the stored state on the next boot. Editing localStorage directly
  // fails because beforeunload saves the in-memory session over it.
  await context.addInitScript(() => {
    const original = Storage.prototype.getItem;
    Storage.prototype.getItem = function (key) {
      const value = original.call(this, key);
      if (key === 'olm.v1.state' && value && !sessionStorage.getItem('__olm_timer_patched')) {
        try {
          const snapshot = JSON.parse(value);
          const active = snapshot.sessions.find(x => x.id === snapshot.activeSessionId);
          if (active && active.status === 'active' && active.timer) {
            active.timer.totalSec = 1200;
            active.timer.leftSec = 0;
            active.timer.running = true;
            active.timer.endAt = Date.now() - 5000;
            active.timer.expiredNotified = false;
            sessionStorage.setItem('__olm_timer_patched', '1');
            return JSON.stringify(snapshot);
          }
        } catch { /* fall through to the real value */ }
      }
      return value;
    };
  });
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('.modal', { timeout: 8000 });
  console.log('timer modal:', (await page.locator('.modal').innerText()).replace(/\s+/g, ' ').slice(0, 110));
  await page.click('[data-action="timeup-review"]');
  await page.waitForTimeout(600);
  console.log('after timer review hash:', await page.evaluate(() => location.hash));

  /* ---------- export / import / reset ---------- */
  await page.goto(BASE + '/#progress', { waitUntil: 'networkidle' });
  await page.click('.header-tools [data-action="open-settings"]');
  await page.waitForSelector('#import-file', { state: 'attached' });
  await page.waitForSelector('#ai-model-selector input[name="ai-model-choice"]', { timeout: 10000 });
  console.log('model choices:', await page.locator('#ai-model-selector input[name="ai-model-choice"]').count());
  const settings = page.locator('.modal');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    settings.locator('[data-action="export-data"]').click(),
  ]);
  const savePath = '/tmp/olm-export.json';
  await download.saveAs(savePath);
  const exported = JSON.parse(fs.readFileSync(savePath, 'utf8'));
  console.log('export:', download.suggestedFilename(), 'sessions=', exported.state.sessions.length, 'attempts=', exported.state.attempts.length);

  exported.state.sessions[0].label = 'Imported label check';
  fs.writeFileSync('/tmp/olm-import.json', JSON.stringify(exported));
  await page.setInputFiles('#import-file', '/tmp/olm-import.json');
  await page.waitForSelector('.modal');
  console.log('import modal:', (await page.locator('.modal').innerText()).replace(/\s+/g, ' ').slice(0, 130));
  await page.click('[data-action="confirm-import"]');
  await page.waitForTimeout(500);
  const importedLabel = await page.evaluate(() => JSON.parse(localStorage.getItem('olm.v1.state')).sessions[0].label);
  console.log('imported label:', importedLabel);

  await page.click('.header-tools [data-action="open-settings"]');
  await page.waitForSelector('#import-file', { state: 'attached' });
  await settings.locator('[data-action="reset-data"]').click();
  await page.waitForSelector('.modal');
  await page.click('[data-action="confirm-reset"]');
  await page.waitForTimeout(500);
  const afterReset = await page.evaluate(() => JSON.parse(localStorage.getItem('olm.v1.state')));
  console.log('after reset sessions:', afterReset.sessions.length, 'attempts:', afterReset.attempts.length);

  console.log('ERRORS:', errors.length ? JSON.stringify(errors, null, 2) : 'none');
  await browser.close();

  const failures = [];
  if (importedLabel !== 'Imported label check') failures.push('import label');
  if (afterReset.sessions.length || afterReset.attempts.length) failures.push('reset state');
  if (errors.length) failures.push('browser errors');
  if (failures.length) { console.error('FAILED:', failures.join(', ')); process.exit(1); }
  console.log('FLOWS OK');
})().catch(e => { console.error('FLOW FAILED', e); process.exit(1); });
