'use strict';

/* Plain Node tests for assets/report.js — no dependencies.
   Contract: deterministic local post-mock diagnosis using only the payload.
   Returns {headline, overview, positives, negatives, nextSteps, focus,
   questionNotes, chapters, specs, confidence}. */

const assert = require('assert');
const path = require('path');

const reportPath = path.join(__dirname, '..', 'assets', 'report.js');
const REPORT = require(reportPath);

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log('PASS ' + name);
  } catch (err) {
    failed++;
    console.log('FAIL ' + name + '\n     ' + (err && err.message ? err.message : String(err)));
  }
}

function assertString(s, what, max) {
  assert.strictEqual(typeof s, 'string', what + ' must be a string');
  assert.ok(s.length >= 1, what + ' must be non-empty');
  assert.ok(s.length <= max, what + ' exceeds ' + max + ' chars: ' + s.length);
  assert.strictEqual(s, s.trim(), what + ' is not trimmed');
  assert.ok(!/[\r\n]/.test(s), what + ' contains a newline');
  assert.ok(!/\s{2,}/.test(s), what + ' has uncollapsed whitespace');
  assert.ok(!/[<>]/.test(s), what + ' contains HTML-ish characters: ' + s);
}

function assertList(name, arr, min, max) {
  assert.ok(Array.isArray(arr), name + ' must be an array');
  assert.ok(arr.length >= min && arr.length <= max,
    name + ' must have ' + min + '..' + max + ' items, got ' + arr.length);
  arr.forEach((item, i) => assertString(item, name + '[' + i + ']', 300));
}

function assertReportShape(r, label) {
  label = label || 'report';
  assert.ok(r && typeof r === 'object', label + ' must be an object');
  assertString(r.headline, label + '.headline', 300);
  assertString(r.overview, label + '.overview', 500);
  assertList(label + '.positives', r.positives, 1, 6);
  assertList(label + '.negatives', r.negatives, 1, 6);
  assertList(label + '.nextSteps', r.nextSteps, 1, 6);
  assert.ok(Array.isArray(r.questionNotes), label + '.questionNotes must be an array');
  assert.ok(r.questionNotes.length <= 12, label + ' has more than 12 questionNotes');
  r.questionNotes.forEach((n, i) => {
    assert.ok(n && typeof n === 'object', label + '.questionNotes[' + i + '] must be an object');
    assertString(n.ref, label + '.questionNotes[' + i + '].ref', 80);
    assertString(n.note, label + '.questionNotes[' + i + '].note', 240);
  });
  assert.ok(Array.isArray(r.chapters), label + '.chapters must be an array');
  r.chapters.forEach((c, i) => {
    assert.ok(c && c.name && c.possible > 0, label + '.chapters[' + i + '] invalid');
    assertString(c.name, label + '.chapter[' + i + '].name', 120);
    assert.ok(c.accuracy >= 0 && c.accuracy <= 100, 'chapter accuracy in 0..100');
  });
  assert.ok(Array.isArray(r.specs), label + '.specs must be an array');
  r.specs.forEach((s, i) => {
    assert.ok(s && /^\d+\.\d+[A-Z]?$/.test(s.code), label + '.specs[' + i + '] invalid code');
    assertString(s.title, label + '.spec[' + i + '].title', 200);
    assert.ok(s.possible > 0, 'spec possible marks positive');
    assert.ok(s.accuracy >= 0 && s.accuracy <= 100, 'spec accuracy in 0..100');
  });
  if (r.focus) {
    assert.ok(/^\d+\.\d+[A-Z]?$/.test(r.focus.code), 'focus code must be a spec code');
    assertString(r.focus.title, label + '.focus.title', 200);
    assert.ok(r.focus.chapter === '' || typeof r.focus.chapter === 'string', 'focus chapter string');
    if (r.focus.chapter) assertString(r.focus.chapter, label + '.focus.chapter', 200);
    assertString(r.focus.why, label + '.focus.why', 400);
    assertString(r.focus.action, label + '.focus.action', 400);
    assert.ok(r.specs.some((s) => s.code === r.focus.code), 'focus code must exist in specs');
  }
  assert.strictEqual(r.confidence, 'local');
}

function makeQuestion(overrides) {
  return Object.assign({
    ref: '1(a)',
    chapter: 'Forces & motion',
    spec: ['1.6'],
    question: 'Calculate the acceleration.',
    marks: 2,
    awarded: 1,
    answer: 'a = 4 m/s^2',
    scheme: 'gradient; acceleration; unit m/s^2',
    timeSec: 40,
    pageTurns: 0,
    revisions: 0,
    flagged: false,
    markedMode: 'self'
  }, overrides || {});
}

function makePayload(overrides) {
  return Object.assign({
    subject: 'physics',
    title: 'Paper 1P',
    score: { scored: 0, markedPossible: 0, paperMarks: 110, markedCount: 0, totalQuestions: 0 },
    telemetry: { timeSec: 0, pageTurns: 0, revisions: 0, unanswered: 0, flagged: 0 },
    topics: [],
    chapters: [],
    specs: [],
    questions: []
  }, overrides || {});
}

function chapter(name, earned, possible, refs, parts) {
  return { name, earned, possible, parts: parts == null ? (refs ? refs.length : 1) : parts, refs: refs || [] };
}

function spec(code, title, chapterName, earned, possible, refs) {
  return { code, chapter: chapterName, title, earned, possible, parts: refs ? refs.length : 1, refs: refs || [] };
}

const WEAK_PAYLOAD = {
  subject: 'biology',
  title: 'Biology mock',
  score: { scored: 9, markedPossible: 16, paperMarks: 40, markedCount: 4, totalQuestions: 6 },
  telemetry: { timeSec: 600, pageTurns: 12, revisions: 3, unanswered: 1, flagged: 0 },
  chapters: [
    chapter('Structures & functions', 6, 12, ['1(a)', '1(b)', '2(a)']),
    chapter('Ecology & environment', 3, 4, ['3(a)'])
  ],
  specs: [
    spec('2.10', 'understand the role of enzymes as biological catalysts in metabolic reactions',
      'Structures & functions', 1, 4, ['1(a)']),
    spec('2.34', 'understand how the process of respiration produces ATP in living organisms',
      'Structures & functions', 2, 4, ['1(b)']),
    spec('2.12', 'practical: investigate how enzyme activity can be affected by changes in temperature',
      'Structures & functions', 3, 4, ['2(a)']),
    spec('4.1', 'understand the principles of sampling as applied to ecosystems',
      'Ecology & environment', 3, 4, ['3(a)'])
  ],
  questions: [
    makeQuestion({
      ref: '1(a)', chapter: 'Structures & functions', spec: ['2.10'], marks: 4, awarded: 1,
      answer: 'It lowers activation energy.',
      scheme: 'lowers activation energy; active site complementary to substrate; unchanged and reusable',
      question: 'Explain how an enzyme catalyses a reaction.'
    }),
    makeQuestion({
      ref: '1(b)', chapter: 'Structures & functions', spec: ['2.34'], marks: 4, awarded: 2,
      answer: 'Respiration releases energy which is used to make ATP from ADP and phosphate.',
      scheme: 'energy released; ADP and phosphate join; ATP used for cell processes',
      question: 'Explain why respiration produces ATP.'
    }),
    makeQuestion({
      ref: '2(a)', chapter: 'Structures & functions', spec: ['2.12'], marks: 4, awarded: 3,
      answer: 'Use amylase and starch at different temperatures and time how long starch takes to disappear using iodine.',
      scheme: 'water baths at set temperatures; iodine detects starch; time to starch disappearing; controlled variables',
      question: 'Describe a practical to investigate temperature and enzyme activity.'
    }),
    makeQuestion({
      ref: '3(a)', chapter: 'Ecology & environment', spec: ['4.1'], marks: 4, awarded: 3,
      answer: 'Use a random number generator to pick coordinates and count the species in the quadrat.',
      scheme: 'random coordinates; same quadrat size; repeat and calculate mean',
      question: 'Describe random sampling with quadrats.'
    })
  ]
};

test('1. Empty session is honest, has no focus and no invented notes', () => {
  const r = REPORT.build(makePayload({
    score: { scored: 0, markedPossible: 0, paperMarks: 110, markedCount: 0, totalQuestions: 50 },
    telemetry: { timeSec: 0, pageTurns: 0, revisions: 0, unanswered: 0, flagged: 0 }
  }));
  assertReportShape(r);
  assert.ok(/No marks recorded yet/.test(r.headline), 'headline should say no marks recorded: ' + r.headline);
  assert.ok(/No marks are recorded yet/.test(r.overview), 'overview should explain why no diagnosis: ' + r.overview);
  assert.strictEqual(r.focus, null);
  assert.strictEqual(r.questionNotes.length, 0);
  assert.strictEqual(r.chapters.length, 0);
  assert.strictEqual(r.specs.length, 0);
  assert.ok(/No strengths can be diagnosed/.test(r.positives[0]), r.positives[0]);
  assert.ok(/No marked parts yet/.test(r.negatives[0]), r.negatives[0]);
  assert.ok(/Answer at least one question/.test(r.nextSteps[0]), r.nextSteps[0]);
});

test('2. All marks full: every spec secure, no fake weakness, honest next step', () => {
  const r = REPORT.build(makePayload({
    score: { scored: 20, markedPossible: 20, paperMarks: 40, markedCount: 4, totalQuestions: 4 },
    telemetry: { timeSec: 400, pageTurns: 4, revisions: 1, unanswered: 0, flagged: 0 },
    chapters: [chapter('Forces & motion', 12, 12, ['1(a)', '1(b)']), chapter('Waves', 8, 8, ['2(a)', '2(b)'])],
    specs: [
      spec('1.6', 'forces and acceleration', 'Forces & motion', 12, 12, ['1(a)', '1(b)']),
      spec('3.1', 'wave properties', 'Waves', 8, 8, ['2(a)', '2(b)'])
    ],
    questions: [
      makeQuestion({ ref: '1(a)', chapter: 'Forces & motion', spec: ['1.6'], marks: 6, awarded: 6 }),
      makeQuestion({ ref: '1(b)', chapter: 'Forces & motion', spec: ['1.6'], marks: 6, awarded: 6 }),
      makeQuestion({ ref: '2(a)', chapter: 'Waves', spec: ['3.1'], marks: 4, awarded: 4 }),
      makeQuestion({ ref: '2(b)', chapter: 'Waves', spec: ['3.1'], marks: 4, awarded: 4 })
    ]
  }));
  assertReportShape(r);
  assert.strictEqual(r.focus, null);
  assert.ok(/Every marked spec point is secure/.test(r.headline), r.headline);
  assert.ok(/100% on marked parts/.test(r.headline), r.headline);
  assert.ok(r.positives.some((p) => /Secure: spec 1\.6/.test(p) && /12\/12 marks/.test(p) && /1\(a\), 1\(b\)/.test(p)),
    'positives should name secure specs with marks and refs: ' + r.positives.join(' | '));
  assert.ok(r.positives.some((p) => /Secure: spec 3\.1/.test(p)), 'second secure spec should be listed');
  assert.ok(r.negatives.some((n) => /No marked spec lost marks/.test(n)), r.negatives.join(' | '));
  assert.ok(r.nextSteps.join(' ').includes('mixed paper'), 'next steps should suggest mixed paper');
  assert.ok(!r.nextSteps.some((s) => /Build the targeted lesson/.test(s)), 'no targeted lesson when all secure');
  assert.strictEqual(r.questionNotes.length, 0, 'no notes needed on all-full unflagged paper');
  assert.ok(r.chapters.some((c) => c.name === 'Forces & motion' && c.accuracy === 100));
});

test('3. Weak paper: chapter and spec diagnosis, focus, evidence, refs and notes', () => {
  const r = REPORT.build(WEAK_PAYLOAD);
  assertReportShape(r);
  assert.ok(r.headline.includes('Structures & functions is the weakest chapter (50%)'), r.headline);
  assert.ok(r.headline.includes('spec 2.10') && r.headline.includes('at 25%'), r.headline);
  assert.ok(r.overview.includes('Weakest: Structures & functions (50%, 6/12)'), r.overview);
  assert.ok(r.overview.includes('strongest: Ecology & environment (75%, 3/4)'), r.overview);
  assert.ok(r.overview.includes('Priority spec: 2.10'), r.overview);
  assert.ok(r.overview.includes('Unmarked parts are excluded'), r.overview);
  assert.strictEqual(r.focus && r.focus.code, '2.10');
  assert.strictEqual(r.focus.chapter, 'Structures & functions');
  assert.strictEqual(r.focus.accuracy, 25);
  assert.ok(r.focus.why.includes('Spec 2.10 lost 3 of 4 marks across 1(a)'), r.focus.why);
  assert.ok(/omits the scheme terms/.test(r.focus.why), 'focus why should cite missing scheme evidence: ' + r.focus.why);
  assert.ok(r.focus.action.includes('Build the targeted lesson for 2.10') && r.focus.action.includes('1(a)'), r.focus.action);
  assert.strictEqual(r.negatives[0].startsWith('Spec 2.10'), true, r.negatives[0]);
  assert.ok(r.negatives[0].includes('lost 3 of 4 marks across 1(a)'), r.negatives[0]);
  assert.ok(r.negatives.join(' ').includes('Spec 2.34') && r.negatives.join(' ').includes('Spec 2.12'), r.negatives.join(' | '));
  assert.ok(r.negatives.length <= 4, 'only weak specs should be in negatives here');
  assert.ok(r.positives.some((p) => /No spec point is secure yet/.test(p) && /2\.12|4\.1/.test(p)), r.positives.join(' | '));
  const steps = r.nextSteps.join(' ');
  assert.ok(steps.includes('Build the targeted lesson for spec 2.10'), steps);
  assert.ok(steps.includes('Write the missing scheme points for 1(a)'), steps);
  assert.ok(steps.includes('Redo 1(b) for spec 2.34'), steps);
  assert.ok(r.questionNotes.length === 4, 'all four below-full parts should have notes');
  const note = r.questionNotes.find((n) => n.ref === '1(a)');
  assert.ok(note && note.note.startsWith('Spec 2.10 \u2014 1/4.'), note && note.note);
  assert.ok(!r.negatives.join(' ').includes('Ecology & environment lost'), 'chapter is not called weakest in evidence form wrongly');
  const everything = [r.headline, r.overview].concat(r.positives, r.negatives, r.nextSteps, r.questionNotes.map((n) => n.note)).join(' ');
  assert.ok(!/Quantum/.test(everything), 'must not invent an unseen topic');
});

test('4. Single chapter sampled: says it cannot compare chapters and strengths stay inside it', () => {
  const r = REPORT.build(makePayload({
    score: { scored: 6, markedPossible: 12, paperMarks: 30, markedCount: 3, totalQuestions: 3 },
    telemetry: { timeSec: 300, pageTurns: 3, revisions: 0, unanswered: 0, flagged: 0 },
    chapters: [chapter('Structures & functions', 6, 12, ['1(a)', '1(b)', '2(a)'])],
    specs: [
      spec('2.10', 'enzymes as biological catalysts', 'Structures & functions', 1, 4, ['1(a)']),
      spec('2.34', 'respiration and ATP', 'Structures & functions', 2, 4, ['1(b)']),
      spec('2.12', 'enzyme temperature practical', 'Structures & functions', 3, 4, ['2(a)'])
    ],
    questions: [
      makeQuestion({ ref: '1(a)', chapter: 'Structures & functions', spec: ['2.10'], marks: 4, awarded: 1 }),
      makeQuestion({ ref: '1(b)', chapter: 'Structures & functions', spec: ['2.34'], marks: 4, awarded: 2 }),
      makeQuestion({ ref: '2(a)', chapter: 'Structures & functions', spec: ['2.12'], marks: 4, awarded: 3 })
    ]
  }));
  assertReportShape(r);
  assert.ok(/^Only Structures & functions was sampled; spec 2\.10/.test(r.headline), r.headline);
  assert.ok(r.headline.includes('at 25%'), r.headline);
  assert.ok(r.overview.includes('Only Structures & functions was marked on this paper'), r.overview);
  assert.ok(r.overview.includes('cannot compare chapters across the course'), r.overview);
  assert.ok(r.overview.includes('the strongest is spec 2.12 at 75% (3/4)'), r.overview);
  assert.strictEqual(r.focus && r.focus.code, '2.10');
  assert.ok(r.positives.some((p) => /No spec point is secure yet/.test(p) && /2\.12/.test(p)), r.positives.join(' | '));
  assert.ok(r.nextSteps.join(' ').includes('2.12'), 'should mention second weak spec');
});

test('5. Single marked spec: chapter strength wording admits it is the only spec', () => {
  const r = REPORT.build(makePayload({
    score: { scored: 1, markedPossible: 4, paperMarks: 4, markedCount: 1, totalQuestions: 1 },
    chapters: [chapter('Structures & functions', 1, 4, ['1(a)'])],
    specs: [spec('2.10', 'enzymes as biological catalysts', 'Structures & functions', 1, 4, ['1(a)'])],
    questions: [makeQuestion({
      ref: '1(a)', chapter: 'Structures & functions', spec: ['2.10'], marks: 4, awarded: 1,
      answer: 'Enzymes speed up reactions.', scheme: 'lowers activation energy; active site complementary'
    })]
  }));
  assertReportShape(r);
  assert.ok(r.overview.includes('it is also the only marked spec in that chapter'), r.overview);
  assert.strictEqual(r.focus.code, '2.10');
});

test('6. Unanswered parts produce diagnostic notes and blank-answer next steps, never invented cause', () => {
  const r = REPORT.build(makePayload({
    score: { scored: 2, markedPossible: 4, paperMarks: 10, markedCount: 1, totalQuestions: 3 },
    telemetry: { timeSec: 150, pageTurns: 2, revisions: 0, unanswered: 2, flagged: 0 },
    chapters: [chapter('Structures & functions', 2, 4, ['1(a)'])],
    specs: [spec('2.10', 'enzymes as biological catalysts', 'Structures & functions', 2, 4, ['1(a)'])],
    questions: [
      makeQuestion({ ref: '1(a)', chapter: 'Structures & functions', spec: ['2.10'], marks: 4, awarded: 2, answer: 'active site' }),
      makeQuestion({ ref: '1(b)', chapter: 'Structures & functions', spec: ['2.10'], marks: 2, awarded: null, answer: '' }),
      makeQuestion({ ref: '2(a)', chapter: 'Structures & functions', spec: ['2.34'], marks: 2, awarded: null, answer: '' })
    ]
  }));
  assertReportShape(r);
  const noteB = r.questionNotes.find((n) => n.ref === '1(b)');
  const noteA = r.questionNotes.find((n) => n.ref === '2(a)');
  assert.ok(noteB && noteB.note.includes('Spec 2.10: no answer saved'), noteB && noteB.note);
  assert.ok(noteA && noteA.note.includes('Spec 2.34: no answer saved'), noteA && noteA.note);
  assert.ok(!/misconception|guessed|did not understand/i.test(r.questionNotes.map((n) => n.note).join(' ')),
    'blank answers must not be given an invented cause');
  const steps = r.nextSteps.join(' ');
  assert.ok(steps.includes('Write an answer for the blank parts (1(b), 2(a))'), steps);
  assert.ok(steps.includes('blank answers score zero'), steps);
  assert.ok(r.negatives.every((n) => !/1\(b\)|2\(a\)/.test(n)), 'blank unmapped parts should not become spec losses');
});

test('7. Flagged full-mark part gets a note, positives stay sharp and next steps mention it only via note', () => {
  const r = REPORT.build(makePayload({
    score: { scored: 4, markedPossible: 4, paperMarks: 4, markedCount: 2, totalQuestions: 2 },
    chapters: [chapter('Forces & motion', 4, 4, ['1(a)', '1(b)'])],
    specs: [spec('1.6', 'forces and acceleration', 'Forces & motion', 4, 4, ['1(a)', '1(b)'])],
    questions: [
      makeQuestion({ ref: '1(a)', chapter: 'Forces & motion', spec: ['1.6'], marks: 2, awarded: 2 }),
      makeQuestion({ ref: '1(b)', chapter: 'Forces & motion', spec: ['1.6'], marks: 2, awarded: 2, flagged: true })
    ]
  }));
  assertReportShape(r);
  const note = r.questionNotes.find((n) => n.ref === '1(b)');
  assert.ok(note && /flagged during the paper but full marks recorded/.test(note.note), note && note.note);
  assert.strictEqual(r.questionNotes.length, 1);
  assert.ok(/Secure: spec 1\.6/.test(r.positives[0]), r.positives[0]);
});

test('8. Chapter-only payload (no spec codes) diagnoses chapters but refuses spec claims', () => {
  const r = REPORT.build(makePayload({
    score: { scored: 2, markedPossible: 4, paperMarks: 4, markedCount: 1, totalQuestions: 1 },
    questions: [
      makeQuestion({ ref: '1(a)', chapter: 'Waves', spec: [], marks: 4, awarded: 2, answer: 'x', scheme: 'one; two' })
    ]
  }));
  assertReportShape(r);
  assert.strictEqual(r.specs.length, 0);
  assert.deepStrictEqual(r.chapters.map((c) => c.name), ['Waves']);
  assert.strictEqual(r.chapters[0].accuracy, 50);
  assert.strictEqual(r.focus, null);
  assert.ok(/no spec-point mapping was supplied/.test(r.headline), r.headline);
  assert.ok(!/Every marked spec point is secure/.test(r.headline), 'must not claim specs are secure with no mapping');
  assert.ok(r.negatives.some((n) => /No spec codes were mapped/.test(n)), r.negatives.join(' | '));
  assert.ok(r.nextSteps.join(' ').includes('spec mapping is needed'), r.nextSteps.join(' | '));
  assert.ok(!/2\.10/.test(r.headline + r.overview + r.positives.join(' ')), 'no invented spec code');
});

test('9. Specs supplied without chapters derive chapter totals from specs', () => {
  const r = REPORT.build(makePayload({
    score: { scored: 3, markedPossible: 8, paperMarks: 8, markedCount: 2, totalQuestions: 2 },
    chapters: [],
    specs: [
      spec('2.10', 'enzymes', 'Structures & functions', 1, 4, ['1(a)']),
      spec('2.12', 'enzyme practical', 'Structures & functions', 2, 4, ['2(a)'])
    ],
    questions: [
      makeQuestion({ ref: '1(a)', chapter: 'Structures & functions', spec: ['2.10'], marks: 4, awarded: 1 }),
      makeQuestion({ ref: '2(a)', chapter: 'Structures & functions', spec: ['2.12'], marks: 4, awarded: 2 })
    ]
  }));
  assertReportShape(r);
  assert.ok(r.chapters.some((c) => c.name === 'Structures & functions' && c.earned === 3 && c.possible === 8 && c.accuracy === 38),
    JSON.stringify(r.chapters));
  assert.ok(r.headline.includes('Structures & functions'), r.headline);
  assert.strictEqual(r.focus.code, '2.10');
});

test('10. Scheme-vocabulary evidence handles missing terms, present terms and present-but-still-lost', () => {
  const missing = REPORT.build(makePayload({
    score: { scored: 1, markedPossible: 4, paperMarks: 4, markedCount: 1, totalQuestions: 1 },
    chapters: [chapter('Structures & functions', 1, 4, ['1(a)'])],
    specs: [spec('2.10', 'enzymes', 'Structures & functions', 1, 4, ['1(a)'])],
    questions: [makeQuestion({
      ref: '1(a)', chapter: 'Structures & functions', spec: ['2.10'], marks: 4, awarded: 1,
      answer: 'It lowers activation energy.',
      scheme: 'lowers activation energy; active site complementary to substrate; unchanged and reusable'
    })]
  }));
  assert.ok(/uses 'lowers' but omits the scheme terms/.test(missing.negatives[0]), missing.negatives[0]);
  assert.ok(/'active'|'complementary'|'substrate'|'unchanged'|'reusable'/.test(missing.negatives[0]), missing.negatives[0]);

  const allPresent = REPORT.build(makePayload({
    score: { scored: 1, markedPossible: 4, paperMarks: 4, markedCount: 1, totalQuestions: 1 },
    chapters: [chapter('Structures & functions', 1, 4, ['1(a)'])],
    specs: [spec('2.10', 'enzymes', 'Structures & functions', 1, 4, ['1(a)'])],
    questions: [makeQuestion({
      ref: '1(a)', chapter: 'Structures & functions', spec: ['2.10'], marks: 4, awarded: 1,
      answer: 'The active site is complementary and unchanged, with a substrate.',
      scheme: 'active site; complementary; substrate; unchanged'
    })]
  }));
  assert.ok(/has the scheme vocabulary but still lost marks/.test(allPresent.negatives[0]), allPresent.negatives[0]);
  assert.ok(allPresent.focus.why.includes('has the scheme vocabulary'), allPresent.focus.why);

  const noScheme = REPORT.build(makePayload({
    score: { scored: 1, markedPossible: 4, paperMarks: 4, markedCount: 1, totalQuestions: 1 },
    chapters: [chapter('Structures & functions', 1, 4, ['1(a)'])],
    specs: [spec('2.10', 'enzymes', 'Structures & functions', 1, 4, ['1(a)'])],
    questions: [makeQuestion({
      ref: '1(a)', chapter: 'Structures & functions', spec: ['2.10'], marks: 4, awarded: 1,
      answer: 'Something', scheme: ''
    })]
  }));
  assert.ok(/lost marks; compare the answer with the printed scheme/.test(noScheme.negatives[0]), noScheme.negatives[0]);
});

test('11. HTML is stripped, whitespace collapsed and long strings capped', () => {
  const longTopic = '<b>Forces</b> and <i>motion</i> <script>alert(1)</script>' + ' verylongword'.repeat(200);
  const longRef = '<img src=x onerror=alert(2)>2(b)' + ' R'.repeat(200);
  const longTitle = '<b>Title</b> ' + 'enzyme '.repeat(120);
  const r = REPORT.build({
    subject: 'biology',
    title: 'T',
    score: { scored: 1, markedPossible: 10, paperMarks: 10, markedCount: 1, totalQuestions: 1 },
    telemetry: { timeSec: 30, pageTurns: 0, revisions: 0, unanswered: 0, flagged: 0 },
    chapters: [chapter(longTopic, 1, 10, [longRef])],
    specs: [spec('2.10', longTitle, longTopic, 1, 10, [longRef])],
    questions: [makeQuestion({
      ref: longRef, chapter: longTopic, spec: ['2.10'], marks: 3, awarded: 1,
      answer: '<script>alert(3)</script> answer text',
      scheme: '<b>point</b> one; <i>point</i> two; clueword; anotherclue',
      question: '<b>Question</b>' + ' q'.repeat(600)
    })]
  });
  assertReportShape(r);
  const all = [r.headline, r.overview].concat(r.positives, r.negatives, r.nextSteps,
    r.questionNotes.map((n) => n.ref + ' ' + n.note)).join(' ');
  assert.ok(all.includes('Forces') && all.includes('motion'), 'topic words should survive tag stripping');
  assert.ok(!/alert\(|onerror|<b>|<i>|<img|<script/i.test(all), 'HTML/script payload content must not appear: ' + all.slice(0, 200));
  assert.ok(r.questionNotes.length === 1 && r.questionNotes[0].ref.startsWith('2(b)'), 'note ref should keep real ref text');
  assert.ok(r.questionNotes[0].ref.length <= 80, 'note ref should be capped at 80');
  assert.ok(r.specs[0].title.length <= 200, 'spec title capped at 200');
  assert.ok(r.focus && r.focus.why.length <= 400, 'focus why capped at 400');
});

test('12. Zero-possible chapters and specs are excluded and never named', () => {
  const r = REPORT.build(makePayload({
    score: { scored: 1, markedPossible: 2, paperMarks: 50, markedCount: 1, totalQuestions: 2 },
    chapters: [
      chapter('Astrophysics', 0, 0, [], 0),
      chapter('Waves', 1, 2, ['1(a)'])
    ],
    specs: [
      spec('9.9', 'astrophysics spec', 'Astrophysics', 0, 0, []),
      spec('3.1', 'wave properties', 'Waves', 1, 2, ['1(a)'])
    ],
    questions: [
      makeQuestion({ ref: '1(a)', chapter: 'Waves', spec: ['3.1'], marks: 2, awarded: 1, answer: 'saved' })
    ]
  }));
  assertReportShape(r);
  const all = [r.headline, r.overview, r.positives.join(' '), r.negatives.join(' '), r.nextSteps.join(' '),
    r.focus ? r.focus.why : '', r.questionNotes.map((n) => n.note).join(' ')].join(' ');
  assert.ok(!/Astrophysics|9\.9/.test(all), '0/0 mapping must not be named: ' + all);
  assert.deepStrictEqual(r.chapters.map((c) => c.name), ['Waves']);
  assert.deepStrictEqual(r.specs.map((s) => s.code), ['3.1']);
});

test('13. Missing fields, malformed payloads and purity are handled', () => {
  const inputs = [
    undefined,
    null,
    {},
    { score: {} },
    {
      score: { scored: 0, markedPossible: 0, markedCount: 0, totalQuestions: 10 },
      telemetry: {},
      chapters: [null, { name: '' }],
      specs: [null, { code: 'not-a-code' }, { code: '2.10', possible: 0 }],
      questions: [null, {}, { ref: '1(a)', marks: 2, awarded: 1, answer: 'saved' }]
    }
  ];
  inputs.forEach((input, i) => {
    const r = REPORT.build(input);
    assertReportShape(r, 'input[' + i + ']');
  });

  const payload = makePayload({
    score: { scored: 6, markedPossible: 10, paperMarks: 10, markedCount: 4, totalQuestions: 4 },
    telemetry: { timeSec: 300, pageTurns: 2, revisions: 0, unanswered: 0, flagged: 0 },
    chapters: [chapter('Forces & motion', 6, 10, ['1(a)'])],
    specs: [spec('1.6', 'forces', 'Forces & motion', 6, 10, ['1(a)'])],
    questions: [makeQuestion({ ref: '1(a)', chapter: 'Forces & motion', spec: ['1.6'], awarded: 2, marks: 2 })]
  });
  const before = JSON.stringify(payload);
  const r = REPORT.build(payload);
  assert.strictEqual(JSON.stringify(payload), before, 'build() must not mutate the payload');
  assert.ok(r.focus, 'sanity: payload has a weak spec');
});

test('14. Output lists are capped at 6 and notes at 12', () => {
  const specs = [];
  const questions = [];
  const chapters = [];
  for (let i = 1; i <= 10; i++) {
    const code = '1.' + i;
    const ref = 'Q' + i;
    const awarded = i === 1 ? 0 : 1;
    specs.push(spec(code, 'spec topic ' + i, 'Forces & motion', awarded, 4, [ref]));
    questions.push(makeQuestion({
      ref, chapter: 'Forces & motion', spec: [code], marks: 4, awarded,
      answer: 'Token ' + i, scheme: 'missingterm' + i + '; otherterm' + i
    }));
  }
  for (let i = 11; i <= 18; i++) {
    const code = '2.' + i;
    const ref = 'R' + i;
    specs.push(spec(code, 'spec topic ' + i, 'Waves', 1, 4, [ref]));
    questions.push(makeQuestion({
      ref, chapter: 'Waves', spec: [code], marks: 4, awarded: 1,
      answer: 'Token ' + i, scheme: 'missingterm' + i + '; otherterm' + i
    }));
  }
  chapters.push(chapter('Forces & motion', 9, 40, questions.slice(0, 10).map((q) => q.ref)));
  chapters.push(chapter('Waves', 8, 32, questions.slice(10).map((q) => q.ref)));
  const r = REPORT.build(makePayload({
    score: { scored: 17, markedPossible: 72, paperMarks: 72, markedCount: 18, totalQuestions: 18 },
    chapters,
    specs,
    questions
  }));
  assertReportShape(r);
  assert.ok(r.positives.length <= 6, 'positives capped at 6');
  assert.ok(r.negatives.length <= 6 && r.negatives.length >= 4, 'negatives between 4 and 6: ' + r.negatives.length);
  assert.ok(r.nextSteps.length <= 6 && r.nextSteps.length >= 3, 'nextSteps between 3 and 6: ' + r.nextSteps.length);
  assert.strictEqual(r.questionNotes.length, 12, 'notes capped at 12');
  assert.ok(r.focus, 'weakest spec should be chosen');
  assert.strictEqual(r.focus.code, '1.1', 'lowest accuracy spec should be focus');
  assert.strictEqual(r.focus.accuracy, 0);
});

test('15. Browser global window.OLM_REPORT and module.exports both work', () => {
  assert.strictEqual(typeof REPORT.build, 'function');
  global.window = {};
  try {
    delete require.cache[require.resolve(reportPath)];
    const fresh = require(reportPath);
    assert.ok(global.window.OLM_REPORT, 'window.OLM_REPORT was not set');
    assert.strictEqual(typeof global.window.OLM_REPORT.build, 'function');
    assert.strictEqual(global.window.OLM_REPORT.build, fresh.build);
    assertReportShape(global.window.OLM_REPORT.build({}), 'window build');
  } finally {
    delete global.window;
    delete require.cache[require.resolve(reportPath)];
  }
});

console.log('\n' + passed + ' passed, ' + failed + ' failed');
if (failed > 0) process.exit(1);
