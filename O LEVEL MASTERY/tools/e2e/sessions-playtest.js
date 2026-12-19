/*
 * Broad playtest: every session type, practice both subjects, all four full
 * mocks, custom mock options, guard, reload, calculator, figures, progress,
 * summary, review and print.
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
  const ERROR_LOGGER = (errors) => ({
    console: m => { if (m.type() === 'error') errors.push('console: ' + m.text()); },
    pageerror: e => errors.push('pageerror: ' + e.message),
    // Finishing a mock starts a background AI report. If the suite moves on
    // before that finishes, the browser aborts it. That is expected; the
    // suites do not assert on the post-mock report.
    requestfailed: r => {
      const reason = (r.failure() && r.failure().errorText) || '';
      if (/\/api\/(mock-report|mock-mark)$/.test(r.url()) && /ABORTED/i.test(reason)) return;
      errors.push('failed: ' + r.url() + (reason ? ' (' + reason + ')' : ''));
    },
  });

  for (const [event, handler] of Object.entries(ERROR_LOGGER(errors))) page.on(event, handler);

  const goto = async (route) => {
    await page.goto(BASE + '/' + route, { waitUntil: 'networkidle' });
    await page.waitForTimeout(250);
  };
  const setSubject = async (sid) => {
    const pressed = await page.locator(`.subject-switch [data-subject="${sid}"]`).getAttribute('aria-pressed');
    if (pressed !== 'true') {
      await page.click(`.subject-switch [data-subject="${sid}"]`);
      await page.waitForTimeout(250);
    }
  };
  const metaText = async () => (await page.locator('.session-meta').innerText()).replace(/\s+/g, ' ');

  /*
   * Replicate the client's part expansion from the live state: every bank
   * parent with `parts` becomes one question per part, AI questions are
   * already part-level. Used to compare palette/review counts with the app.
   */
  const sessionInfo = () => page.evaluate(() => {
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
          marks: Number(part.marks) || 0,
        }));
      } else {
        expanded.push({
          key: q.key,
          parentKey: q.key,
          label: String(q.partLabel || ''),
          marks: Number(q.marks) || 0,
        });
      }
    }
    const section = (d.subjects[s.subject]?.sections || []).find(sec => sec.id === s.sectionId) || null;
    return {
      sessionId: s.id,
      questionKeys: s.questionKeys || [],
      expanded,
      expandedCount: expanded.length,
      expandedMarks: expanded.reduce((sum, item) => sum + item.marks, 0),
      parentCount: new Set(expanded.map(item => item.parentKey)).size,
      section: section ? { id: section.id, count: section.count, marks: section.marks } : null,
      meta: (document.querySelector('.session-meta')?.innerText || '').replace(/\s+/g, ' '),
    };
  });
  const expectedMetaCount = (info) => info.expandedCount > info.parentCount
    ? `${info.parentCount} questions · ${info.expandedCount} parts`
    : `${info.expandedCount} questions`;

  // Finishing a session now lands on #review/<sessionId>, not the summary.
  const finish = async () => {
    await page.click('[data-action="finish-open"]');
    await page.waitForSelector('.modal');
    await page.click('[data-action="confirm-finish"]');
    await page.waitForFunction(() => location.hash.startsWith('#review/'), null, { timeout: 15000 });
    await page.waitForSelector('.review-item', { timeout: 15000 });
    const hash = await page.evaluate(() => location.hash);
    const reviewTitle = (await page.locator('.session-title h1').innerText()).replace(/\s+/g, ' ');
    const reviewItems = await page.locator('.review-item').count();
    return { hash, reviewTitle, reviewItems };
  };
  // The summary is still one click away from review.
  const openSummary = async () => {
    await page.locator('[data-action="open-summary"]').first().click();
    await page.waitForSelector('.summary-hero', { timeout: 15000 });
    const title = (await page.locator('.summary-hero h1').innerText()).replace(/\s+/g, ' ');
    const total = (await page.locator('.summary-hero .score-big .num').innerText()).trim();
    return { title, total };
  };

  /* ---------- diagnostic ---------- */
  await goto('#home');
  const hero = await page.locator('.hero h1').innerText();
  ok('home renders', /highest/.test(hero), hero.slice(0, 50));
  await page.locator('[data-action="start-next"]').first().click();
  await page.waitForSelector('#qcard');
  const diagInfo = await sessionInfo();
  const diagPalette = await page.locator('.palette-btn').count();
  const diagMeta = await metaText();
  ok('diagnostic starts', /DIAGNOSTIC/.test(await page.locator('.session-title .kicker').innerText()), diagMeta);
  ok('diagnostic palette equals expanded parts', diagPalette === diagInfo.expandedCount && diagPalette === diagInfo.expanded.length, `palette=${diagPalette} expanded=${diagInfo.expandedCount} parents=${diagInfo.parentCount}`);
  ok('diagnostic meta shows parts and marks', diagInfo.meta.includes(expectedMetaCount(diagInfo)) && diagInfo.meta.includes(`${diagInfo.expandedMarks} marks`) && infoSectionMatches(diagInfo), diagMeta);
  const diag = await finish();
  ok('diagnostic lands on review', /^#review\//.test(diag.hash) && diag.reviewItems === diagInfo.expandedCount, `${diag.hash} items=${diag.reviewItems}`);
  const diagSummary = await openSummary();
  ok('diagnostic summary', /Diagnostic/.test(diagSummary.title), diagSummary.title);

  function infoSectionMatches(info) {
    return Boolean(info.section && info.parentCount === info.section.count && info.expandedMarks === info.section.marks);
  }

  /* ---------- all four full mocks ---------- */
  const papers = [
    { subject: 'physics', id: 'mock1p', code: '1P', count: 12, marks: 110, minutes: 120 },
    { subject: 'physics', id: 'mock2p', code: '2P', count: 8, marks: 70, minutes: 75 },
    { subject: 'biology', id: 'mock1b', code: '1B', count: 12, marks: 110, minutes: 120 },
    { subject: 'biology', id: 'mock2b', code: '2B', count: 8, marks: 70, minutes: 75 },
  ];
  for (const paper of papers) {
    await goto('#mocks');
    await setSubject(paper.subject);
    const button = page.locator(`[data-action="start-full-mock"][data-paper="${paper.id}"]`);
    ok(`${paper.code} card exists`, (await button.count()) === 1);
    const cardText = (await button.locator('xpath=ancestor::article').innerText()).replace(/\s+/g, ' ');
    ok(`${paper.code} card figures`, cardText.includes(String(paper.count)) && cardText.includes(String(paper.marks)) && cardText.includes(String(paper.minutes)), cardText.slice(0, 100));
    await button.click();
    await page.waitForSelector('#qcard', { timeout: 15000 });
    const total = Number(await page.locator('#timer-box').getAttribute('data-total'));
    const info = await sessionInfo();
    const palette = await page.locator('.palette-btn').count();
    const meta = await metaText();
    ok(`${paper.code} launches`, /FULL MOCK/.test(await page.locator('.session-title .kicker').innerText()), meta);
    ok(`${paper.code} parent/card totals`, info.parentCount === paper.count && info.questionKeys.length === paper.count && info.expandedMarks === paper.marks, `parents=${info.parentCount} keys=${info.questionKeys.length} marks=${info.expandedMarks}`);
    ok(`${paper.code} palette equals expanded parts`, palette === info.expandedCount && palette === info.expanded.length, `palette=${palette} expanded=${info.expandedCount} parents=${info.parentCount}`);
    ok(`${paper.code} meta parts/marks/timer`, meta.includes(expectedMetaCount(info)) && meta.includes(`${paper.marks} marks`) && info.expandedMarks === paper.marks && total === paper.minutes * 60, `palette=${palette} total=${total} meta=${meta}`);

    // figures: navigate to the expanded palette index of a part whose parent hasFigure
    const figIndex = await page.evaluate(() => {
      const st = window.__OLM.state;
      const s = st.sessions.find(x => x.id === st.activeSessionId);
      const d = window.__OLM.data();
      const bank = new Map(d.questions.map(q => [q.key, q]));
      let idx = 0;
      for (const key of s.questionKeys || []) {
        const q = bank.get(key);
        if (!q) continue;
        const count = Array.isArray(q.parts) && q.parts.length >= 2 ? q.parts.length : 1;
        if (q.hasFigure) return idx;
        idx += count;
      }
      return -1;
    });
    if (figIndex >= 0) {
      await page.locator('.palette-btn').nth(figIndex).click();
      await page.waitForFunction(() => {
        const img = document.querySelector('#qcard .q-figure img');
        return Boolean(img && img.complete && img.naturalWidth > 0);
      }, null, { timeout: 8000 }).catch(() => {});
      const fig = await page.evaluate(() => {
        const img = document.querySelector('#qcard .q-figure img');
        return img ? { nw: img.naturalWidth, src: img.getAttribute('src') } : null;
      });
      ok(`${paper.code} figure renders`, Boolean(fig && fig.nw > 0), `index=${figIndex} ${fig ? fig.src : 'no figure'}`);
    } else if (paper.subject === 'physics') {
      ok(`${paper.code} figure present`, false, 'no figure question found');
    } else {
      console.log('SKIP', '·', paper.code, 'figure · biology figures live in the Visual section');
    }

    // answer and self-mark the first question on 1P
    if (paper.id === 'mock1p') {
      await page.locator('.palette-btn').first().click();
      await page.waitForTimeout(250);
      const typed = 'The acceleration is zero between 10 s and 15 s. Acceleration = (8 - 0) / 10 = 0.8 m/s². Distance = area under the graph = 40 m.';
      await page.locator('#answer-input').fill(typed);
      await page.locator('.answer-tools [data-action="show-scheme"]').click();
      await page.waitForSelector('#scheme');
      ok('scheme opens', await page.locator('#scheme').isVisible());
      ok('no glossary terms in mock', (await page.locator('#scheme .term').count()) === 0);
      await page.locator('#scheme .score-btn[data-action="score-pick"][data-score="1"]').first().click();
      await page.locator('#scheme [data-action="save-mark"]').first().click();
      await page.waitForTimeout(350);
      ok('self-mark keeps textarea', (await page.locator('#answer-input').inputValue()) === typed);
      ok('recorded chip updates', /recorded/.test(await page.locator('#recorded-chip').innerText()));
    }

    const result = await finish();
    ok(`${paper.code} lands on review`, /^#review\//.test(result.hash) && result.reviewItems === info.expandedCount, `${result.hash} items=${result.reviewItems}`);
    const summary = await openSummary();
    ok(`${paper.code} summary`, summary.title.length > 0, summary.title.slice(0, 70));
  }

  /* ---------- practice: physics and biology ---------- */
  for (const subject of ['physics', 'biology']) {
    await goto('#practice');
    await setSubject(subject);
    await page.click('[data-action="practice-count"][data-count="5"]');
    await page.waitForTimeout(300);
    const preview = (await page.locator('#practice-preview').innerText()).replace(/\s+/g, ' ');
    ok(`${subject} practice preview`, /questions/i.test(preview) && /available/i.test(preview), preview.slice(0, 90));
    const previewParents = Number((await page.locator('#practice-preview .stat-value').first().innerText()).trim());
    const previewMarks = Number(await page.locator('#practice-preview').getAttribute('data-marks'));
    await page.locator('[data-action="start-practice"]').last().click();
    await page.waitForSelector('#qcard', { timeout: 15000 });
    const info = await sessionInfo();
    const palette = await page.locator('.palette-btn').count();
    const meta = await metaText();
    ok(`${subject} practice starts`, /PRACTICE/.test((await page.locator('.session-title .kicker').innerText()).toUpperCase()), meta);
    ok(`${subject} practice selected parent count`, previewParents === 5 && info.parentCount === previewParents && info.questionKeys.length === previewParents, `selected=${previewParents} parents=${info.parentCount} keys=${info.questionKeys.length}`);
    ok(`${subject} practice parts belong to selected parents`, palette === info.expandedCount && info.expanded.every(part => info.questionKeys.includes(part.parentKey)), `expanded=${info.expandedCount} palette=${palette} parents=${info.parentCount}`);
    ok(`${subject} practice meta parts and marks`, meta.includes(expectedMetaCount(info)) && info.expandedMarks === previewMarks && meta.includes(`${previewMarks} marks`), `previewMarks=${previewMarks} expandedMarks=${info.expandedMarks} meta=${meta}`);
    await page.locator('#answer-input').fill(`Practice answer for ${subject}: osmosis and forces are different topics.`);
    const result = await finish();
    ok(`${subject} practice lands on review`, /^#review\//.test(result.hash) && result.reviewItems === info.expandedCount, `${result.hash} items=${result.reviewItems}`);
    const summary = await openSummary();
    ok(`${subject} practice summary`, summary.title.length > 0, summary.title.slice(0, 70));
  }

  // Biology visual section is where the six biology figures live.
  await goto('#practice');
  await setSubject('biology');
  await page.locator('#practice-section').selectOption('visual');
  await page.click('[data-action="practice-count"][data-count="5"]');
  await page.waitForTimeout(350);
  const visualParents = Number((await page.locator('#practice-preview .stat-value').first().innerText()).trim());
  await page.locator('[data-action="start-practice"]').last().click();
  await page.waitForSelector('#qcard', { timeout: 15000 });
  const visualInfo = await sessionInfo();
  const visualPalette = await page.locator('.palette-btn').count();
  await page.waitForFunction(() => {
    const img = document.querySelector('#qcard .q-figure img');
    return Boolean(img && img.complete && img.naturalWidth > 0);
  }, null, { timeout: 10000 }).catch(() => {});
  const bioFig = await page.evaluate(() => {
    const img = document.querySelector('#qcard .q-figure img');
    return img ? { nw: img.naturalWidth, src: img.getAttribute('src') } : null;
  });
  ok('biology visual figure renders', Boolean(bioFig && bioFig.nw > 0), bioFig ? bioFig.src : 'no figure');
  ok('biology visual practice expands selected parents', visualParents === 5 && visualInfo.parentCount === visualParents && visualInfo.questionKeys.length === visualParents && visualPalette === visualInfo.expandedCount && visualInfo.expanded.every(part => visualInfo.questionKeys.includes(part.parentKey)), `selected=${visualParents} parents=${visualInfo.parentCount} palette=${visualPalette} expanded=${visualInfo.expandedCount}`);
  await finish();

  /* ---------- custom mock: topics, difficulty, custom timer, guard, reload ---------- */
  await goto('#mocks');
  await setSubject('physics');
  await page.click('[data-action="mock-source"][data-source="bank"]');
  await page.locator('#mock-count').selectOption('5');
  await page.click('[data-action="mock-timer"][data-timer="custom"]');
  await page.waitForSelector('#mock-timer-custom');
  await page.locator('#mock-timer-custom').fill('25');
  await page.locator('#mock-difficulty').selectOption('foundation');
  const topicBox = page.locator('[data-field="mock-topic"]').first();
  await topicBox.check();
  await page.waitForTimeout(350);
  const customMinutes = await page.locator('#mock-timer-custom').inputValue();
  const customDifficulty = await page.locator('#mock-difficulty').inputValue();
  ok('custom setup reflects choices', customMinutes === '25' && customDifficulty === 'foundation', `minutes=${customMinutes} difficulty=${customDifficulty}`);
  const customPreviewParents = Number((await page.locator('#mock-preview .stat-value').first().innerText()).trim());
  ok('custom preview picks parent questions', customPreviewParents >= 1 && customPreviewParents <= 5, `picked=${customPreviewParents}`);
  await page.click('#mock-start');
  await page.waitForSelector('#qcard', { timeout: 15000 });
  const customTotal = Number(await page.locator('#timer-box').getAttribute('data-total'));
  const customInfo = await sessionInfo();
  const customPalette = await page.locator('.palette-btn').count();
  const customMeta = await metaText();
  ok('custom mock launches', /CUSTOM MOCK/.test(await page.locator('.session-title .kicker').innerText()), customMeta);
  ok('custom timer 25:00', customTotal === 1500, `total=${customTotal}`);
  ok('custom mock selected parent count', customInfo.parentCount === customPreviewParents && customInfo.questionKeys.length === customPreviewParents, `selected=${customPreviewParents} parents=${customInfo.parentCount} keys=${customInfo.questionKeys.length}`);
  ok('custom mock palette equals expanded parts', customPalette === customInfo.expandedCount && customInfo.expanded.every(part => customInfo.questionKeys.includes(part.parentKey)), `palette=${customPalette} expanded=${customInfo.expandedCount}`);
  ok('custom mock meta parts and marks', customMeta.includes(expectedMetaCount(customInfo)) && customMeta.includes(`${customInfo.expandedMarks} marks`), customMeta);

  const customAnswer = 'Custom mock answer: the acceleration is 2.0 m/s² and the unit is metres per second squared.';
  await page.locator('#answer-input').fill(customAnswer);
  await page.waitForTimeout(500);

  // active-session guard
  await goto('#mocks');
  await page.click('[data-action="start-full-mock"][data-paper="mock2p"]');
  await page.waitForSelector('.modal');
  const guardText = (await page.locator('.modal').innerText()).replace(/\s+/g, ' ');
  ok('active-session guard', /already have an open session/i.test(guardText), guardText.slice(0, 100));
  await page.click('.modal [data-action="resume-session"]');
  await page.waitForSelector('#qcard');
  ok('guard resumes session', (await page.locator('.session-title .kicker').innerText()).includes('CUSTOM MOCK'));

  // reload mid-session
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('#qcard', { timeout: 15000 });
  ok('answer survives reload', (await page.locator('#answer-input').inputValue()) === customAnswer);
  ok('timer survives reload', Number(await page.locator('#timer-box').getAttribute('data-total')) === 1500);
  const reloadedInfo = await sessionInfo();
  ok('palette survives reload', (await page.locator('.palette-btn').count()) === reloadedInfo.expandedCount && reloadedInfo.parentCount === customPreviewParents, `palette=${await page.locator('.palette-btn').count()} expanded=${reloadedInfo.expandedCount}`);
  const custom = await finish();
  ok('custom mock lands on review', /^#review\//.test(custom.hash) && custom.reviewItems === customInfo.expandedCount, `${custom.hash} items=${custom.reviewItems}`);
  const customSummary = await openSummary();
  ok('custom mock summary', /Custom mock/i.test(customSummary.title), customSummary.title.slice(0, 70));

  /* ---------- calculator ---------- */
  await goto('#practice');
  await setSubject('physics');
  await page.locator('[data-action="start-practice"]').last().click();
  await page.waitForSelector('#qcard');
  await page.click('[data-action="toggle-calculator"]');
  await page.waitForTimeout(250);
  ok('calculator opens', await page.locator('#calc-panel').isVisible());
  for (const key of ['1', '2', '*', '3', '0', 'equals']) {
    await page.click(`[data-action="calc-key"][data-calc="${key}"]`);
  }
  ok('calculator basic 12*30', (await page.locator('#calc-expr').innerText()).trim() === '360', await page.locator('#calc-expr').innerText());
  await page.click('[data-action="calc-mode"][data-mode="scientific"]');
  await page.click('[data-action="calc-key"][data-calc="clear"]');
  for (const key of ['sin(', '3', '0', ')', 'equals']) {
    await page.click(`[data-action="calc-key"][data-calc="${key}"]`);
  }
  const sinValue = (await page.locator('#calc-expr').innerText()).trim();
  ok('calculator sin(30)=0.5', Math.abs(Number(sinValue) - 0.5) < 1e-9, sinValue);
  await page.click('[data-action="toggle-calculator"]');
  ok('calculator closes', !(await page.locator('#calc-panel').isVisible()));
  await finish();

  /* ---------- progress + review + print ---------- */
  await goto('#progress');
  const kpis = await page.evaluate(() => [...document.querySelectorAll('.kpi')].map(k => ({ label: k.querySelector('.kpi-label').textContent.trim(), value: k.querySelector('.kpi-value').textContent.trim() })));
  const completedKpi = kpis.find(k => k.label === 'Sessions completed');
  // diagnostic + 4 full mocks + 2 practice + biology visual + custom + calculator practice = 10
  ok('progress lists sessions', Number(completedKpi?.value) === 10, JSON.stringify(kpis));
  const rows = await page.locator('.session-row').count();
  ok('recent sessions rows', rows >= 8, `rows=${rows}`);
  await page.screenshot({ path: '/tmp/olm-progress-full.png', fullPage: true });

  await page.locator('.session-row [data-action="open-summary"]').first().click();
  await page.waitForSelector('.summary-hero');
  ok('summary opens from progress', await page.locator('.summary-hero').isVisible());
  const summaryText = (await page.locator('.summary-hero').innerText()).replace(/\s+/g, ' ');
  ok('summary has marks', /of \d+ paper marks/.test(summaryText), summaryText.slice(0, 100));

  await page.emulateMedia({ media: 'print' });
  await page.waitForTimeout(300);
  const printHidden = await page.evaluate(() => {
    const nodes = [...document.querySelectorAll('.no-print')];
    return nodes.length > 0 && nodes.every(n => getComputedStyle(n).display === 'none');
  });
  const printShown = await page.evaluate(() => [...document.querySelectorAll('.print-only')].some(n => getComputedStyle(n).display !== 'none'));
  ok('print hides controls', printHidden);
  ok('print-only line shown', printShown);
  await page.screenshot({ path: '/tmp/olm-print-summary.png', fullPage: true });
  await page.pdf({ path: '/tmp/olm-print-summary.pdf', format: 'A4' });
  await page.emulateMedia({ media: 'screen' });

  await goto('#review');
  const reviewItems = await page.locator('.review-item').count();
  ok('review shows latest session', reviewItems > 0, `items=${reviewItems}`);
  await page.screenshot({ path: '/tmp/olm-review-full.png', fullPage: true });

  console.log('console/page errors:', errors.length ? errors.join(' | ') : 'none');
  const failed = checks.filter(c => !c.cond);
  console.log(`CHECKS: ${checks.length - failed.length}/${checks.length} passed`);
  await browser.close();
  if (failed.length || errors.length) {
    console.error('FAILED:', failed.map(f => f.name).join(', ') || 'browser errors');
    process.exit(1);
  }
  console.log('SESSIONS PLAYTEST OK');
})().catch(e => { console.error('SESSIONS PLAYTEST FAILED', e); process.exit(1); });
