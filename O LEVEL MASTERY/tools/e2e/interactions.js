/*
 * Library interactions, glossary tooltips, progress shortcuts, review marking.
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

  const goto = async (route) => { await page.goto(BASE + '/' + route, { waitUntil: 'networkidle' }); await page.waitForTimeout(300); };
  // Finishing a session lands on #review/<sessionId> with the review list.
  const finish = async () => {
    await page.click('[data-action="finish-open"]');
    await page.waitForSelector('.modal');
    await page.click('[data-action="confirm-finish"]');
    await page.waitForFunction(() => location.hash.startsWith('#review/'), null, { timeout: 15000 });
    await page.waitForSelector('.review-item', { timeout: 15000 });
    return page.evaluate(() => ({ hash: location.hash, items: document.querySelectorAll('.review-item').length }));
  };

  // diagnostic with one self-marked answer and a flag
  await goto('#home');
  await page.locator('[data-action="start-next"]').first().click();
  await page.waitForSelector('#qcard');
  await page.locator('#answer-input').fill('The particles move from high to low concentration, which is diffusion.');
  await page.locator('[data-action="flag-question"]').click();
  ok('flag marks palette', (await page.locator('.palette-btn i').count()) >= 1);
  await page.locator('.answer-tools [data-action="show-scheme"]').click();
  await page.waitForSelector('#scheme');
  await page.locator('#scheme .score-btn[data-action="score-pick"][data-score="1"]').first().click();
  await page.locator('#scheme [data-action="save-mark"]').first().click();
  await page.waitForTimeout(300);
  const diagFinish = await finish();
  ok('diagnostic finish lands on review', diagFinish.hash.startsWith('#review/') && diagFinish.items > 0, diagFinish.hash);

  // progress shortcuts
  await goto('#progress');
  const weakest = page.locator('[data-action="start-next"][data-kind="topic"]').first();
  ok('progress has weakest-topic shortcut', (await weakest.count()) > 0);
  const topicName = (await weakest.innerText()).replace(/\s+/g, ' ').trim();
  await weakest.click();
  await page.waitForSelector('#qcard');
  const topicTitle = (await page.locator('.session-title h1').innerText()).replace(/\s+/g, ' ');
  ok('weakest-topic starts a session', /targeted practice/i.test(topicTitle), topicTitle);
  await finish();

  await goto('#progress');
  const sectionStart = page.locator('[data-action="start-section"]').first();
  await sectionStart.click();
  await page.waitForSelector('#qcard');
  const sectionTitle = (await page.locator('.session-title h1').innerText()).replace(/\s+/g, ' ');
  ok('section shortcut starts a session', sectionTitle.length > 0, sectionTitle);
  await finish();

  // library glossary load-more
  await goto('#library');
  await page.click('[data-action="library-tab"][data-tab="glossary"]');
  await page.waitForTimeout(250);
  const beforeGloss = await page.locator('.gloss-card, #library-results article').count();
  const more = page.locator('[data-action="glossary-more"]');
  if (await more.count()) {
    await more.click();
    await page.waitForTimeout(250);
  }
  const afterGloss = await page.locator('.gloss-card, #library-results article').count();
  ok('glossary load-more grows list', afterGloss > beforeGloss, `${beforeGloss} → ${afterGloss}`);

  // coverage gaps toggle
  await page.click('[data-action="library-tab"][data-tab="coverage"]');
  await page.waitForTimeout(250);
  await page.click('[data-action="coverage-gaps"]');
  await page.waitForTimeout(300);
  ok('coverage gaps toggle active', /showing gaps only/i.test(await page.locator('[data-action="coverage-gaps"]').innerText()));
  const gapCards = await page.locator('#library-results .cov-item').count();
  ok('coverage gaps shows rows', gapCards > 0, `rows=${gapCards} · ${(await page.locator('#lib-count').innerText()).trim()}`);

  // question modal + glossary hover + practise single question
  await page.click('[data-action="library-tab"][data-tab="questions"]');
  await page.waitForTimeout(250);
  await page.locator('[data-action="view-question"]').first().click();
  await page.waitForSelector('.modal #modal-question');
  ok('question modal opens', await page.locator('#modal-question').isVisible());
  ok('question modal has scheme', (await page.locator('#modal-answer').innerText()).length > 20);
  const term = page.locator('#modal-question .term, #modal-answer .term').first();
  if (await term.count()) {
    await term.hover();
    await page.waitForTimeout(300);
    ok('glossary tooltip on hover', await page.locator('#term-tip').isVisible(), (await page.locator('#term-tip').innerText()).replace(/\s+/g, ' ').slice(0, 80));
  } else {
    ok('glossary term in modal', false, 'no .term found');
  }
  const practiseBtn = page.locator('.modal [data-action="practise-question"]');
  const parentKey = await practiseBtn.getAttribute('data-key');
  await practiseBtn.click();
  await page.waitForSelector('#qcard');
  const practiceInfo = await page.evaluate(() => {
    const st = window.__OLM.state;
    const s = st.sessions.find(x => x.id === st.activeSessionId);
    const d = window.__OLM.data();
    const bank = new Map(d.questions.map(q => [q.key, q]));
    const expanded = [];
    for (const key of (s && s.questionKeys) || []) {
      const q = bank.get(key);
      if (!q) continue;
      if (Array.isArray(q.parts) && q.parts.length >= 2) {
        q.parts.forEach((part, i) => expanded.push(`${q.key}#${i + 1}`));
      } else {
        expanded.push(q.key);
      }
    }
    return {
      questionKeys: (s && s.questionKeys) || [],
      expanded,
      firstKey: document.querySelector('#answer-input')?.getAttribute('data-key') || '',
    };
  });
  const parentParts = await page.evaluate((key) => {
    const q = window.__OLM.data().questions.find(item => item.key === key);
    return q && Array.isArray(q.parts) ? q.parts.length : 0;
  }, parentKey);
  const practicePalette = await page.locator('.palette-btn').count();
  ok('single-question practice starts', practicePalette >= 1 && practicePalette === practiceInfo.expanded.length, `palette=${practicePalette} expanded=${practiceInfo.expanded.length}`);
  const firstMatchesParent = parentParts >= 2
    ? practiceInfo.firstKey.startsWith(`${parentKey}#`)
    : practiceInfo.firstKey === parentKey;
  ok('single-question practice starts from selected parent', practiceInfo.questionKeys.length === 1 && practiceInfo.questionKeys[0] === parentKey && firstMatchesParent, `parent=${parentKey} parts=${parentParts} first=${practiceInfo.firstKey}`);
  const practiceFinish = await finish();
  ok('single-question practice lands on review', practiceFinish.hash.startsWith('#review/') && practiceFinish.items === practiceInfo.expanded.length, `${practiceFinish.hash} items=${practiceFinish.items}`);

  // review correction
  await goto('#review');
  await page.waitForSelector('.review-item');
  const first = page.locator('.review-item').first();
  const beforeScore = (await first.locator('.review-score').innerText()).replace(/\s+/g, ' ');
  await first.locator('.review-scheme summary').click();
  await page.waitForTimeout(200);
  // The first reviewed item may be a single part (1-5 marks): pick a score button
  // that exists for this part instead of assuming the paper mark of 2.
  const scoreBtn = first.locator('.score-btn[data-action="score-pick"]').last();
  const chosenScore = Number(await scoreBtn.getAttribute('data-score'));
  const itemMarks = Number(((await first.locator('.qmarks').first().innerText()).match(/\d+/) || [0])[0]);
  await scoreBtn.click();
  await first.locator('[data-action="save-mark"]').click();
  await page.waitForTimeout(400);
  const afterScore = (await first.locator('.review-score').innerText()).replace(/\s+/g, ' ');
  ok('review mark correction saves', chosenScore >= 1 && afterScore.includes(`${chosenScore}/${itemMarks}`) && /recorded/i.test(afterScore), `${beforeScore} → ${afterScore} (saved ${chosenScore}/${itemMarks})`);
  const current = (await page.locator('.session-meta').innerText()).replace(/\s+/g, ' ');
  ok('review header score updates', current.includes(`${chosenScore}/${itemMarks}`), current);

  await page.click('[data-action="open-summary"]');
  await page.waitForSelector('.summary-hero');
  ok('summary after correction opens', await page.locator('.summary-hero').isVisible());

  console.log('errors:', errors.length ? errors.join(' | ') : 'none');
  const failed = checks.filter(c => !c.cond);
  console.log(`CHECKS: ${checks.length - failed.length}/${checks.length} passed`);
  await page.screenshot({ path: '/tmp/olm-interactions-review.png', fullPage: true });
  await browser.close();
  if (failed.length || errors.length) {
    console.error('FAILED:', failed.map(f => f.name).join(', ') || 'browser errors');
    process.exit(1);
  }
  console.log('INTERACTIONS OK');
})().catch(e => { console.error('INTERACTIONS FAILED', e); process.exit(1); });
