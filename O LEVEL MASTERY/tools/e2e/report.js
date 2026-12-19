/*
 * Post-mock diagnosis + targeted lesson acceptance test.
 *
 * Stubs /api/ai-status, /api/mock-mark, /api/mock-report and
 * /api/targeted-lesson with page.route so the run is deterministic and never
 * touches the live AI bridge.
 *
 * Covers:
 *  1. Finishing a bank full mock renders the report block on review with
 *     headline, overview, chapter/spec diagnosis, focus card, secure/fix/next
 *     lists and source label. The payload sends chapters, specs and questions.
 *  2. /api/mock-mark receives only answered+unmarked parts, max 10 per request,
 *     marks them through AI, and the session report source becomes 'ai'.
 *  3. [data-action="local-report"] rebuilds a deterministic local diagnosis
 *     (source label + chip switch to 'Local diagnosis', diagnosis rows exist).
 *  4. [data-action="build-targeted-lesson"] posts the focus + evidence to
 *     /api/targeted-lesson, opens #lesson/gen-..., shows the AI banner + guide
 *     sources, completes all 6 steps, decorates prose terms, persists in
 *     localStorage and exposes "Open saved lesson" on the report.
 *  5. Reloading keeps the report and the generated lesson; the summary view
 *     shows the same diagnosis.
 *  6. Local fallback path: /api/targeted-lesson returning source:'local',
 *     fallback:true swaps in the "Local guide lesson" banner with the fallback
 *     reason, completes the 4-step explain/apply/teach/recap lesson and
 *     replaces the saved lesson for that focus.
 *  7. Regenerating with AI re-calls /api/mock-report and swaps in the new
 *     stubbed headline while keeping diagnosis rows and the saved lesson link.
 *  8. Failure path: /api/mock-mark 500 keeps a visible .report-error, a local
 *     diagnosis and session.reportError. A failing /api/mock-report on
 *     regenerate also keeps the local report and shows the report error.
 *  9. Stop AI marking: cancels after the in-flight batch, skips
 *     /api/mock-report, keeps the answered marks and a local diagnosis.
 * 10. No console/page errors (favicon/fonts/ERR_ABORTED and the deliberate
 *     500-response noise are filtered).
 *
 * Run:
 *   NODE_PATH=/tmp/olm-test/node_modules node tools/e2e/report.js
 */
const { chromium } = require('playwright-core');

const EXE = process.env.OLM_CHROMIUM || '/home/tawhid/.cache/ms-playwright/chromium-1254/chrome-linux64/chrome';
const BASE = process.env.OLM_BASE || 'http://127.0.0.1:8767';

const checks = [];
function ok(name, cond, detail = '') {
  checks.push({ name, cond, detail });
  console.log((cond ? 'PASS' : 'FAIL'), '·', name, detail ? '· ' + detail : '');
}

function weakestSpec(payload) {
  const specs = Array.isArray(payload && payload.specs) ? payload.specs : [];
  return specs
    .filter(s => s && Number(s.possible) > 0)
    .slice()
    .sort((a, b) => (Number(a.accuracy) - Number(b.accuracy))
      || (Number(b.possible) - Number(a.possible))
      || String(a.code).localeCompare(String(b.code)))[0] || null;
}

function makeAiLesson(body, callNo) {
  const subject = body.subject === 'biology' ? 'biology' : 'physics';
  const focus = body.focus && typeof body.focus === 'object' ? body.focus : {};
  const code = String(focus.code || '').trim() || '1.3';
  const stamp = `${String(Date.now() % 100000000)}${callNo}`;
  return {
    id: `gen-${subject}-${code.replace('.', '-')}-${stamp}`,
    subject,
    title: `Stub targeted lesson for ${code}`,
    subtitle: 'AI stub: fix the named gap',
    outcome: `Explain and apply spec ${code} from the supplied guide.`,
    topic: body.chapter || 'Forces & motion',
    practiceTopic: body.chapter || 'Forces & motion',
    unit: `Targeted fix · ${code}`,
    spec: [code],
    guidePage: 0,
    minutes: 12,
    generated: true,
    source: 'ai',
    focus: {
      code,
      title: String(focus.title || code),
      why: String(focus.why || ''),
      action: String(focus.action || ''),
    },
    sources: [{ code, title: `Stub guide section for ${code}` }],
    steps: [
      {
        type: 'hook',
        prompt: `Stub hook question for spec ${code}?`,
        options: ['Distractor one', 'Correct option', 'Distractor two'],
        correct: 1,
        feedback: 'Stub hook feedback.',
        hint: 'Stub hook hint.',
      },
      {
        type: 'explain',
        title: 'Stub explanation',
        html: `<p>Stub explain paragraph one: the acceleration depends on the resultant force and the mass of the object.</p><p>Stub explain paragraph two: check the unit of the final answer.</p>`,
        note: 'Stub note: write the unit every time.',
      },
      {
        type: 'check',
        prompt: `Stub check question for spec ${code}?`,
        options: ['Wrong A', 'Correct B', 'Wrong C'],
        correct: 1,
        feedback: 'Stub check feedback.',
        hint: 'Stub check hint.',
      },
      {
        type: 'apply',
        prompt: `Stub applied question for spec ${code}: describe the change in motion.`,
        marks: 3,
        scheme: ['point one from the printed scheme', 'point two from the printed scheme', 'point three from the printed scheme'],
        model: 'Stub model answer: the resultant force changes velocity.',
      },
      {
        type: 'teach',
        prompt: `Stub teach-back: explain spec ${code} in your own words.`,
        rubric: ['Named the mechanism', 'Used the scheme terms'],
        keywords: ['acceleration', 'force'],
      },
      {
        type: 'recap',
        points: [`Stub recap one for spec ${code}.`, 'Redo the part with the scheme covered.'],
      },
    ],
  };
}

function makeLocalFallbackLesson(body, callNo) {
  const subject = body.subject === 'biology' ? 'biology' : 'physics';
  const focus = body.focus && typeof body.focus === 'object' ? body.focus : {};
  const code = String(focus.code || '').trim() || '1.3';
  const stamp = `${String(Date.now() % 100000000)}${callNo}`;
  return {
    id: `gen-${subject}-${code.replace('.', '-')}-${stamp}`,
    subject,
    title: `Targeted fix: ${code} stub guide`,
    subtitle: 'Local fallback lesson from the master guide',
    outcome: `Close the gap on spec ${code}.`,
    topic: body.chapter || 'Forces & motion',
    practiceTopic: body.chapter || 'Forces & motion',
    unit: `Targeted fix · ${code}`,
    spec: [code],
    guidePage: 0,
    minutes: 10,
    generated: true,
    source: 'local',
    focus: {
      code,
      title: String(focus.title || code),
      why: String(focus.why || ''),
      action: String(focus.action || ''),
    },
    sources: [{ code, title: `Stub guide section for ${code}` }],
    steps: [
      {
        type: 'explain',
        title: 'Guide: Stub section',
        html: `<p>Stub guide paragraph one for spec ${code}: the acceleration depends on the resultant force and the mass.</p><p>Stub guide paragraph two: read the mechanism once, then prove it.</p>`,
        note: 'Read the mechanism once.',
      },
      {
        type: 'apply',
        prompt: `Stub applied question for spec ${code}: describe the mechanism.`,
        marks: 3,
        scheme: ['point one from the printed scheme', 'point two from the printed scheme'],
        model: 'Stub model answer.',
      },
      {
        type: 'teach',
        prompt: `Stub teach-back: explain spec ${code} in your own words.`,
        rubric: ['Named the mechanism', 'Used the scheme terms'],
        keywords: ['mechanism', 'scheme'],
      },
      {
        type: 'recap',
        points: [`Spec ${code}: stub recap one.`, 'Redo the part with the scheme covered.'],
      },
    ],
  };
}

(async () => {
  const browser = await chromium.launch({ executablePath: EXE, headless: true, args: ['--no-sandbox'] });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await context.newPage();

  /* ---------- error capture (expected 500s muted only while failing) ---------- */
  const errors = [];
  let expected500 = false;
  page.on('console', m => {
    if (m.type() !== 'error') return;
    const text = m.text();
    const loc = (m.location && m.location().url) || '';
    if (expected500 && (/Failed to load resource/i.test(text) || /\/api\/(mock-mark|mock-report|targeted-lesson)/.test(loc)) && /500/.test(text)) return;
    errors.push('console: ' + text);
  });
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('requestfailed', r => errors.push('failed: ' + r.url()));

  /* ---------- deterministic API stubs ---------- */
  const aiStatusBody = {
    ok: true,
    ai: {
      configured: true,
      service: 'OpenCode',
      serviceUrl: 'http://127.0.0.1:1/stub',
      model: 'Stub Model',
      modelID: 'stub-model',
      providerID: 'opencode',
      variant: '',
      context: 0,
      output: 0,
      cost: 0,
      rateLimited: false,
      retryAfterMs: 0,
      retryAt: 0,
      message: '',
      usage: {},
    },
  };
  await page.route('**/api/ai-status', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify(aiStatusBody),
  }));

  let markMode = 'ok';      // 'ok' | 'fail'
  let reportMode = 'ok';    // 'ok' | 'fail'
  let targetedMode = 'ai';  // 'ai' | 'fallback'
  let markDelay = 0;
  const markCalls = [];
  const reportBodies = [];
  const reportCalls = [];
  const targetedBodies = [];
  let reportCallCount = 0;
  let targetedCallCount = 0;

  await page.route('**/api/mock-mark', async route => {
    let body = {};
    try { body = JSON.parse(route.request().postData() || '{}'); } catch { /* ignore */ }
    markCalls.push(body);
    if (markDelay > 0) await new Promise(resolve => setTimeout(resolve, markDelay));
    if (markMode === 'fail') {
      return route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ ok: false, error: { code: 'ai_error', message: 'Stub marker is down.' } }),
      });
    }
    const items = Array.isArray(body.items) ? body.items : [];
    const results = items.map(item => ({
      ref: item.ref,
      marksAwarded: Math.min(1, Number(item.marks) || 1),
      strengths: ['Correct equation'],
      missing: ['Unit missing'],
      nextStep: 'Add the unit.',
    }));
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ ok: true, results, unmarkedRefs: [], model: 'stub' }),
    });
  });

  await page.route('**/api/mock-report', async route => {
    let body = {};
    try { body = JSON.parse(route.request().postData() || '{}'); } catch { /* ignore */ }
    reportBodies.push(body);
    reportCallCount += 1;
    if (reportMode === 'fail') {
      return route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ ok: false, error: { code: 'ai_error', message: 'Stub report is down.' } }),
      });
    }
    const chapters = Array.isArray(body.chapters) ? body.chapters : [];
    const specs = Array.isArray(body.specs) ? body.specs : [];
    const target = weakestSpec(body);
    const headline = reportCallCount === 1 ? 'Stub examiner report' : `Stub examiner report v${reportCallCount}`;
    const overview = `Stub overview: ${chapters.length} chapter(s) and ${specs.length} spec point(s) mapped from the paper.`;
    const report = {
      headline,
      overview,
      positives: [
        target ? `Stub positive one: spec ${target.code} earned ${target.earned}/${target.possible}.` : 'Stub positive one.',
        'Stub positive two cites 1(a).',
        'Stub positive three cites the saved marks.',
      ],
      negatives: [
        target ? `Stub negative one: spec ${target.code} lost marks on 1(a).` : 'Stub negative one.',
        'Stub negative two cites the scheme terms.',
        'Stub negative three cites timing.',
      ],
      nextSteps: [
        target ? `Stub step one: build the targeted lesson for spec ${target.code}, then redo 1(a).` : 'Stub step one.',
        'Stub step two: write the missing scheme words for 1(b).',
        'Stub step three: retry the paper under timed conditions.',
      ],
      focus: target ? {
        chapter: target.chapter || '',
        code: target.code,
        title: target.title || target.code,
        why: `Stub why: spec ${target.code} lost marks across 1(a).`,
        action: `Stub action: build the targeted lesson for ${target.code} then redo 1(a) with the scheme covered.`,
      } : null,
      questionNotes: [{ ref: '1(a)', note: 'Stub note: check the unit on 1(a).' }],
      confidence: 'medium',
    };
    reportCalls.push({ body, report });
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ ok: true, report, model: 'stub' }),
    });
  });

  await page.route('**/api/targeted-lesson', async route => {
    let body = {};
    try { body = JSON.parse(route.request().postData() || '{}'); } catch { /* ignore */ }
    targetedBodies.push(body);
    targetedCallCount += 1;
    if (targetedMode === 'fallback') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          ok: true,
          source: 'local',
          fallback: true,
          fallbackReason: 'Stub AI unavailable.',
          model: '',
          variant: '',
          lesson: makeLocalFallbackLesson(body, targetedCallCount),
        }),
      });
    }
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        ok: true,
        source: 'ai',
        fallback: false,
        model: 'stub-model',
        variant: '',
        lesson: makeAiLesson(body, targetedCallCount),
      }),
    });
  });

  /* ---------- helpers ---------- */
  const goto = async (route) => {
    await page.goto(BASE + '/' + route, { waitUntil: 'networkidle' });
    await page.waitForTimeout(250);
  };
  const waitFor = async (fn, arg = null, timeout = 15000) => {
    try {
      await page.waitForFunction(fn, arg, { timeout });
      return true;
    } catch {
      return false;
    }
  };
  const waitBusyHidden = async () => {
    await waitFor(() => {
      const b = document.querySelector('#busy-overlay');
      return !b || b.hidden;
    }, null, 5000);
  };
  const domReport = () => page.evaluate(() => {
    const block = document.querySelector('#mock-report');
    if (!block) return null;
    const list = sel => Array.from(block.querySelectorAll(sel)).map(el => (el.textContent || '').trim());
    const text = (root, sel) => {
      const node = (root || block).querySelector(sel);
      return node ? (node.textContent || '').replace(/\s+/g, ' ').trim() : '';
    };
    const errNode = block.querySelector('.report-error');
    const focusNode = block.querySelector('#report-focus');
    const buildBtn = focusNode ? focusNode.querySelector('[data-action="build-targeted-lesson"]') : null;
    const savedLink = focusNode ? focusNode.querySelector('a[href^="#lesson/gen-"]') : null;
    return {
      source: block.dataset.reportSource || '',
      headline: text(block, '.report-head .card-title'),
      meta: text(block, '.report-meta'),
      chip: text(block, '.report-head .chip'),
      overview: text(block, '.report-overview'),
      good: list('.report-list.good li'),
      bad: list('.report-list.bad li'),
      steps: list('.report-steps li'),
      notes: block.querySelectorAll('.report-notes li').length,
      errorText: errNode ? (errNode.textContent || '').replace(/\s+/g, ' ').trim() : '',
      errorVisible: Boolean(errNode),
      chapterRows: Array.from(block.querySelectorAll('#report-chapters .diag-row')).map(el => ({
        name: el.dataset.chapter || '',
        text: (el.textContent || '').replace(/\s+/g, ' ').trim(),
        pct: (el.querySelector('.diag-pct')?.textContent || '').trim(),
      })),
      specRows: Array.from(block.querySelectorAll('#report-specs .spec-diag-row')).map(el => ({
        code: el.dataset.spec || '',
        focus: el.classList.contains('focus'),
        text: (el.textContent || '').replace(/\s+/g, ' ').trim(),
      })),
      focus: focusNode ? {
        code: (focusNode.querySelector('h3 .chip')?.textContent || '').trim(),
        title: text(focusNode, 'h3'),
        why: text(focusNode, '.report-focus-why'),
        action: text(focusNode, '.report-focus-action'),
        buildAction: Boolean(buildBtn),
        buildDisabled: Boolean(buildBtn && buildBtn.disabled),
        buildText: buildBtn ? (buildBtn.textContent || '').replace(/\s+/g, ' ').trim() : '',
        savedHref: savedLink ? savedLink.getAttribute('href') : '',
        savedText: savedLink ? (savedLink.textContent || '').replace(/\s+/g, ' ').trim() : '',
      } : null,
      actions: Array.from(block.querySelectorAll('.report-actions [data-action]')).map(b => ({
        action: b.dataset.action,
        disabled: Boolean(b.disabled),
      })),
    };
  });
  const snapshotReport = (id) => page.evaluate((sid) => {
    const s = window.__OLM.state.sessions.find(x => x.id === sid);
    if (!s) return { missing: true };
    const r = s.report || null;
    const lessons = window.__OLM.state.lessons && Array.isArray(window.__OLM.state.lessons.generated)
      ? window.__OLM.state.lessons.generated : [];
    return {
      status: s.status,
      reportSource: s.reportSource || '',
      reportError: s.reportError || null,
      report: r ? {
        version: r.version || 0,
        headline: r.headline || '',
        overview: r.overview || '',
        source: r.source || '',
        positives: Array.isArray(r.positives) ? r.positives.length : 0,
        negatives: Array.isArray(r.negatives) ? r.negatives.length : 0,
        nextSteps: Array.isArray(r.nextSteps) ? r.nextSteps.length : 0,
        questionNotes: Array.isArray(r.questionNotes) ? r.questionNotes.length : 0,
        chapters: Array.isArray(r.chapters) ? r.chapters.length : 0,
        specs: Array.isArray(r.specs) ? r.specs.length : 0,
        focusCode: r.focus && r.focus.code ? r.focus.code : '',
        focusWhy: r.focus && r.focus.why ? r.focus.why : '',
        model: r.model || '',
        confidence: r.confidence || '',
      } : null,
      generated: lessons.map(l => ({
        id: l.id,
        subject: l.subject,
        source: l.source,
        focusCode: l.focus && l.focus.code ? l.focus.code : '',
        steps: Array.isArray(l.steps) ? l.steps.map(st => st.type) : [],
      })),
    };
  }, id);
  const readStoredState = () => page.evaluate(() => {
    try {
      const raw = localStorage.getItem('olm.v1.state');
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (err) {
      return { error: String(err) };
    }
  });
  const lessonDom = () => page.evaluate(() => {
    const guide = document.querySelector('.lesson-guide.generated');
    const stage = document.querySelector('.lesson-stage');
    const title = document.querySelector('.lesson-header .display');
    const activeChip = stage ? stage.querySelector('.lesson-step-head .chip') : null;
    const next = document.querySelector('#lesson-next');
    return {
      hash: location.hash,
      title: title ? (title.textContent || '').trim() : '',
      guideText: guide ? (guide.textContent || '').replace(/\s+/g, ' ').trim() : '',
      guideClass: guide ? guide.className : '',
      stepChip: activeChip ? (activeChip.textContent || '').trim() : '',
      stepCount: stage && stage.querySelector('.lesson-step-count') ? (stage.querySelector('.lesson-step-count').textContent || '').trim() : '',
      proseTerms: stage ? stage.querySelectorAll('.lesson-prose .term').length : 0,
      nextDisabled: next ? Boolean(next.disabled) : null,
      nextAction: next ? next.dataset.action : '',
      complete: Boolean(document.querySelector('.lesson-complete')),
    };
  });
  const walkLesson = async (stepTypes) => {
    let passed = true;
    let detail = '';
    let termsOnExplain = 0;
    for (let index = 0; index < stepTypes.length; index++) {
      const type = stepTypes[index];
      try {
        if (type === 'explain') {
          termsOnExplain = await page.locator('.lesson-prose .term').count();
          await page.locator('[data-action="lesson-ack"]').click();
        } else if (type === 'hook' || type === 'check') {
          await page.locator('[data-action="lesson-choice"][data-choice="1"]').click();
        } else if (type === 'apply') {
          await page.fill('#lesson-apply', 'Stub answer: the resultant force changes velocity and acceleration has the unit m/s squared.');
          await page.locator('[data-action="lesson-reveal"]').click();
        } else if (type === 'teach') {
          await page.fill('#lesson-teach', 'My explanation: the resultant force changes velocity, and acceleration is measured in metres per second squared.');
          const rubric = page.locator('.lesson-rubric input[data-rubric]');
          await rubric.nth(0).check();
          await rubric.nth(1).check();
        }
        await page.waitForTimeout(130);
        if (!(await page.locator('#lesson-next').isEnabled())) {
          throw new Error(`step ${index + 1} (${type}) did not unlock Next`);
        }
        await page.locator('#lesson-next').click();
        await page.waitForTimeout(150);
      } catch (err) {
        passed = false;
        detail = err.message.split('\n')[0];
        break;
      }
    }
    return { passed, detail, termsOnExplain };
  };

  /*
   * Start a full bank mock, type answers into the first two parts, answer and
   * self-mark the third part after revealing its scheme, snapshot the expected
   * refs, then finish and return { id, plan }.
   */
  const finishNewMock = async () => {
    await goto('#mocks');
    await page.waitForSelector('[data-action="start-full-mock"][data-paper="mock1p"]', { timeout: 10000 });
    await page.click('[data-action="start-full-mock"][data-paper="mock1p"]');
    await page.waitForSelector('#qcard', { timeout: 15000 });
    await page.waitForTimeout(200);

    await page.fill('#answer-input', 'Acceleration is 2.0 m/s^2 from a = v/t.');
    await page.click('.qnav.top [data-action="next-question"]');
    await page.waitForTimeout(350);

    await page.fill('#answer-input', 'The force is 12 N from F = ma.');
    await page.click('.qnav.top [data-action="next-question"]');
    await page.waitForTimeout(350);

    await page.fill('#answer-input', 'Part three answer with units included.');
    await page.click('[data-action="show-scheme"]');
    await page.waitForSelector('#scheme', { timeout: 5000 });
    const scoreBtn = page.locator('#scheme .self-mark .score-btn[data-score="1"]');
    if (await scoreBtn.count()) {
      await scoreBtn.first().click();
      await page.click('#scheme .self-mark [data-action="save-mark"]');
      await page.waitForTimeout(250);
    }

    const plan = await page.evaluate(() => {
      const st = window.__OLM.state;
      const s = st.sessions.find(x => x.id === st.activeSessionId);
      if (!s) return null;
      const data = window.__OLM.data();
      const byKey = new Map(data.questions.map(q => [q.key, q]));
      const units = [];
      for (const key of s.questionKeys) {
        const q = byKey.get(key);
        if (!q) continue;
        if (Array.isArray(q.parts) && q.parts.length > 1) {
          q.parts.forEach((part, i) => units.push({ key: key + '#' + (i + 1), label: part.label || '' }));
        } else {
          units.push({ key, label: '' });
        }
      }
      const attempts = st.attempts.filter(a => a.sessionId === s.id);
      const rows = units.map((u, i) => {
        const a = attempts.find(x => x.key === u.key);
        return {
          index: i,
          ref: String(i + 1) + String(u.label || ''),
          key: u.key,
          answered: Boolean(a && String(a.answer || '').trim()),
          marked: Boolean(a && Number.isFinite(a.awarded)),
          awarded: a && Number.isFinite(a.awarded) ? a.awarded : null,
          markedMode: a ? (a.markedMode || '') : '',
          answer: a ? String(a.answer || '') : '',
        };
      });
      return {
        id: s.id,
        total: rows.length,
        rows,
        expected: rows.filter(r => r.answered && !r.marked).map(r => ({ ref: r.ref, key: r.key, answer: r.answer })),
        marked: rows.filter(r => r.marked).map(r => ({ ref: r.ref, key: r.key, awarded: r.awarded, markedMode: r.markedMode })),
        markedRefs: rows.filter(r => r.marked).map(r => r.ref),
        unansweredRefs: rows.filter(r => !r.answered).map(r => r.ref),
        answeredRefs: rows.filter(r => r.answered).map(r => r.ref),
      };
    });

    await page.locator('.palette-btn').last().click();
    await page.waitForTimeout(300);
    await page.click('.qnav.top [data-action="next-question"]');
    await page.waitForSelector('.modal', { timeout: 5000 });
    await page.click('[data-action="confirm-finish"]');
    await page.waitForFunction(() => location.hash.startsWith('#review/'), null, { timeout: 15000 });
    const hash = await page.evaluate(() => location.hash);
    const id = hash.split('/')[1] || '';
    return { id, plan };
  };

  /* ---------- clean slate ---------- */
  await goto('#home');
  await page.evaluate(() => localStorage.removeItem('olm.v1.state'));
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(250);

  /* ================================================================ */
  /* Mock A: happy path (2 answered unmarked + 1 self-marked part)     */
  /* ================================================================ */
  const mockA = await finishNewMock();
  const hashA = await page.evaluate(() => location.hash);
  ok('finish lands on #review/<id>', Boolean(mockA.id) && hashA === '#review/' + mockA.id, hashA);
  ok('mock has the expected answer/mark setup',
    Boolean(mockA.plan) && mockA.plan.expected.length === 2 && mockA.plan.marked.length === 1,
    mockA.plan ? `expected=${mockA.plan.expected.map(e => e.ref).join(',')} marked=${mockA.plan.marked.map(m => m.ref + ':' + m.markedMode).join(',')}` : 'no plan');

  const aReady = await waitFor((id) => {
    const s = window.__OLM.state.sessions.find(x => x.id === id);
    const meta = document.querySelector('#mock-report .report-meta');
    return Boolean(s && s.report && s.report.source === 'ai' && meta && meta.textContent.includes('AI examiner'));
  }, mockA.id, 20000);
  await waitBusyHidden();
  await page.waitForTimeout(150);

  const domA = await domReport();
  const stateA = await snapshotReport(mockA.id);

  /* ---------- 1. report block + diagnosis on review ---------- */
  ok('[1] review renders #mock-report', aReady && Boolean(domA), domA ? `headline="${domA.headline}"` : 'block missing');
  ok('[1] report headline and overview come from the AI reply',
    Boolean(domA && domA.headline === 'Stub examiner report' && /Stub overview: \d+ chapter\(s\) and \d+ spec point\(s\)/.test(domA.overview)),
    domA ? `headline="${domA.headline}" overview="${domA.overview}"` : 'no block');
  ok('[1] report has 3 positives, 3 negatives and 3 next steps',
    Boolean(domA && domA.good.length === 3 && domA.bad.length === 3 && domA.steps.length === 3),
    domA ? `good=${domA.good.length} bad=${domA.bad.length} steps=${domA.steps.length}` : 'no block');
  ok('[1] report renders question notes and all action buttons',
    Boolean(domA && domA.notes === 1
      && domA.actions.some(a => a.action === 'mark-ai')
      && domA.actions.some(a => a.action === 'regenerate-report')
      && domA.actions.some(a => a.action === 'local-report')),
    domA ? `notes=${domA.notes} actions=${domA.actions.map(a => a.action + (a.disabled ? ':off' : ':on')).join(',')}` : 'no block');
  ok('[1] report shows the AI source chip and meta',
    Boolean(domA && domA.chip === 'AI examiner' && domA.meta.includes('AI examiner') && domA.meta.includes('stub')),
    domA ? `chip="${domA.chip}" meta="${domA.meta}"` : 'no block');
  ok('[1] AI report has no error notice',
    !stateA.reportError && Boolean(domA && !domA.errorVisible),
    `reportError=${JSON.stringify(stateA.reportError)} errorVisible=${domA?.errorVisible}`);
  ok('[1] report version is 2 with chapters and specs merged',
    Boolean(stateA.report && stateA.report.version === 2 && stateA.report.chapters >= 1 && stateA.report.specs >= 1),
    `version=${stateA.report?.version} chapters=${stateA.report?.chapters} specs=${stateA.report?.specs}`);
  const aboveList = await page.evaluate(() => {
    const report = document.querySelector('#mock-report');
    const list = document.querySelector('.review-list');
    if (!report || !list) return false;
    return Boolean(report.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING);
  });
  ok('[1] report block sits above the review question list', aboveList);

  const payloadA = reportBodies[0] || {};
  const payloadChaptersA = Array.isArray(payloadA.chapters) ? payloadA.chapters : [];
  const payloadSpecsA = Array.isArray(payloadA.specs) ? payloadA.specs : [];
  const stubFocusA = reportCalls[0] && reportCalls[0].report.focus ? reportCalls[0].report.focus : null;
  ok('[1] report payload carries chapters and specs with marks',
    payloadChaptersA.length >= 1 && payloadSpecsA.length >= 1
      && payloadChaptersA.every(c => c.name && Number(c.possible) > 0 && Array.isArray(c.refs))
      && payloadSpecsA.every(s => /^\d+\.\d+[A-Z]?$/.test(s.code) && Number(s.possible) > 0 && Array.isArray(s.refs)),
    `chapters=${payloadChaptersA.length} specs=${payloadSpecsA.length}`);
  ok('[1] chapter diagnosis rows match the payload chapters',
    Boolean(domA && domA.chapterRows.length === payloadChaptersA.length && domA.chapterRows.length >= 1
      && domA.chapterRows.every(row => payloadChaptersA.some(c => c.name === row.name) && /%/.test(row.pct) && /marks/.test(row.text))),
    domA ? `rows=${domA.chapterRows.map(r => `${r.name}:${r.pct}`).join(' | ')} payload=${payloadChaptersA.map(c => `${c.name}:${c.accuracy}%`).join(' | ')}` : 'no block');
  ok('[1] spec diagnosis rows match the payload specs',
    Boolean(domA && domA.specRows.length >= 1 && domA.specRows.length <= 5 && domA.specRows.length <= payloadSpecsA.length
      && domA.specRows.every(row => payloadSpecsA.some(s => s.code === row.code) && /%/.test(row.text))),
    domA ? `rows=${domA.specRows.map(r => r.code + (r.focus ? '*' : '')).join(',')} payload=${payloadSpecsA.map(s => s.code).join(',')}` : 'no block');
  ok('[1] focus card names the weakest spec with evidence and action',
    Boolean(domA && domA.focus && stubFocusA && domA.focus.code === stubFocusA.code
      && domA.focus.why.includes('Stub why') && domA.focus.action.includes('Stub action')
      && domA.focus.buildAction && !domA.focus.buildDisabled
      && /Build targeted lesson/.test(domA.focus.buildText) && !domA.focus.savedHref),
    domA && domA.focus ? `code=${domA.focus.code} why="${domA.focus.why}" build="${domA.focus.buildText}" saved="${domA.focus.savedHref}"` : 'no focus card');
  ok('[1] focus spec row is highlighted in the spec list',
    Boolean(domA && domA.focus && domA.specRows.some(row => row.code === domA.focus.code && row.focus)
      && domA.specRows.filter(row => row.focus).length === 1),
    domA ? domA.specRows.filter(r => r.focus).map(r => r.code).join(',') : 'no block');

  /* ---------- 2. mock-mark contract + AI source ---------- */
  const markItemsA = markCalls.slice(0, 1).flatMap(c => Array.isArray(c.items) ? c.items : []);
  const markRefsA = markItemsA.map(i => i.ref);
  const expectedA = mockA.plan ? mockA.plan.expected.map(e => e.ref) : [];
  const expectedASorted = expectedA.slice().sort();
  const gotASorted = markRefsA.slice().sort();
  ok('[2] mock-mark receives only the 2 answered unmarked parts',
    markCalls.length === 1 && gotASorted.length === expectedA.length && gotASorted.every((r, i) => r === expectedASorted[i]),
    `expected=${expectedA.join(',')} got=${markRefsA.join(',')} calls=${markCalls.length}`);
  ok('[2] mock-mark excludes the already-marked part',
    Boolean(mockA.plan) && !markRefsA.some(r => mockA.plan.markedRefs.includes(r)),
    mockA.plan ? `marked=${mockA.plan.markedRefs.join(',')} sent=${markRefsA.join(',')}` : 'no plan');
  ok('[2] mock-mark excludes unanswered parts and empty answers',
    Boolean(mockA.plan) && markItemsA.length === 2 && markItemsA.every(i => String(i.answer || '').trim().length > 0 && !mockA.plan.unansweredRefs.includes(i.ref)),
    mockA.plan ? `items=${markItemsA.length} unanswered=${mockA.plan.unansweredRefs.length}` : 'no plan');
  ok('[2] mock-mark sends at most 10 items per request',
    markCalls.length >= 1 && markCalls.every(c => Array.isArray(c.items) && c.items.length >= 1 && c.items.length <= 10),
    `sizes=${markCalls.map(c => Array.isArray(c.items) ? c.items.length : 'none').join(',')}`);
  ok('[2] mock-mark items carry ref, question, markScheme, marks and topic',
    markItemsA.length === 2 && markItemsA.every(i => i.ref && String(i.question || '').length > 0 && String(i.markScheme || '').length > 0 && Number(i.marks) > 0 && typeof i.topic === 'string'),
    markItemsA.map(i => `${i.ref}:q${String(i.question || '').length}/s${String(i.markScheme || '').length}/m${i.marks}`).join(' '));

  const afterMarkA = await page.evaluate(({ id, expected, marked }) => {
    const st = window.__OLM.state;
    const s = st.sessions.find(x => x.id === id);
    const attempts = st.attempts.filter(a => a.sessionId === id);
    return {
      ai: expected.map(e => {
        const a = attempts.find(x => x.key === e.key);
        return { ref: e.ref, awarded: a ? a.awarded : null, markedMode: a ? (a.markedMode || '') : '' };
      }),
      self: marked.map(m => {
        const a = attempts.find(x => x.key === m.key);
        return { ref: m.ref, awarded: a ? a.awarded : null, markedMode: a ? (a.markedMode || '') : '' };
      }),
      reportSource: s ? (s.reportSource || '') : '',
      report: s && s.report ? { source: s.report.source, headline: s.report.headline } : null,
    };
  }, { id: mockA.id, expected: mockA.plan ? mockA.plan.expected : [], marked: mockA.plan ? mockA.plan.marked : [] });
  ok('[2] AI marking was recorded on the 2 answered unmarked parts',
    afterMarkA.ai.length === 2 && afterMarkA.ai.every(a => a.awarded === 1 && a.markedMode === 'ai'),
    JSON.stringify(afterMarkA.ai));
  ok('[2] self-marked part keeps its manual mark',
    afterMarkA.self.length === 1 && afterMarkA.self.every(a => a.awarded === 1 && a.markedMode === 'self'),
    JSON.stringify(afterMarkA.self));
  ok('[2] session.report.source === "ai" after the report call',
    Boolean(stateA.report && stateA.report.source === 'ai' && stateA.reportSource === 'ai' && afterMarkA.reportSource === 'ai'),
    `report=${JSON.stringify(stateA.report && { source: stateA.report.source, headline: stateA.report.headline })} reportSource=${stateA.reportSource}`);
  ok('[2] mock-report receives the full paper payload with chapter/spec mapping',
    reportBodies.length === 1 && Boolean(mockA.plan) && Array.isArray(reportBodies[0].questions) && reportBodies[0].questions.length === mockA.plan.total
      && reportBodies[0].score && reportBodies[0].score.totalQuestions === mockA.plan.total
      && reportBodies[0].questions.every(q => mockA.plan.rows.some(r => r.ref === q.ref) && typeof q.chapter === 'string' && Array.isArray(q.spec) && 'scheme' in q),
    reportBodies.length ? `calls=${reportBodies.length} questions=${reportBodies[0].questions?.length}/${mockA.plan?.total} scoreTotal=${reportBodies[0].score?.totalQuestions}` : 'no report call');

  /* ---------- 3. local diagnosis rebuild ---------- */
  const oldBlock = await page.locator('#mock-report').elementHandle();
  const localClick = await page.locator('#mock-report [data-action="local-report"]').click().then(() => true).catch(() => false);
  const localReady = localClick && await waitFor((id) => {
    const s = window.__OLM.state.sessions.find(x => x.id === id);
    const meta = document.querySelector('#mock-report .report-meta');
    return Boolean(s && s.report && s.report.source === 'local' && meta && meta.textContent.includes('Local diagnosis') && !s.reportStatus);
  }, mockA.id, 8000);
  await page.waitForTimeout(150);
  const domLocal = await domReport();
  const stateLocal = await snapshotReport(mockA.id);
  const oldDetached = oldBlock ? await oldBlock.evaluate(el => !el.isConnected) : false;
  const localHeadline = stateLocal.report ? stateLocal.report.headline : '';
  const localFocusCode = domLocal && domLocal.focus ? domLocal.focus.code : '';

  ok('[3] local-report rebuilds a local diagnosis',
    localReady && Boolean(stateLocal.report && stateLocal.report.source === 'local' && stateLocal.reportSource === 'local' && stateLocal.report.version === 2),
    `clicked=${localClick} ready=${localReady} report=${JSON.stringify(stateLocal.report && { source: stateLocal.report.source, headline: stateLocal.report.headline, version: stateLocal.report.version })} reportSource=${stateLocal.reportSource}`);
  ok('[3] local report block re-renders in place',
    oldDetached && Boolean(domLocal) && domLocal.headline !== domA.headline && domLocal.headline === localHeadline,
    `detached=${oldDetached} before="${domA.headline}" after="${domLocal ? domLocal.headline : ''}"`);
  ok('[3] local diagnosis names the chapter, spec, focus and overview',
    Boolean(domLocal && domLocal.chapterRows.length >= 1 && domLocal.specRows.length >= 1 && domLocal.focus
      && localFocusCode && domLocal.focus.why.length > 0 && domLocal.focus.action.length > 0
      && /Sampled|weakest|priority|spec/.test(domLocal.overview)),
    domLocal ? `overview="${domLocal.overview.slice(0, 140)}" chapters=${domLocal.chapterRows.length} specs=${domLocal.specRows.length} focus=${localFocusCode}` : 'no block');
  ok('[3] local report has 1..6 secure/fix/next items',
    Boolean(domLocal && domLocal.good.length >= 1 && domLocal.good.length <= 6
      && domLocal.bad.length >= 1 && domLocal.bad.length <= 6
      && domLocal.steps.length >= 1 && domLocal.steps.length <= 6),
    domLocal ? `good=${domLocal.good.length} bad=${domLocal.bad.length} steps=${domLocal.steps.length}` : 'no block');
  ok('[3] local report shows the local chip and clears the error notice',
    Boolean(domLocal && domLocal.chip === 'Local diagnosis' && domLocal.source === 'local' && !domLocal.errorVisible && !stateLocal.reportError),
    `chip="${domLocal?.chip}" source="${domLocal?.source}" errorVisible=${domLocal?.errorVisible} reportError=${JSON.stringify(stateLocal.reportError)}`);
  ok('[3] local focus card offers Build targeted lesson',
    Boolean(domLocal && domLocal.focus && domLocal.focus.buildAction && !domLocal.focus.buildDisabled && /Build targeted lesson/.test(domLocal.focus.buildText)),
    domLocal && domLocal.focus ? domLocal.focus.buildText : 'no focus card');

  /* ---------- 4. targeted lesson: AI path ---------- */
  const beforeLesson = await snapshotReport(mockA.id);
  ok('[4] no generated lesson exists before building one', beforeLesson.generated.length === 0, JSON.stringify(beforeLesson.generated));
  const buildClick = await page.locator('#report-focus [data-action="build-targeted-lesson"]').click().then(() => true).catch(() => false);
  const lessonOpened = buildClick && await waitFor(() => location.hash.startsWith('#lesson/gen-') && Boolean(document.querySelector('.lesson-stage')), null, 15000);
  await page.waitForTimeout(200);
  const aiLessonDom = await lessonDom();
  const aiLessonId = aiLessonDom.hash.startsWith('#lesson/') ? aiLessonDom.hash.slice('#lesson/'.length) : '';
  const targetedA = targetedBodies[0] || {};
  const evidenceA = Array.isArray(targetedA.evidence) ? targetedA.evidence : [];
  ok('[4] Build targeted lesson navigates to the generated lesson',
    lessonOpened && /^gen-physics-/.test(aiLessonId) && Boolean(mockA.id),
    `clicked=${buildClick} opened=${lessonOpened} hash="${aiLessonDom.hash}"`);
  ok('[4] /api/targeted-lesson receives focus, spec codes and real answer evidence',
    targetedBodies.length === 1 && targetedA.subject === 'physics'
      && targetedA.focus && targetedA.focus.code === localFocusCode
      && String(targetedA.focus.why || '').length > 0 && String(targetedA.focus.action || '').length > 0
      && Array.isArray(targetedA.specCodes) && targetedA.specCodes.includes(localFocusCode)
      && targetedA.mode === 'ai' && evidenceA.length >= 1
      && evidenceA.every(e => e.ref && typeof e.question === 'string' && typeof e.scheme === 'string' && Number(e.marks) > 0 && 'awarded' in e)
      && evidenceA.some(e => String(e.answer || '').trim().length > 0),
    targetedA.focus ? `focus=${targetedA.focus.code} specs=${targetedA.specCodes} evidence=${evidenceA.map(e => `${e.ref}:${e.awarded}/${e.marks}`).join(',')}` : 'no targeted call');
  ok('[4] generated lesson shows the AI tutor banner with master-guide source',
    /AI tutor lesson/.test(aiLessonDom.guideText) && /stub-model/.test(aiLessonDom.guideText)
      && aiLessonDom.guideText.includes(`spec ${localFocusCode}`)
      && aiLessonDom.guideText.includes(`Master guide: Spec ${localFocusCode}: Stub guide section for ${localFocusCode}`),
    `guide="${aiLessonDom.guideText}"`);
  ok('[4] generated AI lesson starts with the hook and all 6 steps',
    aiLessonDom.stepChip === 'Predict' && aiLessonDom.stepCount === '1 / 6' && aiLessonDom.nextDisabled === true,
    `chip="${aiLessonDom.stepChip}" count="${aiLessonDom.stepCount}" nextDisabled=${aiLessonDom.nextDisabled}`);
  const aiWalk = await walkLesson(['hook', 'explain', 'check', 'apply', 'teach', 'recap']);
  await page.waitForTimeout(180);
  const aiDoneDom = await lessonDom();
  const stateLessonAI = await snapshotReport(mockA.id);
  ok('[4] all 6 generated lesson steps unlock, complete and keep terms decorated',
    aiWalk.passed && aiDoneDom.complete && aiWalk.termsOnExplain >= 1,
    `${aiWalk.detail || 'walked'} complete=${aiDoneDom.complete} explainTerms=${aiWalk.termsOnExplain}`);
  ok('[4] generated AI lesson is persisted in state and localStorage',
    stateLessonAI.generated.length === 1
      && stateLessonAI.generated[0].id === aiLessonId
      && stateLessonAI.generated[0].source === 'ai'
      && stateLessonAI.generated[0].focusCode === localFocusCode
      && stateLessonAI.generated[0].steps.join(',') === 'hook,explain,check,apply,teach,recap',
    JSON.stringify(stateLessonAI.generated));
  const lsAfterAI = await readStoredState();
  const lsLessonAI = lsAfterAI && Array.isArray(lsAfterAI.lessons?.generated) ? lsAfterAI.lessons.generated[0] : null;
  ok('[4] localStorage olm.v1.state stores the generated lesson',
    Boolean(lsLessonAI && lsLessonAI.id === aiLessonId && lsLessonAI.source === 'ai' && lsLessonAI.focus?.code === localFocusCode),
    lsLessonAI ? `${lsLessonAI.id} ${lsLessonAI.source} ${lsLessonAI.focus?.code}` : 'not stored');
  ok('[4] completion screen keeps the generated lesson banner',
    aiDoneDom.complete && /AI tutor lesson/.test(aiDoneDom.guideText),
    `complete=${aiDoneDom.complete} guide="${aiDoneDom.guideText.slice(0, 80)}"`);

  /* ---------- 5. generated lesson survives reload; review link appears ---------- */
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('.lesson-complete', { timeout: 15000 });
  const reloadLessonDom = await lessonDom();
  ok('[5] generated lesson survives reload at #lesson/<id>',
    reloadLessonDom.complete && /AI tutor lesson/.test(reloadLessonDom.guideText) && reloadLessonDom.hash === `#lesson/${aiLessonId}`,
    `hash="${reloadLessonDom.hash}" complete=${reloadLessonDom.complete}`);
  await goto('#review/' + mockA.id);
  await page.waitForSelector('#mock-report', { timeout: 15000 });
  await page.waitForTimeout(150);
  const domReviewSaved = await domReport();
  ok('[5] saved lesson is linked from the report focus card',
    Boolean(domReviewSaved && domReviewSaved.focus && domReviewSaved.focus.savedHref === `#lesson/${aiLessonId}`
      && /Open saved lesson/.test(domReviewSaved.focus.savedText) && /AI/.test(domReviewSaved.focus.savedText)
      && /Rebuild targeted lesson/.test(domReviewSaved.focus.buildText)),
    domReviewSaved && domReviewSaved.focus ? `href="${domReviewSaved.focus.savedHref}" text="${domReviewSaved.focus.savedText}" build="${domReviewSaved.focus.buildText}"` : 'no focus');

  /* ---------- 4b. targeted lesson: local fallback path ---------- */
  targetedMode = 'fallback';
  const rebuildClick = await page.locator('#report-focus [data-action="build-targeted-lesson"]').click().then(() => true).catch(() => false);
  const fallbackOpened = rebuildClick && await waitFor(() => location.hash.startsWith('#lesson/gen-') && Boolean(document.querySelector('.lesson-stage')), null, 15000);
  await page.waitForTimeout(200);
  const fallbackDom = await lessonDom();
  const fallbackId = fallbackDom.hash.startsWith('#lesson/') ? fallbackDom.hash.slice('#lesson/'.length) : '';
  ok('[4b] fallback targeted lesson opens with the local guide banner and reason',
    fallbackOpened && fallbackId !== aiLessonId
      && /Local guide lesson/.test(fallbackDom.guideText)
      && /AI unavailable: Stub AI unavailable\./.test(fallbackDom.guideText)
      && /Master guide:/.test(fallbackDom.guideText),
    `opened=${fallbackOpened} hash="${fallbackDom.hash}" guide="${fallbackDom.guideText}"`);
  ok('[4b] fallback lesson has 4 steps starting at explain',
    fallbackDom.stepChip === 'Learn' && fallbackDom.stepCount === '1 / 4' && fallbackDom.proseTerms >= 1,
    `chip="${fallbackDom.stepChip}" count="${fallbackDom.stepCount}" terms=${fallbackDom.proseTerms}`);
  const fallbackWalk = await walkLesson(['explain', 'apply', 'teach', 'recap']);
  await page.waitForTimeout(180);
  const fallbackDoneDom = await lessonDom();
  const stateLessonFallback = await snapshotReport(mockA.id);
  ok('[4b] fallback lesson completes explain/apply/teach/recap and decorates terms',
    fallbackWalk.passed && fallbackDoneDom.complete && fallbackWalk.termsOnExplain >= 1,
    `${fallbackWalk.detail || 'walked'} complete=${fallbackDoneDom.complete} explainTerms=${fallbackWalk.termsOnExplain}`);
  ok('[4b] fallback replaces the same-focus AI lesson with one local lesson',
    stateLessonFallback.generated.length === 1
      && stateLessonFallback.generated[0].id === fallbackId
      && stateLessonFallback.generated[0].source === 'local'
      && stateLessonFallback.generated[0].steps.join(',') === 'explain,apply,teach,recap',
    JSON.stringify(stateLessonFallback.generated));
  targetedMode = 'ai';

  await goto('#review/' + mockA.id);
  await page.waitForSelector('#mock-report', { timeout: 15000 });
  await page.waitForTimeout(150);
  const domReviewLocalSaved = await domReport();
  ok('[4b] report focus link now marks the saved lesson as local',
    Boolean(domReviewLocalSaved && domReviewLocalSaved.focus
      && domReviewLocalSaved.focus.savedHref === `#lesson/${fallbackId}`
      && /Open saved lesson/.test(domReviewLocalSaved.focus.savedText) && /local/.test(domReviewLocalSaved.focus.savedText)),
    domReviewLocalSaved && domReviewLocalSaved.focus ? `href="${domReviewLocalSaved.focus.savedHref}" text="${domReviewLocalSaved.focus.savedText}"` : 'no focus');

  /* ---------- 6. report + saved lesson persist across reload ---------- */
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('#mock-report .report-head .card-title', { timeout: 15000 });
  await page.waitForTimeout(200);
  const hashReload = await page.evaluate(() => location.hash);
  const domReload = await domReport();
  const stateReload = await snapshotReport(mockA.id);
  const lsReport = await page.evaluate((id) => {
    try {
      const raw = localStorage.getItem('olm.v1.state');
      if (!raw) return { found: false };
      const parsed = JSON.parse(raw);
      const s = (parsed.sessions || []).find(x => x.id === id);
      return {
        found: Boolean(s),
        headline: s && s.report ? s.report.headline : '',
        source: s && s.report ? s.report.source : '',
        reportSource: s ? (s.reportSource || '') : '',
        focusCode: s && s.report && s.report.focus ? s.report.focus.code : '',
      };
    } catch (err) {
      return { found: false, error: String(err) };
    }
  }, mockA.id);

  ok('[6] reload stays on #review/<id>', hashReload === '#review/' + mockA.id, hashReload);
  ok('[6] report block survives reload with the same local diagnosis',
    Boolean(domReload) && domReload.headline === localHeadline
      && Boolean(stateReload.report && stateReload.report.headline === localHeadline && stateReload.report.source === 'local'),
    `expected="${localHeadline}" dom="${domReload ? domReload.headline : ''}" state="${stateReload.report ? stateReload.report.headline : ''}"`);
  ok('[6] reloaded report keeps diagnosis rows and the saved lesson link',
    Boolean(domReload && domReload.chip === 'Local diagnosis' && domReload.chapterRows.length >= 1 && domReload.specRows.length >= 1
      && domReload.focus && domReload.focus.savedHref === `#lesson/${fallbackId}`),
    `chip="${domReload?.chip}" chapters=${domReload?.chapterRows.length} specs=${domReload?.specRows.length} saved="${domReload?.focus?.savedHref}"`);
  ok('[6] report is persisted in localStorage olm.v1.state',
    lsReport.found && lsReport.headline === localHeadline && lsReport.source === 'local' && lsReport.reportSource === 'local' && lsReport.focusCode === localFocusCode,
    JSON.stringify(lsReport));

  /* ---------- 7. summary shows the report block ---------- */
  const summaryClick = await page.locator('.session-top [data-action="open-summary"]').click().then(() => true).catch(() => false);
  const summaryReady = summaryClick && await waitFor(() => Boolean(document.querySelector('.summary-hero') && document.querySelector('#mock-report .report-head .card-title')), null, 15000);
  await page.waitForTimeout(200);
  const hashSummary = await page.evaluate(() => location.hash);
  const domSummary = await domReport();
  ok('[7] summary shows the report block',
    summaryReady && Boolean(domSummary) && hashSummary === '#summary/' + mockA.id,
    `hash=${hashSummary} headline="${domSummary ? domSummary.headline : ''}"`);
  ok('[7] summary report keeps the same headline, source and diagnosis',
    Boolean(domSummary && domSummary.headline === localHeadline && domSummary.chip === 'Local diagnosis'
      && domSummary.chapterRows.length >= 1 && domSummary.specRows.length >= 1 && domSummary.focus),
    `expected="${localHeadline}" dom="${domSummary ? domSummary.headline : ''}" chip="${domSummary?.chip}"`);
  ok('[7] summary report has diagnosis rows and the saved lesson link',
    Boolean(domSummary && domSummary.focus && domSummary.focus.savedHref === `#lesson/${fallbackId}`
      && domSummary.good.length >= 1 && domSummary.bad.length >= 1 && domSummary.steps.length >= 1),
    domSummary ? `saved="${domSummary.focus?.savedHref}" good=${domSummary.good.length} bad=${domSummary.bad.length} steps=${domSummary.steps.length}` : 'no block');

  /* ---------- 7b. regenerate report ---------- */
  const callsBeforeRegen = reportBodies.length;
  const regenBtn = page.locator('#mock-report [data-action="regenerate-report"]');
  const regenEnabled = await regenBtn.isEnabled().catch(() => false);
  const regenClicked = regenEnabled && await regenBtn.click().then(() => true).catch(() => false);
  const expectedRegenHeadline = `Stub examiner report v${callsBeforeRegen + 1}`;
  const regenReady = regenClicked && await waitFor(({ id, headline }) => {
    const s = window.__OLM.state.sessions.find(x => x.id === id);
    const node = document.querySelector('#mock-report .report-head .card-title');
    const meta = document.querySelector('#mock-report .report-meta');
    return Boolean(s && s.report && s.report.source === 'ai' && s.report.headline === headline
      && node && (node.textContent || '').trim() === headline
      && meta && meta.textContent.includes('AI examiner') && !s.reportStatus);
  }, { id: mockA.id, headline: expectedRegenHeadline }, 15000);
  await waitBusyHidden();
  await page.waitForTimeout(200);
  const domRegen = await domReport();
  const stateRegen = await snapshotReport(mockA.id);
  ok('[7b] regenerate-report re-calls /api/mock-report',
    regenClicked && reportBodies.length === callsBeforeRegen + 1,
    `enabled=${regenEnabled} clicked=${regenClicked} callsBefore=${callsBeforeRegen} after=${reportBodies.length} calls=${reportBodies.map(b => b.title || '').join('|')}`);
  ok('[7b] regenerate replaces the report with the new stubbed headline',
    regenReady && Boolean(stateRegen.report && stateRegen.report.headline === expectedRegenHeadline && domRegen && domRegen.headline === expectedRegenHeadline),
    `expected="${expectedRegenHeadline}" state="${stateRegen.report ? stateRegen.report.headline : ''}" dom="${domRegen ? domRegen.headline : ''}"`);
  ok('[7b] regenerated report keeps 3/3/3, diagnosis rows, AI source and saved lesson link',
    Boolean(domRegen && domRegen.good.length === 3 && domRegen.bad.length === 3 && domRegen.steps.length === 3
      && domRegen.chip === 'AI examiner' && domRegen.chapterRows.length >= 1 && domRegen.specRows.length >= 1
      && domRegen.focus && domRegen.focus.why.includes('Stub why')
      && domRegen.focus.savedHref === `#lesson/${fallbackId}`
      && stateRegen.report && stateRegen.report.source === 'ai'),
    `good=${domRegen?.good.length} bad=${domRegen?.bad.length} steps=${domRegen?.steps.length} chip="${domRegen?.chip}" chapters=${domRegen?.chapterRows.length} specs=${domRegen?.specRows.length} saved="${domRegen?.focus?.savedHref}" source=${stateRegen.report?.source}`);

  /* ================================================================ */
  /* 8. Failure path: /api/mock-mark returns 500                      */
  /* ================================================================ */
  expected500 = true;
  markMode = 'fail';
  reportMode = 'ok';
  const markCallsBeforeB = markCalls.length;
  const reportCallsBeforeB = reportBodies.length;
  const mockB = await finishNewMock();
  const bWait = await waitFor((id) => {
    const s = window.__OLM.state.sessions.find(x => x.id === id);
    const meta = document.querySelector('#mock-report .report-meta');
    const err = document.querySelector('#mock-report .report-error');
    const busy = document.querySelector('#busy-overlay');
    return Boolean(s && s.report && s.report.source === 'local' && s.reportError && meta && meta.textContent.includes('Local diagnosis')
      && err && !s.reportStatus && (!busy || busy.hidden));
  }, mockB.id, 20000);
  await waitBusyHidden();
  await page.waitForTimeout(150);
  const domB = await domReport();
  const stateB = await snapshotReport(mockB.id);
  const markCallsB = markCalls.slice(markCallsBeforeB);
  const bMarkItems = markCallsB.flatMap(c => Array.isArray(c.items) ? c.items : []);
  const bExpectedRefs = mockB.plan ? mockB.plan.expected.map(e => e.ref).sort() : [];
  const bGotRefs = Array.from(new Set(bMarkItems.map(i => i.ref))).sort();
  const bUnmarkedLeft = await page.evaluate((id) => {
    const st = window.__OLM.state;
    const s = st.sessions.find(x => x.id === id);
    const attempts = st.attempts.filter(a => a.sessionId === id);
    const data = window.__OLM.data();
    const byKey = new Map(data.questions.map(q => [q.key, q]));
    const units = [];
    for (const key of (s ? s.questionKeys : [])) {
      const q = byKey.get(key);
      if (!q) continue;
      if (Array.isArray(q.parts) && q.parts.length > 1) q.parts.forEach((part, i) => units.push(key + '#' + (i + 1)));
      else units.push(key);
    }
    return units.map(key => {
      const a = attempts.find(x => x.key === key);
      return {
        answered: Boolean(a && String(a.answer || '').trim()),
        marked: Boolean(a && Number.isFinite(a.awarded)),
        awarded: a && Number.isFinite(a.awarded) ? a.awarded : null,
      };
    });
  }, mockB.id);

  ok('[8] failure-test mock-mark targets only the 2 answered unmarked parts',
    Boolean(mockB.plan) && markCallsB.length >= 1 && markCallsB.length <= 2 && bGotRefs.length === bExpectedRefs.length && bGotRefs.every((r, i) => r === bExpectedRefs[i]),
    `expected=${bExpectedRefs.join(',')} got=${bGotRefs.join(',')} calls=${markCallsB.length} ready=${bWait}`);
  ok('[8] mock-report is not called when mock-mark fails',
    reportBodies.length === reportCallsBeforeB,
    `reportCalls=${reportBodies.length - reportCallsBeforeB}`);
  ok('[8] failed AI marking leaves the 2 answered parts unmarked and keeps the self-mark',
    bUnmarkedLeft.filter(r => r.answered && r.marked).length === 1
      && bUnmarkedLeft.filter(r => r.answered && !r.marked).length === 2,
    JSON.stringify(bUnmarkedLeft.filter(r => r.answered)));
  ok('[8] mock-mark failure shows .report-error on review',
    Boolean(domB && domB.errorVisible && /Stub marker is down/.test(domB.errorText)),
    `errorVisible=${domB?.errorVisible} errorText="${domB?.errorText}"`);
  ok('[8] mock-mark failure keeps the local diagnosis with chapters, specs and focus',
    Boolean(stateB.report && stateB.report.source === 'local' && stateB.reportSource === 'local' && stateB.report.version === 2
      && domB && domB.chip === 'Local diagnosis' && domB.chapterRows.length >= 1 && domB.specRows.length >= 1 && domB.focus),
    `source=${stateB.report?.source} reportSource=${stateB.reportSource} chip="${domB?.chip}" chapters=${domB?.chapterRows.length} specs=${domB?.specRows.length} focus=${domB?.focus?.code}`);
  ok('[8] failure local diagnosis has 1..6 secure/fix/next items',
    Boolean(stateB.report && stateB.report.source === 'local' && domB
      && domB.good.length >= 1 && domB.good.length <= 6
      && domB.bad.length >= 1 && domB.bad.length <= 6
      && domB.steps.length >= 1 && domB.steps.length <= 6),
    `source=${stateB.report?.source} good=${domB?.good.length} bad=${domB?.bad.length} steps=${domB?.steps.length}`);
  ok('[8] session.reportError is set after mock-mark failure',
    Boolean(stateB.reportError && /Stub marker is down/.test(String(stateB.reportError.message || ''))),
    `reportError=${JSON.stringify(stateB.reportError)}`);

  /* ---------- 8b. report failure on regenerate keeps local diagnosis ---------- */
  reportMode = 'fail';
  const reportCallsBeforeFail = reportBodies.length;
  const regenFailBtn = page.locator('#mock-report [data-action="regenerate-report"]');
  const regenFailEnabled = await regenFailBtn.isEnabled().catch(() => false);
  const regenFailClicked = regenFailEnabled && await regenFailBtn.click().then(() => true).catch(() => false);
  const regenFailWait = regenFailClicked && await waitFor(({ id, minCalls }) => {
    const s = window.__OLM.state.sessions.find(x => x.id === id);
    const err = document.querySelector('#mock-report .report-error');
    const meta = document.querySelector('#mock-report .report-meta');
    const busy = document.querySelector('#busy-overlay');
    return Boolean(s && s.report && s.report.source === 'local' && !s.reportStatus
      && s.reportError && /Stub report is down/.test(String(s.reportError.message || ''))
      && meta && meta.textContent.includes('Local diagnosis') && err
      && (!busy || busy.hidden));
  }, { id: mockB.id, minCalls: reportCallsBeforeFail + 1 }, 15000);
  const reportCallsAfterFail = reportBodies.length;
  await waitBusyHidden();
  await page.waitForTimeout(150);
  const domBFail = await domReport();
  const stateBFail = await snapshotReport(mockB.id);
  ok('[8b] a failing /api/mock-report is called on regenerate',
    regenFailClicked && reportCallsAfterFail === reportCallsBeforeFail + 1,
    `enabled=${regenFailEnabled} clicked=${regenFailClicked} calls=${reportCallsAfterFail - reportCallsBeforeFail}`);
  ok('[8b] report failure shows .report-error with the server message',
    regenFailWait && Boolean(domBFail && domBFail.errorVisible && /Stub report is down/.test(domBFail.errorText)),
    `wait=${regenFailWait} errorVisible=${domBFail?.errorVisible} text="${domBFail?.errorText}"`);
  ok('[8b] report failure falls back to the local diagnosis with rows and focus',
    Boolean(stateBFail.report && stateBFail.report.source === 'local'
      && domBFail && domBFail.chip === 'Local diagnosis'
      && domBFail.chapterRows.length >= 1 && domBFail.specRows.length >= 1 && domBFail.focus
      && domBFail.good.length >= 1 && domBFail.bad.length >= 1 && domBFail.steps.length >= 1),
    `source=${stateBFail.report?.source} chip="${domBFail?.chip}" chapters=${domBFail?.chapterRows.length} specs=${domBFail?.specRows.length} focus=${domBFail?.focus?.code} good=${domBFail?.good.length} bad=${domBFail?.bad.length} steps=${domBFail?.steps.length}`);

  /* ================================================================ */
  /* 9. Stop AI marking: cancels after the in-flight batch, no report  */
  /* ================================================================ */
  markMode = 'ok';
  reportMode = 'ok';
  markDelay = 1500;
  const reportCallsBeforeC = reportBodies.length;
  const mockC = await finishNewMock();
  const stopSeen = await waitFor(() => Boolean(document.querySelector('#report-stop')), null, 10000);
  const progressText = await page.locator('#report-progress-text').innerText().catch(() => '');
  ok('[9] stop control appears while AI is marking',
    stopSeen && Boolean(mockC.plan) && /marking/i.test(progressText),
    `stop=${stopSeen} text="${progressText}"`);
  if (stopSeen) await page.click('#report-stop');
  const stopped = await waitFor(() => {
    const st = window.__OLM.state;
    const id = location.hash.replace('#review/', '');
    const s = st.sessions.find(x => x.id === id);
    return Boolean(s && s.aiMarkRunning !== true && !s.reportStatus && s.report && s.report.source === 'local');
  }, null, 15000);
  markDelay = 0;
  await page.waitForTimeout(200);
  const stateC = await snapshotReport(mockC.id);
  const domC = await domReport();
  const savedMarksC = await page.evaluate((id) => {
    const st = window.__OLM.state;
    return st.attempts.filter(a => a.sessionId === id && Number.isFinite(a.awarded)).map(a => [a.key, a.awarded]);
  }, mockC.id);
  ok('[9] stopping skips the AI report call',
    stopped && reportBodies.length === reportCallsBeforeC,
    `stopped=${stopped} reportCalls=${reportBodies.length - reportCallsBeforeC}`);
  ok('[9] stopping keeps the answered marks already saved',
    savedMarksC.length >= 2,
    JSON.stringify(savedMarksC));
  ok('[9] stopped run keeps a local diagnosis with rows, focus and no error',
    Boolean(stateC.report && stateC.report.source === 'local' && !stateC.reportError
      && domC && domC.chip === 'Local diagnosis' && !domC.errorVisible
      && domC.chapterRows.length >= 1 && domC.specRows.length >= 1 && domC.focus
      && domC.good.length >= 1 && domC.bad.length >= 1 && domC.steps.length >= 1),
    `source=${stateC.report?.source} error=${JSON.stringify(stateC.reportError)} chip="${domC?.chip}" chapters=${domC?.chapterRows.length} specs=${domC?.specRows.length} focus=${domC?.focus?.code} good=${domC?.good.length} bad=${domC?.bad.length} steps=${domC?.steps.length}`);

  expected500 = false;

  /* ---------- 10. no unexpected runtime errors ---------- */
  const relevant = errors.filter(e => !/favicon|fonts\.googleapis|ERR_ABORTED/i.test(e));
  ok('[10] no console or page errors', relevant.length === 0, relevant.slice(0, 5).join(' | '));

  const passed = checks.filter(c => c.cond).length;
  console.log(`\n${passed}/${checks.length} checks passed`);
  await browser.close();
  process.exit(passed === checks.length ? 0 : 1);
})().catch(err => {
  console.error('FATAL', err);
  process.exit(1);
});
