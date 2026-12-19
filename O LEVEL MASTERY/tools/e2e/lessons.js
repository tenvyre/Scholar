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
  await page.evaluate(() => {
    if (window.__OLM) {
      window.__OLM.state.lessons.progress = {};
      window.__OLM.state.sessions = [];
      window.__OLM.state.attempts = [];
      window.__OLM.state.activeSessionId = null;
    }
    localStorage.removeItem('olm.v1.state');
  });
  await page.reload({ waitUntil: 'networkidle' });

  const lessons = await page.evaluate(() => {
    const out = [];
    for (const subject of ['physics', 'biology']) {
      for (const lesson of window.OLM_LESSONS[subject] || []) {
        out.push({ id: lesson.id, subject, title: lesson.title, steps: lesson.steps, unit: lesson.unit, guidePage: lesson.guidePage, spec: lesson.spec });
      }
    }
    return out;
  });
  check('lesson data exposed', lessons.length === 12, `${lessons.length} lessons`);
  check('every lesson maps to a guide page', lessons.every(lesson => lesson.unit && Number.isFinite(lesson.guidePage)), lessons.filter(lesson => !lesson.guidePage).map(lesson => lesson.id).join(', '));

  await page.goto(BASE + '/#learn', { waitUntil: 'networkidle' });
  await page.waitForSelector('.lesson-card');
  check('learn grid shows 6 physics lessons', (await page.locator('.lesson-card').count()) === 6, `${await page.locator('.lesson-card').count()} cards`);
  check('physics lessons grouped by 5 units', (await page.locator('.lesson-unit').count()) === 5, `${await page.locator('.lesson-unit').count()} units`);
  await page.click('[data-action="subject"][data-subject="biology"]');
  await page.waitForTimeout(350);
  check('learn grid shows 6 biology lessons', (await page.locator('.lesson-card').count()) === 6, `${await page.locator('.lesson-card').count()} cards`);
  check('biology lessons grouped by 2 units', (await page.locator('.lesson-unit').count()) === 2, `${await page.locator('.lesson-unit').count()} units`);

  for (const lesson of lessons) {
    await page.goto(`${BASE}/#lesson/${lesson.id}`, { waitUntil: 'networkidle' });
    await page.waitForSelector('.lesson-stage');
    let ok = true;
    let detail = '';
    const guideHref = await page.locator('.lesson-guide a').getAttribute('href');
    if (!guideHref || !guideHref.includes(`#page=${lesson.guidePage}`)) {
      ok = false;
      detail = `guide link missing page ${lesson.guidePage}: ${guideHref}`;
    }
    if (!ok) {
      check(`${lesson.title} end-to-end`, false, detail);
      continue;
    }
    for (let index = 0; index < lesson.steps.length; index++) {
      const step = lesson.steps[index];
      try {
        if (step.type === 'hook' || step.type === 'check') {
          await page.click(`[data-action="lesson-choice"][data-choice="${step.correct}"]`);
        } else if (['explain', 'bridge', 'self-explanation'].includes(step.type)) {
          await page.click('[data-action="lesson-ack"]');
        } else if (step.type === 'manipulate') {
          await page.waitForSelector('[data-widget]');
          for (let qi = 0; qi < (step.questions || []).length; qi++) {
            await page.click(`[data-action="lesson-mcq"][data-qindex="${qi}"][data-choice="${step.questions[qi].correct}"]`);
          }
        } else if (step.type === 'worked') {
          for (let bi = 0; bi < (step.blanks || []).length; bi++) {
            await page.fill(`[data-blank="${bi}"]`, step.blanks[bi].answer);
          }
          await page.click('[data-action="lesson-check-blanks"]');
        } else if (step.type === 'apply') {
          await page.fill('#lesson-apply', 'This is a full sentence answer written for the exam part.');
          await page.click('[data-action="lesson-reveal"]');
        } else if (step.type === 'teach') {
          const teachText = `My own explanation of ${lesson.title}: one change causes a measurable effect, and the pattern lets me predict the result and give the unit.`;
          await page.fill('#lesson-teach', teachText);
          const rubric = page.locator('.lesson-rubric input[data-rubric]');
          if ((await rubric.count()) < 2) throw new Error('teach step exposes fewer than two rubric checkboxes');
          await rubric.nth(0).check();
          await rubric.nth(1).check();
        }
        await page.waitForTimeout(110);
        if (!(await page.locator('#lesson-next').isEnabled())) throw new Error(`step ${index + 1} (${step.type}) did not unlock Next`);
        await page.click('#lesson-next');
        await page.waitForTimeout(110);
      } catch (err) {
        ok = false;
        detail = err.message.split('\n')[0];
        break;
      }
    }
    const complete = await page.locator('.lesson-complete').count() === 1;
    const completeGuide = await page.locator('.lesson-guide a').count() === 1;
    check(`${lesson.title} end-to-end`, ok && complete && completeGuide, detail || (!complete ? 'no completion screen' : !completeGuide ? 'guide link lost on completion' : ''));
  }

  // Resume and gating checks
  await page.evaluate(() => {
    if (window.__OLM) {
      window.__OLM.state.lessons.progress = {};
      window.__OLM.state.sessions = [];
      window.__OLM.state.attempts = [];
      window.__OLM.state.activeSessionId = null;
    }
    localStorage.removeItem('olm.v1.state');
  });
  await page.reload({ waitUntil: 'networkidle' });

  /* ---------- glossary hover + keyboard tooltip in lesson prose ---------- */
  await page.goto(BASE + '/#lesson/bio-enzymes', { waitUntil: 'networkidle' });
  await page.waitForSelector('.lesson-stage');
  await page.click('[data-action="lesson-choice"][data-choice="1"]');
  await page.waitForTimeout(120);
  await page.click('#lesson-next');
  await page.waitForSelector('.lesson-prose .term');
  const proseTerms = await page.locator('.lesson-prose .term').count();
  check('explain prose decorates glossary terms', proseTerms >= 1, `${proseTerms} terms`);
  const firstTerm = page.locator('.lesson-prose .term').first();
  const firstTermText = (await firstTerm.innerText()).trim();
  await firstTerm.hover();
  await page.waitForTimeout(120);
  const hoverTip = await page.evaluate(() => {
    const tip = document.getElementById('term-tip');
    if (!tip) return null;
    const rect = tip.getBoundingClientRect();
    return {
      hidden: tip.hidden,
      text: (tip.textContent || '').replace(/\s+/g, ' ').trim(),
      visible: !tip.hidden && rect.width > 0 && rect.height > 0,
    };
  });
  check('hovering a glossary term shows its definition tooltip',
    Boolean(hoverTip) && !hoverTip.hidden && hoverTip.visible
      && hoverTip.text.toLowerCase().includes(firstTermText.toLowerCase())
      && hoverTip.text.length > firstTermText.length + 10,
    `term="${firstTermText}" tip="${hoverTip ? hoverTip.text.slice(0, 100) : 'missing'}"`);
  await page.mouse.move(8, 8);
  await page.waitForTimeout(120);
  const afterHoverOut = await page.evaluate(() => document.getElementById('term-tip')?.hidden);
  check('tooltip hides when the pointer leaves the term', afterHoverOut === true, `hidden=${afterHoverOut}`);
  await firstTerm.focus();
  await page.waitForTimeout(120);
  const focusTip = await page.evaluate(() => {
    const tip = document.getElementById('term-tip');
    return { hidden: Boolean(tip && tip.hidden), text: tip ? (tip.textContent || '').trim() : '', active: Boolean(document.activeElement && document.activeElement.classList.contains('term')) };
  });
  check('focusing a glossary term shows its tooltip',
    focusTip.active && !focusTip.hidden && focusTip.text.toLowerCase().includes(firstTermText.toLowerCase()),
    `active=${focusTip.active} hidden=${focusTip.hidden} text="${focusTip.text.slice(0, 80)}"`);
  await firstTerm.evaluate(el => el.blur());
  await page.waitForTimeout(120);
  const afterBlur = await page.evaluate(() => document.getElementById('term-tip')?.hidden);
  check('tooltip hides when the term loses focus', afterBlur === true, `hidden=${afterBlur}`);

  await page.goto(BASE + '/#lesson/phys-ohms-law', { waitUntil: 'networkidle' });
  await page.waitForSelector('.lesson-stage');
  await page.click('[data-action="lesson-choice"][data-choice="2"]');
  await page.waitForTimeout(100);
  await page.click('#lesson-next');
  await page.waitForTimeout(100);
  await page.click('[data-action="lesson-ack"]');
  await page.waitForTimeout(100);
  await page.click('#lesson-next');
  await page.waitForTimeout(100);
  const before = (await page.locator('.lesson-step-count').textContent()).trim();
  await page.goto(BASE + '/#learn', { waitUntil: 'networkidle' });
  await page.goto(BASE + '/#lesson/phys-ohms-law', { waitUntil: 'networkidle' });
  await page.waitForSelector('.lesson-stage');
  const after = (await page.locator('.lesson-step-count').textContent()).trim();
  check('lesson resumes', before === after, `${before} -> ${after}`);

  await page.goto(BASE + '/#lesson/bio-enzymes', { waitUntil: 'networkidle' });
  await page.waitForSelector('.lesson-stage');
  await page.evaluate(() => {
    window.__OLM.state.lessons.progress['bio-enzymes'] = { step: 3, done: false, updatedAt: Date.now() };
    location.hash = '#learn';
  });
  await page.waitForSelector('.lesson-card');
  await page.evaluate(() => { location.hash = '#lesson/bio-enzymes'; });
  await page.waitForSelector('.lesson-stage');
  await page.waitForFunction(() => document.querySelector('.lesson-step-count')?.textContent?.trim() === '4 / 8', null, { timeout: 5000 });
  check('check gate opens at step 4 / 8', (await page.locator('.lesson-step-count').textContent()).trim() === '4 / 8');
  check('check gate locked', !(await page.locator('#lesson-next').isEnabled()));
  await page.click('[data-action="lesson-choice"][data-choice="0"]');
  await page.waitForTimeout(120);
  check('wrong check stays locked', !(await page.locator('#lesson-next').isEnabled()));
  await page.click('[data-action="lesson-choice-retry"]');
  await page.waitForTimeout(120);
  await page.click('[data-action="lesson-choice"][data-choice="1"]');
  await page.waitForTimeout(120);
  check('retry unlocks', await page.locator('#lesson-next').isEnabled());

  // Teach-back gate: >= 20 characters AND (two rubric ticks OR a completed diagnosis)
  await page.evaluate(() => {
    window.__OLM.state.lessons.progress['phys-ohms-law'] = { step: 7, done: false, updatedAt: Date.now() };
    location.hash = '#lesson/phys-ohms-law';
  });
  await page.waitForSelector('#lesson-teach');
  const teachText = 'Current is the rate of flow of charge; in a series circuit the current is the same everywhere and the potential difference is shared.';
  const teachRubrics = page.locator('.lesson-rubric input[data-rubric]');
  const rubricCount = await teachRubrics.count();
  check('teach step exposes rubric checkboxes', rubricCount >= 2, `${rubricCount} checkboxes`);
  await page.fill('#lesson-teach', teachText);
  await page.waitForTimeout(150);
  check('teach gate locked without rubric ticks or diagnosis', !(await page.locator('#lesson-next').isEnabled()));
  await page.fill('#lesson-teach', 'Too short');
  await page.waitForTimeout(120);
  await teachRubrics.nth(0).check();
  await teachRubrics.nth(1).check();
  await page.waitForTimeout(120);
  check('teach gate still needs 20 characters', !(await page.locator('#lesson-next').isEnabled()));
  await page.fill('#lesson-teach', teachText);
  await page.waitForTimeout(120);
  check('teach unlocks with two rubric ticks', await page.locator('#lesson-next').isEnabled());
  await teachRubrics.nth(0).uncheck();
  await teachRubrics.nth(1).uncheck();
  await page.waitForTimeout(120);
  check('teach relocks when ticks are cleared', !(await page.locator('#lesson-next').isEnabled()));
  const localAnalyse = page.locator('[data-action="lesson-analyse"][data-mode="local"]');
  if (await localAnalyse.count()) {
    await localAnalyse.click();
    await page.waitForSelector('.lesson-diagnosis', { timeout: 5000 });
    await page.waitForTimeout(150);
    check('teach diagnosis panel renders', await page.locator('.lesson-diagnosis').isVisible());
    check('teach unlocks with completed diagnosis', await page.locator('#lesson-next').isEnabled());
  } else {
    console.log('SKIP  teach diagnosis path — step exposes no analysis button');
  }

  // Generated targeted lesson: render, 4 steps, completion and persistence
  await page.waitForTimeout(500);
  const generatedLesson = {
    id: 'gen-biology-2-10-e2e',
    subject: 'biology',
    title: 'Enzymes: active site and denaturation',
    subtitle: 'Targeted fix from the master guide',
    outcome: 'Explain enzyme action and why high temperature stops it.',
    topic: 'Enzymes',
    practiceTopic: 'Structures & functions',
    unit: 'Targeted fix · 2.10',
    spec: ['2.10'],
    minutes: 10,
    generated: true,
    source: 'local',
    model: '',
    fallbackReason: '',
    focus: {
      code: '2.10',
      title: 'Enzymes',
      why: 'Enzyme questions lost marks on the active site.',
      action: 'Redo the enzyme question with the scheme covered.',
    },
    sources: [{ code: '2.10', title: 'Enzymes' }],
    steps: [
      {
        type: 'explain',
        title: 'How an enzyme works',
        html: '<p>An enzyme is a biological catalyst. The substrate fits the active site. The optimum is the fastest rate.</p>',
        note: 'Name the active site, not just the enzyme.',
      },
      {
        type: 'apply',
        prompt: 'Explain why the rate of an enzyme reaction falls above the optimum temperature.',
        marks: 3,
        scheme: ['Rate rises to the optimum', 'Above the optimum the enzyme denatures', 'The active site changes shape so the substrate no longer fits'],
        model: 'Above the optimum, bonds break and the active site changes shape, so the substrate no longer fits.',
      },
      {
        type: 'teach',
        prompt: 'Explain to a friend why a high fever stops enzymes working.',
        rubric: ['Named the enzyme', 'Said the active site changes shape', 'Linked the shape change to the substrate'],
        keywords: ['enzyme', 'active site', 'substrate', 'denature'],
      },
      {
        type: 'recap',
        points: ['Enzymes are biological catalysts.', 'The substrate binds to the active site.', 'Above the optimum the enzyme denatures.'],
      },
    ],
  };
  const baseState = await page.evaluate(() => JSON.parse(localStorage.getItem('olm.v1.state') || '{}'));
  baseState.lessons = baseState.lessons || {};
  baseState.lessons.generated = [generatedLesson];
  baseState.lessons.progress = {};
  baseState.settings = baseState.settings || {};
  baseState.settings.subject = 'biology';
  const generatedContext = await browser.newContext({
    viewport: { width: 1200, height: 900 },
    storageState: {
      cookies: [],
      origins: [{
        origin: new URL(BASE).origin,
        localStorage: [{ name: 'olm.v1.state', value: JSON.stringify(baseState) }],
      }],
    },
  });
  const generatedPage = await generatedContext.newPage();
  generatedPage.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
  generatedPage.on('pageerror', err => errors.push(String(err)));
  await generatedPage.goto(BASE + `/#lesson/${generatedLesson.id}`, { waitUntil: 'networkidle' });
  await generatedPage.waitForSelector('.lesson-stage');
  const generatedStart = await generatedPage.evaluate(() => {
    const guide = document.querySelector('.lesson-guide.generated');
    const stage = document.querySelector('.lesson-stage');
    return {
      banner: guide ? (guide.textContent || '').replace(/\s+/g, ' ').trim() : '',
      hasGuideLink: Boolean(guide && guide.querySelector('a')),
      stepChip: stage ? (stage.querySelector('.lesson-step-head .chip')?.textContent || '').trim() : '',
      stepCount: stage ? (stage.querySelector('.lesson-step-count')?.textContent || '').trim() : '',
      proseTerms: stage ? stage.querySelectorAll('.lesson-prose .term').length : 0,
    };
  });
  check('generated lesson loads with local guide banner and 4 steps',
    /Local guide lesson/.test(generatedStart.banner) && /spec 2\.10/.test(generatedStart.banner)
      && /Master guide: Spec 2\.10: Enzymes/.test(generatedStart.banner) && !generatedStart.hasGuideLink
      && generatedStart.stepChip === 'Learn' && generatedStart.stepCount === '1 / 4'
      && generatedStart.proseTerms >= 1,
    JSON.stringify(generatedStart));
  await generatedPage.click('[data-action="lesson-ack"]');
  await generatedPage.waitForTimeout(120);
  check('generated explain step unlocks Next', await generatedPage.locator('#lesson-next').isEnabled());
  await generatedPage.click('#lesson-next');
  await generatedPage.waitForSelector('#lesson-apply');
  await generatedPage.fill('#lesson-apply', 'Above the optimum the active site changes shape, so the substrate no longer fits.');
  await generatedPage.click('[data-action="lesson-reveal"]');
  await generatedPage.waitForTimeout(120);
  check('generated apply step unlocks Next after revealing the scheme', await generatedPage.locator('#lesson-next').isEnabled());
  await generatedPage.click('#lesson-next');
  await generatedPage.waitForSelector('#lesson-teach');
  await generatedPage.fill('#lesson-teach', 'An enzyme is a biological catalyst. Above the optimum its active site changes shape and the substrate no longer fits.');
  const generatedRubrics = generatedPage.locator('.lesson-rubric input[data-rubric]');
  await generatedRubrics.nth(0).check();
  await generatedRubrics.nth(1).check();
  await generatedPage.waitForTimeout(120);
  check('generated teach-back unlocks with two rubric ticks', await generatedPage.locator('#lesson-next').isEnabled());
  await generatedPage.click('#lesson-next');
  await generatedPage.waitForSelector('.lesson-recap');
  const recapStep = await generatedPage.evaluate(() => {
    const stage = document.querySelector('.lesson-stage');
    const next = document.getElementById('lesson-next');
    return {
      chip: stage ? (stage.querySelector('.lesson-step-head .chip')?.textContent || '').trim() : '',
      count: stage ? (stage.querySelector('.lesson-step-count')?.textContent || '').trim() : '',
      finish: next ? next.dataset.action : '',
    };
  });
  check('generated recap is step 4 of 4 and finishes the lesson',
    recapStep.chip === 'Recap' && recapStep.count === '4 / 4' && recapStep.finish === 'lesson-finish',
    JSON.stringify(recapStep));
  await generatedPage.click('#lesson-next');
  await generatedPage.waitForSelector('.lesson-complete', { timeout: 10000 });
  const generatedDone = await generatedPage.evaluate((id) => {
    const guide = document.querySelector('.lesson-guide.generated');
    const stored = JSON.parse(localStorage.getItem('olm.v1.state') || '{}');
    const savedLesson = (stored.lessons?.generated || []).find(item => item.id === id);
    const progress = stored.lessons?.progress?.[id];
    return {
      complete: Boolean(document.querySelector('.lesson-complete')),
      banner: guide ? (guide.textContent || '').replace(/\s+/g, ' ').trim() : '',
      saved: Boolean(savedLesson && savedLesson.id === id && savedLesson.source === 'local'
        && (savedLesson.steps || []).map(step => step.type).join(',') === 'explain,apply,teach,recap'
        && savedLesson.focus && savedLesson.focus.code === '2.10'),
      done: Boolean(progress && progress.done === true),
    };
  }, generatedLesson.id);
  check('generated lesson completes and persists its step progress',
    generatedDone.complete && generatedDone.done && generatedDone.saved && /Local guide lesson/.test(generatedDone.banner),
    JSON.stringify(generatedDone));
  await generatedPage.reload({ waitUntil: 'networkidle' });
  await generatedPage.waitForSelector('.lesson-complete', { timeout: 10000 });
  const generatedPersisted = await generatedPage.evaluate((id) => {
    const guide = document.querySelector('.lesson-guide.generated');
    const stored = JSON.parse(localStorage.getItem('olm.v1.state') || '{}');
    const progress = stored.lessons?.progress?.[id];
    return {
      complete: Boolean(document.querySelector('.lesson-complete')),
      banner: guide ? (guide.textContent || '').replace(/\s+/g, ' ').trim() : '',
      done: Boolean(progress && progress.done === true),
      hash: location.hash,
    };
  }, generatedLesson.id);
  check('generated lesson completion and guide banner survive reload',
    generatedPersisted.complete && generatedPersisted.done && generatedPersisted.hash === `#lesson/${generatedLesson.id}`
      && /Local guide lesson/.test(generatedPersisted.banner),
    JSON.stringify(generatedPersisted));
  await generatedPage.goto(BASE + '/#learn', { waitUntil: 'networkidle' });
  await generatedPage.waitForSelector('.lesson-card');
  const generatedCard = await generatedPage.locator(`.lesson-card[href="#lesson/${generatedLesson.id}"]`).count();
  const biologyCards = await generatedPage.locator('.lesson-card').count();
  check('generated lesson appears in the biology lesson grid',
    generatedCard === 1 && biologyCards === 7,
    `generated=${generatedCard} cards=${biologyCards}`);
  await generatedContext.close();

  // Papers archive with the full Biology corpus
  await page.goto(BASE + '/#papers', { waitUntil: 'networkidle' });
  await page.waitForSelector('.paper-row', { timeout: 20000 });
  await page.click('[data-action="papers-subject"][data-subject="physics"]');
  await page.waitForTimeout(700);
  const physicsRows = await page.locator('.paper-row').count();
  check('physics archive rows', physicsRows === 125, `${physicsRows} rows`);
  await page.click('[data-action="papers-subject"][data-subject="biology"]');
  await page.waitForTimeout(900);
  await page.waitForSelector('.paper-row', { timeout: 20000 });
  const bioRows = await page.locator('.paper-row').count();
  const bioHeading = await page.locator('.view-head .lead').textContent();
  check('biology archive rows', bioRows === 112, `${bioRows} rows`);
  check('biology corpus summary', /307 PDFs/.test(bioHeading || ''), (bioHeading || '').slice(0, 80));

  // Mobile layout
  await page.setViewportSize({ width: 390, height: 844 });
  for (const [name, url, selector] of [
    ['learn', '/#learn', '.lesson-card'],
    ['lesson', '/#lesson/bio-osmosis', '.lesson-stage'],
    ['papers', '/#papers', '.paper-row'],
  ]) {
    await page.goto(BASE + url, { waitUntil: 'networkidle' });
    await page.waitForSelector(selector, { timeout: 20000 });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(`${name} mobile no overflow`, overflow <= 1, `${overflow}px`);
  }

  check('no console errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await browser.close();
  const failed = results.filter(r => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  process.exit(failed.length ? 1 : 0);
})().catch(err => { console.error(err); process.exit(1); });
