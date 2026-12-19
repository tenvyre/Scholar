/*
 * Mobile/narrow layout and print checks.
 */
const { chromium } = require('playwright-core');

const EXE = process.env.OLM_CHROMIUM || '/home/tawhid/.cache/ms-playwright/chromium-1254/chrome-linux64/chrome';
const BASE = process.env.OLM_BASE || 'http://127.0.0.1:8767';

(async () => {
  const browser = await chromium.launch({ executablePath: EXE, headless: true, args: ['--no-sandbox'] });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));

  const overflow = async () => page.evaluate(() => ({
    doc: document.documentElement.scrollWidth,
    body: document.body.scrollWidth,
    win: window.innerWidth,
    delta: document.documentElement.scrollWidth - window.innerWidth,
  }));

  const routes = ['#home', '#practice', '#mocks', '#progress', '#library', '#review', '#summary'];
  for (const route of routes) {
    await page.goto(BASE + '/' + route, { waitUntil: 'networkidle' });
    await page.waitForTimeout(300);
    const o = await overflow();
    console.log(route, 'overflow', JSON.stringify(o));
    await page.screenshot({ path: `/tmp/olm-mobile-${route.replace('#', '')}.png`, fullPage: true });
  }

  // session on mobile
  await page.goto(BASE + '/#home', { waitUntil: 'networkidle' });
  await page.locator('[data-action="start-next"]').first().click();
  await page.waitForSelector('#qcard');
  const o = await overflow();
  console.log('session overflow', JSON.stringify(o));
  const palette = await page.locator('.palette-btn').count();
  console.log('session palette', palette);
  await page.fill('#answer-input', 'Mobile answer typed on a narrow screen.');
  await page.click('[data-action="toggle-calculator"]');
  await page.waitForTimeout(250);
  const calc = await page.locator('#calc-panel').boundingBox();
  console.log('calculator box', JSON.stringify(calc));
  await page.screenshot({ path: '/tmp/olm-mobile-session-calc.png' });
  await page.click('.calc-panel [data-action="toggle-calculator"]');
  await page.click('[data-action="finish-open"]');
  await page.waitForSelector('.modal');
  const modalBox = await page.locator('.modal').boundingBox();
  console.log('modal box', JSON.stringify(modalBox));
  await page.screenshot({ path: '/tmp/olm-mobile-finish-modal.png' });
  await page.click('[data-action="confirm-finish"]');
  await page.waitForFunction(() => location.hash.startsWith('#review/'), null, { timeout: 15000 });
  await page.waitForSelector('.review-item', { timeout: 15000 });
  const reviewOverflow = await overflow();
  console.log('review overflow', JSON.stringify(reviewOverflow));
  await page.screenshot({ path: '/tmp/olm-mobile-review.png', fullPage: true });
  await page.locator('[data-action="open-summary"]').first().click();
  await page.waitForSelector('.summary-hero');
  const summaryOverflow = await overflow();
  console.log('summary overflow', JSON.stringify(summaryOverflow));
  await page.screenshot({ path: '/tmp/olm-mobile-summary.png', fullPage: true });

  // settings modal on mobile
  await page.click('.header-tools [data-action="open-settings"]');
  await page.waitForSelector('#profile-name');
  await page.waitForTimeout(500);
  const settingsBox = await page.locator('.modal').boundingBox();
  console.log('settings modal box', JSON.stringify(settingsBox));
  await page.screenshot({ path: '/tmp/olm-mobile-settings.png', fullPage: false });
  await page.click('.modal [data-action="close-modal"]');

  // tablet-ish
  await page.setViewportSize({ width: 820, height: 1180 });
  await page.goto(BASE + '/#mocks', { waitUntil: 'networkidle' });
  await page.waitForTimeout(300);
  console.log('820 mocks overflow', JSON.stringify(await overflow()));
  await page.screenshot({ path: '/tmp/olm-tablet-mocks.png', fullPage: true });

  console.log('errors:', errors.length ? errors.join(' | ') : 'none');
  await browser.close();
  if (errors.length || o.delta > 2 || reviewOverflow.delta > 2 || summaryOverflow.delta > 2 || (calc && calc.width > 390)) {
    console.error('MOBILE FAILED');
    process.exit(1);
  }
  console.log('MOBILE OK');
})().catch(e => { console.error('MOBILE FAILED', e); process.exit(1); });
