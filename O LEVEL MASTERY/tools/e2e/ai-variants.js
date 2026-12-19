/*
 * AI variant test: topic + difficulty + custom timer generation, then live AI
 * feedback on the generated question, accept the mark, finish and review.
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

  await page.goto(BASE + '/#mocks', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => document.querySelector('#ai-pill-text')?.textContent?.trim() === 'AI ready', { timeout: 20000 });
  await page.click('.subject-switch [data-subject="biology"]');
  await page.waitForTimeout(300);
  await page.click('[data-action="mock-source"][data-source="ai"]');
  await page.locator('#mock-count').selectOption('3');
  await page.click('[data-action="mock-timer"][data-timer="custom"]');
  await page.locator('#mock-timer-custom').fill('20');
  await page.locator('#mock-difficulty').selectOption('challenge');
  const topics = await page.locator('[data-field="mock-topic"]').evaluateAll(nodes => nodes.map(n => n.value));
  const pick = topics.find(t => /osmosis|enzyme|exchange|transport/i.test(t)) || topics[0];
  await page.locator(`[data-field="mock-topic"][value="${pick}"]`).check();
  await page.waitForTimeout(350);
  console.log('topic chosen:', pick, '· difficulty challenge · custom 20 min · count 3');

  const t0 = Date.now();
  await page.click('#mock-start');
  await page.waitForSelector('#qcard, #mock-setup .ai-error', { timeout: 300000 });
  if (await page.locator('#mock-setup .ai-error').count()) {
    console.log('GENERATION ERROR:', (await page.locator('#mock-setup .ai-error').innerText()).replace(/\s+/g, ' ').slice(0, 500));
    await browser.close();
    process.exit(1);
  }
  console.log('generated in', ((Date.now() - t0) / 1000).toFixed(1), 's');
  console.log('kicker:', (await page.locator('.session-title .kicker').innerText()).replace(/\s+/g, ' '));
  console.log('meta:', (await page.locator('.session-meta').innerText()).replace(/\s+/g, ' '));
  console.log('timer:', await page.locator('#timer-display').innerText(), '· total', await page.locator('#timer-box').getAttribute('data-total'));
  console.log('palette:', await page.locator('.palette-btn').count());
  console.log('source chip:', await page.locator('.session-meta .chip.rust').innerText());
  const qtext = (await page.locator('.qbody').first().innerText()).replace(/\s+/g, ' ');
  console.log('q1:', qtext.slice(0, 220));

  const answer = 'The plant cells lose water by osmosis because the surrounding solution has a lower water potential. Water moves out through the partially permeable membrane, so the cells become flaccid and the plant wilts. The fertiliser ions lower the water potential of the soil solution.';
  await page.locator('#answer-input').fill(answer);
  const aiButton = page.locator('.answer-tools [data-action="check-ai"]').first();
  if (!(await aiButton.count())) {
    console.log('AI button missing; tools:', (await page.locator('.answer-tools').innerText()).replace(/\s+/g, ' '));
    await browser.close();
    process.exit(1);
  }
  console.log('requesting live AI feedback…');
  const t1 = Date.now();
  await aiButton.click();
  await page.waitForSelector('#ai-feedback, #ai-inline-error', { timeout: 180000 });
  if (await page.locator('#ai-inline-error').count()) {
    console.log('AI FEEDBACK ERROR:', (await page.locator('#ai-inline-error').innerText()).replace(/\s+/g, ' ').slice(0, 400));
    await browser.close();
    process.exit(1);
  }
  console.log('feedback in', ((Date.now() - t1) / 1000).toFixed(1), 's');
  const feedback = (await page.locator('#ai-feedback').innerText()).replace(/\s+/g, ' ');
  console.log('feedback:', feedback.slice(0, 260));
  console.log('textarea kept:', (await page.locator('#answer-input').inputValue()) === answer);
  const modelLine = (await page.locator('.ai-disclaimer').innerText()).replace(/\s+/g, ' ');
  console.log('model line:', modelLine.slice(0, 160));

  const accept = page.locator('#ai-feedback [data-action="ai-accept"]').first();
  if (await accept.count()) {
    await accept.click();
    await page.waitForTimeout(500);
    console.log('recorded after accept:', await page.locator('#recorded-chip').innerText());
  } else {
    console.log('no accept control; feedback verdict may be zero');
  }

  await page.locator('.answer-tools [data-action="show-scheme"]').click();
  await page.waitForSelector('#scheme');
  console.log('scheme points:', await page.locator('#scheme li, #scheme .ms-point').count());
  console.log('scheme terms in mock:', await page.locator('#scheme .term').count());
  await page.screenshot({ path: '/tmp/olm-ai-variant-session.png', fullPage: true });

  await page.click('[data-action="finish-open"]');
  await page.waitForSelector('.modal');
  await page.click('[data-action="confirm-finish"]');
  await page.waitForSelector('.summary-hero');
  console.log('summary:', (await page.locator('.summary-hero').innerText()).replace(/\s+/g, ' ').slice(0, 160));
  await page.screenshot({ path: '/tmp/olm-ai-variant-summary.png', fullPage: true });

  await page.goto(BASE + '/#review', { waitUntil: 'networkidle' });
  await page.waitForSelector('.review-list');
  const review = (await page.locator('.review-list').innerText()).replace(/\s+/g, ' ');
  console.log('review shows feedback:', /AI examiner|feedback|NO CREDIT|MARK/i.test(review));
  console.log('review items:', await page.locator('.review-item').count());

  console.log('errors:', errors.length ? errors.join(' | ') : 'none');
  await browser.close();
  if (errors.length) process.exit(1);
  console.log('AI VARIANT OK');
})().catch(e => { console.error('AI VARIANT FAILED', e); process.exit(1); });
