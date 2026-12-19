/*
 * AI-generated paper: offline structural test + live smoke test (Playwright, headless Chromium).
 *
 * The server returns { stem, table, parts[] } and the client expands each part
 * into its own question. The offline test drives the whole UI against a faked
 * /api/ai-status and /api/generate-questions so it always runs, even when the
 * live model is rate-limited. The live test builds a real 3-question Biology
 * paper; a rate limit marks the live assertions SKIP rather than FAIL.
 *
 *   NODE_PATH=/tmp/olm-test/node_modules OLM_BASE=http://127.0.0.1:8767 \
 *     node tools/e2e/ai-generate.js
 */
const { chromium } = require('playwright-core');

const EXE = process.env.OLM_CHROMIUM || '/home/tawhid/.cache/ms-playwright/chromium-1254/chrome-linux64/chrome';
const BASE = process.env.OLM_BASE || 'http://127.0.0.1:8767';

const checks = [];
function ok(name, cond, detail = '') {
  checks.push({ kind: cond ? 'PASS' : 'FAIL', name, detail });
  console.log((cond ? 'PASS' : 'FAIL'), '·', name, detail ? '· ' + detail : '');
  return cond;
}
function skip(name, detail = '') {
  checks.push({ kind: 'SKIP', name, detail });
  console.log('SKIP', '·', name, detail ? '· ' + detail : '');
}

const FAKE_AI = {
  ok: true,
  count: 2,
  model: 'Offline fake model',
  variant: 'offline',
  note: 'Fake reply for the structural test.',
  questions: [
    {
      id: 'AI-01',
      topic: 'Structures & functions',
      difficulty: 'Standard · Rank 2–3',
      marks: 4,
      stem: 'Table 1 shows how the time taken for a sample to change mass varies with temperature.',
      table: {
        caption: 'Table 1',
        headers: ['Temperature / °C', 'Time / s'],
        rows: [['10', '600'], ['20', '300']],
      },
      parts: [
        { label: '(a)', prompt: 'State the trend shown in Table 1.', marks: 2, markScheme: ['As temperature rises, the time taken falls', 'The two quantities are inversely related'], answer: 'As temperature rises, the time taken falls.' },
        { label: '(b)', prompt: 'Calculate the rate at 20 °C.', marks: 2, markScheme: ['Uses rate = 1 / time', 'Answer 3.3 × 10⁻³ s⁻¹ with the unit'], answer: '1 / 300 = 3.3 × 10⁻³ s⁻¹.' },
      ],
    },
    {
      id: 'AI-02',
      topic: 'Exchange & transport',
      difficulty: 'Standard · Rank 2–3',
      marks: 4,
      stem: 'A student compares water loss from two surfaces of different area.',
      table: null,
      parts: [
        { label: '(a)', prompt: 'State one control variable.', marks: 1, markScheme: ['Same temperature'], answer: 'Keep the temperature the same.' },
        { label: '(b)', prompt: 'Explain why one surface loses water faster.', marks: 2, markScheme: ['Larger surface area to volume ratio', 'Faster diffusion'], answer: 'The larger surface area lets water diffuse out faster.' },
        { label: '(c)', prompt: 'Suggest one improvement to the method.', marks: 1, markScheme: ['Repeat and calculate a mean'], answer: 'Repeat each measurement and take a mean.' },
      ],
    },
  ],
};

const readSession = (p) => p.evaluate(() => {
  const st = window.__OLM.state;
  const s = st.sessions.find(x => x.id === st.activeSessionId);
  if (!s) return null;
  const d = window.__OLM.data();
  const bank = new Map(d.questions.map(q => [q.key, q]));
  const ai = new Map((s.aiQuestions || []).map(q => [q.key, q]));
  const lookup = key => bank.get(key) || ai.get(key) || null;
  const expanded = [];
  for (const key of s.questionKeys || []) {
    const q = lookup(key);
    if (!q) continue;
    if (Array.isArray(q.parts) && q.parts.length >= 2) {
      q.parts.forEach((part, i) => expanded.push({
        key: `${q.key}#${i + 1}`,
        parentKey: q.key,
        label: String(part.label || ''),
      }));
    } else {
      expanded.push({ key: q.key, parentKey: q.key, label: String(q.partLabel || '') });
    }
  }
  return {
    questionKeys: s.questionKeys || [],
    aiQuestionCount: (s.aiQuestions || []).length,
    expanded,
    expandedCount: expanded.length,
    parentCount: new Set(expanded.map(item => item.parentKey)).size,
    meta: (document.querySelector('.session-meta')?.innerText || '').replace(/\s+/g, ' '),
  };
});

const partCountOfReply = (questions) => questions.reduce(
  (sum, q) => sum + (Array.isArray(q.parts) && q.parts.length ? q.parts.length : 1),
  0,
);

(async () => {
  const browser = await chromium.launch({ executablePath: EXE, headless: true, args: ['--no-sandbox'] });

  /* ---------- offline structural test with a faked AI reply ---------- */
  const fakeContext = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const fake = await fakeContext.newPage();
  const fakeErrors = [];
  fake.on('console', m => { if (m.type() === 'error') fakeErrors.push('console: ' + m.text()); });
  fake.on('pageerror', e => fakeErrors.push('pageerror: ' + e.message));
  await fake.route('**/api/ai-status', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({
      ok: true,
      ai: {
        configured: true, service: 'Offline fake', model: FAKE_AI.model, modelID: 'fake/offline', providerID: 'fake',
        variant: FAKE_AI.variant, rateLimited: false, retryAfterMs: 0, retryAt: '', message: '', usage: {},
      },
    }),
  }));
  await fake.route('**/api/generate-questions', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify(FAKE_AI),
  }));

  await fake.goto(BASE + '/#mocks', { waitUntil: 'networkidle' });
  await fake.waitForSelector('[data-action="start-custom-mock"]');
  await fake.waitForFunction(() => document.querySelector('#ai-pill-text')?.textContent?.trim() === 'AI ready', null, { timeout: 15000 });
  await fake.click('[data-action="subject"][data-subject="biology"]');
  await fake.waitForTimeout(350);
  await fake.click('[data-action="mock-source"][data-source="ai"]');
  await fake.locator('#mock-count').selectOption('3');
  await fake.waitForFunction(() => !document.querySelector('#mock-start')?.disabled, null, { timeout: 15000 });
  await fake.click('#mock-start');
  await fake.waitForSelector('#qcard, #mock-setup .ai-error', { timeout: 30000 });
  ok('offline fake AI paper builds', (await fake.locator('#mock-setup .ai-error').count()) === 0 && (await fake.locator('#qcard').count()) === 1, (await fake.locator('#mock-setup .ai-error').count()) ? (await fake.locator('#mock-setup .ai-error').innerText()).replace(/\s+/g, ' ').slice(0, 180) : 'session open');

  if (await fake.locator('#qcard').count()) {
    const fakeExpectedParts = partCountOfReply(FAKE_AI.questions);
    const info = await readSession(fake);
    const palette = await fake.locator('.palette-btn').count();
    ok('offline fake palette equals client-expanded count', Boolean(info) && palette === info.expandedCount && info.expandedCount === fakeExpectedParts && info.aiQuestionCount === fakeExpectedParts, info ? `palette=${palette} expanded=${info.expandedCount} expected=${fakeExpectedParts} aiQuestions=${info.aiQuestionCount}` : 'no active session');

    const firstLabel = (await fake.locator('#qcard .qhead .qpart-label').innerText().catch(() => '')).trim();
    const firstLabelVisible = await fake.locator('#qcard .qhead .qpart-label').isVisible().catch(() => false);
    ok('offline fake part label (a) visible', firstLabel === '(a)' && firstLabelVisible, firstLabel || 'missing');
    const navPart = (await fake.locator('#qcard .qnav .qpart').first().innerText().catch(() => '')).trim();
    ok('offline fake nav shows parent+part chip', /AI-01\s*\(a\)/.test(navPart), navPart || 'missing');
    await fake.locator('.palette-btn').nth(1).click();
    await fake.waitForTimeout(250);
    const secondLabel = (await fake.locator('#qcard .qhead .qpart-label').innerText().catch(() => '')).trim();
    ok('offline fake second part label (b) visible', secondLabel === '(b)', secondLabel || 'missing');

    await fake.locator('.palette-btn').first().click();
    await fake.waitForTimeout(250);
    const tableInfo = await fake.evaluate(() => {
      const table = document.querySelector('#qcard .qtable');
      if (!table) return null;
      const headers = [...table.querySelectorAll('thead th')].map(th => th.textContent.trim());
      const rows = [...table.querySelectorAll('tbody tr')].map(tr => [...tr.querySelectorAll('td')].map(td => td.textContent.trim()));
      const caption = (table.closest('figure')?.querySelector('figcaption')?.textContent || '').trim();
      return { headers, rows, caption, visible: table.getBoundingClientRect().width > 0 };
    });
    ok('offline fake question with table renders .qtable', Boolean(tableInfo && tableInfo.visible && tableInfo.headers.length === 2 && tableInfo.rows.length === 2), tableInfo ? `${tableInfo.caption} ${JSON.stringify(tableInfo.headers)} rows=${tableInfo.rows.length}` : 'no .qtable');
    ok('offline fake table has the fake cells', Boolean(tableInfo && tableInfo.headers[0] === 'Temperature / °C' && tableInfo.headers[1] === 'Time / s' && tableInfo.rows[0][0] === '10' && tableInfo.rows[0][1] === '600' && tableInfo.rows[1][0] === '20' && tableInfo.rows[1][1] === '300'), JSON.stringify(tableInfo && tableInfo.rows));

    // AI-02 starts at palette index 2 and its table is null.
    await fake.locator('.palette-btn').nth(2).click();
    await fake.waitForTimeout(250);
    const secondHead = (await fake.locator('#qcard .qhead').innerText()).replace(/\s+/g, ' ');
    ok('offline fake second group starts at its own part (a)', /AI-02/.test(secondHead) && /\(a\)/.test(secondHead) && (await fake.locator('#qcard .qtable').count()) === 0, secondHead.slice(0, 70));
    ok('offline fake paper labelled unverified', /AI-generated · unverified/i.test(info.meta), info.meta);

    await fake.click('.session-aside [data-action="discard-session"]');
    await fake.waitForSelector('.modal');
    await fake.click('[data-action="confirm-discard"]');
    await fake.waitForTimeout(300);
  }
  ok('offline fake: no console/page errors', fakeErrors.length === 0, fakeErrors.slice(0, 3).join(' | '));
  await fakeContext.close();

  /* ---------- live AI smoke test (rate limit = SKIP) ---------- */
  const liveContext = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const live = await liveContext.newPage();
  const liveErrors = [];
  live.on('console', m => { if (m.type() === 'error') liveErrors.push('console: ' + m.text()); });
  live.on('pageerror', e => liveErrors.push('pageerror: ' + e.message));

  await live.goto(BASE + '/#mocks', { waitUntil: 'networkidle' });
  await live.waitForSelector('[data-action="start-custom-mock"]');
  const status = await live.evaluate(async () => {
    try {
      const res = await fetch('/api/ai-status', { cache: 'no-store' });
      return await res.json();
    } catch (err) {
      return null;
    }
  });
  const ai = status && status.ai;
  if (!ai || !ai.configured) {
    skip('live AI paper', ai ? 'AI bridge not configured on the server' : 'AI status unavailable');
  } else {
    const ready = await live.waitForFunction(() => document.querySelector('#ai-pill-text')?.textContent?.trim() === 'AI ready', null, { timeout: 15000 }).then(() => true).catch(() => false);
    if (!ready) {
      const pill = (await live.locator('#ai-pill-text').innerText().catch(() => '')).trim();
      skip('live AI paper', `live AI not ready: ${pill || 'unknown'}`);
    } else {
      await live.click('[data-action="subject"][data-subject="biology"]');
      await live.waitForTimeout(350);
      await live.click('[data-action="mock-source"][data-source="ai"]');
      await live.locator('#mock-count').selectOption('3');
      await live.waitForFunction(() => !document.querySelector('#mock-start')?.disabled, null, { timeout: 15000 });
      console.log('live AI: requesting a 3-question Biology paper…');
      const responsePromise = live.waitForResponse(res => res.url().includes('/api/generate-questions') && res.request().method() === 'POST', { timeout: 210000 }).catch(() => null);
      await live.click('#mock-start');
      const response = await responsePromise;
      const body = response ? await response.json().catch(() => null) : null;
      await live.waitForSelector('#qcard, #mock-setup .ai-error', { timeout: 30000 }).catch(() => {});
      const errLoc = live.locator('#mock-setup .ai-error');
      if (await errLoc.count()) {
        const errText = (await errLoc.innerText()).replace(/\s+/g, ' ').slice(0, 300);
        const code = body && body.error && body.error.code;
        if (code === 'rate_limit' || code === 'busy' || /rate[- ]?limit|usage limit|paused|busy|reset in/i.test(errText)) {
          skip('live AI generation', `${code || 'rate_limit'}: ${errText}`);
        } else {
          ok('live AI generation', false, `${code || 'error'}: ${errText}`);
        }
      } else if (!body || body.ok !== true || !Array.isArray(body.questions) || !body.questions.length) {
        const code = body && body.error && body.error.code;
        const message = String((body && body.error && body.error.message) || 'no parseable questions returned').replace(/\s+/g, ' ');
        if (code === 'rate_limit' || code === 'busy' || /rate[- ]?limit|usage limit|paused|busy|reset in/i.test(message)) {
          skip('live AI generation', `${code || 'rate_limit'}: ${message.slice(0, 300)}`);
        } else {
          ok('live AI generation', false, `${code || 'error'}: ${message.slice(0, 300)}`);
        }
      } else {
        const liveExpectedParts = partCountOfReply(body.questions);
        const info = await readSession(live);
        const palette = await live.locator('.palette-btn').count();
        ok('live AI paper builds', Boolean(info), info ? `kicker + ${info.expandedCount} parts` : 'no active session');
        if (info) {
          ok('live AI palette equals client-expanded count', palette === info.expandedCount && info.expandedCount === liveExpectedParts && info.aiQuestionCount === liveExpectedParts, `palette=${palette} expanded=${info.expandedCount} expected=${liveExpectedParts} aiQuestions=${info.aiQuestionCount}`);
          console.log('live meta:', info.meta);
          console.log('live q1 marks:', (await live.locator('.qmarks').first().innerText()).replace(/\s+/g, ' '));
          const firstLabel = (await live.locator('#qcard .qhead .qpart-label').innerText().catch(() => '')).trim();
          const firstLabelVisible = await live.locator('#qcard .qhead .qpart-label').isVisible().catch(() => false);
          ok('live AI part label visible', /^\([a-d]\)$/.test(firstLabel) && firstLabelVisible, firstLabel || 'missing');
          ok('live AI source chip is unverified', /AI-generated · unverified/i.test(info.meta), info.meta);

          const tableGroup = body.questions.findIndex(q => q.table && Array.isArray(q.table.headers) && q.table.headers.length >= 2 && Array.isArray(q.table.rows) && q.table.rows.length >= 1);
          if (tableGroup >= 0) {
            const tableIndex = partCountOfReply(body.questions.slice(0, tableGroup));
            const table = body.questions[tableGroup].table;
            await live.locator('.palette-btn').nth(tableIndex).click();
            await live.waitForTimeout(300);
            const renderedTable = await live.evaluate(() => {
              const el = document.querySelector('#qcard .qtable');
              if (!el) return null;
              return {
                headers: el.querySelectorAll('thead th').length,
                rows: el.querySelectorAll('tbody tr').length,
                visible: el.getBoundingClientRect().width > 0,
              };
            });
            ok('live AI reply table renders as .qtable', Boolean(renderedTable && renderedTable.visible && renderedTable.headers === table.headers.length && renderedTable.rows === table.rows.length), renderedTable ? `headers=${renderedTable.headers} rows=${renderedTable.rows}` : 'no .qtable rendered');
          } else {
            skip('live AI reply table renders as .qtable', 'live reply contained no table');
          }
        }
        await live.click('.session-aside [data-action="discard-session"]');
        await live.waitForSelector('.modal');
        await live.click('[data-action="confirm-discard"]');
        await live.waitForTimeout(300);
      }
    }
  }
  ok('live AI: no console/page errors', liveErrors.length === 0, liveErrors.slice(0, 3).join(' | '));
  await liveContext.close();
  await browser.close();

  const passed = checks.filter(c => c.kind === 'PASS').length;
  const failed = checks.filter(c => c.kind === 'FAIL');
  const skipped = checks.filter(c => c.kind === 'SKIP').length;
  console.log(`CHECKS: ${passed} passed, ${failed.length} failed, ${skipped} skipped`);
  if (failed.length) {
    console.error('FAILED:', failed.map(f => f.name).join(', '));
    process.exit(1);
  }
  console.log('AI GENERATE OK');
})().catch(e => { console.error('AI GENERATE FAILED', e); process.exit(1); });
