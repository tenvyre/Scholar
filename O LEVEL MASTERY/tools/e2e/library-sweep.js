/*
 * Route, library and file-link sweep.
 * Fresh browser profile; no progress assumed.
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

  const routes = ['#home', '#practice', '#mocks', '#progress', '#library', '#review', '#summary', '#session', '#nope'];
  for (const route of routes) {
    await page.goto(BASE + '/' + route, { waitUntil: 'networkidle' });
    await page.waitForTimeout(250);
    const h1 = await page.locator('.view h1, .view .display').first().innerText().catch(() => '(none)');
    console.log(route, '→', h1.replace(/\s+/g, ' ').slice(0, 90));
    await page.screenshot({ path: `/tmp/olm-route-${route.replace('#', '')}.png`, fullPage: true });
  }

  /* library tabs */
  await page.goto(BASE + '/#library', { waitUntil: 'networkidle' });
  const tabs = ['documents', 'questions', 'glossary', 'reference', 'coverage'];
  for (const tab of tabs) {
    await page.click(`[data-action="library-tab"][data-tab="${tab}"]`);
    await page.waitForTimeout(200);
    const rows = await page.locator('#library-results > *').count();
    const text = (await page.locator('#library-results').innerText()).replace(/\s+/g, ' ');
    console.log('tab', tab, '→ nodes', rows, '·', text.slice(0, 100));
    if (!rows) throw new Error('empty library tab ' + tab);

    // search in each tab
    const queries = { documents: 'paper', questions: 'osmosis', glossary: 'enzyme', reference: 'equation', coverage: 'forces' };
    await page.fill('#library-search', queries[tab]);
    await page.waitForTimeout(350);
    const hits = await page.locator('#library-results > *').count();
    const empty = /No |Nothing |cannot find/i.test(await page.locator('#library-results').innerText());
    console.log('  search', JSON.stringify(queries[tab]), '→ nodes', hits, empty ? '(empty message)' : '');
    await page.fill('#library-search', '');
    await page.waitForTimeout(250);
  }

  /* subject filters */
  for (const sid of ['physics', 'biology', 'all']) {
    await page.click(`[data-action="lib-subject"][data-subject="${sid}"]`);
    await page.waitForTimeout(200);
    const label = (await page.locator('#lib-count').innerText()).trim();
    console.log('filter', sid, '→', label || '(no count)');
  }

  /* every document, PDF, guide, figure and reference URL */
  const urls = await page.evaluate(() => {
    const d = window.__OLM.data();
    const set = new Set();
    for (const sid of ['physics', 'biology']) {
      const s = d.subjects[sid];
      for (const doc of s.documents) set.add(doc.url);
      set.add(s.pdf); set.add(s.guidePdf);
      for (const q of d.questions) {
        for (const m of (q.questionHtml || '').matchAll(/src="([^"]+)"/g)) set.add(m[1]);
        for (const m of (q.questionHtml || '').matchAll(/href="([^"]+)"/g)) set.add(m[1]);
      }
      for (const key of ['equations', 'practicals']) {
        const list = s.reference[key] || [];
        for (const item of list) if (item && item.url) set.add(item.url);
      }
    }
    return [...set];
  });
  console.log('file URLs to check:', urls.length);
  const bad = [];
  for (const url of urls) {
    const res = await context.request.get(BASE + url, { failOnStatusCode: false });
    const len = Number(res.headers()['content-length'] || 0);
    if (res.status() !== 200 || !len) bad.push(`${url} → ${res.status()} len=${len}`);
  }
  console.log('file failures:', bad.length ? bad.join(' | ') : 'none');

  const files = await context.request.get(BASE + '/files/', { failOnStatusCode: false });
  console.log('/files/ →', files.status(), (await files.text()).includes('edexcel_physics_4ph1_practice_pack') ? 'lists projects' : 'NO PROJECT LISTING');

  /* internal links have valid hrefs */
  const hashLinks = await page.evaluate(() => [...document.querySelectorAll('a[href^="#"]')].map(a => a.getAttribute('href')));
  console.log('internal hash links:', hashLinks.length, 'unique', [...new Set(hashLinks)].slice(0, 20).join(' '));

  console.log('errors:', errors.length ? errors.join(' | ') : 'none');
  await browser.close();
  if (bad.length || errors.length) { console.error('LIBRARY SWEEP FAILED'); process.exit(1); }
  console.log('LIBRARY SWEEP OK');
})().catch(e => { console.error('LIBRARY SWEEP FAILED', e); process.exit(1); });
