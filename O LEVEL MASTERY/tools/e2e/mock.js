/*
 * Strict mock rebuild acceptance test.
 *
 * Covers the new mock contract:
 *  - bank parts expand into separate (a), (b), (c) questions
 *  - Previous / Next at the top and bottom, position counter, keyboard arrows
 *  - 3-second page-turn gate on an empty mock answer, skipped by an answer or flag
 *  - finish lands on #review/<sessionId>, not the summary
 *  - review shows every question, answer, scheme, time, page turns and revisions
 *  - summary is one click from review
 *
 * Run:
 *   NODE_PATH=/tmp/olm-test/node_modules node tools/e2e/mock.js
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

  const goto = async (route) => {
    await page.goto(BASE + '/' + route, { waitUntil: 'networkidle' });
    await page.waitForTimeout(250);
  };
  const position = async () => (await page.locator('.qnav.top .qnav-pos').innerText()).replace(/\s+/g, ' ').trim();
  const topNext = () => page.locator('.qnav.top [data-action="next-question"]');
  const topPrev = () => page.locator('.qnav.top [data-action="prev-question"]');
  const sessionInfo = () => page.evaluate(() => {
    const st = window.__OLM.state;
    const session = st.sessions.find(s => s.id === st.activeSessionId);
    const data = window.__OLM.data();
    const byKey = new Map(data.questions.map(q => [q.key, q]));
    const units = [];
    for (const key of session.questionKeys) {
      const q = byKey.get(key);
      if (!q) continue;
      if (Array.isArray(q.parts) && q.parts.length > 1) {
        q.parts.forEach((part, i) => units.push({
          key: key + '#' + (i + 1),
          parentKey: key,
          label: part.label,
          marks: Number(part.marks) || 0,
        }));
      } else {
        units.push({ key, parentKey: key, label: '', marks: Number(q.marks) || 0 });
      }
    }
    return {
      id: session.id,
      title: session.title,
      mode: session.mode,
      units,
      marks: units.reduce((sum, u) => sum + u.marks, 0),
    };
  });

  await goto('#home');
  await page.evaluate(() => {
    localStorage.removeItem('olm.v1.state');
    window.__OLM.state.sessions = [];
    window.__OLM.state.attempts = [];
    window.__OLM.state.activeSessionId = null;
  });
  await page.reload({ waitUntil: 'networkidle' });

  /* ---------- start a full mock ---------- */
  await goto('#mocks');
  await page.click('[data-action="start-full-mock"][data-paper="mock1p"]');
  await page.waitForSelector('#qcard', { timeout: 15000 });
  const info = await sessionInfo();
  const palette = await page.locator('.palette-btn').count();
  const meta = (await page.locator('.session-meta').innerText()).replace(/\s+/g, ' ');
  ok('full mock starts', info.mode === 'mock' && info.units.length > 0, `${info.units.length} units`);
  ok('palette equals expanded question count', palette === info.units.length, `palette=${palette} expanded=${info.units.length}`);
  ok('meta shows part count and paper marks', meta.includes(`${info.units.length} parts`) && meta.includes(`${info.marks} marks`), meta.slice(0, 120));
  ok('top and bottom navigation are visible', await page.locator('.qnav.top').isVisible() && await page.locator('.qnav.bottom').isVisible());
  ok('position starts at 1', (await position()).startsWith('1'), await position());
  ok('previous is disabled on the first question', await topPrev().isDisabled());

  /* ---------- 3-second gate ---------- */
  const gateStart = Date.now();
  await topNext().click();
  await page.waitForSelector('.gate-note', { timeout: 2000 });
  const gateText = (await page.locator('.gate-note').innerText()).replace(/\s+/g, ' ');
  ok('empty answer raises the page-turn gate', /locked/i.test(gateText), gateText);
  ok('next is disabled during the gate', await topNext().isDisabled());
  ok('still on question 1 during the gate', (await position()).startsWith('1'), await position());
  await page.waitForFunction(() => !document.querySelector('.gate-note'), null, { timeout: 5000 });
  const gateMs = Date.now() - gateStart;
  ok('gate lasts about three seconds', gateMs >= 2800 && gateMs < 5200, `${gateMs} ms`);
  ok('next unlocks after the gate', !(await topNext().isDisabled()));
  await topNext().click();
  await page.waitForTimeout(300);
  ok('next moves to question 2 after the gate', (await position()).startsWith('2'), await position());

  /* ---------- a flagged question skips the gate ---------- */
  await page.locator('.answer-tools [data-action="flag-question"]').click();
  await page.waitForTimeout(150);
  await topNext().click();
  await page.waitForTimeout(350);
  ok('a flagged question skips the gate', (await page.locator('.gate-note').count()) === 0 && (await position()).startsWith('3'), await position());
  await topPrev().click();
  await page.waitForTimeout(350);
  ok('previous returns to question 2', (await position()).startsWith('2'), await position());

  /* ---------- typed answer skips the gate ---------- */
  await page.fill('#answer-input', 'A written answer for the gate test.');
  await topNext().click();
  await page.waitForTimeout(350);
  const gatedAfterAnswer = await page.locator('.gate-note').count();
  ok('a written answer skips the gate', gatedAfterAnswer === 0 && (await position()).startsWith('3'), `note=${gatedAfterAnswer} pos=${await position()}`);

  /* ---------- keyboard arrows ---------- */
  await page.fill('#answer-input', 'Keyboard navigation answer.');
  await page.locator('#answer-input').blur();
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(350);
  ok('ArrowRight moves forward', (await position()).startsWith('4'), await position());
  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(350);
  ok('ArrowLeft moves back', (await position()).startsWith('3'), await position());

  /* ---------- revision telemetry ---------- */
  await page.fill('#answer-input', 'Keyboard navigation answer, revised.');
  await topNext().click();
  await page.waitForTimeout(300);

  /* ---------- a part question renders its label ---------- */
  const partIndex = info.units.findIndex(u => u.label);
  if (partIndex >= 0) {
    await page.locator('.palette-btn').nth(partIndex).click();
    await page.waitForTimeout(400);
    const label = (await page.locator('.qpart-label').first().innerText()).trim();
    ok('part question shows its (a)/(b)/(c) label', /^\([a-h]\)$/.test(label), `${info.units[partIndex].parentKey} ${label}`);
    ok('part question shows its own mark tariff', (await page.locator('.qhead .qmarks').innerText()).includes(String(info.units[partIndex].marks)), await page.locator('.qhead .qmarks').innerText());
  } else {
    ok('part question exists in the mock', false, 'no part questions found');
  }

  /* ---------- strict answer lock after scheme reveal ---------- */
  await page.locator('[data-action="show-scheme"]').click();
  await page.waitForSelector('#scheme');
  ok('scheme reveals on demand', await page.locator('#scheme .ms-body').isVisible());
  ok('answer locks once the scheme is seen', await page.locator('#answer-input').getAttribute('readonly') !== null);
  const mockGlossary = await page.evaluate(() => {
    const tip = document.getElementById('term-tip');
    return {
      terms: document.querySelectorAll('.term').length,
      tipHidden: Boolean(tip && tip.hidden),
    };
  });
  ok('no glossary terms decorate the active mock question or revealed scheme', mockGlossary.terms === 0 && mockGlossary.tipHidden, JSON.stringify(mockGlossary));

  /* ---------- finish from the last question ---------- */
  await page.locator('.palette-btn').last().click();
  await page.waitForTimeout(400);
  const lastLabel = (await topNext().innerText()).replace(/\s+/g, ' ').trim();
  ok('next becomes Finish on the last question', /finish/i.test(lastLabel), lastLabel);
  await topNext().click();
  await page.waitForSelector('.modal', { timeout: 5000 });
  ok('finish opens the hand-in dialog', /Close the paper/i.test(await page.locator('.modal').innerText()));
  await page.click('[data-action="confirm-finish"]');
  await page.waitForFunction(() => location.hash.startsWith('#review/'), null, { timeout: 15000 });
  await page.waitForSelector('.review-item', { timeout: 15000 });
  const reviewHash = await page.evaluate(() => location.hash);
  const reviewCount = await page.locator('.review-item').count();
  ok('finish lands on review, not summary', reviewHash.startsWith('#review/'), reviewHash);
  ok('review lists every expanded question', reviewCount === info.units.length, `${reviewCount}/${info.units.length}`);
  ok('review shows the four session stats', (await page.locator('.review-stat').count()) === 4);
  ok('review has a navigator for every question', (await page.locator('.review-nav-btn').count()) === reviewCount);
  ok('review has a scheme for every question', (await page.locator('.review-scheme').count()) === reviewCount);

  /* ---------- redesigned review layout ---------- */
  const layout = await page.evaluate(() => {
    const summary = document.querySelector('#review-summary');
    const report = document.querySelector('#mock-report');
    const reportHead = report ? report.querySelector('.report-head .card-title') : null;
    const reportError = report ? report.querySelector('.report-error') : null;
    const list = document.querySelector('.review-list');
    const bigSvgs = Array.from(document.querySelectorAll('#review-summary svg, #mock-report svg, .review-item svg'))
      .filter(svg => { const r = svg.getBoundingClientRect(); return r.width > 24 || r.height > 24; });
    return {
      summary: Boolean(summary),
      summaryFirst: Boolean(summary && report && list && summary.compareDocumentPosition(report) & Node.DOCUMENT_POSITION_FOLLOWING && report.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING),
      summaryScore: summary ? (summary.querySelector('.rs-score-line')?.textContent || '').replace(/\s+/g, ' ').trim() : '',
      topicRows: summary ? summary.querySelectorAll('.topic-row').length : 0,
      legend: document.querySelectorAll('.review-nav .legend-dot').length,
      bands: new Set(Array.from(document.querySelectorAll('.review-nav-btn')).map(b => b.className.match(/\b(full|partial|zero|answered|unanswered)\b/)?.[1]).filter(Boolean)).size,
      sparkSymbol: Boolean(document.getElementById('i-spark')),
      bigSvgs: bigSvgs.length,
      report: Boolean(report),
      reportHead: Boolean(reportHead && (reportHead.textContent || '').trim()),
      reportInsideClosedDetails: Boolean(report && report.closest('details:not([open])')),
      reportError: Boolean(reportError),
      reportDiagnosisBlocks: report ? report.querySelectorAll('.report-diagnosis-block').length : 0,
    };
  });
  ok('review leads with a result summary and topic rows', layout.summary && layout.summaryFirst && layout.topicRows >= 1 && /\/\s*110/.test(layout.summaryScore), JSON.stringify(layout));
  ok('review navigator is colour-banded with a legend', layout.legend === 6 && layout.bands >= 2, JSON.stringify(layout));
  ok('examiner report renders in view, not hidden in a collapsed wrapper', layout.report && layout.reportHead && !layout.reportInsideClosedDetails, JSON.stringify(layout));
  ok('review has no spark symbol or oversized icon', !layout.sparkSymbol && layout.bigSvgs === 0, JSON.stringify(layout));

  const reviewTerms = await page.locator('.review-item .qbody .term').count();
  ok('review question bodies decorate glossary terms', reviewTerms > 0, `${reviewTerms} terms`);
  const firstMeta = (await page.locator('.review-item .review-meta').first().innerText()).replace(/\s+/g, ' ');
  ok('review records time, page turns and revisions', /on this question/i.test(firstMeta) && /page turn/i.test(firstMeta) && /revision/i.test(firstMeta), firstMeta);
  const telemetry = await page.evaluate(() => {
    const st = window.__OLM.state;
    const attempts = st.attempts.filter(a => a.sessionId === st.sessions[0].id);
    return {
      pageTurns: attempts.reduce((n, a) => n + (a.pageTurns || 0), 0),
      revisions: attempts.reduce((n, a) => n + (a.revisions || 0), 0),
      timeSec: attempts.reduce((n, a) => n + (a.timeSec || 0), 0),
    };
  });
  ok('page-turn telemetry is recorded', telemetry.pageTurns >= 2, JSON.stringify(telemetry));
  ok('revision telemetry is recorded', telemetry.revisions >= 1, JSON.stringify(telemetry));
  ok('question time is recorded', telemetry.timeSec >= 1, `${telemetry.timeSec}s`);

  const answers = await page.locator('.review-answer').allInnerTexts();
  ok('review shows the typed answer', answers.some(text => /gate test/i.test(text)), answers.find(text => /gate test/i.test(text)) || 'not found');
  const reviewText = (await page.locator('.review-list').innerText()).replace(/\s+/g, ' ');
  ok('review shows mark schemes', /Mark scheme|Credited points/i.test(reviewText));

  /* ---------- review navigator jumps ---------- */
  await page.locator('.review-nav-btn').nth(Math.min(3, reviewCount - 1)).click();
  await page.waitForTimeout(500);
  ok('review navigator jumps without leaving the route', (await page.evaluate(() => location.hash)).startsWith('#review/'));

  /* ---------- summary is one click from review ---------- */
  await page.locator('[data-action="open-summary"]').first().click();
  await page.waitForSelector('.summary-hero', { timeout: 15000 });
  ok('summary opens from review', (await page.locator('.summary-hero h1').innerText()).length > 0);
  ok('summary links back to review', (await page.locator(`a[href="${reviewHash}"]`).count()) >= 1, reviewHash);
  const summaryDen = (await page.locator('.summary-hero .score-big .den').innerText()).replace(/\s+/g, ' ').trim();
  ok('summary keeps the paper mark total', summaryDen.includes(String(info.marks)), summaryDen);

  /* ---------- no runtime errors ---------- */
  const relevant = errors.filter(e => !/favicon|fonts\.googleapis|ERR_ABORTED/i.test(e));
  ok('no console or page errors', relevant.length === 0, relevant.slice(0, 3).join(' | '));

  const passed = checks.filter(c => c.cond).length;
  console.log(`\n${passed}/${checks.length} checks passed`);
  await browser.close();
  process.exit(passed === checks.length ? 0 : 1);
})().catch(err => {
  console.error('FATAL', err);
  process.exit(1);
});
