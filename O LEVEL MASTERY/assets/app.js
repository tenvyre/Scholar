/* O LEVEL MASTERY — single-page companion app.
   Vanilla JS, no build step. Progress stays in localStorage; AI calls go
   through the local Python server so the browser never receives a key. */
(() => {
  'use strict';

  const STORAGE_KEY = 'olm.v1.state';
  const APP_VERSION = '1.0.0';
  const MAX_ATTEMPTS = 5000;
  const MAX_SESSIONS = 200;
  const EXAM_TOTAL = { physics: 180, biology: 180 };
  const app = document.getElementById('app');
  const modalRoot = document.getElementById('modal-root');
  const tip = document.getElementById('term-tip');
  const toastRoot = document.getElementById('toast-root');
  const busyOverlay = document.getElementById('busy-overlay');

  let DATA = null;
  let Q_BY_KEY = new Map();
  let PART_BY_KEY = new Map();
  let pageGate = null;
  let gateTicker = 0;
  let revisionCountedForVisit = false;
  let gatePassedKey = '';
  let GLOSS_MAP = { physics: new Map(), biology: new Map() };
  let GLOSS_RE = { physics: null, biology: null };
  let aiStatus = null;
  let aiStatusAt = 0;
  let aiStatusFetch = null;
  let activeView = 'home';
  let modalReturnFocus = null;
  let saveWarned = false;
  let LESSON_CATALOG = { physics: [], biology: [] };
  let LESSON_META = null;
  let LESSON_LOAD_ERROR = '';
  let widgetMemory = { stepKey: '', values: {}, graphTab: '' };
  let suppressWidgetInteract = false;

  const REVIEW_INTERVALS = [1, 3, 7, 16, 35, 70];
  const DAY_MS = 86400000;
  const MAX_LESSON_SECONDS = 86400;
  const MAX_GENERATED_LESSONS = 12;
  const REPORT_VERSION = 2;

  /* Constants used by loadState/cleanLessonRow must exist before state init. */
  const STEP_KINDS = ['hook', 'check', 'manipulate', 'walkthrough', 'worked', 'apply', 'teach', 'explain', 'recap', 'bridge', 'self-explanation'];
  const TELEMETRY_KEY_RE = /^(?:\d{1,2}|[A-Za-z0-9][A-Za-z0-9/:_+.@-]{0,95})$/;
  const GUIDE_ALLOWED_TAGS = new Set(['p', 'br', 'strong', 'b', 'em', 'i', 'u', 'sub', 'sup', 'ul', 'ol', 'li', 'span', 'div', 'section', 'figure', 'figcaption', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'a', 'img', 'code', 'pre', 'blockquote', 'h3', 'h4', 'h5']);
  const GUIDE_DROP_TAGS = new Set(['script', 'style', 'iframe', 'object', 'embed', 'link', 'meta', 'base', 'form', 'input', 'button', 'textarea', 'select', 'option', 'noscript', 'svg', 'math', 'template']);
  const GUIDE_ALLOWED_CLASSES = new Set([
    'lesson-spec-box', 'spec-box-label', 'spec-list', 'spec-code', 'spec-box-foot',
    'lesson-callout', 'callout-title', 'callout-key', 'callout-keywords', 'callout-vocab',
    'callout-trap', 'callout-extra', 'trap-list', 'trap-claim', 'trap-fix',
    'lesson-table-wrap', 'vocab-table', 'lesson-figure', 'related', 'figure-related-tag', 'figure-foot',
  ]);
  const GUIDE_VOID_TAGS = new Set(['br', 'img']);
  const GUIDE_MAX_HTML = 60000;

  const SPEC_CODE_CLEAN_RE = /^\d+\.\d+[A-Z]?$/;

  const DEFAULT_STATE = () => ({
    version: 1,
    profile: { name: '', createdAt: Date.now() },
    settings: { subject: 'physics', aiFeedback: true, aiQuestions: true, sound: true },
    attempts: [],
    sessions: [],
    activeSessionId: null,
    ai: { calls: 0, successes: 0, failures: 0, lastAt: null, rateUntil: 0 },
    lessons: { progress: {}, generated: [] },
  });

  const state = loadState();
  const ui = {
    subject: state.settings.subject === 'biology' ? 'biology' : 'physics',
    libraryTab: 'documents',
    libSubject: 'all',
    libQuery: '',
    glossaryLimit: 120,
    coverageLimit: 80,
    covGaps: false,
    lesson: { stepKey: '', lessonId: '', index: 0, choice: null, acked: false, answers: {}, hints: {}, blanks: {}, blankResult: null, blankRevealed: false, applyText: '', applyRevealed: false, teachText: '', rubric: {}, walkthroughText: '', walkthroughRevealed: false, hintOpen: false, analysisBusy: false, widgetMoved: false, enteredAt: 0, review: null },
    targeted: { sessionId: '', request: '', specific: false },
    papers: { year: 'all', variant: 'all', completeOnly: false, query: '' },
    practice: { section: 'rank1', topic: 'all', count: '10', shuffle: true, timed: true, picked: null },
    mock: {
      source: 'bank',
      topics: [],
      difficulty: 'any',
      count: 8,
      timer: '30',
      timerCustom: '',
      aiError: null,
    },
  };

  const calc = { open: false, mode: 'basic', expr: '', result: '', justEvaluated: false };

  const DIFFICULTY_SECTIONS = {
    foundation: ['diagnostic', 'rank1', 'rank2', 'practical', 'visual'],
    standard: ['diagnostic', 'rank2', 'rank3', 'practical', 'visual', 'clinic_a'],
    challenge: ['rank3', 'rank4', 'rank5', 'clinic_a', 'clinic_b'],
    any: null,
  };

  const GRADE_ORDER = ['9', '8', '7', '6', '5', '4', '3', '2', '1', 'U'];

  /* ------------------------------------------------------------------ */
  /* utilities                                                          */
  /* ------------------------------------------------------------------ */
  function $(sel, root = document) { return root.querySelector(sel); }
  function $$(sel, root = document) { return Array.from(root.querySelectorAll(sel)); }
  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function attr(value) { return esc(value).replace(/`/g, '&#96;'); }
  function clamp(n, min, max) { return Math.max(min, Math.min(max, n)); }
  function uid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
  }
  function debounce(fn, ms) {
    let handle = 0;
    return (...args) => { clearTimeout(handle); handle = setTimeout(() => fn(...args), ms); };
  }
  function icon(name, cls = '') {
    return `<svg class="${cls}" aria-hidden="true" focusable="false"><use href="#i-${name}"></use></svg>`;
  }
  function fmtPct(value) {
    if (!Number.isFinite(value)) return '—';
    const rounded = Math.round(value * 10) / 10;
    return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)}%`;
  }
  function fmtDate(ms) {
    if (!ms) return '—';
    try {
      return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(ms));
    } catch { return new Date(ms).toLocaleDateString(); }
  }
  function fmtDateTime(ms) {
    if (!ms) return '—';
    try {
      return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(ms));
    } catch { return new Date(ms).toLocaleString(); }
  }
  function fmtDuration(seconds) {
    const total = Math.max(0, Math.round(seconds || 0));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    if (h) return `${h}h ${m}m`;
    if (m) return `${m}m ${s}s`;
    return `${s}s`;
  }
  function fmtClock(seconds) {
    const total = Math.max(0, Math.round(seconds || 0));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    const mm = h ? String(m).padStart(2, '0') : String(m);
    return `${h ? h + ':' : ''}${mm}:${String(s).padStart(2, '0')}`;
  }
  function fmtCountdown(ms) {
    const total = Math.max(0, Math.ceil((ms || 0) / 1000));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    if (h) return `${h}h ${m}m`;
    if (m) return `${m}m ${s}s`;
    return `${s}s`;
  }
  function fmtBytes(bytes) {
    if (!bytes) return '—';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1048576).toFixed(1)} MB`;
  }
  function plural(n, one, many) { return `${n} ${n === 1 ? one : many}`; }
  function wordCount(text) {
    const clean = String(text || '').trim();
    return clean ? clean.split(/\s+/).length : 0;
  }
  function escapeRegExp(value) { return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function percent(part, whole) { return whole > 0 ? (part / whole) * 100 : 0; }

  function parseRoute() {
    const raw = String(location.hash || '').replace(/^#\/?/, '') || 'home';
    const parts = raw.split('/').filter(Boolean);
    return { view: parts[0] || 'home', param: parts.slice(1).join('/') };
  }
  function navigate(hash) {
    const target = hash.startsWith('#') ? hash : `#${hash}`;
    if (location.hash === target) { renderRoute(); return; }
    location.hash = target;
  }

  /* ------------------------------------------------------------------ */
  /* localStorage state                                                 */
  /* ------------------------------------------------------------------ */
  function loadState() {
    const base = DEFAULT_STATE();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return base;
      const parsed = JSON.parse(raw);
      return normalizeState(parsed, base);
    } catch (err) {
      console.warn('Could not read saved progress', err);
      return base;
    }
  }

  function normalizeState(input, base) {
    const source = input && typeof input === 'object' ? input : {};
    const s = { ...base, ...source };
    s.profile = { ...base.profile, ...(source.profile && typeof source.profile === 'object' ? source.profile : {}) };
    s.settings = { ...base.settings, ...(source.settings && typeof source.settings === 'object' ? source.settings : {}) };
    if (!['physics', 'biology'].includes(s.settings.subject)) s.settings.subject = 'physics';
    s.settings.aiFeedback = s.settings.aiFeedback !== false;
    s.settings.aiQuestions = s.settings.aiQuestions !== false;
    s.settings.sound = s.settings.sound !== false;
    s.attempts = Array.isArray(source.attempts)
      ? source.attempts.filter(a => a && a.key && a.sessionId).slice(-MAX_ATTEMPTS).map(a => ({
          ...a,
          answer: String(a.answer == null ? '' : a.answer),
          awarded: Number.isFinite(a.awarded) ? clamp(a.awarded, 0, 60) : null,
          markHistory: Array.isArray(a.markHistory) ? a.markHistory.filter(e => e && Number.isFinite(e.at)).slice(-20) : [],
          checked: Array.isArray(a.checked) ? a.checked : [],
          timeSec: Number.isFinite(a.timeSec) ? a.timeSec : 0,
        }))
      : [];
    s.sessions = Array.isArray(source.sessions)
      ? source.sessions.filter(x => x && x.id && Array.isArray(x.questionKeys)).slice(0, MAX_SESSIONS).map(sess => ({
          ...sess,
          questionKeys: sess.questionKeys.filter(k => typeof k === 'string'),
          aiQuestions: Array.isArray(sess.aiQuestions) ? sess.aiQuestions : [],
          currentIndex: Number.isFinite(sess.currentIndex) ? sess.currentIndex : 0,
          timer: sess.timer && typeof sess.timer === 'object' ? sess.timer : { totalSec: 0, leftSec: 0, running: false, endAt: null },
          // A reload kills in-flight AI requests; never leave a stale running state.
          aiMarkRunning: false,
          cancelMark: false,
          reportStatus: '',
        }))
      : [];
    s.activeSessionId = typeof source.activeSessionId === 'string' ? source.activeSessionId : null;
    s.ai = { ...base.ai, ...(source.ai && typeof source.ai === 'object' ? source.ai : {}) };
    if (s.ai.rateUntil && !Number.isFinite(s.ai.rateUntil)) s.ai.rateUntil = 0;
    const lessonSource = source.lessons && typeof source.lessons === 'object' ? source.lessons : {};
    const progressSource = lessonSource.progress && typeof lessonSource.progress === 'object' ? lessonSource.progress : {};
    const progress = {};
    for (const [id, row] of Object.entries(progressSource)) {
      if (!/^[a-z0-9-]{3,80}$/i.test(id) || !row || typeof row !== 'object') continue;
      progress[id] = cleanLessonRow(row);
    }
    const generatedSource = Array.isArray(lessonSource.generated) ? lessonSource.generated : [];
    const generated = [];
    for (const raw of generatedSource.slice(-MAX_GENERATED_LESSONS)) {
      const lesson = cleanGeneratedLesson(raw);
      if (lesson) generated.push(lesson);
    }
    s.lessons = { progress, generated: generated.slice(-MAX_GENERATED_LESSONS) };
    if (s.activeSessionId) {
      const active = s.sessions.find(x => x.id === s.activeSessionId && x.status === 'active');
      if (!active) s.activeSessionId = null;
    }
    return s;
  }

  function pruneOldest() {
    const active = state.activeSessionId;
    const removable = state.sessions
      .filter(s => s.id !== active && s.status !== 'active')
      .sort((a, b) => (a.endedAt || a.createdAt || 0) - (b.endedAt || b.createdAt || 0));
    if (!removable.length) return false;
    const drop = removable.slice(0, Math.max(1, Math.ceil(removable.length / 4)));
    const ids = new Set(drop.map(s => s.id));
    state.sessions = state.sessions.filter(s => !ids.has(s.id));
    state.attempts = state.attempts.filter(a => !ids.has(a.sessionId));
    return true;
  }

  function saveState() {
    try {
      const payload = JSON.stringify(state);
      if (payload.length > 4200000 && pruneOldest()) return saveState();
      localStorage.setItem(STORAGE_KEY, payload);
      saveWarned = false;
    } catch (err) {
      if (pruneOldest()) { saveState(); return; }
      if (!saveWarned) {
        saveWarned = true;
        toast('Local storage could not save. Export your progress from Settings, then clear old sessions.', 'error');
      }
      console.warn('Could not save progress', err);
    }
  }
  const saveSoon = debounce(saveState, 350);

  /* ------------------------------------------------------------------ */
  /* question parts                                                     */
  /* ------------------------------------------------------------------ */
  function safeTableHtml(table) {
    if (!table || typeof table !== 'object') return '';
    const headers = Array.isArray(table.headers) ? table.headers.slice(0, 8).map(h => String(h == null ? '' : h).trim()) : [];
    if (headers.length < 2) return '';
    const rows = (Array.isArray(table.rows) ? table.rows : []).slice(0, 20)
      .filter(row => Array.isArray(row) && row.length === headers.length)
      .map(row => row.map(cell => String(cell == null ? '' : cell).trim().slice(0, 120)));
    if (!rows.length) return '';
    const caption = String(table.caption || '').trim().slice(0, 120);
    return `<figure class="q-table">${caption ? `<figcaption>${esc(caption)}</figcaption>` : ''}
      <div class="qtable-wrap"><table class="qtable"><thead><tr>${headers.map(h => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead>
      <tbody>${rows.map(row => `<tr>${row.map(cell => `<td>${esc(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
    </figure>`;
  }

  function buildPartQuestion(parent, part, index) {
    const label = String(part.label || `(${'abcdefghij'[index] || index + 1})`).trim();
    const key = `${parent.key}#${index + 1}`;
    const stemHtml = parent.stemHtml || '';
    const tableHtml = part.table ? safeTableHtml(part.table) : '';
    const promptHtml = part.promptHtml || `<p>${nl2br(esc(part.promptPlain || part.promptMarkdown || part.prompt || ''))}</p>`;
    const points = Array.isArray(part.markPoints) && part.markPoints.length
      ? part.markPoints
      : (Array.isArray(part.markScheme) ? part.markScheme.map(text => ({ text: String(text || ''), html: esc(String(text || '')) })) : []);
    const answerHtml = part.answerHtml || [
      part.answerPlain ? `<p>${nl2br(esc(part.answerPlain))}</p>` : '',
      points.length ? `<p><strong>Mark scheme</strong></p><ol>${points.map(point => `<li>${point.html || esc(point.text)}</li>`).join('')}</ol>` : '',
    ].join('');
    const questionPlain = [parent.stemPlain || '', part.promptPlain || ''].filter(Boolean).join('\n\n');
    const answerPlain = part.answerPlain || points.map(point => point.text).join('\n');
    return {
      key,
      subject: parent.subject,
      id: parent.id,
      section: parent.section,
      sectionLabel: parent.sectionLabel,
      rank: parent.rank,
      marks: Math.max(1, Number(part.marks) || 1),
      paper: parent.paper,
      topic: parent.topic,
      topicFamily: parent.topicFamily,
      spec: parent.spec || [],
      order: (Number(parent.order) || 0) + index / 100,
      ai: Boolean(parent.ai),
      hasFigure: Boolean(parent.hasFigure),
      parentKey: parent.key,
      parentId: parent.id,
      partLabel: label,
      partIndex: index,
      questionMarkdown: [parent.stemMarkdown || '', part.promptMarkdown || ''].filter(Boolean).join('\n\n'),
      questionHtml: `${stemHtml}${tableHtml}${promptHtml}`,
      questionPlain,
      answerMarkdown: part.answerMarkdown || answerPlain,
      answerHtml,
      answerPlain,
      markPoints: points,
    };
  }

  function expandQuestionParts(q) {
    if (!q || !Array.isArray(q.parts) || q.parts.length < 2) return q ? [q] : [];
    return q.parts.map((part, index) => {
      const key = `${q.key}#${index + 1}`;
      return PART_BY_KEY.get(key) || buildPartQuestion(q, part, index);
    });
  }

  /* ------------------------------------------------------------------ */
  /* data indexes and session helpers                                   */
  /* ------------------------------------------------------------------ */
  function buildIndexes() {
    Q_BY_KEY = new Map();
    PART_BY_KEY = new Map();
    for (const q of DATA.questions) {
      if (q.questionHtml) q.questionHtml = q.questionHtml.replace(/\sloading="lazy"/g, '');
      Q_BY_KEY.set(q.key, q);
    }
    for (const q of DATA.questions) {
      if (!Array.isArray(q.parts) || q.parts.length < 2) continue;
      q.parts.forEach((part, index) => {
        const virtual = buildPartQuestion(q, part, index);
        PART_BY_KEY.set(virtual.key, virtual);
      });
    }

    for (const subjectId of ['physics', 'biology']) {
      const map = new Map();
      const terms = [];
      const glossary = DATA.subjects[subjectId].glossary || [];
      for (const entry of glossary) {
        const key = String(entry.term || '').toLowerCase().trim();
        if (!key || map.has(key)) continue;
        map.set(key, entry);
        const clean = String(entry.term || '').trim();
        if (!entry.auto) continue;
        if (clean.length < 3 || clean.length > 52) continue;
        if (!/^[A-Za-z][A-Za-z0-9'’+\-–\s()./]*$/.test(clean)) continue;
        if (clean.split(/\s+/).length > 4) continue;
        if (/^\d+$/.test(clean)) continue;
        terms.push(clean);
      }
      terms.sort((a, b) => b.length - a.length);
      GLOSS_MAP[subjectId] = map;
      GLOSS_RE[subjectId] = terms.length
        ? new RegExp(`(?<![A-Za-z0-9])(${terms.map(escapeRegExp).join('|')})(?![A-Za-z0-9])`, 'gi')
        : null;
    }
  }

  function subjectData(id = ui.subject) { return DATA.subjects[id]; }
  function sessionById(id) { return state.sessions.find(s => s.id === id) || null; }
  function activeSession() {
    if (!state.activeSessionId) return null;
    const session = state.sessions.find(s => s.id === state.activeSessionId && s.status === 'active');
    return session || null;
  }
  function sessionSubject(session) { return DATA.subjects[session.subject] || subjectData('physics'); }
  function sectionById(subjectId, sectionId) {
    return (DATA.subjects[subjectId]?.sections || []).find(s => s.id === sectionId) || null;
  }
  function baseQuestionByKey(key, session = null) {
    if (Q_BY_KEY.has(key)) return Q_BY_KEY.get(key);
    if (session) return (session.aiQuestions || []).find(q => q.key === key) || null;
    for (const s of state.sessions) {
      const q = (s.aiQuestions || []).find(item => item.key === key);
      if (q) return q;
    }
    return null;
  }
  function questionByKey(key, session = null) {
    if (PART_BY_KEY.has(key)) return PART_BY_KEY.get(key);
    const direct = baseQuestionByKey(key, session);
    if (direct) return direct;
    const hash = key.indexOf('#');
    if (hash > 0) {
      const parent = baseQuestionByKey(key.slice(0, hash), session);
      const index = Number(key.slice(hash + 1)) - 1;
      if (parent && Array.isArray(parent.parts) && parent.parts[index]) {
        return buildPartQuestion(parent, parent.parts[index], index);
      }
    }
    return null;
  }
  function sessionQuestions(session) {
    const out = [];
    const seen = new Set();
    for (const key of session.questionKeys) {
      const q = questionByKey(key, session);
      if (!q) continue;
      for (const item of expandQuestionParts(q)) {
        if (seen.has(item.key)) continue;
        seen.add(item.key);
        out.push(item);
      }
    }
    return out;
  }
  function sessionParentKeys(session) {
    const seen = new Set();
    return sessionQuestions(session).map(q => q.parentKey || q.key).filter(key => {
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }
  function sessionTotalMarks(session) {
    return sessionQuestions(session).reduce((sum, q) => sum + (Number(q.marks) || 0), 0);
  }
  function attemptsFor(sessionId) { return state.attempts.filter(a => a.sessionId === sessionId); }
  function attemptFor(sessionId, key, create = false) {
    let attempt = state.attempts.find(a => a.sessionId === sessionId && a.key === key);
    if (!attempt && create) {
      attempt = {
        id: `${sessionId}::${key}`,
        sessionId, key, subject: '', answer: '', awarded: null, markedMode: null,
        feedback: null, checked: [], pending: null, revealed: false, flagged: false,
        timeSec: 0, pageTurns: 0, revisions: 0,
        updatedAt: Date.now(), createdAt: Date.now(),
      };
      state.attempts.push(attempt);
    }
    return attempt;
  }
  function markedAttemptsFor(sessionId) {
    return attemptsFor(sessionId).filter(a => Number.isFinite(a.awarded));
  }
  function sessionScore(session) {
    const keys = new Set(sessionQuestions(session).map(q => q.key));
    const marked = markedAttemptsFor(session.id).filter(a => keys.has(a.key));
    const scored = marked.reduce((sum, a) => sum + (Number(a.awarded) || 0), 0);
    const possible = marked.reduce((sum, a) => {
      const q = questionByKey(a.key, session);
      return sum + (q ? Number(q.marks) || 0 : 0);
    }, 0);
    return { scored, possible, markedCount: marked.length };
  }
  function latestEndedSession(subjectId = null) {
    return state.sessions
      .filter(s => s.status === 'done' && (!subjectId || s.subject === subjectId))
      .sort((a, b) => (b.endedAt || 0) - (a.endedAt || 0))[0] || null;
  }
  function sectionsForSubject(subjectId) {
    return (DATA.subjects[subjectId]?.sections || []).filter(s => !s.mock);
  }
  function defaultSection(subjectId) {
    const sections = sectionsForSubject(subjectId);
    const diagnostic = sections.find(s => s.id === 'diagnostic');
    if (diagnostic) return diagnostic.id;
    return sections[0] ? sections[0].id : 'rank1';
  }

  /* ------------------------------------------------------------------ */
  /* toasts, busy, modal                                                */
  /* ------------------------------------------------------------------ */
  function toast(message, kind = '') {
    if (!toastRoot) return;
    while (toastRoot.children.length >= 3) toastRoot.firstElementChild.remove();
    const node = document.createElement('div');
    node.className = `toast ${kind}`.trim();
    node.textContent = message;
    toastRoot.appendChild(node);
    setTimeout(() => node.remove(), 4600);
  }

  function showBusy(title = 'Working…', text = '') {
    const titleNode = $('#busy-title');
    const textNode = $('#busy-text');
    if (titleNode) titleNode.textContent = title;
    if (textNode) textNode.textContent = text;
    if (busyOverlay) busyOverlay.hidden = false;
  }
  function hideBusy() { if (busyOverlay) busyOverlay.hidden = true; }

  function openModal(options) {
    if (!modalRoot) return;
    hideTip();
    modalReturnFocus = document.activeElement;
    const title = options.title || '';
    const kicker = options.kicker || 'O LEVEL MASTERY';
    modalRoot.hidden = false;
    modalRoot.innerHTML = `<div class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
      <div class="modal-head">
        <div><p class="kicker">${esc(kicker)}</p><h2 id="modal-title">${esc(title)}</h2></div>
        <button class="icon-btn" type="button" data-action="close-modal" aria-label="Close dialog">${icon('x')}</button>
      </div>
      <div class="modal-body">${options.body || ''}</div>
      ${options.footer ? `<div class="modal-footer">${options.footer}</div>` : ''}
    </div>`;
    document.body.style.overflow = 'hidden';
    const focusTarget = modalRoot.querySelector('[data-autofocus], button, input, select, textarea, a[href]');
    if (focusTarget) setTimeout(() => { try { focusTarget.focus(); } catch {} }, 40);
    if (typeof options.onMount === 'function') options.onMount(modalRoot);
  }

  function closeModal() {
    if (!modalRoot || modalRoot.hidden) return;
    modalRoot.hidden = true;
    modalRoot.innerHTML = '';
    document.body.style.overflow = '';
    if (modalReturnFocus && typeof modalReturnFocus.focus === 'function') {
      try { modalReturnFocus.focus(); } catch {}
    }
    modalReturnFocus = null;
  }

  /* ------------------------------------------------------------------ */
  /* glossary tooltips                                                  */
  /* ------------------------------------------------------------------ */
  function hideTip() { if (tip) { tip.hidden = true; tip.innerHTML = ''; } }

  function showTip(el) {
    if (!tip || !DATA) return;
    const key = el.dataset.term || '';
    const subject = el.dataset.subject || ui.subject;
    const entry = GLOSS_MAP[subject]?.get(key) || GLOSS_MAP.physics.get(key) || GLOSS_MAP.biology.get(key);
    if (!entry) return;
    tip.innerHTML = `<strong>${esc(entry.term)}</strong>${esc(entry.definition)}${entry.example ? `<em>${esc(entry.example)}</em>` : ''}`;
    tip.hidden = false;
    tip.classList.remove('below');
    const rect = el.getBoundingClientRect();
    const width = tip.offsetWidth;
    const height = tip.offsetHeight;
    let left = rect.left + rect.width / 2 - width / 2;
    left = clamp(left, 10, window.innerWidth - width - 10);
    let top = rect.top - height - 9;
    if (top < 8) { top = rect.bottom + 9; tip.classList.add('below'); }
    tip.style.left = `${Math.round(left)}px`;
    tip.style.top = `${Math.round(top)}px`;
  }

  function decorateTerms(root, subjectId) {
    if (!root || !GLOSS_RE[subjectId]) return;
    const map = GLOSS_MAP[subjectId];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const parent = node.parentElement;
        if (!parent) return NodeFilter.FILTER_REJECT;
        if (parent.closest('.term, a, button, textarea, input, select, code, pre, svg, script, style, .ms-mark')) return NodeFilter.FILTER_REJECT;
        return node.nodeValue && node.nodeValue.trim().length >= 3 ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      },
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    const used = new Set();
    let count = 0;
    const max = 9;
    for (const node of nodes) {
      if (count >= max) break;
      const text = node.nodeValue;
      const re = new RegExp(GLOSS_RE[subjectId].source, 'gi');
      const matches = [];
      let m;
      while ((m = re.exec(text)) && matches.length + count < max) {
        const key = m[0].toLowerCase();
        if (used.has(key) || !map.has(key)) continue;
        used.add(key);
        matches.push({ index: m.index, text: m[0], key });
      }
      if (!matches.length) continue;
      const frag = document.createDocumentFragment();
      let last = 0;
      for (const match of matches) {
        if (match.index > last) frag.appendChild(document.createTextNode(text.slice(last, match.index)));
        const span = document.createElement('span');
        span.className = 'term';
        span.tabIndex = 0;
        span.dataset.term = match.key;
        span.dataset.subject = subjectId;
        span.textContent = match.text;
        frag.appendChild(span);
        last = match.index + match.text.length;
        count += 1;
      }
      if (last < text.length) frag.appendChild(document.createTextNode(text.slice(last)));
      node.parentNode.replaceChild(frag, node);
    }
  }

  function aiRateRemaining() {
    let remaining = Math.max(0, (state.ai.rateUntil || 0) - Date.now());
    if (aiStatus && aiStatus.rateLimited && aiStatus.retryAfterMs) {
      remaining = Math.max(remaining, aiStatus.retryAfterMs - (Date.now() - aiStatusAt));
    }
    return Math.max(0, remaining);
  }
  function aiConfigured() { return Boolean(aiStatus && aiStatus.configured); }

  /* ------------------------------------------------------------------ */
  /* AI status chrome                                                   */
  /* ------------------------------------------------------------------ */
  async function refreshAIStatus() {
    if (!DATA) return aiStatus;
    if (aiStatusFetch) return aiStatusFetch;
    aiStatusFetch = (async () => {
      try {
        const res = await fetch('/api/ai-status', { cache: 'no-store' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const payload = await res.json();
        aiStatus = payload.ai || null;
        aiStatusAt = Date.now();
        let changed = false;
        if (aiStatus) {
          if (aiStatus.usage) state.ai.server = aiStatus.usage;
          // Keep the displayed model metadata in sync with the server's real
          // active model, so Settings/Home/Mocks never show a stale model.
          if (DATA && DATA.ai) {
            if (aiStatus.model) DATA.ai.model = aiStatus.model;
            if (aiStatus.providerID) {
              DATA.ai.providerID = aiStatus.providerID;
              DATA.ai.provider = aiStatus.providerID === 'opencode' ? 'OpenCode' : 'OpenRouter';
            }
            if (aiStatus.modelID) DATA.ai.modelID = aiStatus.modelID;
            if (aiStatus.variant) DATA.ai.variant = aiStatus.variant;
            if (Number.isFinite(Number(aiStatus.context))) DATA.ai.context = Number(aiStatus.context);
            if (Number.isFinite(Number(aiStatus.output))) DATA.ai.output = Number(aiStatus.output);
            if (Number.isFinite(Number(aiStatus.cost))) DATA.ai.cost = Number(aiStatus.cost);
          }
          if (aiStatus.rateLimited) {
            const until = Date.now() + Math.max(60000, Number(aiStatus.retryAfterMs) || 60000);
            if (Math.abs((state.ai.rateUntil || 0) - until) > 5000) {
              state.ai.rateUntil = until;
              changed = true;
            }
          } else {
            // The server is the source of truth. A model switch or restart can
            // clear a provider limit while an old tab still has a cached one.
            if (state.ai.rateUntil) {
              state.ai.rateUntil = 0;
              changed = true;
            }
            for (const a of state.attempts) {
              if (a && a.aiError && a.aiError.code === 'rate_limit') { a.aiError = null; changed = true; }
            }
            if (ui.mock && ui.mock.aiError && ui.mock.aiError.code === 'rate_limit') {
              ui.mock.aiError = null;
              changed = true;
            }
          }
        }
        if (changed) saveState();
      } catch (err) {
        aiStatus = {
          configured: false,
          message: 'The local server is not answering. Start the app with ./start.sh.',
          model: DATA?.ai?.model || 'Unknown',
          providerID: DATA?.ai?.providerID || '',
          modelID: DATA?.ai?.modelID || '',
          variant: DATA?.ai?.variant || '',
        };
        aiStatusAt = Date.now();
      }
      renderAIChrome();
      if ($('#settings-ai-live')) renderSettingsAI();
      if (activeView === 'mocks' && $('#mock-preview')) updateMockPreview();
      if (activeView === 'session') {
        const session = activeSession();
        const q = currentQuestion(session);
        const attempt = currentAttempt(session);
        if (session && q && attempt) refreshQuestionResultSlots(session, q, attempt);
      }
      return aiStatus;
    })();
    try {
      return await aiStatusFetch;
    } finally {
      aiStatusFetch = null;
    }
  }

  function maybeRefreshAIStatus() {
    // Only call when the client thinks it is limited (or has never checked).
    // Throttle so a genuinely limited model is not polled on every render.
    if (!DATA) return;
    if (!aiStatusAt || (aiRateRemaining() > 0 && Date.now() - aiStatusAt > 10000)) {
      refreshAIStatus();
    }
  }

  async function recheckAI() {
    try {
      const res = await fetch('/api/ai-recheck', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      });
      const payload = await res.json();
      if (!res.ok || !payload.ok) throw new Error('AI recheck failed');
      aiStatus = payload.ai || null;
      aiStatusAt = Date.now();
      if (aiStatus && aiStatus.usage) state.ai.server = aiStatus.usage;
      state.ai.rateUntil = 0;
      // Clear cached rate-limit errors everywhere, not only in the current
      // session view, so a recheck from Settings cannot leave a stale error.
      for (const a of state.attempts) {
        if (a && a.aiError && a.aiError.code === 'rate_limit') a.aiError = null;
      }
      if (ui.mock && ui.mock.aiError && ui.mock.aiError.code === 'rate_limit') ui.mock.aiError = null;
      saveState();
      const session = activeSession();
      const q = currentQuestion(session);
      const attempt = currentAttempt(session);
      if (session && q && attempt && activeView === 'session') {
        refreshQuestionResultSlots(session, q, attempt);
        updateSessionProgress();
      }
      renderAIChrome();
      if ($('#settings-ai-live')) renderSettingsAI();
      toast('Paused state cleared. The next AI check will test the provider.', 'success');
    } catch {
      toast('Could not recheck the AI limit. Is the local server running?', 'error');
    }
  }

  function renderAIChrome() {
    const dot = $('#ai-dot');
    const text = $('#ai-pill-text');
    const banner = $('#ai-banner');
    if (!dot || !text || !banner) return;
    const limited = aiRateRemaining() > 0;
    const configured = aiConfigured();
    dot.className = 'dot';
    if (limited) dot.classList.add('warn');
    else if (configured) dot.classList.add('ok');
    else dot.classList.add('bad');
    text.textContent = limited ? 'AI paused' : (configured ? 'AI ready' : 'AI offline');

    if (limited) {
      banner.hidden = false;
      banner.innerHTML = `<strong>AI paused.</strong> ${esc(aiStatus?.message || 'The selected model has reached its usage limit.')} Resets in ${esc(fmtCountdown(aiRateRemaining()))}. Self-marking, mark schemes and all local tracking still work.
        <button type="button" data-action="ai-recheck">Check again</button>
        <button type="button" data-action="ai-details">Model &amp; limits</button>`;
    } else if (!configured) {
      banner.hidden = false;
      banner.innerHTML = `<strong>AI examiner offline.</strong> ${esc(aiStatus?.message || 'The local OpenCode bridge is unavailable.')} Self-marking and the full mark schemes still work.
        <button type="button" data-action="ai-details">Details</button>`;
    } else {
      banner.hidden = true;
      banner.innerHTML = '';
    }
  }

  /* ------------------------------------------------------------------ */
  /* routing and shared chrome                                          */
  /* ------------------------------------------------------------------ */
  function renderNav() {
    const session = activeSession();
    let highlight = activeView;
    if (['session', 'review', 'summary'].includes(activeView) && session) {
      highlight = session.mode === 'mock' ? 'mocks' : 'practice';
    }
    if (activeView === 'lesson') highlight = 'learn';
    $$('.main-nav a').forEach(link => {
      const target = link.dataset.nav;
      const on = target === highlight || (highlight === 'home' && target === 'home');
      link.classList.toggle('active', on);
      if (on) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    $$('.subject-switch button').forEach(button => {
      const on = button.dataset.subject === ui.subject;
      button.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function renderRoute(options = {}) {
    if (!DATA) return;
    const route = parseRoute();
    const previousView = activeView;
    if (previousView === 'lesson' && route.view !== 'lesson') commitLessonTime();
    activeView = route.view;
    closeModal();
    hideTip();
    const fromRoute = !options.silent;
    if (fromRoute) window.scrollTo({ top: 0, behavior: 'auto' });

    const views = { home: viewHome, learn: viewLearn, lesson: viewLesson, practice: viewPractice, mocks: viewMocks, session: viewSession, review: viewReview, summary: viewSummary, progress: viewProgress, papers: viewPapers, library: viewLibrary };
    const fn = views[route.view];
    if (!fn) {
      app.innerHTML = `<div class="view error-page"><h1 class="display">Page not found</h1><p>The address <code>#${esc(route.view)}</code> is not a view in this app.</p><p><a class="btn btn-primary" href="#home">Back to home</a></p></div>`;
      renderNav();
      return;
    }
    fn(route.param);
    renderNav();
    maybeRefreshAIStatus();
  }

  function viewHead(kicker, title, lead = '', extra = '') {
    return `<div class="view-head">
      <p class="kicker">${esc(kicker)}</p>
      <h1 class="display">${title}</h1>
      ${lead ? `<p class="lead">${lead}</p>` : ''}
      ${extra}
      <div class="rule"></div>
    </div>`;
  }

  function rankClass(question) {
    const id = question.section || '';
    if (id === 'diagnostic') return 'r-diag';
    if (id === 'rank1') return 'r1';
    if (id === 'rank2') return 'r2';
    if (id === 'rank3') return 'r3';
    if (id === 'rank4') return 'r4';
    if (id === 'rank5') return 'r5';
    if (id.startsWith('mock')) return 'r-mock';
    if (id === 'practical') return 'r-prac';
    if (id === 'visual') return 'r-visual';
    if (id.startsWith('clinic')) return 'r-clinic';
    if (question.ai) return 'r-ai';
    return 'r1';
  }

  function rankBadge(question) {
    const label = question.ai ? 'AI generated' : (question.rank || question.sectionLabel || 'Practice');
    return `<span class="rank-badge ${rankClass(question)}">${esc(label)}</span>`;
  }

  function paperLabel(paper) {
    if (!paper || paper === 'Both') return 'Both papers';
    return `Paper ${paper}`;
  }

  function emptyState(title, body, action = '', iconName = 'book') {
    return `<div class="empty">
      <div class="empty-icon">${icon(iconName)}</div>
      <h3>${esc(title)}</h3>
      <p>${body}</p>
      ${action}
    </div>`;
  }

  function fileHref(rel) {
    if (!rel) return '/files/';
    const clean = String(rel).replace(/^\/+/, '').replace(/\\/g, '/');
    return '/files/' + clean.split('/').map(encodeURIComponent).join('/') + (clean.endsWith('/') ? '/' : '');
  }

  /* ------------------------------------------------------------------ */
  /* event wiring                                                       */
  /* ------------------------------------------------------------------ */
  function onClick(event) {
    if (!DATA) return;
    if (event.target === modalRoot) { closeModal(); return; }
    const closeBtn = event.target.closest('[data-action="close-modal"]');
    if (closeBtn) { closeModal(); return; }
    const graphTab = event.target.closest('[data-graph-tab]');
    if (graphTab && activeView === 'lesson') {
      widgetMemory.graphTab = graphTab.dataset.graphTab || '';
      if (ui.lesson.stepKey) markWidgetMoved();
      return;
    }
    const el = event.target.closest('[data-action]');
    if (!el) return;
    const action = el.dataset.action;
    const q = el.dataset.q || '';
    const session = activeSession();

    switch (action) {
      case 'nav':
        navigate(el.dataset.view || 'home');
        break;
      case 'subject':
        switchSubject(el.dataset.subject);
        break;
      case 'open-subject':
        switchSubject(el.dataset.subject);
        navigate('#practice');
        break;
      case 'open-settings':
      case 'ai-details':
        openSettings();
        break;
      case 'resume-session': {
        const target = sessionById(el.dataset.session || state.activeSessionId);
        if (target && target.status === 'active') {
          state.activeSessionId = target.id;
          saveState();
          navigate('#session');
        } else {
          toast('That session is no longer active.', 'error');
        }
        break;
      }
      case 'start-next':
        startNextAction(el.dataset.kind || '', el.dataset.value || '');
        break;
      case 'start-diagnostic':
        startDiagnostic();
        break;
      case 'start-section':
        startSectionPractice(el.dataset.section || 'rank1');
        break;
      case 'start-topic':
        startTopicPractice(el.dataset.topic || '');
        break;
      case 'start-practice':
        startPracticeFromForm();
        break;
      case 'practice-count':
        ui.practice.count = el.dataset.count || '10';
        $$('.seg-btn[data-action="practice-count"]').forEach(b => b.classList.toggle('active', b === el));
        updatePracticePreview();
        break;
      case 'practice-order':
        ui.practice.shuffle = el.dataset.order === 'shuffle';
        $$('.seg-btn[data-action="practice-order"]').forEach(b => b.classList.toggle('active', b === el));
        updatePracticePreview();
        break;
      case 'start-full-mock':
        startFullMock(el.dataset.paper || '');
        break;
      case 'mock-source':
        ui.mock.source = el.dataset.source || 'bank';
        ui.mock.aiError = null;
        renderMocks();
        break;
      case 'mock-timer':
        ui.mock.timer = el.dataset.timer || '30';
        renderMocks();
        break;
      case 'start-custom-mock':
        startCustomMock();
        break;
      case 'palette-goto':
        gotoQuestion(Number(el.dataset.index) || 0);
        break;
      case 'prev-question':
        previousQuestion();
        break;
      case 'next-question':
        nextQuestion();
        break;
      case 'finish-open':
        openFinishDialog();
        break;
      case 'discard-session':
        openDiscardDialog();
        break;
      case 'confirm-discard':
        abandonActiveSession(false);
        break;
      case 'review-open':
        navigate('#review');
        break;
      case 'show-scheme':
        toggleScheme(true);
        break;
      case 'hide-scheme':
        toggleScheme(false);
        break;
      case 'check-ai':
        checkWithAI();
        break;
      case 'ai-accept':
        acceptAIMark(q);
        break;
      case 'ai-retry':
        checkWithAI();
        break;
      case 'self-mark-open':
        toggleScheme(true);
        break;
      case 'save-mark':
        saveSelfMark(q, el.dataset.session || '', el);
        break;
      case 'score-pick':
        pickScore(Number(el.dataset.score) || 0, el.dataset.key || '', el.dataset.session || '', el);
        break;
      case 'flag-question':
        toggleFlag(q);
        break;
      case 'pause-timer':
        pauseTimer();
        break;
      case 'resume-timer':
        resumeTimer();
        break;
      case 'timer-extend':
        extendTimer(5);
        break;
      case 'toggle-calculator':
        toggleCalculator();
        break;
      case 'calc-key':
        calcPress(el.dataset.calc || '');
        break;
      case 'calc-mode':
        setCalcMode(el.dataset.mode || 'basic');
        break;
      case 'timeup-review':
        closeModal();
        navigate('#review');
        break;
      case 'timeup-finish':
        closeModal();
        finishSession(true);
        break;
      case 'finish-session':
        openFinishDialog();
        break;
      case 'confirm-finish':
        finishSession(Boolean(el.dataset.allowUnmarked));
        break;
      case 'mark-ai': {
        const reportSession = resolveActionSession(el.dataset.session || '');
        if (reportSession) markSessionWithAI(reportSession);
        break;
      }
      case 'build-targeted-lesson': {
        const lessonSession = resolveActionSession(el.dataset.session || '');
        if (lessonSession && el.dataset.busy !== '1') {
          generateTargetedLesson(lessonSession, el.dataset.code || '', el);
        }
        break;
      }
      case 'cancel-mark': {
        const cancelSession = resolveActionSession(el.dataset.session || '');
        if (!cancelSession || !cancelSession.aiMarkRunning) break;
        cancelSession.cancelMark = true;
        setReportStatus(cancelSession, cancelSession.reportStatus || 'Stopping AI marking…');
        break;
      }
      case 'regenerate-report': {
        const reportSession = resolveActionSession(el.dataset.session || '');
        if (!reportSession || reportSession.reportStatus) break;
        setReportStatus(reportSession, 'AI examiner is writing the report from your saved marks…');
        regenerateMockReport(reportSession, true).then(() => {
          setReportStatus(reportSession, '');
          saveState();
          if (activeView === 'review' || activeView === 'summary') renderRoute({ silent: true });
          const report = reportSession.report;
          toast(report && report.source === 'ai' ? 'AI report ready.' : (reportSession.reportError?.message || 'The local report is shown instead.'), report && report.source === 'ai' ? 'success' : 'error');
        });
        break;
      }
      case 'local-report': {
        const reportSession = resolveActionSession(el.dataset.session || '');
        if (!reportSession) break;
        reportSession.reportError = null;
        buildLocalMockReport(reportSession);
        saveState();
        if (activeView === 'review' || activeView === 'summary') renderRoute({ silent: true });
        toast('Local report rebuilt from your saved marks.');
        break;
      }
      case 'practise-question':
        startSingleQuestion(el.dataset.key || '');
        break;
      case 'view-question':
        openQuestionModal(el.dataset.key || '', el.dataset.subject || ui.subject);
        break;
      case 'open-summary':
        navigate(`#summary/${el.dataset.session || ''}`);
        break;
      case 'review-session':
        navigate(`#review/${el.dataset.session || ''}`);
        break;
      case 'review-jump': {
        const target = $(`#review-item-${(Number(el.dataset.index) || 0) + 1}`);
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        break;
      }
      case 'review-jump-topic': {
        const topic = el.dataset.topic || '';
        const target = $$('.review-item').find(item => item.dataset.topic === topic);
        if (target) {
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
          target.classList.remove('flash');
          void target.offsetWidth;
          target.classList.add('flash');
          setTimeout(() => target.classList.remove('flash'), 1600);
        }
        break;
      }
      case 'repeat-session':
        repeatSession(el.dataset.session || '');
        break;
      case 'lesson-choice': {
        const lesson = currentLesson();
        const step = currentLessonStep();
        if (!lesson || !step || !Array.isArray(step.options)) break;
        const chosen = Number(el.dataset.choice);
        if (!Number.isFinite(chosen) || chosen < 0 || chosen >= step.options.length) break;
        if (step.type === 'check' && ui.lesson.choice === step.correct) break;
        commitLessonTime();
        const tel = ensureStepTelemetry(lesson.id, lessonStepIndex(lesson));
        tel.kind = step.type;
        tel.attempts = clampInt((tel.attempts || 0) + 1, 0, 50);
        tel.choice = chosen;
        ui.lesson.choice = chosen;
        if (chosen === step.correct) {
          tel.resolved = true;
          tel.firstTry = tel.attempts === 1;
        } else {
          tel.wrong = [...new Set([...(tel.wrong || []), chosen])].slice(0, 12);
          tel.resolved = false;
          if (step.reteach && step.reteach[chosen]) tel.reteach = true;
        }
        saveSoon();
        renderRoute({ silent: true });
        break;
      }
      case 'lesson-choice-retry':
        ui.lesson.choice = null;
        renderRoute({ silent: true });
        break;
      case 'lesson-hint': {
        const lesson = currentLesson();
        const step = currentLessonStep();
        if (!lesson || !step) break;
        const qkey = el.dataset.qkey || '';
        commitLessonTime();
        const tel = ensureStepTelemetry(lesson.id, lessonStepIndex(lesson));
        if (qkey) {
          const question = (step.questions || []).find(item => item.key === qkey);
          if (!question) break;
          const row = mcqTelRow(tel, question);
          if (!ui.lesson.hints[qkey]) {
            row.hints = clampInt((row.hints || 0) + 1, 0, 20);
            ui.lesson.hints[qkey] = true;
            saveSoon();
          }
        } else if (!ui.lesson.hintOpen) {
          tel.hints = clampInt((tel.hints || 0) + 1, 0, 20);
          ui.lesson.hintOpen = true;
          saveSoon();
        }
        renderRoute({ silent: true });
        break;
      }
      case 'lesson-mcq': {
        const lesson = currentLesson();
        const step = currentLessonStep();
        if (!lesson || !step) break;
        const qkey = el.dataset.qkey || '';
        const questions = Array.isArray(step.questions) ? step.questions : [];
        const question = qkey
          ? questions.find(item => item.key === qkey)
          : questions[Number(el.dataset.qindex)];
        const chosen = Number(el.dataset.choice);
        if (!question || !Number.isFinite(chosen)) break;
        if (ui.lesson.answers[question.key] === question.correct) break;
        commitLessonTime();
        const tel = ensureStepTelemetry(lesson.id, lessonStepIndex(lesson));
        tel.kind = step.type;
        const row = mcqTelRow(tel, question);
        row.attempts = clampInt((row.attempts || 0) + 1, 0, 50);
        if (chosen === question.correct) {
          row.resolved = true;
          row.firstTry = row.attempts === 1;
        } else {
          row.wrong = [...new Set([...(row.wrong || []), chosen])].slice(0, 12);
          row.resolved = false;
          if (Array.isArray(question.reteach) && question.reteach[chosen]) row.reteach = true;
        }
        ui.lesson.answers[question.key] = chosen;
        saveSoon();
        renderRoute({ silent: true });
        break;
      }
      case 'lesson-retry': {
        const qkey = el.dataset.qkey || '';
        if (qkey) delete ui.lesson.answers[qkey];
        else delete ui.lesson.answers[Number(el.dataset.qindex)];
        renderRoute({ silent: true });
        break;
      }
      case 'lesson-rotate': {
        const lesson = currentLesson();
        const step = currentLessonStep();
        if (!lesson || !step || !stepRotatable(step)) break;
        commitLessonTime();
        const index = lessonStepIndex(lesson);
        const tel = ensureStepTelemetry(lesson.id, index);
        const served = servedStepKeys(step);
        tel.seen = [...new Set([...(Array.isArray(tel.seen) ? tel.seen : []), ...served])].slice(-60);
        tel.rotations = clampInt((tel.rotations || 0) + 1, 0, 50);
        served.forEach(key => { delete ui.lesson.answers[key]; delete ui.lesson.hints[key]; });
        if (step.type === 'apply') {
          ui.lesson.applyText = '';
          ui.lesson.applyRevealed = false;
        } else if (step.type === 'teach') {
          ui.lesson.teachText = '';
          ui.lesson.rubric = {};
        }
        saveSoon();
        renderRoute({ silent: true });
        break;
      }
      case 'lesson-walkthrough-reveal': {
        const textarea = $('#lesson-walkthrough');
        if (textarea) ui.lesson.walkthroughText = textarea.value;
        if (!ui.lesson.walkthroughRevealed && String(ui.lesson.walkthroughText || '').trim().length < 8) {
          toast('Write your plan before revealing the worked solution.', 'error');
          break;
        }
        ui.lesson.walkthroughRevealed = !ui.lesson.walkthroughRevealed;
        persistLessonDraft(ui.lesson.walkthroughText, 'walkthrough');
        renderRoute({ silent: true });
        break;
      }
      case 'lesson-ack':
        ui.lesson.acked = true;
        renderRoute({ silent: true });
        break;
      case 'lesson-check-blanks': {
        const lesson = currentLesson();
        const step = currentLessonStep();
        if (!lesson || !step) break;
        ui.lesson.blanks = $$('[data-blank]', app).map(input => input.value);
        ui.lesson.blankResult = (step.blanks || []).every((blank, i) => answerMatches(ui.lesson.blanks[i], blank.answer));
        if (!ui.lesson.blankResult) toast('Not quite. Check the unit and the arithmetic, then try again.', 'error');
        renderRoute({ silent: true });
        break;
      }
      case 'lesson-show-solution':
        ui.lesson.blankRevealed = true;
        renderRoute({ silent: true });
        break;
      case 'lesson-reveal': {
        const textarea = $('#lesson-apply');
        if (textarea) ui.lesson.applyText = textarea.value;
        if (!ui.lesson.applyRevealed && String(ui.lesson.applyText || '').trim().length < 8) {
          toast('Write an answer before comparing it with the scheme.', 'error');
          break;
        }
        ui.lesson.applyRevealed = !ui.lesson.applyRevealed;
        persistLessonDraft(ui.lesson.applyText, 'apply');
        renderRoute({ silent: true });
        break;
      }
      case 'lesson-analyse': {
        const lesson = currentLesson();
        const step = currentLessonStep();
        if (!lesson || !step || step.type !== 'teach') break;
        const textarea = $('#lesson-teach');
        if (textarea) ui.lesson.teachText = textarea.value;
        const text = String(ui.lesson.teachText || '').trim();
        if (text.length < 20) {
          toast('Write a fuller explanation before asking for a diagnosis.', 'error');
          break;
        }
        runLessonAnalysis(lesson, step, text, el.dataset.mode === 'local' ? 'local' : 'ai');
        break;
      }
      case 'lesson-next': {
        const lesson = currentLesson();
        if (!lesson) break;
        if (!lessonStepReady(currentLessonStep())) {
          toast('Complete this step to unlock Next.', 'error');
          break;
        }
        commitLessonTime();
        const progress = ensureLessonProgress(lesson.id);
        if (progress.step < lesson.steps.length - 1) {
          progress.step += 1;
          progress.updatedAt = Date.now();
          saveSoon();
          renderRoute();
        }
        break;
      }
      case 'lesson-back': {
        const lesson = currentLesson();
        if (!lesson) break;
        commitLessonTime();
        const progress = ensureLessonProgress(lesson.id);
        progress.step = Math.max(0, progress.step - 1);
        progress.updatedAt = Date.now();
        saveSoon();
        renderRoute({ silent: true });
        break;
      }
      case 'lesson-finish': {
        const lesson = currentLesson();
        if (!lesson) break;
        if (!lessonStepReady(currentLessonStep())) {
          toast('Finish the teach-back before completing the lesson.', 'error');
          break;
        }
        commitLessonTime();
        const progress = ensureLessonProgress(lesson.id);
        progress.step = lesson.steps.length;
        progress.done = true;
        progress.updatedAt = Date.now();
        progress.completedAt = progress.completedAt || Date.now();
        const teachStep = lesson.steps.find(item => item.type === 'teach');
        const teachText = String(ui.lesson.teachText || '').trim();
        if (teachStep && teachText.length >= 20 && !progress.analysis) {
          progress.analysis = cleanAnalysis(localLessonAnalysis(lesson, teachStep, teachText));
        }
        if (teachStep && teachText) {
          const teachTel = ensureStepTelemetry(lesson.id, lesson.steps.indexOf(teachStep));
          teachTel.kind = 'teach';
          teachTel.text = teachText.slice(0, 4000);
        }
        if (!progress.nextReviewAt) {
          progress.reviewStage = clampInt(progress.reviewStage, 0, REVIEW_INTERVALS.length);
          progress.nextReviewAt = Date.now() + REVIEW_INTERVALS[0] * DAY_MS;
        }
        saveState();
        toast('Lesson complete. Your retrieval check is scheduled.', 'success');
        renderRoute({ silent: true });
        break;
      }
      case 'lesson-replay': {
        const lesson = lessonById(el.dataset.lesson || '');
        if (!lesson) break;
        const previous = lessonProgress(lesson.id);
        state.lessons.progress[lesson.id] = cleanLessonRow({
          startedAt: Date.now(),
          reviews: previous.reviews,
          reviewStage: previous.reviewStage,
        });
        ui.lesson.stepKey = '';
        ui.lesson.review = null;
        saveState();
        navigate(`#lesson/${lesson.id}`);
        renderRoute();
        break;
      }
      case 'lesson-analyse-deep': {
        const lesson = currentLesson();
        if (!lesson) break;
        const teachStep = lesson.steps.find(item => item.type === 'teach');
        const teachIndex = teachStep ? lesson.steps.indexOf(teachStep) : -1;
        const progress = lessonProgress(lesson.id);
        const text = String((progress.steps[String(teachIndex)] || {}).text || '').trim();
        if (!teachStep || text.length < 20) {
          toast('No teach-back text was saved for this lesson. Replay it and explain again.', 'error');
          break;
        }
        runLessonAnalysis(lesson, teachStep, text, 'ai', teachIndex);
        break;
      }
      case 'lesson-review-start': {
        const lesson = currentLesson();
        if (!lesson) break;
        const questions = reviewQuestions(lesson);
        if (!questions.length) {
          toast('This lesson has no retrieval questions yet.', 'error');
          break;
        }
        ui.lesson.review = { index: 0, answers: {}, done: false, correct: 0, total: questions.length, passed: false };
        renderRoute({ silent: true });
        break;
      }
      case 'lesson-review-answer': {
        const review = ui.lesson.review;
        const lesson = currentLesson();
        if (!review || !lesson) break;
        const questions = reviewQuestions(lesson);
        const question = questions[review.index];
        const chosen = Number(el.dataset.choice);
        if (!question || !Number.isFinite(chosen)) break;
        if (review.answers[review.index] !== undefined) break;
        review.answers[review.index] = chosen;
        if (chosen === question.correct) review.correct += 1;
        renderRoute({ silent: true });
        break;
      }
      case 'lesson-review-next': {
        const review = ui.lesson.review;
        if (!review) break;
        if (review.answers[review.index] === undefined) break;
        if (review.index < review.total - 1) review.index += 1;
        else review.done = true;
        renderRoute({ silent: true });
        break;
      }
      case 'lesson-review-finish': {
        const lesson = currentLesson();
        const review = ui.lesson.review;
        if (!lesson || !review) break;
        const passed = review.correct >= Math.ceil(review.total * 0.67);
        review.passed = passed;
        review.done = true;
        scheduleLessonReview(lesson.id, passed);
        saveState();
        toast(passed ? 'Retrieval passed. The next gap is longer.' : 'Not yet. This lesson comes back tomorrow.', passed ? 'success' : 'error');
        renderRoute({ silent: true });
        break;
      }
      case 'lesson-review-exit':
        ui.lesson.review = null;
        renderRoute({ silent: true });
        break;
      case 'lesson-practise':
        startTopicPractice(el.dataset.topic || '');
        break;
      case 'papers-subject':
        switchSubject(el.dataset.subject || 'physics');
        break;
      case 'papers-variant':
        ui.papers.variant = el.dataset.variant || 'all';
        renderRoute({ silent: true });
        break;
      case 'papers-reset':
        ui.papers = { year: 'all', variant: 'all', completeOnly: false, query: '' };
        renderRoute({ silent: true });
        break;
      case 'library-tab':
        ui.libraryTab = el.dataset.tab || 'documents';
        ui.libQuery = '';
        renderLibrary();
        break;
      case 'lib-subject':
        ui.libSubject = el.dataset.subject || 'all';
        ui.libQuery = '';
        renderLibrary();
        break;
      case 'glossary-more':
        ui.glossaryLimit += 120;
        renderLibraryResults();
        break;
      case 'coverage-more':
        ui.coverageLimit += 80;
        renderLibraryResults();
        break;
      case 'coverage-gaps':
        ui.covGaps = !ui.covGaps;
        ui.coverageLimit = 80;
        renderLibraryResults();
        break;
      case 'copy-summary':
        copyText(buildStudentSummary(), 'Student summary copied.');
        break;
      case 'download-summary':
        downloadText(buildStudentSummary(), 'O-LEVEL-MASTERY-student-summary.txt');
        break;
      case 'print':
        window.print();
        break;
      case 'export-data':
        exportData();
        break;
      case 'import-data':
        $('#import-file')?.click();
        break;
      case 'reset-data':
        openResetDialog();
        break;
      case 'confirm-reset':
        resetAll();
        break;
      case 'confirm-import':
        confirmImport();
        break;
      case 'abandon-session':
        abandonActiveSession(el.dataset.next === 'new');
        break;
      case 'refresh-ai':
        refreshAIStatus().then(() => toast('AI status refreshed.'));
        break;
      case 'ai-recheck':
        recheckAI();
        break;
      case 'close-modal':
        closeModal();
        break;
      case 'copy-code':
        copyText(el.dataset.code || '', 'Copied.');
        break;
      default:
        console.warn('Unknown action', action);
    }
  }

  function noteWidgetInput(target) {
    if (!target || typeof target.matches !== 'function' || !target.matches('[data-widget-input]')) return false;
    const host = target.closest('[data-widget]');
    if (!host) return false;
    widgetMemory.values[widgetInputKey(target, host)] = target.type === 'checkbox' ? target.checked : target.value;
    if (!suppressWidgetInteract && activeView === 'lesson') markWidgetMoved();
    return true;
  }

  function onChange(event) {
    if (!DATA) return;
    const target = event.target;
    if (noteWidgetInput(target)) return;
    if (target.id === 'papers-year') {
      ui.papers.year = target.value;
      renderRoute({ silent: true });
      return;
    }
    if (target.id === 'papers-complete') {
      ui.papers.completeOnly = target.checked;
      renderRoute({ silent: true });
      return;
    }
    if (target.id === 'targeted-specific') {
      const form = target.closest('#targeted-form');
      ui.targeted.sessionId = form && form.dataset.session ? form.dataset.session : (ui.targeted.sessionId || '');
      ui.targeted.specific = target.checked;
      syncTargetedGate();
      return;
    }
    const rubric = target.closest('[data-rubric]');
    if (rubric) {
      ui.lesson.rubric[Number(rubric.dataset.rubric)] = rubric.checked;
      if (currentLessonStep()) syncLessonGate();
      return;
    }
    const field = target.closest('[data-field]');
    if (field) {
      const name = field.dataset.field;
      if (name === 'practice-section') {
        ui.practice.section = field.value;
        updatePracticePreview();
      } else if (name === 'practice-topic') {
        ui.practice.topic = field.value;
        updatePracticePreview();
      } else if (name === 'practice-timed') {
        ui.practice.timed = field.checked;
        updatePracticePreview();
      } else if (name === 'practice-topic-chip') {
        // Topic chips are single-select in practice; handled by click below.
      } else if (name === 'mock-topic') {
        const topic = field.value;
        if (field.checked) {
          if (!ui.mock.topics.includes(topic) && ui.mock.topics.length < 8) ui.mock.topics.push(topic);
        } else {
          ui.mock.topics = ui.mock.topics.filter(t => t !== topic);
        }
        updateMockPreview();
      } else if (name === 'mock-difficulty') {
        ui.mock.difficulty = field.value;
        updateMockPreview();
      } else if (name === 'mock-count') {
        ui.mock.count = clamp(Number(field.value) || 8, 1, 20);
        updateMockPreview();
      } else if (name === 'mock-timer-custom') {
        ui.mock.timerCustom = field.value;
        updateMockPreview();
      } else if (name === 'markpoint') {
        toggleMarkPoint(field);
      } else if (name === 'setting-ai-feedback') {
        state.settings.aiFeedback = field.checked;
        saveState();
        toast(field.checked ? 'AI feedback enabled.' : 'AI feedback disabled. Self-marking stays available.');
      } else if (name === 'setting-ai-questions') {
        state.settings.aiQuestions = field.checked;
        saveState();
      } else if (name === 'setting-sound') {
        state.settings.sound = field.checked;
        saveState();
        if (field.checked) {
          ensureAudio();
          playTimerCue('warning');
          toast('Timer sounds enabled.');
        } else {
          toast('Timer sounds muted.');
        }
      } else if (name === 'import-file') {
        importData(field);
      }
      return;
    }

    const actionEl = event.target.closest('[data-action="topic-pick"]');
    if (actionEl) {
      ui.practice.topic = actionEl.dataset.topic || 'all';
      updatePracticePreview();
    }
  }

  function onInput(event) {
    if (!DATA) return;
    const target = event.target;
    if (noteWidgetInput(target)) return;
    if (target.id === 'lesson-apply') {
      ui.lesson.applyText = target.value;
      const count = $('#lesson-apply-count');
      if (count) count.textContent = `${wordCount(target.value)} words`;
      const step = currentLessonStep();
      if (step && Array.isArray(step.keyPoints) && step.keyPoints.length) {
        const panel = $('#lesson-keypoints');
        if (panel) panel.innerHTML = keyPointPanelHtml(step.keyPoints, target.value);
      }
      const next = $('#lesson-next');
      if (next && step) next.disabled = !lessonStepReady(step);
      persistLessonDraft(target.value, 'apply');
      return;
    }
    if (target.id === 'lesson-teach') {
      ui.lesson.teachText = target.value;
      const next = $('#lesson-next');
      const step = currentLessonStep();
      if (next && step) next.disabled = !lessonStepReady(step);
      persistLessonDraft(target.value, 'teach');
      return;
    }
    if (target.id === 'lesson-walkthrough') {
      ui.lesson.walkthroughText = target.value;
      const count = $('#lesson-walkthrough-count');
      if (count) count.textContent = `${wordCount(target.value)} words`;
      const next = $('#lesson-next');
      const step = currentLessonStep();
      if (next && step) next.disabled = !lessonStepReady(step);
      persistLessonDraft(target.value, 'walkthrough');
      return;
    }
    if (target.id === 'targeted-request') {
      ui.targeted.sessionId = target.dataset.session || ui.targeted.sessionId || '';
      ui.targeted.request = target.value.slice(0, 500);
      syncTargetedGate();
      return;
    }
    if (target.id === 'papers-search') {
      ui.papers.query = target.value;
      const run = debounce(() => {
        if (activeView !== 'papers' || !PAPERS) return;
        const subject = PAPERS.subjects[ui.subject];
        const box = $('#papers-results');
        if (box && subject) box.innerHTML = papersResultsHtml(subject);
      }, 180);
      run();
      return;
    }
    if (target.id === 'answer-input') {
      const session = activeSession();
      if (!session) return;
      const key = target.dataset.key || '';
      const attempt = attemptFor(session.id, key, true);
      if (!attempt) return;
      if (answerLocked(session, attempt, questionByKey(key, session))) {
        target.value = attempt.answer || '';
        return;
      }
      const before = String(attempt.answer || '');
      if (before.trim() && before !== target.value && !revisionCountedForVisit) {
        attempt.revisions = (Number(attempt.revisions) || 0) + 1;
        revisionCountedForVisit = true;
      }
      attempt.answer = target.value;
      attempt.updatedAt = Date.now();
      attempt.subject = session.subject;
      saveSoon();
      const counter = $('#word-count');
      if (counter) counter.textContent = `${wordCount(target.value)} words`;
      const clear = $('#ai-inline-error');
      if (clear) clear.remove();
      return;
    }
    if (target.id === 'profile-name') {
      state.profile.name = target.value.slice(0, 80);
      saveSoon();
      return;
    }
    if (target.id === 'library-search') {
      ui.libQuery = target.value;
      const run = debounce(() => { ui.coverageLimit = 80; ui.glossaryLimit = 120; renderLibraryResults(); }, 180);
      run();
      return;
    }
    if (target.id === 'search-questions') {
      ui.libQuery = target.value;
      const run = debounce(() => renderLibraryResults(), 180);
      run();
    }
  }

  function onKey(event) {
    const inCalc = calc.open && event.target.closest && event.target.closest('#calc-panel');
    if (inCalc) {
      const key = event.key;
      if (/^[0-9.]$/.test(key)) { calcPress(key); event.preventDefault(); return; }
      if (['+', '-', '*', '/', '(', ')', '^'].includes(key)) { calcPress(key); event.preventDefault(); return; }
      if (key === '%') { calcPress('/100'); event.preventDefault(); return; }
      if (key === 'Backspace') { calcPress('back'); event.preventDefault(); return; }
      if (key === 'Escape') { toggleCalculator(false); event.preventDefault(); return; }
      if ((key === 'Enter' || key === '=') && event.target.tagName !== 'BUTTON') {
        calcPress('equals');
        event.preventDefault();
        return;
      }
    }
    if (activeView === 'lesson' && event.key === 'Enter' && !event.ctrlKey && !event.metaKey) {
      const tag = event.target.tagName;
      if (!['TEXTAREA', 'INPUT', 'BUTTON', 'A', 'SELECT'].includes(tag)) {
        const next = $('#lesson-next');
        if (next && !next.disabled) { event.preventDefault(); next.click(); }
      }
    }
    if (activeView === 'session' && (event.key === 'ArrowRight' || event.key === 'ArrowLeft') && !event.altKey && !event.ctrlKey && !event.metaKey) {
      const tag = event.target.tagName;
      if (!['TEXTAREA', 'INPUT', 'SELECT'].includes(tag)) {
        event.preventDefault();
        if (event.key === 'ArrowRight') nextQuestion(); else previousQuestion();
        return;
      }
    }
    if (event.key === 'Escape') {
      if (modalRoot && !modalRoot.hidden) { closeModal(); return; }
      hideTip();
      return;
    }
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      if (activeView === 'session' && document.activeElement?.id === 'answer-input') {
        event.preventDefault();
        checkWithAI();
      }
    }
  }

  function switchSubject(next) {
    if (!['physics', 'biology'].includes(next) || next === ui.subject) return;
    ui.subject = next;
    state.settings.subject = next;
    ui.practice.section = defaultSection(next);
    ui.practice.topic = 'all';
    ui.mock.topics = [];
    ui.mock.aiError = null;
    saveState();
    if (activeView === 'lesson') {
      navigate('#learn');
      return;
    }
    if (['session', 'review', 'summary'].includes(activeView) && activeSession()) {
      toast(`${subjectData(next).name} selected. Your open session is saved and can be resumed.`);
      navigate('#home');
    } else {
      renderRoute();
    }
  }

  /* ------------------------------------------------------------------ */
  /* progress calculations                                              */
  /* ------------------------------------------------------------------ */
  function bestAttempts(subjectId = null) {
    const best = new Map();
    for (const attempt of state.attempts) {
      if (!Number.isFinite(attempt.awarded)) continue;
      const question = questionByKey(attempt.key);
      if (!question) continue;
      if (subjectId && question.subject !== subjectId) continue;
      const score = question.marks > 0 ? attempt.awarded / question.marks : 0;
      const current = best.get(attempt.key);
      const currentScore = current && current.question.marks > 0 ? current.awarded / current.question.marks : -1;
      if (!current || score > currentScore || (score === currentScore && (attempt.updatedAt || 0) > (current.updatedAt || 0))) {
        best.set(attempt.key, { ...attempt, question });
      }
    }
    return best;
  }

  function overallStats() {
    const best = bestAttempts();
    let earned = 0, possible = 0, timeSec = 0;
    for (const item of best.values()) {
      earned += item.awarded || 0;
      possible += item.question.marks || 0;
    }
    for (const attempt of state.attempts) timeSec += attempt.timeSec || 0;
    return {
      uniqueQuestions: best.size,
      markedAttempts: state.attempts.filter(a => Number.isFinite(a.awarded)).length,
      earned, possible, accuracy: percent(earned, possible), timeSec,
      sessionsDone: state.sessions.filter(s => s.status === 'done').length,
      active: Boolean(activeSession()),
    };
  }

  function subjectStats(subjectId) {
    const subject = DATA.subjects[subjectId];
    const best = bestAttempts(subjectId);
    const units = DATA.questions.filter(q => q.subject === subjectId).flatMap(expandQuestionParts);
    let earned = 0, possible = 0;
    for (const item of best.values()) {
      earned += item.awarded || 0;
      possible += item.question.marks || 0;
    }
    return {
      subject,
      uniqueQuestions: best.size,
      questionCount: units.length,
      coverage: percent(best.size, units.length),
      earned, possible,
      accuracy: percent(earned, possible),
      marksTouched: possible,
    };
  }

  function topicStats(subjectId) {
    const subject = DATA.subjects[subjectId];
    const base = subject.topics.map(topic => ({
      name: topic.name,
      summary: topic.summary || '',
      count: topic.count,
      totalMarks: topic.marks,
      attempted: 0,
      earned: 0,
      possible: 0,
      accuracy: 0,
    }));
    const byName = new Map(base.map(item => [item.name, item]));
    for (const item of bestAttempts(subjectId).values()) {
      const q = item.question;
      const target = byName.get(q.topicFamily) || byName.get('Mixed / synoptic');
      if (!target) continue;
      target.attempted += 1;
      target.earned += item.awarded || 0;
      target.possible += q.marks || 0;
    }
    for (const item of base) item.accuracy = percent(item.earned, item.possible);
    return base;
  }

  function sectionProgress(subjectId, sectionId) {
    const questions = DATA.questions.filter(q => q.subject === subjectId && q.section === sectionId);
    const units = questions.flatMap(expandQuestionParts);
    const best = bestAttempts(subjectId);
    const done = units.filter(q => best.has(q.key));
    let earned = 0, possible = 0;
    for (const q of done) {
      const a = best.get(q.key);
      earned += a.awarded || 0;
      possible += q.marks || 0;
    }
    return {
      section: sectionById(subjectId, sectionId),
      total: units.length,
      attempted: done.length,
      marks: units.reduce((sum, q) => sum + q.marks, 0),
      accuracy: percent(earned, possible),
      completion: percent(done.length, units.length),
    };
  }

  function nextRecommendation() {
    const active = activeSession();
    if (active) {
      return {
        kind: 'resume', value: active.id, icon: 'play',
        title: 'Pick up where you stopped',
        body: `${active.title} · ${active.subject === 'physics' ? 'Physics' : 'Biology'} · ${activeSessionQuestionCount(active)} questions. Your answers and timer are saved on this device.`,
        label: 'Resume session',
      };
    }
    const subjectId = ui.subject;
    const subject = DATA.subjects[subjectId];
    const stats = subjectStats(subjectId);
    if (!stats.uniqueQuestions) {
      return {
        kind: 'diagnostic', value: '', icon: 'practice',
        title: `Start with the ${subject.name} diagnostic`,
        body: `A short mixed paper finds the gaps before you drill a rank. ${subject.sections.find(s => s.id === 'diagnostic')?.count || 0} questions, ${subject.sections.find(s => s.id === 'diagnostic')?.marks || 0} marks, with a full mark scheme.`,
        label: 'Start diagnostic',
      };
    }
    const weak = topicStats(subjectId)
      .filter(t => t.attempted >= 2 && t.accuracy < 60)
      .sort((a, b) => a.accuracy - b.accuracy)[0];
    if (weak) {
      return {
        kind: 'topic', value: weak.name, icon: 'flag',
        title: `Tighten ${weak.name.toLowerCase()}`,
        body: `Your marked accuracy is ${fmtPct(weak.accuracy)} across ${weak.attempted} questions. A ten-question targeted set isolates the weak ideas instead of repeating what already works.`,
        label: 'Practise this topic',
      };
    }
    const order = ['rank1', 'rank2', 'rank3', 'rank4', 'rank5', 'practical', 'visual', 'clinic_a', 'clinic_b'];
    for (const id of order) {
      const progress = sectionProgress(subjectId, id);
      if (progress.section && progress.completion < 60) {
        return {
          kind: 'section', value: id, icon: 'practice',
          title: `Move to ${progress.section.label}`,
          body: `${progress.attempted} of ${progress.total} questions attempted. The next set is ${progress.marks} marks with mark schemes and AI feedback on demand.`,
          label: `Open ${progress.section.label}`,
        };
      }
    }
    const paper = subject.mockPapers[0];
    return {
      kind: 'mock', value: paper ? paper.id : '', icon: 'mock',
      title: 'Sit a full paper',
      body: paper
        ? `${paper.label}: ${paper.count} questions, ${paper.marks} marks, ${paper.minutes} minutes. The timer and review work like the real thing.`
        : 'Test the whole course under time pressure.',
      label: 'Start full mock',
    };
  }

  function activeSessionQuestionCount(session) {
    return session ? sessionQuestions(session).length : 0;
  }

  function startNextAction(kind, value) {
    if (kind === 'resume') {
      state.activeSessionId = value;
      saveState();
      navigate('#session');
    } else if (kind === 'diagnostic') {
      withActiveGuard(() => startSectionSession(ui.subject, 'diagnostic'));
    } else if (kind === 'section') {
      withActiveGuard(() => startSectionSession(ui.subject, value));
    } else if (kind === 'topic') {
      withActiveGuard(() => startTopicSession(ui.subject, value, 10));
    } else if (kind === 'mock') {
      withActiveGuard(() => startFullMock(value));
    }
  }

  /* ------------------------------------------------------------------ */
  /* home                                                               */
  /* ------------------------------------------------------------------ */
  function viewHome() {
    const overall = overallStats();
    const physics = subjectStats('physics');
    const biology = subjectStats('biology');
    const next = nextRecommendation();
    const lessonRec = recommendedLesson();
    const product = DATA.product;
    app.innerHTML = `<div class="view">
      <section class="hero">
        <div class="hero-copy">
          <p class="kicker">Edexcel International GCSE · ${esc(product.edition)} edition</p>
          <h1 class="display">Train for the <em>highest</em> paper, one mark at a time.</h1>
          <p class="lead">Physics 4PH1 and Biology 4BI1 in one workspace: ranked question banks, full mocks, complete mark schemes, AI examiner feedback and progress that stays on your device.</p>
          <div class="hero-actions">
            <button class="btn btn-primary" type="button" data-action="start-next" data-kind="${next.kind}" data-value="${attr(next.value)}">${icon('play')} ${esc(next.label)}</button>
            <button class="btn btn-outline" type="button" data-action="nav" data-view="library">${icon('library')} Browse all content</button>
          </div>
          <div class="hero-note">${icon('check')} ${product.totalQuestions} verified questions · ${product.totalMarks} marks · all mark schemes included</div>
        </div>
        <aside class="hero-ledger" aria-label="Product totals">
          <div class="ledger-top">
            <div><p class="ledger-kicker">The whole course</p><p class="ledger-title">Two subjects. One standard.</p></div>
            <span class="ledger-badge">4PH1 · 4BI1</span>
          </div>
          <div class="ledger-grid">
            <div class="ledger-stat"><strong>${product.totalQuestions}</strong><span>Questions</span></div>
            <div class="ledger-stat"><strong>${product.totalMarks}</strong><span>Marks</span></div>
            <div class="ledger-stat"><strong>${physics.subject.coverage.total + biology.subject.coverage.total}</strong><span>Spec points</span></div>
            <div class="ledger-stat"><strong>${product.fileCount.toLocaleString('en-GB')}</strong><span>Files linked</span></div>
          </div>
          <div class="ledger-bars" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
          <div class="ledger-foot"><span>Your marked accuracy <strong>${overall.possible ? fmtPct(overall.accuracy) : 'not started'}</strong></span><span>${overall.sessionsDone} sessions</span></div>
        </aside>
      </section>

      <section class="section-gap">
        <div class="subject-grid">
          ${homeSubjectCard('physics', physics)}
          ${homeSubjectCard('biology', biology)}
        </div>
      </section>

      ${lessonRec ? `<section class="section-gap">
        <div class="next-card lesson-next-card">
          <div class="next-icon">${icon('learn')}</div>
          <div>
            <p class="kicker">Learn next · ${esc(ui.subject)}</p>
            <h3>${esc(lessonRec.lesson.title)}</h3>
            <p>${esc(lessonRec.lesson.subtitle)} · ${esc(lessonRec.reason)}</p>
          </div>
          <a class="btn btn-secondary btn-small" href="#lesson/${attr(lessonRec.lesson.id)}">Open lesson ${icon('arrow')}</a>
        </div>
      </section>` : ''}

      <section class="section-gap">
        <div class="next-card">
          <div class="next-icon">${icon(next.icon)}</div>
          <div>
            <h3>${esc(next.title)}</h3>
            <p>${esc(next.body)}</p>
          </div>
          <button class="btn btn-secondary btn-small" type="button" data-action="start-next" data-kind="${next.kind}" data-value="${attr(next.value)}">${esc(next.label)} ${icon('arrow')}</button>
        </div>
      </section>

      <section class="section-gap ai-strip">
        <div class="ai-orb">${icon('check')}</div>
        <p><strong>AI examiner on demand.</strong> ${esc(DATA.ai.model)} runs through the local OpenCode bridge. It marks only the answer you send, against that question's printed mark scheme. Full marks get one line, not a lecture. The selected model can be rate-limited, so self-marking is always one click away. <strong>${aiConfigured() ? 'Bridge ready.' : 'Bridge offline right now.'}</strong></p>
        <button class="btn btn-outline btn-small" type="button" data-action="ai-details">Model &amp; limits</button>
      </section>

      <section class="section-gap">
        <div class="grid grid-3">
          <article class="card card-pad card-teal">
            <p class="kicker">01 · Recall</p>
            <h3 class="card-title">Ranked fluency first</h3>
            <p class="small muted">Ranks 1–5 move from automatic recall to synoptic grade 8–9 questions. Every answer has a printed mark scheme, so you always know where the marks are.</p>
          </article>
          <article class="card card-pad card-gold">
            <p class="kicker">02 · Apply</p>
            <h3 class="card-title">Practice under the clock</h3>
            <p class="small muted">Build a custom paper from chapters, difficulty and time, or sit a complete verified mock. The timer, review and summary behave like exam day.</p>
          </article>
          <article class="card card-pad">
            <p class="kicker">03 · Diagnose</p>
            <h3 class="card-title">A record you own</h3>
            <p class="small muted">Progress is kept in this browser, not on a server. Export it, print a student summary, or reset it. No account and no analytics.</p>
          </article>
        </div>
      </section>

      <section class="section-gap" style="display:flex;gap:12px;flex-wrap:wrap;">
        <a class="btn btn-outline" href="/files/" target="_blank" rel="noopener">${icon('file')} Open every source file</a>
        <button class="btn btn-outline" type="button" data-action="nav" data-view="progress">${icon('progress')} See your progress</button>
        <button class="btn btn-outline" type="button" data-action="open-settings">${icon('settings')} AI, privacy &amp; data</button>
      </section>
    </div>`;
  }

  function homeSubjectCard(subjectId, stats) {
    const subject = stats.subject;
    const ringPct = Math.round(stats.coverage);
    const circumference = 2 * Math.PI * 22;
    const offset = circumference * (1 - clamp(ringPct, 0, 100) / 100);
    return `<article class="card card-pad card-hover subject-card ${subjectId}">
      <div class="subject-code">${esc(subject.code)} · ${subjectId === 'physics' ? 'PHYSICS' : 'BIOLOGY'}</div>
      <h3>${esc(subject.name)}</h3>
      <p class="small muted">${esc(subject.tagline)}</p>
      <div class="subject-ring" aria-label="${ringPct}% of questions attempted">
        <svg viewBox="0 0 54 54" aria-hidden="true">
          <circle class="bg" cx="27" cy="27" r="22"></circle>
          <circle class="fg" cx="27" cy="27" r="22" stroke-dasharray="${circumference.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}"></circle>
          <text x="27" y="30" text-anchor="middle">${ringPct}%</text>
        </svg>
      </div>
      <div class="subject-stats">
        <div><strong>${subject.questionCount}</strong><span>Questions</span></div>
        <div><strong>${subject.marks}</strong><span>Marks</span></div>
        <div><strong>${subject.coverage.total}</strong><span>Spec points</span></div>
      </div>
      <div class="card-link" style="border-top:0;padding-top:6px;margin-top:15px;">
        <button class="text-link" type="button" data-action="open-subject" data-subject="${subjectId}">Open ${esc(subject.name)} practice ${icon('arrow')}</button>
        <span class="tiny muted">${stats.uniqueQuestions ? `${fmtPct(stats.accuracy)} marked accuracy` : 'Not started'}</span>
      </div>
    </article>`;
  }

  function startDiagnostic() {
    withActiveGuard(() => startSectionSession(ui.subject, 'diagnostic'));
  }

  function startSectionPractice(sectionId) {
    withActiveGuard(() => startSectionSession(ui.subject, sectionId));
  }

  function startTopicPractice(topic) {
    withActiveGuard(() => startTopicSession(ui.subject, topic, 10));
  }

  /* ------------------------------------------------------------------ */
  /* practice setup                                                     */
  /* ------------------------------------------------------------------ */
  function viewPractice() {
    const subject = subjectData();
    const sections = sectionsForSubject(ui.subject);
    if (!sections.some(s => s.id === ui.practice.section)) ui.practice.section = defaultSection(ui.subject);
    const topics = subject.topics.filter(t => t.count > 0);
    app.innerHTML = `<div class="view">
      ${viewHead(
        `${subject.code} · ${subject.name}`,
        'Build a practice set',
        'Choose the section, topic and length. The verified bank is the default; every item carries its printed mark scheme.',
      )}
      <div class="split">
        <section class="card setup-card">
          <div class="setup-grid">
            <div class="field span-2">
              <label for="practice-section">Section</label>
              <select class="select" id="practice-section" data-field="practice-section">
                <option value="all"${ui.practice.section === 'all' ? ' selected' : ''}>All non-mock questions (${subject.questionCount - subject.sections.filter(s => s.mock).reduce((sum, s) => sum + s.count, 0)} questions)</option>
                ${sections.map(s => `<option value="${s.id}"${ui.practice.section === s.id ? ' selected' : ''}>${esc(s.label)} · ${s.count} Q / ${s.marks} marks</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label for="practice-topic">Topic</label>
              <select class="select" id="practice-topic" data-field="practice-topic">
                <option value="all"${ui.practice.topic === 'all' ? ' selected' : ''}>All topics</option>
                ${topics.map(t => `<option value="${attr(t.name)}"${ui.practice.topic === t.name ? ' selected' : ''}>${esc(t.name)} · ${t.count} Q</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <span class="field-label">Length</span>
              <div class="segmented" role="group" aria-label="Number of questions">
                ${['5', '10', '15', 'all'].map(value => `<button class="seg-btn${ui.practice.count === value ? ' active' : ''}" type="button" data-action="practice-count" data-count="${value}">${value === 'all' ? 'All' : value}</button>`).join('')}
              </div>
            </div>
            <div class="field">
              <span class="field-label">Order</span>
              <div class="segmented" role="group" aria-label="Question order">
                <button class="seg-btn${ui.practice.shuffle ? ' active' : ''}" type="button" data-action="practice-order" data-order="shuffle">Shuffled</button>
                <button class="seg-btn${!ui.practice.shuffle ? ' active' : ''}" type="button" data-action="practice-order" data-order="pack">Pack order</button>
              </div>
            </div>
            <div class="field">
              <span class="field-label">Timing</span>
              <label class="topic-chip" style="padding:9px 11px;"><input type="checkbox" data-field="practice-timed" ${ui.practice.timed ? 'checked' : ''}> Exam timer</label>
            </div>
          </div>
          <div class="setup-foot">
            <button class="btn btn-primary" type="button" data-action="start-practice" id="practice-start">${icon('play')} Start practice</button>
            <span class="setup-note">Mark schemes stay hidden until you choose to reveal them. AI feedback is optional.</span>
          </div>
        </section>

        <aside class="stack">
          <section class="card card-pad">
            <h3 class="card-title">This set</h3>
            <div id="practice-preview"></div>
          </section>
          <section class="card card-pad card-gold">
            <h3 class="card-title">Recommended rhythm</h3>
            <p class="small muted">Fifteen minutes of Rank 1–2 recall beats an hour of rereading. Mark immediately, write the missing point in your own words, then return to the same section after two days.</p>
          </section>
        </aside>
      </div>
    </div>`;
    updatePracticePreview();
  }

  function practiceSignature() {
    return [ui.subject, ui.practice.section, ui.practice.topic, ui.practice.count, ui.practice.shuffle ? 'shuffle' : 'pack'].join('|');
  }

  function selectedPracticeQuestions() {
    const signature = practiceSignature();
    const cached = ui.practice.picked;
    if (cached && cached.signature === signature) {
      const lookup = new Map(DATA.questions.map(q => [q.key, q]));
      return cached.keys.map(key => lookup.get(key)).filter(Boolean);
    }
    let list = bankQuestions(ui.subject, {
      sectionId: ui.practice.section === 'all' ? '' : ui.practice.section,
      topic: ui.practice.topic,
    });
    if (ui.practice.count !== 'all') {
      const count = clamp(Number(ui.practice.count) || 10, 1, 60);
      const ordered = ui.practice.shuffle ? shuffleArray(list) : list;
      list = ordered.slice(0, count);
    } else if (ui.practice.shuffle) {
      list = shuffleArray(list);
    }
    ui.practice.picked = { signature, keys: list.map(q => q.key) };
    return list;
  }

  function updatePracticePreview() {
    const box = $('#practice-preview');
    if (!box) return;
    const all = bankQuestions(ui.subject, {
      sectionId: ui.practice.section === 'all' ? '' : ui.practice.section,
      topic: ui.practice.topic,
    });
    const picked = selectedPracticeQuestions();
    const marks = picked.reduce((sum, q) => sum + q.marks, 0);
    const minutes = Math.max(5, Math.ceil(marks * 1.1));
    const availableMinutes = ui.practice.timed ? minutes : 0;
    box.innerHTML = `
      <div class="stat-grid" style="grid-template-columns:1fr 1fr;gap:9px;">
        <div class="stat"><div class="stat-value">${picked.length}</div><div class="stat-label">Questions</div></div>
        <div class="stat"><div class="stat-value">${marks}</div><div class="stat-label">Marks</div></div>
        <div class="stat"><div class="stat-value">${ui.practice.timed ? minutes : '—'}</div><div class="stat-label">Minutes</div></div>
        <div class="stat"><div class="stat-value">${all.length}</div><div class="stat-label">Available</div></div>
      </div>
      <div class="kv-list">
        <div><span>Section</span><strong>${esc(ui.practice.section === 'all' ? 'All practice sections' : sectionById(ui.subject, ui.practice.section)?.label || '')}</strong></div>
        <div><span>Topic</span><strong>${esc(ui.practice.topic === 'all' ? 'All topics' : ui.practice.topic)}</strong></div>
        <div><span>Timer</span><strong>${ui.practice.timed ? `${minutes} min (about 1.1 min per mark)` : 'Untimed'}</strong></div>
      </div>
      <p class="self-mark-note" style="margin-top:9px;">${picked.length ? `You will see ${picked.length} question${picked.length === 1 ? '' : 's'}. Answers save automatically on this device.` : 'No questions match this combination. Choose another section or topic.'}</p>
      <button class="btn btn-primary btn-wide" style="margin-top:12px;" type="button" data-action="start-practice" ${picked.length ? '' : 'disabled'}>${icon('play')} Start ${picked.length ? `${picked.length} questions` : 'practice'}</button>
      <input type="hidden" id="practice-start-duplicate" value="">`;
    const start = $('#practice-start');
    if (start) start.disabled = !picked.length;
    const duplicate = $('#practice-start-duplicate');
    if (duplicate) duplicate.remove();
    box.dataset.marks = String(marks);
    box.dataset.minutes = String(availableMinutes);
  }

  function startPracticeFromForm() {
    const picked = selectedPracticeQuestions();
    if (!picked.length) { toast('No questions match this set.', 'error'); return; }
    const marks = picked.reduce((sum, q) => sum + q.marks, 0);
    const minutes = ui.practice.timed ? Math.max(5, Math.ceil(marks * 1.1)) : 0;
    const sectionLabel = ui.practice.section === 'all' ? 'Mixed practice' : sectionById(ui.subject, ui.practice.section)?.label || 'Practice';
    withActiveGuard(() => {
      ui.practice.picked = null;
      createSession({
        subject: ui.subject,
        mode: 'practice',
        title: `${sectionLabel} · ${ui.practice.topic === 'all' ? 'all topics' : ui.practice.topic}`,
        sectionId: ui.practice.section,
        topics: ui.practice.topic === 'all' ? [] : [ui.practice.topic],
        questionKeys: picked.map(q => q.key),
        minutes,
        source: 'bank',
      });
    });
  }

  /* ------------------------------------------------------------------ */
  /* session creation                                                   */
  /* ------------------------------------------------------------------ */
  let pendingStart = null;
  function withActiveGuard(callback) {
    const active = activeSession();
    if (!active) { callback(); return; }
    pendingStart = callback;
    openModal({
      kicker: 'Session in progress',
      title: 'You already have an open session',
      body: `<p class="small">“${esc(active.title)}” is still active, with ${activeSessionQuestionCount(active)} questions. Finish or abandon it before starting another set. Your answers are already saved.</p>
        <div class="notice" style="margin-top:10px;">Adding a second active session would split your timer and summary. One at a time keeps the record honest.</div>`,
      footer: `<div class="row" style="justify-content:flex-end;width:100%;">
        <button class="btn btn-outline" type="button" data-action="close-modal">Cancel</button>
        <button class="btn btn-outline" type="button" data-action="resume-session" data-session="${attr(active.id)}">Resume session</button>
        <button class="btn btn-danger" type="button" data-action="abandon-session" data-next="new">Abandon &amp; start new</button>
      </div>`,
    });
  }

  function abandonActiveSession(startNew) {
    const active = activeSession();
    if (!active) return;
    active.status = 'abandoned';
    active.endedAt = Date.now();
    state.activeSessionId = null;
    saveState();
    closeModal();
    toast('Open session abandoned. Its saved answers stay in the record.');
    const next = startNew ? pendingStart : null;
    pendingStart = null;
    if (next) next();
    else if (startNew) renderRoute();
    else navigate('#home');
  }

  function createSession(options) {
    const keys = Array.from(new Set((options.questionKeys || []).filter(Boolean)));
    if (!keys.length) { toast('There are no questions to start.', 'error'); return null; }
    if (activeSession()) { withActiveGuard(() => createSession(options)); return null; }
    const aiQuestions = (options.aiQuestions || []).slice();
    const qs = keys.map(key => questionByKey(key, { aiQuestions })).filter(Boolean);
    const marks = qs.reduce((sum, q) => sum + (Number(q.marks) || 0), 0);
    const minutes = clamp(Number(options.minutes) || 0, 0, 300);
    const id = `s-${Date.now().toString(36)}-${uid().slice(0, 6)}`;
    const now = Date.now();
    const session = {
      id,
      subject: options.subject,
      mode: options.mode || 'practice',
      title: options.title || 'Practice session',
      sectionId: options.sectionId || '',
      topics: Array.isArray(options.topics) ? options.topics : [],
      questionKeys: keys,
      aiQuestions,
      source: options.source || 'bank',
      difficulty: options.difficulty || '',
      totalMarks: marks,
      createdAt: now,
      startedAt: now,
      endedAt: null,
      status: 'active',
      currentIndex: 0,
      timer: {
        totalSec: minutes * 60,
        leftSec: minutes * 60,
        running: minutes > 0,
        endAt: minutes > 0 ? now + minutes * 60 * 1000 : null,
      },
      aiEnabled: state.settings.aiFeedback,
    };
    state.sessions.unshift(session);
    if (state.sessions.length > MAX_SESSIONS) {
      const removed = state.sessions.splice(MAX_SESSIONS);
      const ids = new Set(removed.map(s => s.id));
      state.attempts = state.attempts.filter(a => !ids.has(a.sessionId));
    }
    state.activeSessionId = id;
    saveState();
    navigate('#session');
    return session;
  }

  function startSectionSession(subjectId, sectionId) {
    const section = sectionById(subjectId, sectionId);
    if (!section) { toast('That section is not available.', 'error'); return; }
    const qs = DATA.questions.filter(q => q.subject === subjectId && q.section === sectionId);
    const minutes = section.mock ? section.mock.minutes : Math.max(5, Math.ceil(section.marks * 1.1));
    createSession({
      subject: subjectId,
      mode: section.mock ? 'mock' : (sectionId === 'diagnostic' ? 'diagnostic' : 'practice'),
      title: section.label,
      sectionId,
      topics: [],
      questionKeys: qs.map(q => q.key),
      minutes,
      source: 'bank',
    });
  }

  function startTopicSession(subjectId, topic, count = 10) {
    if (!topic) return;
    const pool = bankQuestions(subjectId, { topic });
    if (!pool.length) { toast('No questions for that topic yet.', 'error'); return; }
    const picked = shuffleArray(pool).slice(0, count);
    const marks = picked.reduce((sum, q) => sum + q.marks, 0);
    createSession({
      subject: subjectId,
      mode: 'practice',
      title: `${topic} · targeted practice`,
      sectionId: 'all',
      topics: [topic],
      questionKeys: picked.map(q => q.key),
      minutes: Math.max(5, Math.ceil(marks * 1.1)),
      source: 'bank',
    });
  }

  function startSingleQuestion(key) {
    const question = questionByKey(key);
    if (!question) { toast('Question not found.', 'error'); return; }
    closeModal();
    withActiveGuard(() => createSession({
      subject: question.subject,
      mode: 'practice',
      title: `Single question · ${question.id}`,
      sectionId: question.section,
      topics: question.topic ? [question.topic] : [],
      questionKeys: [key],
      minutes: 0,
      source: 'bank',
    }));
  }

  function repeatSession(id) {
    const old = sessionById(id);
    if (!old) { toast('Session not found.', 'error'); return; }
    withActiveGuard(() => createSession({
      subject: old.subject,
      mode: old.mode,
      title: `${old.title} · repeat`,
      sectionId: old.sectionId,
      topics: old.topics,
      questionKeys: sessionParentKeys(old),
      aiQuestions: [],
      minutes: old.timer && old.timer.totalSec ? Math.round(old.timer.totalSec / 60) : 0,
      source: 'bank',
    }));
  }

  function bankQuestions(subjectId, filters = {}) {
    let list = DATA.questions.filter(q => q.subject === subjectId);
    if (filters.sectionId && filters.sectionId !== 'all') list = list.filter(q => q.section === filters.sectionId);
    if (filters.topic && filters.topic !== 'all') list = list.filter(q => q.topic === filters.topic || q.topicFamily === filters.topic);
    if (filters.difficulty && filters.difficulty !== 'any') {
      const allowed = new Set(DIFFICULTY_SECTIONS[filters.difficulty] || []);
      list = list.filter(q => allowed.has(q.section));
    }
    return list;
  }

  function shuffleArray(list) {
    const copy = list.slice();
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  /* ------------------------------------------------------------------ */
  /* calculator                                                         */
  /* ------------------------------------------------------------------ */
  function calculatorFabHtml() {
    return `<button class="calc-fab${calc.open ? ' on' : ''}" type="button" data-action="toggle-calculator" aria-label="${calc.open ? 'Close calculator' : 'Open calculator'}" aria-expanded="${calc.open ? 'true' : 'false'}">${icon('calculator')}<span>Calc</span></button>`;
  }

  function calculatorHtml() {
    return `<div class="calc-panel${calc.mode === 'scientific' ? ' scientific' : ''}" id="calc-panel" role="dialog" aria-label="Calculator" tabindex="-1" ${calc.open ? '' : 'hidden'}>
      <div class="calc-head">
        <div class="calc-title"><span class="kicker">Calculator</span><strong id="calc-mode-label">${calc.mode === 'scientific' ? 'Scientific' : 'Basic'}</strong></div>
        <div class="calc-mode-switch" role="group" aria-label="Calculator mode">
          <button class="calc-mode${calc.mode === 'basic' ? ' active' : ''}" type="button" data-action="calc-mode" data-mode="basic" aria-pressed="${calc.mode === 'basic'}">Basic</button>
          <button class="calc-mode${calc.mode === 'scientific' ? ' active' : ''}" type="button" data-action="calc-mode" data-mode="scientific" aria-pressed="${calc.mode === 'scientific'}">Scientific</button>
        </div>
        <button class="icon-btn calc-close" type="button" data-action="toggle-calculator" aria-label="Close calculator">${icon('x')}</button>
      </div>
      <div class="calc-display">
        <div class="calc-expr" id="calc-expr">${esc(calc.expr || '0')}</div>
        <div class="calc-preview" id="calc-preview">${esc(calc.result || '')}</div>
      </div>
      <div class="calc-keys" id="calc-keys">
        <button class="sci" type="button" data-action="calc-key" data-calc="(">(</button>
        <button class="sci" type="button" data-action="calc-key" data-calc=")">)</button>
        <button class="sci" type="button" data-action="calc-key" data-calc="^2">x²</button>
        <button class="sci" type="button" data-action="calc-key" data-calc="sqrt(">√</button>
        <button class="sci" type="button" data-action="calc-key" data-calc="sin(">sin</button>
        <button class="sci" type="button" data-action="calc-key" data-calc="cos(">cos</button>
        <button class="sci" type="button" data-action="calc-key" data-calc="tan(">tan</button>
        <button class="sci" type="button" data-action="calc-key" data-calc="pi">π</button>
        <button class="sci" type="button" data-action="calc-key" data-calc="log(">log</button>
        <button class="sci" type="button" data-action="calc-key" data-calc="ln(">ln</button>
        <button class="sci" type="button" data-action="calc-key" data-calc="^">xʸ</button>
        <button class="sci" type="button" data-action="calc-key" data-calc="inv">1/x</button>
        <button class="fn" type="button" data-action="calc-key" data-calc="clear">AC</button>
        <button class="fn" type="button" data-action="calc-key" data-calc="back">⌫</button>
        <button class="fn" type="button" data-action="calc-key" data-calc="/100">%</button>
        <button class="op" type="button" data-action="calc-key" data-calc="/">÷</button>
        <button type="button" data-action="calc-key" data-calc="7">7</button>
        <button type="button" data-action="calc-key" data-calc="8">8</button>
        <button type="button" data-action="calc-key" data-calc="9">9</button>
        <button class="op" type="button" data-action="calc-key" data-calc="*">×</button>
        <button type="button" data-action="calc-key" data-calc="4">4</button>
        <button type="button" data-action="calc-key" data-calc="5">5</button>
        <button type="button" data-action="calc-key" data-calc="6">6</button>
        <button class="op" type="button" data-action="calc-key" data-calc="-">−</button>
        <button type="button" data-action="calc-key" data-calc="1">1</button>
        <button type="button" data-action="calc-key" data-calc="2">2</button>
        <button type="button" data-action="calc-key" data-calc="3">3</button>
        <button class="op" type="button" data-action="calc-key" data-calc="+">+</button>
        <button class="fn" type="button" data-action="calc-key" data-calc="negate">±</button>
        <button type="button" data-action="calc-key" data-calc="0">0</button>
        <button type="button" data-action="calc-key" data-calc=".">.</button>
        <button class="equals" type="button" data-action="calc-key" data-calc="equals">=</button>
      </div>
      <p class="calc-note">Trig uses degrees. Answer units are still your job.</p>
    </div>`;
  }

  function toggleCalculator(force) {
    calc.open = typeof force === 'boolean' ? force : !calc.open;
    const panel = $('#calc-panel');
    if (panel) {
      panel.hidden = !calc.open;
      if (calc.open) setTimeout(() => { try { panel.focus(); } catch {} }, 30);
    }
    $$('[data-action="toggle-calculator"]').forEach(button => {
      button.setAttribute('aria-expanded', calc.open ? 'true' : 'false');
      if (button.classList.contains('calc-fab')) button.classList.toggle('on', calc.open);
    });
  }

  function setCalcMode(mode) {
    calc.mode = mode === 'scientific' ? 'scientific' : 'basic';
    const panel = $('#calc-panel');
    if (panel) panel.classList.toggle('scientific', calc.mode === 'scientific');
    $$('[data-action="calc-mode"]').forEach(button => {
      const active = button.dataset.mode === calc.mode;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    const label = $('#calc-mode-label');
    if (label) label.textContent = calc.mode === 'scientific' ? 'Scientific' : 'Basic';
  }

  function calcPress(value) {
    if (!value) return;
    if (value === 'equals') { calcEquals(); return; }
    if (value === 'clear') {
      calc.expr = '';
      calc.result = '';
      calc.justEvaluated = false;
    } else if (value === 'back') {
      calc.expr = calc.expr.slice(0, -1);
      calc.result = '';
      calc.justEvaluated = false;
    } else if (value === 'negate') {
      calc.expr = calc.expr ? (calc.expr.startsWith('-') ? calc.expr.slice(1) : `-${calc.expr}`) : '-';
      calc.result = '';
      calc.justEvaluated = false;
    } else if (value === 'inv') {
      calc.expr = `1/(${calc.expr || '0'})`;
      calc.result = '';
      calc.justEvaluated = false;
    } else {
      if (calc.justEvaluated && /^[0-9.]$/.test(value)) calc.expr = '';
      calc.justEvaluated = false;
      if (calc.expr.length >= 160) return;
      calc.expr += value;
      calc.result = '';
    }
    calcPreview();
    calcRender();
  }

  function calcPreview() {
    const expression = calc.expr.trim();
    if (!expression) { calc.result = ''; return; }
    try {
      const value = evaluateExpression(expression);
      calc.result = `= ${formatCalc(value)}`;
    } catch {
      calc.result = '';
    }
  }

  function calcEquals() {
    const expression = calc.expr.trim();
    if (!expression) return;
    try {
      const value = evaluateExpression(expression);
      calc.expr = formatCalc(value);
      calc.result = '';
      calc.justEvaluated = true;
    } catch {
      calc.result = 'Check the expression';
      calc.justEvaluated = false;
    }
    calcRender();
  }

  function calcRender() {
    const expr = $('#calc-expr');
    const result = $('#calc-preview');
    if (expr) expr.textContent = calc.expr || '0';
    if (result) result.textContent = calc.result || '';
  }

  function formatCalc(value) {
    if (!Number.isFinite(value)) return 'Error';
    const abs = Math.abs(value);
    if (abs !== 0 && (abs >= 1e12 || abs < 1e-6)) {
      return value.toExponential(6).replace(/\.?0+e/, 'e');
    }
    return String(Number(value.toPrecision(12)));
  }

  function evaluateExpression(input) {
    const tokens = [];
    let i = 0;
    while (i < input.length) {
      const ch = input[i];
      if (/\s/.test(ch)) { i += 1; continue; }
      if (/[0-9.]/.test(ch)) {
        let j = i;
        while (j < input.length && /[0-9.]/.test(input[j])) j += 1;
        const slice = input.slice(i, j);
        if ((slice.match(/\./g) || []).length > 1) throw new Error('Bad number');
        const num = Number(slice);
        if (!Number.isFinite(num)) throw new Error('Bad number');
        tokens.push(num);
        i = j;
        continue;
      }
      if (/[A-Za-z]/.test(ch)) {
        let j = i;
        while (j < input.length && /[A-Za-z]/.test(input[j])) j += 1;
        tokens.push(input.slice(i, j).toLowerCase());
        i = j;
        continue;
      }
      if ('+-*/^()'.includes(ch)) { tokens.push(ch); i += 1; continue; }
      throw new Error('Bad character');
    }
    if (!tokens.length) throw new Error('Empty');
    let pos = 0;
    const peek = () => tokens[pos];
    const next = () => tokens[pos++];
    const functions = {
      sqrt: Math.sqrt,
      sin: value => Math.sin((value * Math.PI) / 180),
      cos: value => Math.cos((value * Math.PI) / 180),
      tan: value => Math.tan((value * Math.PI) / 180),
      log: Math.log10,
      ln: Math.log,
    };
    function parseExpression() {
      let value = parseTerm();
      while (peek() === '+' || peek() === '-') {
        const op = next();
        const rhs = parseTerm();
        value = op === '+' ? value + rhs : value - rhs;
      }
      return value;
    }
    function parseTerm() {
      let value = parseUnary();
      while (peek() === '*' || peek() === '/') {
        const op = next();
        const rhs = parseUnary();
        value = op === '*' ? value * rhs : value / rhs;
      }
      return value;
    }
    function parseUnary() {
      if (peek() === '-') { next(); return -parseUnary(); }
      if (peek() === '+') { next(); return parseUnary(); }
      return parsePower();
    }
    function parsePower() {
      const base = parsePrimary();
      if (peek() === '^') { next(); return Math.pow(base, parseUnary()); }
      return base;
    }
    function parsePrimary() {
      const token = next();
      if (token == null) throw new Error('Incomplete');
      if (typeof token === 'number') return token;
      if (token === '(') {
        const value = parseExpression();
        if (next() !== ')') throw new Error('Missing bracket');
        return value;
      }
      if (typeof token === 'string') {
        if (token === 'pi') return Math.PI;
        if (token === 'e') return Math.E;
        if (functions[token]) {
          if (next() !== '(') throw new Error('Missing bracket');
          const arg = parseExpression();
          if (next() !== ')') throw new Error('Missing bracket');
          return functions[token](arg);
        }
      }
      throw new Error('Unexpected token');
    }
    const result = parseExpression();
    if (pos !== tokens.length) throw new Error('Unexpected token');
    if (!Number.isFinite(result)) throw new Error('Not a number');
    return result;
  }

  /* ------------------------------------------------------------------ */
  /* session view                                                       */
  /* ------------------------------------------------------------------ */
  let questionEnteredAt = 0;
  let questionEnteredKey = '';

  function currentQuestion(session = activeSession()) {
    if (!session) return null;
    const qs = sessionQuestions(session);
    if (!qs.length) return null;
    return qs[clamp(session.currentIndex || 0, 0, qs.length - 1)];
  }

  function currentAttempt(session = activeSession()) {
    const q = currentQuestion(session);
    if (!session || !q) return null;
    const attempt = attemptFor(session.id, q.key, true);
    if (attempt && !attempt.subject) attempt.subject = session.subject;
    return attempt;
  }

  function commitQuestionTime() {
    const session = activeSession();
    if (!session || !questionEnteredKey) return;
    const elapsed = Math.max(0, Math.min(1800, Math.round((Date.now() - questionEnteredAt) / 1000)));
    if (elapsed > 1) {
      const attempt = attemptFor(session.id, questionEnteredKey, true);
      if (attempt) {
        attempt.timeSec = (attempt.timeSec || 0) + elapsed;
        attempt.updatedAt = Date.now();
      }
    }
    questionEnteredAt = Date.now();
    questionEnteredKey = '';
  }

  function beginQuestionTime(key) {
    questionEnteredAt = Date.now();
    questionEnteredKey = key;
    revisionCountedForVisit = false;
    gatePassedKey = '';
    clearPageGate();
  }

  function clearPageGate() {
    pageGate = null;
    if (gateTicker) { clearInterval(gateTicker); gateTicker = 0; }
  }

  function pageGateRemaining() {
    return pageGate ? Math.max(0, Math.ceil((pageGate.until - Date.now()) / 1000)) : 0;
  }

  function markPageTurn(session, key) {
    if (!session || !key) return;
    const attempt = attemptFor(session.id, key, true);
    if (!attempt) return;
    attempt.pageTurns = (Number(attempt.pageTurns) || 0) + 1;
    attempt.lastLeftAt = Date.now();
  }

  function questionNavHtml(session, q, attempt, index, total, placement) {
    if (!q) return '';
    const last = index >= total - 1;
    const gateKey = `${session.id}::${q.key}`;
    const gated = pageGate && pageGate.sessionId === session.id && pageGate.key === q.key && pageGateRemaining() > 0;
    const locked = gated && gatePassedKey !== gateKey && !attempt.flagged && !String(attempt.answer || '').trim();
    return `<nav class="qnav ${placement}" aria-label="Question navigation">
      <button class="btn btn-outline btn-small" type="button" data-action="prev-question" ${index <= 0 ? 'disabled' : ''}>← Previous</button>
      <span class="qnav-pos"><strong>${index + 1}</strong><span>/ ${total}</span></span>
      ${q.partLabel ? `<span class="chip qpart">${esc(q.parentId || q.id)}${esc(q.partLabel)}</span>` : ''}
      <span class="spacer"></span>
      <span class="qnav-keys">← → keys</span>
      <button class="btn btn-primary btn-small" type="button" data-action="next-question" ${locked ? 'disabled' : ''}>${last ? 'Finish paper' : 'Next'} →</button>
    </nav>
    ${locked && placement === 'top' ? `<div class="gate-note" id="gate-note" role="status">${icon('clock')} Page turn locked for ${pageGateRemaining()}s. Write an answer or flag the question to move on.</div>` : ''}`;
  }

  function startPageGate(session, q) {
    if (!session || !q) return;
    pageGate = { sessionId: session.id, key: q.key, until: Date.now() + 3000 };
    gatePassedKey = '';
    saveSoon();
    renderQuestionPanel();
    if (gateTicker) clearInterval(gateTicker);
    gateTicker = setInterval(() => {
      if (!pageGate) { clearInterval(gateTicker); gateTicker = 0; return; }
      const left = pageGateRemaining();
      const note = $('#gate-note');
      if (note && left > 0) {
        note.innerHTML = `${icon('clock')} Page turn locked for ${left}s. Write an answer or flag the question to move on.`;
      }
      if (left <= 0) {
        gatePassedKey = `${pageGate.sessionId}::${pageGate.key}`;
        clearPageGate();
        saveSoon();
        renderQuestionPanel();
        toast('Page turn unlocked. Press Next again.');
      }
    }, 250);
  }

  function viewSession() {
    clearPageGate();
    const session = activeSession();
    if (!session) {
      app.innerHTML = `<div class="view">${viewHead('Session', 'No open session', 'Start a practice set or a mock, then come back here.')}
        <div class="card">${emptyState('Nothing is open', 'Your saved sessions are in Progress. Starting a new set takes one click.', '<a class="btn btn-primary" href="#practice">Build a practice set</a>', 'practice')}</div>
      </div>`;
      return;
    }
    if (session.subject !== ui.subject) {
      ui.subject = session.subject;
      state.settings.subject = session.subject;
      saveSoon();
    }
    const questions = sessionQuestions(session);
    if (!questions.length) {
      app.innerHTML = `<div class="view">${viewHead('Session', 'This session is empty', 'No questions could be loaded. Abandon it and start again.')}</div>`;
      return;
    }
    const index = clamp(session.currentIndex || 0, 0, questions.length - 1);
    session.currentIndex = index;
    const q = questions[index];
    const attempt = attemptFor(session.id, q.key, true);
    if (attempt && !attempt.subject) attempt.subject = session.subject;
    const timer = session.timer || { totalSec: 0, leftSec: 0, running: false, endAt: null };
    const answered = questions.filter(item => {
      const a = state.attempts.find(x => x.sessionId === session.id && x.key === item.key);
      return a && String(a.answer || '').trim();
    }).length;
    const marked = markedAttemptsFor(session.id).length;
    const parentCount = new Set(questions.map(item => item.parentKey || item.key)).size;
    const aiOn = session.aiEnabled && state.settings.aiFeedback;
    const modeLabel = session.mode === 'mock'
      ? (String(session.sectionId || '').startsWith('mock') ? 'Full mock' : 'Custom mock')
      : (session.mode === 'diagnostic' ? 'Diagnostic' : 'Practice');
    app.innerHTML = `<div class="view">
      <div class="session-top">
        <div class="session-title">
          <p class="kicker">${esc(session.subject === 'physics' ? '4PH1 Physics' : '4BI1 Biology')} · ${esc(modeLabel)}</p>
          <h1 class="display">${esc(session.title)}</h1>
          <div class="session-meta">
            <span class="chip teal">${parentCount < questions.length ? `${parentCount} questions · ${questions.length} parts` : `${questions.length} questions`}</span>
            <span class="chip">${sessionTotalMarks(session)} marks</span>
            <span class="chip">${marked} marked</span>
            ${session.source === 'ai' ? '<span class="chip rust">AI-generated · unverified</span>' : '<span class="chip gold">Verified pack</span>'}
            ${aiOn ? '<span class="chip">AI feedback on</span>' : '<span class="chip">Self-mark only</span>'}
          </div>
        </div>
        ${timerBoxHtml(session)}
      </div>
      <div class="progress-line" aria-hidden="true"><span id="session-progress" style="width:${percent(index + 1, questions.length)}%"></span></div>
      <div class="session-grid">
        <div class="session-main" id="session-main"></div>
        <aside class="session-aside">
          <section class="card aside-card">
            <div class="row" style="justify-content:space-between;margin-bottom:8px;">
              <h3 style="margin:0;">Question map</h3>
              <span class="tiny muted" id="session-marked">${marked}/${questions.length} marked</span>
            </div>
            <div class="palette-grid" id="palette-grid"></div>
            <p class="self-mark-note" style="margin-top:9px;">Answered <span id="session-answered">${answered}</span> of ${questions.length}. A filled button means an answer is saved; a tick means it is marked.</p>
          </section>
          <section class="card aside-card">
            <h3>Session</h3>
            <div class="aside-kv"><span>Subject</span><strong>${esc(sessionSubject(session).name)}</strong></div>
            <div class="aside-kv"><span>Marks</span><strong>${sessionTotalMarks(session)}</strong></div>
            <div class="aside-kv"><span>Started</span><strong>${esc(fmtDateTime(session.createdAt))}</strong></div>
            <div class="aside-kv"><span>Saving</span><strong>This device</strong></div>
            <button class="btn btn-outline btn-wide btn-small" style="margin-top:10px;" type="button" data-action="finish-open">${icon('flag')} Finish &amp; review</button>
            <a class="btn btn-secondary btn-wide btn-small" style="margin-top:6px;" href="#review/${esc(session.id)}">${icon('file')} Review paper</a>
            <button class="btn btn-ghost btn-wide btn-small" style="margin-top:6px;color:var(--rust);" type="button" data-action="discard-session">Cancel session</button>
          </section>
          <section class="card aside-card card-gold">
            <h3>Exam habit</h3>
            <p class="tiny muted" style="margin:0;line-height:1.5;">Answer the command word, give the unit, and check the mark tariff before you move on. If you are stuck for more than a minute, mark it and return.</p>
          </section>
        </aside>
      </div>
      ${calculatorFabHtml()}
      ${calculatorHtml()}
    </div>`;
    renderQuestionPanel();
    renderPalette();
    startTicker();
    beginQuestionTime(q.key);
  }

  function timerRemaining(session) {
    const timer = session && session.timer ? session.timer : {};
    if (!Number(timer.totalSec)) return Infinity;
    if (timer.running && timer.endAt) return Math.max(0, Math.ceil((timer.endAt - Date.now()) / 1000));
    return Math.max(0, Number(timer.leftSec) || 0);
  }

  function answerLocked(session, attempt, question) {
    if (!session || !attempt) return false;
    if (session.status !== 'active') return true;
    if (attempt.awarded != null) return true;
    if (attempt.schemeSeen === true || attempt.revealed) return true;
    if (session.mode === 'mock' && timerRemaining(session) <= 0) return true;
    return false;
  }

  function answerLockReason(session, attempt, question) {
    if (!session || !attempt) return '';
    if (session.status !== 'active') return 'the session has been handed in';
    if (attempt.awarded != null) return 'a mark is already recorded';
    if (attempt.schemeSeen === true || attempt.revealed) return 'the mark scheme has been revealed';
    if (session.mode === 'mock' && timerRemaining(session) <= 0) return 'the mock clock reached zero';
    return '';
  }

  function pauseForCheck(session) {
    const timer = session && session.timer;
    if (!timer || !timer.totalSec || !timer.running || session.mode !== 'mock') return;
    timer.leftSec = Math.max(0, Math.ceil(((timer.endAt || Date.now()) - Date.now()) / 1000));
    timer.running = false;
    timer.endAt = null;
    timer.autoPaused = true;
    saveSoon();
  }

  function resumeAfterCheck(session) {
    const timer = session && session.timer;
    if (!timer || !timer.autoPaused) return;
    timer.autoPaused = false;
    const left = Math.max(0, Number(timer.leftSec) || 0);
    if (left > 0) {
      timer.running = true;
      timer.endAt = Date.now() + left * 1000;
    }
    saveSoon();
  }

  function timerBoxHtml(session) {
    const timer = session.timer || {};
    const total = Number(timer.totalSec) || 0;
    const timed = total > 0;
    let cls = '';
    let label = timed ? 'Time left' : 'Untimed';
    let value = '—';
    if (timed) {
      const left = timer.running && timer.endAt ? Math.max(0, Math.ceil((timer.endAt - Date.now()) / 1000)) : Math.max(0, Number(timer.leftSec) || 0);
      value = fmtClock(left);
      if (left === 0) { cls = 'danger'; label = 'Time up'; }
      else if (left <= 300) cls = 'warning';
      if (!timer.running && left > 0) { cls = 'paused'; label = 'Paused'; }
    } else {
      value = fmtClock(Math.max(0, (Date.now() - (session.startedAt || session.createdAt || Date.now())) / 1000));
    }
    return `<div class="timer-box ${cls}" id="timer-box" data-total="${total}">
      <div><div class="timer-label" id="timer-caption">${label}</div><div class="timer-display" id="timer-display" role="timer">${value}</div></div>
      ${timed && session.mode !== 'mock' ? (timer.running
        ? `<button class="icon-btn" type="button" data-action="pause-timer" title="Pause timer" aria-label="Pause timer">${icon('pause')}</button>`
        : `<button class="icon-btn" type="button" data-action="resume-timer" title="Resume timer" aria-label="Resume timer" ${timer.leftSec > 0 ? '' : 'disabled'}>${icon('play')}</button>`) : ''}
      ${timed && session.mode !== 'mock' ? `<button class="icon-btn" type="button" data-action="timer-extend" title="Add 5 minutes" aria-label="Add five minutes">+5</button>` : ''}
    </div>`;
  }

  function renderQuestionPanel(options = {}) {
    const session = activeSession();
    if (!session) return;
    const main = $('#session-main');
    if (!main) { viewSession(); return; }
    const q = currentQuestion(session);
    if (!q) return;
    const attempt = attemptFor(session.id, q.key, true);
    if (attempt && !attempt.subject) attempt.subject = session.subject;
    const scrollY = window.scrollY;
    main.innerHTML = questionCardHtml(q, session, attempt);
    if (!(session.mode === 'mock' && session.status === 'active')) {
      decorateTerms($('.qbody', main), session.subject);
      const schemeBody = $('.ms-body', main);
      if (schemeBody) decorateTerms(schemeBody, session.subject);
    }
    const counter = $('#word-count');
    if (counter) counter.textContent = `${wordCount(attempt.answer)} words`;
    if (options.scrollTo) {
      const target = $(options.scrollTo);
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      window.scrollTo(0, scrollY);
    }
    updateSessionProgress();
    updatePalette();
  }

  function aiControl(session, attempt) {
    const aiOn = session.aiEnabled && state.settings.aiFeedback;
    const limited = aiRateRemaining() > 0;
    const action = !aiOn ? 'open-settings'
      : (!aiConfigured() ? 'ai-details' : (limited ? 'self-mark-open' : 'check-ai'));
    const label = !aiOn ? 'AI feedback is off'
      : (!aiConfigured() ? 'AI offline — self-mark'
        : (limited ? 'AI paused — self-mark' : (attempt.feedback ? 'Re-check with AI' : 'Check with AI')));
    return { action, label, disabled: !aiOn };
  }

  function questionCardHtml(q, session, attempt) {
    const feedback = attempt.feedback ? feedbackHtml(q, attempt) : '';
    const error = attempt.aiError ? aiErrorHtml(attempt) : '';
    const scheme = attempt.revealed ? schemeHtml(q, attempt, session) : '';
    const ai = aiControl(session, attempt);
    const locked = answerLocked(session, attempt, q);
    const lockReason = answerLockReason(session, attempt, q);
    const qs = sessionQuestions(session);
    const qIndex = qs.findIndex(item => item.key === q.key);
    const position = qIndex < 0 ? 0 : qIndex;
    return `<article class="qcard" id="qcard">
      ${questionNavHtml(session, q, attempt, position, qs.length, 'top')}
      <div class="qhead">
        <span class="qid">${esc(q.id)}${q.partLabel ? ` <span class="qpart-label">${esc(q.partLabel)}</span>` : ''}</span>
        ${rankBadge(q)}
        <span class="chip">${esc(q.topic || 'Mixed')}</span>
        <span class="chip">${esc(paperLabel(q.paper))}</span>
        ${q.spec && q.spec.length ? `<span class="chip">Spec ${esc(q.spec.join(', '))}</span>` : ''}
        <span class="spacer"></span>
        <span class="qmarks">${q.marks} ${q.marks === 1 ? 'mark' : 'marks'}</span>
      </div>
      <div class="qbody">${q.questionHtml || `<p>${esc(q.questionPlain || '')}</p>`}</div>
      <div class="answer-zone">
        <div class="answer-label">
          <label for="answer-input">Your answer</label>
          <span class="word-count" id="word-count">${wordCount(attempt.answer)} words</span>
        </div>
        <textarea class="answer-input${locked ? ' locked' : ''}" id="answer-input" data-key="${attr(q.key)}" spellcheck="true" autocomplete="off" ${locked ? 'readonly aria-readonly="true"' : ''} placeholder="Write the answer you would put on the exam paper. For calculations, show the equation, substitution and unit.">${esc(attempt.answer)}</textarea>
        <div class="answer-tools">
          <button class="btn btn-secondary btn-small" id="ai-check-btn" type="button" data-action="${ai.action}" data-q="${attr(q.key)}" ${ai.disabled || locked ? 'disabled' : ''}>${icon('check')} ${esc(ai.label)}</button>
          <button class="btn btn-outline btn-small" type="button" data-action="${attempt.revealed ? 'hide-scheme' : 'show-scheme'}">${icon('check')} ${attempt.revealed ? 'Hide mark scheme' : 'Mark scheme &amp; self-mark'}</button>
          <button class="btn btn-outline btn-small" type="button" data-action="toggle-calculator" aria-expanded="${calc.open ? 'true' : 'false'}">${icon('calculator')} Calculator</button>
          <button class="btn btn-ghost btn-small" type="button" data-action="flag-question" data-q="${attr(q.key)}">${icon('flag')} ${attempt.flagged ? 'Unflag' : 'Flag'}</button>
          <span class="spacer"></span>
          <span class="chip${attempt.awarded != null ? ' teal' : ''}" id="recorded-chip">${attempt.awarded != null ? `${attempt.awarded}/${q.marks} recorded` : 'Not marked yet'}</span>
        </div>
        <div class="exam-note${locked ? ' lock-note' : ''}">${locked
          ? `${icon('lock')} Answer locked because ${esc(lockReason)}. Marking stays available; editing does not.`
          : `${icon('clock')} Answers save automatically on this device. Use Ctrl/⌘ + Enter to check with the AI examiner. The mark scheme stays hidden until you reveal it.`}</div>
        ${markHistoryHtml(attempt, q)}
      </div>
      <div id="error-slot">${error}</div>
      <div id="feedback-slot">${feedback}</div>
      <div id="scheme-slot">${scheme}</div>
      ${questionNavHtml(session, q, attempt, position, qs.length, 'bottom')}
    </article>`;
  }

  function refreshQuestionResultSlots(session, q, attempt) {
    const schemeSlot = $('#scheme-slot');
    if (schemeSlot) {
      schemeSlot.innerHTML = attempt.revealed ? schemeHtml(q, attempt, session) : '';
      if (attempt.revealed && !(session.mode === 'mock' && session.status === 'active')) {
        const body = $('.ms-body', schemeSlot);
        if (body) decorateTerms(body, session.subject);
      }
    }
    const feedbackSlot = $('#feedback-slot');
    if (feedbackSlot) feedbackSlot.innerHTML = attempt.feedback ? feedbackHtml(q, attempt) : '';
    const errorSlot = $('#error-slot');
    if (errorSlot) errorSlot.innerHTML = attempt.aiError ? aiErrorHtml(attempt) : '';
    const aiButton = $('#ai-check-btn');
    if (aiButton) {
      const control = aiControl(session, attempt);
      aiButton.dataset.action = control.action;
      aiButton.disabled = control.disabled;
      aiButton.innerHTML = `${icon('check')} ${esc(control.label)}`;
    }
    const toggle = $('.answer-tools [data-action="show-scheme"], .answer-tools [data-action="hide-scheme"]');
    if (toggle) {
      toggle.dataset.action = attempt.revealed ? 'hide-scheme' : 'show-scheme';
      toggle.innerHTML = `${icon('check')} ${attempt.revealed ? 'Hide mark scheme' : 'Mark scheme &amp; self-mark'}`;
    }
    const chip = $('#recorded-chip');
    if (chip) {
      chip.className = `chip${attempt.awarded != null ? ' teal' : ''}`;
      chip.textContent = attempt.awarded != null ? `${attempt.awarded}/${q.marks} recorded` : 'Not marked yet';
    }
  }

  function feedbackHtml(q, attempt) {
    const f = attempt.feedback;
    if (!f) return '';
    const full = f.verdict === 'full' || f.marksAwarded >= q.marks;
    const verdict = full ? 'Full marks' : f.verdict === 'zero' ? 'No credit yet' : 'Partial credit';
    const verdictClass = full ? 'full' : f.verdict === 'zero' ? 'zero' : 'partial';
    const list = (items, cls) => items && items.length
      ? `<ul class="feedback-list ${cls}">${items.map(item => `<li>${esc(item)}</li>`).join('')}</ul>`
      : '';
    return `<section class="feedback" id="ai-feedback">
      <div class="feedback-head">
        <div class="feedback-score"><strong>${f.marksAwarded}</strong><span>/ ${f.maxMarks || q.marks}</span></div>
        <span class="verdict ${verdictClass}">${icon('check')} ${esc(verdict)}</span>
        <span class="chip">AI examiner</span>
        <span class="chip">${esc(f.confidence || 'medium')} confidence</span>
      </div>
      <div class="feedback-body">
        <p class="feedback-summary">${esc(f.summary || (full ? 'Full marks.' : 'Some credit earned.'))}</p>
        ${full ? '' : list(f.strengths, 'strengths')}
        ${full ? '' : list(f.missing, 'missing')}
        ${f.wording ? `<div class="wording-note"><strong>Wording:</strong> ${esc(f.wording)}</div>` : ''}
        ${f.nextStep ? `<div class="next-step"><strong>Next:</strong> ${esc(f.nextStep)}</div>` : ''}
        <p class="ai-disclaimer">Second opinion from ${esc(f.model || DATA.ai.model)} · variant ${esc(DATA.ai.variant)}. The printed mark scheme is the source of truth. ${attempt.markedMode === 'ai' ? 'This mark is included in your score; override it below if you disagree.' : 'This feedback is not currently the recorded mark.'}</p>
      </div>
    </section>`;
  }

  function aiErrorHtml(attempt) {
    const error = attempt.aiError;
    if (!error) return '';
    const limited = error.code === 'rate_limit' || aiRateRemaining() > 0;
    return `<div class="ai-error" id="ai-inline-error">
      <h3>${limited ? 'AI feedback is paused' : 'The AI check did not run'}</h3>
      <p>${esc(error.message || 'The local OpenCode bridge did not answer.')}${limited && aiRateRemaining() ? ` Reset in ${esc(fmtCountdown(aiRateRemaining()))}.` : ''} Self-marking is still complete: open the scheme, tick the credited points and record the score.</p>
      <div class="row">
        ${!limited ? `<button class="btn btn-secondary btn-small" type="button" data-action="ai-retry" data-q="${attr(attempt.key)}">Try again</button>` : ''}
        ${limited ? '<button class="btn btn-outline btn-small" type="button" data-action="ai-recheck">Check limit again</button>' : ''}
        <button class="btn btn-outline btn-small" type="button" data-action="self-mark-open">${icon('check')} Use the mark scheme</button>
        <button class="btn btn-ghost btn-small" type="button" data-action="ai-details">Why can this happen?</button>
      </div>
    </div>`;
  }

  function schemeHtml(q, attempt, session) {
    const points = q.markPoints || [];
    const pending = Number.isFinite(attempt.pending) ? attempt.pending : (Number.isFinite(attempt.awarded) ? attempt.awarded : 0);
    const exact = points.length === q.marks;
    const checked = new Set(Array.isArray(attempt.checked) ? attempt.checked : []);
    return `<section class="scheme" id="scheme">
      <div class="scheme-head">
        <h3>Mark scheme</h3>
        <span class="chip">${q.marks} ${q.marks === 1 ? 'mark' : 'marks'}</span>
        <span class="spacer"></span>
        <button class="text-link" type="button" data-action="hide-scheme">Hide</button>
      </div>
      <div class="scheme-body">
        <div class="ms-body">${q.answerHtml || `<p>${esc(q.answerPlain || '')}</p>`}</div>
        ${points.length ? `<div class="mark-points">
          <div class="mark-points-head"><strong>Credited points</strong><span>${points.length} point${points.length === 1 ? '' : 's'} for ${q.marks} mark${q.marks === 1 ? '' : 's'}</span></div>
          ${points.map((point, index) => `<label class="mark-point ${checked.has(index) ? 'checked' : ''}"><input type="checkbox" data-field="markpoint" data-index="${index}" data-key="${attr(q.key)}" data-session="${attr(session.id)}" ${checked.has(index) ? 'checked' : ''}><span>${point.html || esc(point.text)}</span></label>`).join('')}
          <p class="self-mark-note">${exact ? 'Tick each point the examiner would credit. The score follows the ticks; you can still override it.' : 'The printed scheme has fewer explicit points than the mark tariff, so the points are guidance. Set the score with the buttons below.'}</p>
        </div>` : ''}
        <div class="self-mark">
          <div class="row">
            <span class="self-mark-label">Record a score</span>
            <span class="tiny muted" id="pending-score">${pending}/${q.marks} selected</span>
          </div>
          <div class="score-picker" role="group" aria-label="Score out of ${q.marks}">
            ${Array.from({ length: q.marks + 1 }, (_, score) => `<button class="score-btn${pending === score ? ' active' : ''}" type="button" data-action="score-pick" data-score="${score}" data-key="${attr(q.key)}" data-session="${attr(session.id)}" aria-pressed="${pending === score}">${score}</button>`).join('')}
          </div>
          <div class="row" style="margin-top:10px;justify-content:space-between;">
            <span class="self-mark-note">${attempt.awarded != null ? `Saved: ${attempt.awarded}/${q.marks} · ${attempt.markedMode === 'ai' ? 'AI mark' : 'self-marked'}` : 'Nothing recorded for this question yet.'}</span>
            <button class="btn btn-primary btn-small" type="button" data-action="save-mark" data-q="${attr(q.key)}">${icon('check')} Save mark</button>
          </div>
        </div>
      </div>
    </section>`;
  }

  function renderPalette() {
    const session = activeSession();
    const grid = $('#palette-grid');
    if (!session || !grid) return;
    const qs = sessionQuestions(session);
    grid.innerHTML = qs.map((q, index) => {
      const attempt = state.attempts.find(a => a.sessionId === session.id && a.key === q.key);
      const classes = ['palette-btn'];
      if (index === session.currentIndex) classes.push('current');
      if (attempt && String(attempt.answer || '').trim()) classes.push('answered');
      if (attempt && Number.isFinite(attempt.awarded)) classes.push('marked');
      if (attempt && attempt.flagged) classes.push('flagged');
      const status = attempt && Number.isFinite(attempt.awarded) ? `marked ${attempt.awarded}/${q.marks}` : (attempt && String(attempt.answer || '').trim() ? 'answered' : 'not answered');
      return `<button class="${classes.join(' ')}" type="button" data-action="palette-goto" data-index="${index}" aria-label="Question ${index + 1}, ${esc(status)}" ${index === session.currentIndex ? 'aria-current="true"' : ''}>${index + 1}${attempt && attempt.flagged ? '<i></i>' : ''}</button>`;
    }).join('');
  }

  function updatePalette() { renderPalette(); }

  function updateSessionProgress() {
    const session = activeSession();
    if (!session) return;
    const qs = sessionQuestions(session);
    const index = clamp(session.currentIndex || 0, 0, qs.length - 1);
    const bar = $('#session-progress');
    if (bar) bar.style.width = `${percent(index + 1, qs.length)}%`;
    const marked = markedAttemptsFor(session.id).length;
    const markedNode = $('#session-marked');
    if (markedNode) markedNode.textContent = `${marked}/${qs.length} marked`;
    const answeredNode = $('#session-answered');
    if (answeredNode) {
      answeredNode.textContent = String(qs.filter(item => {
        const a = state.attempts.find(x => x.sessionId === session.id && x.key === item.key);
        return a && String(a.answer || '').trim();
      }).length);
    }
    const timer = $('#timer-box');
    if (timer) {
      const fresh = document.createElement('div');
      fresh.innerHTML = timerBoxHtml(session);
      timer.replaceWith(fresh.firstElementChild);
    }
    const finishButton = $('[data-action="finish-open"]');
    if (finishButton) finishButton.disabled = false;
  }

  function gotoQuestion(index) {
    const session = activeSession();
    if (!session) return;
    const qs = sessionQuestions(session);
    if (!qs.length) return;
    const from = clamp(session.currentIndex || 0, 0, qs.length - 1);
    const target = clamp(Number(index) || 0, 0, qs.length - 1);
    commitQuestionTime();
    if (target !== from) markPageTurn(session, qs[from].key);
    clearPageGate();
    session.currentIndex = target;
    saveState();
    viewSession();
    renderNav();
    const card = $('#qcard');
    if (card) card.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function nextQuestion() {
    const session = activeSession();
    if (!session) return;
    const qs = sessionQuestions(session);
    if (!qs.length) return;
    const index = clamp(session.currentIndex || 0, 0, qs.length - 1);
    if (index >= qs.length - 1) { openFinishDialog(); return; }
    const q = qs[index];
    const attempt = attemptFor(session.id, q.key, true);
    const gateKey = `${session.id}::${q.key}`;
    const empty = !String(attempt.answer || '').trim();
    if (session.mode === 'mock' && session.status === 'active' && empty && !attempt.flagged && gatePassedKey !== gateKey) {
      startPageGate(session, q);
      return;
    }
    gotoQuestion(index + 1);
  }

  function previousQuestion() {
    const session = activeSession();
    if (!session) return;
    const qs = sessionQuestions(session);
    if (!qs.length) return;
    const index = clamp(session.currentIndex || 0, 0, qs.length - 1);
    if (index <= 0) return;
    gotoQuestion(index - 1);
  }

  function toggleScheme(show) {
    const session = activeSession();
    const q = currentQuestion(session);
    const attempt = currentAttempt(session);
    if (!attempt || !q) return;
    if (show && !attempt.revealed) pauseForCheck(session);
    if (!show) resumeAfterCheck(session);
    if (show) attempt.schemeSeen = true;
    attempt.revealed = Boolean(show);
    attempt.updatedAt = Date.now();
    saveState();
    renderQuestionPanel();
    if (show) {
      const scheme = $('#scheme');
      if (scheme) scheme.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function toggleFlag(key) {
    const session = activeSession();
    if (!session) return;
    const attempt = attemptFor(session.id, key || currentQuestion(session)?.key, true);
    if (!attempt) return;
    attempt.flagged = !attempt.flagged;
    saveState();
    const button = $('.answer-tools [data-action="flag-question"]');
    if (button) button.innerHTML = `${icon('flag')} ${attempt.flagged ? 'Unflag' : 'Flag'}`;
    renderPalette();
    if (pageGate) renderQuestionPanel();
    toast(attempt.flagged ? 'Question flagged for review.' : 'Flag removed.');
  }

  function resolveActionSession(sessionId) {
    if (sessionId) return sessionById(sessionId);
    return activeSession();
  }

  function setScoreScope(scope, attempt, q) {
    $$('.score-btn', scope || document).forEach(button => {
      const active = Number(button.dataset.score) === attempt.pending;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    const label = $('#pending-score', scope || document);
    if (label) label.textContent = `${attempt.pending}/${q.marks} selected`;
    const reviewLabel = $('.scheme-current', scope || document);
    if (reviewLabel) reviewLabel.textContent = `${attempt.pending}/${q.marks} selected`;
  }

  function recordMark(attempt, value, mode) {
    if (!attempt || !Number.isFinite(value)) return;
    const previous = Number.isFinite(attempt.awarded) ? attempt.awarded : null;
    if (previous === value && attempt.markedMode === mode) return;
    const history = Array.isArray(attempt.markHistory) ? attempt.markHistory.slice() : [];
    history.push({ at: Date.now(), from: previous, to: value, mode });
    attempt.markHistory = history.slice(-20);
  }

  function markHistoryHtml(attempt, q) {
    const history = attempt && Array.isArray(attempt.markHistory) ? attempt.markHistory : [];
    if (!history.length || !Number.isFinite(attempt.awarded)) return '';
    const rows = history.slice().reverse().map(entry => {
      const from = Number.isFinite(entry.from) ? `${entry.from}/${q.marks}` : 'No mark';
      const to = Number.isFinite(entry.to) ? `${entry.to}/${q.marks}` : 'Cleared';
      const when = new Date(entry.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      return `<li><span>${esc(when)}</span><span>${esc(from)} → <strong>${esc(to)}</strong> · ${entry.mode === 'ai' ? 'AI examiner' : 'self-mark'}</span></li>`;
    }).join('');
    return `<details class="mark-history"><summary>Mark history (${history.length})</summary><ul>${rows}</ul></details>`;
  }

  function saveSelfMark(key, sessionId = '', sourceEl = null) {
    const session = resolveActionSession(sessionId);
    if (!session) return;
    const q = questionByKey(key || currentQuestion(session)?.key, session);
    const attempt = attemptFor(session.id, q?.key, true);
    if (!q || !attempt) return;
    const pending = Number.isFinite(attempt.pending) ? attempt.pending : 0;
    const value = clamp(pending, 0, q.marks);
    recordMark(attempt, value, 'self');
    attempt.awarded = value;
    attempt.markedMode = 'self';
    attempt.markedAt = Date.now();
    attempt.updatedAt = Date.now();
    saveState();
    if (activeView === 'session' && activeSession()?.id === session.id) {
      renderQuestionPanel();
    } else {
      const item = sourceEl ? sourceEl.closest('.review-item') : null;
      if (item) {
        const scoreNode = item.querySelector('.review-score');
        const band = value >= q.marks ? 'full' : value > 0 ? 'partial' : 'zero';
        if (scoreNode) {
          scoreNode.className = `review-score ${band}`;
          scoreNode.innerHTML = `<strong>${attempt.awarded}/${q.marks}</strong> recorded`;
        }
        item.dataset.band = band;
        const current = item.querySelector('.scheme-current');
        if (current) current.textContent = `Saved ${attempt.awarded}/${q.marks}`;
        refreshReviewMeta(session);
      } else {
        renderRoute({ silent: true });
      }
    }
    toast(`Mark saved: ${attempt.awarded}/${q.marks}.`, 'success');
  }

  function pickScore(score, key = '', sessionId = '', sourceEl = null) {
    const session = resolveActionSession(sessionId);
    if (!session) return;
    const q = key ? questionByKey(key, session) : currentQuestion(session);
    const attempt = q ? attemptFor(session.id, q.key, true) : null;
    if (!attempt || !q) return;
    attempt.pending = clamp(score, 0, q.marks);
    saveSoon();
    const scope = sourceEl ? sourceEl.closest('.scheme, .review-item') : (activeView === 'session' ? document : null);
    setScoreScope(scope, attempt, q);
  }

  function toggleMarkPoint(input) {
    const session = resolveActionSession(input.dataset.session || '');
    if (!session) return;
    const key = input.dataset.key || currentQuestion(session)?.key;
    const question = questionByKey(key, session);
    const attempt = attemptFor(session.id, key, true);
    if (!question || !attempt) return;
    const index = Number(input.dataset.index);
    const set = new Set(Array.isArray(attempt.checked) ? attempt.checked : []);
    if (input.checked) set.add(index); else set.delete(index);
    attempt.checked = Array.from(set).sort((a, b) => a - b);
    const points = question.markPoints || [];
    if (points.length === question.marks) attempt.pending = attempt.checked.length;
    if (!Number.isFinite(attempt.pending)) attempt.pending = 0;
    attempt.pending = clamp(attempt.pending, 0, question.marks);
    saveSoon();
    const label = input.closest('.mark-point');
    if (label) label.classList.toggle('checked', input.checked);
    const scope = input.closest('.scheme, .review-item') || document;
    setScoreScope(scope, attempt, question);
  }

  function acceptAIMark(key) {
    const session = activeSession();
    const q = currentQuestion(session);
    if (!session || !q) return;
    const attempt = attemptFor(session.id, key || q.key, true);
    if (!attempt || !attempt.feedback) return;
    attempt.awarded = attempt.feedback.marksAwarded;
    attempt.markedMode = 'ai';
    attempt.updatedAt = Date.now();
    saveState();
    renderQuestionPanel();
    toast('AI mark recorded. The answer is now locked; the mark can still be reviewed.', 'success');
  }

  /* ------------------------------------------------------------------ */
  /* AI feedback                                                        */
  /* ------------------------------------------------------------------ */
  async function checkWithAI() {
    const session = activeSession();
    const q = currentQuestion(session);
    const attempt = currentAttempt(session);
    if (!session || !q || !attempt) return;
    if (answerLocked(session, attempt, q)) {
      toast(`The answer is locked because ${answerLockReason(session, attempt, q)}.`, 'error');
      return;
    }
    if (!session.aiEnabled || !state.settings.aiFeedback) {
      toast('AI feedback is switched off for this session. Use the mark scheme.', 'error');
      return;
    }
    // Verify with the server before blocking on a cached client-side limit.
    await refreshAIStatus();
    if (!aiConfigured()) {
      openSettings();
      toast('The local AI bridge is offline. Start the app with ./start.sh.', 'error');
      return;
    }
    if (aiRateRemaining() > 0) {
      attempt.aiError = {
        code: 'rate_limit',
        message: 'The selected model has reached its usage limit.',
        at: Date.now(),
      };
      saveState();
      refreshQuestionResultSlots(session, q, attempt);
      $('#ai-inline-error')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    const text = String($('#answer-input')?.value ?? attempt.answer ?? '').trim();
    attempt.answer = text;
    attempt.updatedAt = Date.now();
    saveState();
    if (!text) {
      toast('Write an answer first, or use the mark scheme to record a zero.', 'error');
      $('#answer-input')?.focus();
      return;
    }
    attempt.aiError = null;
    pauseForCheck(session);
    showBusy('AI examiner is reading…', 'Sending this answer and its mark scheme to the local OpenCode bridge. Nothing else leaves this device.');
    state.ai.calls = (state.ai.calls || 0) + 1;
    state.ai.lastAt = Date.now();
    let body = null;
    try {
      const response = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: session.subject,
          question: q.questionPlain || q.questionMarkdown || '',
          markScheme: q.answerPlain || q.answerMarkdown || '',
          answer: text,
          marks: q.marks,
          topic: q.topic || '',
          spec: (q.spec || []).join(', '),
        }),
      });
      body = await response.json().catch(() => null);
      if (!response.ok && !body) throw new Error(`The server returned HTTP ${response.status}.`);
      if (body && body.ai) {
        aiStatus = body.ai;
        aiStatusAt = Date.now();
        renderAIChrome();
      }
      if (!body || body.ok !== true || !body.feedback) {
        const error = body?.error || { code: 'bad_response', message: 'The server returned an unreadable reply.' };
        state.ai.failures = (state.ai.failures || 0) + 1;
        if (error.code === 'rate_limit') {
          state.ai.rateUntil = Date.now() + Math.max(60000, Number(error.retryAfterMs) || 60000);
          if (body?.ai) {
            aiStatus = body.ai;
            aiStatusAt = Date.now();
          }
          renderAIChrome();
        }
        attempt.aiError = {
          code: error.code || 'error',
          message: error.message || 'The AI check did not run.',
          retryAfterMs: Number(error.retryAfterMs) || 0,
          at: Date.now(),
        };
        saveState();
        refreshQuestionResultSlots(session, q, attempt);
        $('#ai-inline-error')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      const feedback = normaliseFeedback(body.feedback, q.marks, body);
      attempt.feedback = feedback;
      recordMark(attempt, feedback.marksAwarded, 'ai');
      attempt.awarded = feedback.marksAwarded;
      attempt.markedMode = 'ai';
      attempt.markedAt = Date.now();
      attempt.updatedAt = Date.now();
      attempt.aiError = null;
      attempt.revealed = false;
      state.ai.successes = (state.ai.successes || 0) + 1;
      saveState();
      renderQuestionPanel();
      $('#ai-feedback')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      toast(feedback.marksAwarded >= q.marks ? 'Full marks — one line, no lecture.' : `AI awarded ${feedback.marksAwarded}/${q.marks}.`, 'success');
    } catch (err) {
      state.ai.failures = (state.ai.failures || 0) + 1;
      attempt.aiError = {
        code: 'network',
        message: 'The local server did not answer. Confirm ./start.sh is still running.',
        at: Date.now(),
      };
      saveState();
      refreshQuestionResultSlots(session, q, attempt);
      $('#ai-inline-error')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } finally {
      resumeAfterCheck(session);
      hideBusy();
    }
  }

  function normaliseFeedback(raw, maxMarks, body) {
    const marks = clamp(Math.round(Number(raw.marksAwarded) || 0), 0, maxMarks);
    const verdict = marks >= maxMarks ? 'full' : marks === 0 ? 'zero' : 'partial';
    return {
      marksAwarded: marks,
      maxMarks,
      verdict,
      summary: verdict === 'full' ? 'Full marks.' : String(raw.summary || (marks ? 'Some credit earned.' : 'No credit yet.')),
      strengths: verdict === 'full' ? [] : (Array.isArray(raw.strengths) ? raw.strengths.slice(0, 4) : []),
      missing: verdict === 'full' ? [] : (Array.isArray(raw.missing) ? raw.missing.slice(0, 5) : []),
      wording: verdict === 'full' ? null : (raw.wording ? String(raw.wording) : null),
      nextStep: verdict === 'full' ? null : (raw.nextStep ? String(raw.nextStep) : null),
      confidence: ['high', 'medium', 'low'].includes(raw.confidence) ? raw.confidence : 'medium',
      model: body?.model || DATA.ai.model,
      variant: body?.variant || DATA.ai.variant,
      at: Date.now(),
    };
  }

  /* ------------------------------------------------------------------ */
  /* timer                                                              */
  /* ------------------------------------------------------------------ */
  let tickerHandle = 0;
  let lastAITick = 0;
  let audioCtx = null;

  function ensureAudio() {
    if (!state.settings.sound) return null;
    try {
      if (!audioCtx) {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) return null;
        audioCtx = new Audio();
      }
      if (audioCtx.state === 'suspended') audioCtx.resume();
      return audioCtx;
    } catch {
      return null;
    }
  }

  function beep(frequency, duration, volume, delay = 0) {
    const ctx = ensureAudio();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = ctx.currentTime + delay;
      osc.type = 'sine';
      osc.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration + 0.03);
    } catch {
      /* audio is an enhancement, never a blocker */
    }
  }

  function playTimerCue(kind) {
    if (!state.settings.sound) return;
    if (kind === 'warning') {
      beep(660, 0.12, 0.035, 0);
      beep(660, 0.12, 0.035, 0.18);
    } else if (kind === 'final') {
      beep(760, 0.12, 0.04, 0);
      beep(760, 0.12, 0.04, 0.16);
      beep(760, 0.12, 0.04, 0.32);
    } else if (kind === 'expire') {
      beep(440, 0.18, 0.05, 0);
      beep(440, 0.18, 0.05, 0.24);
      beep(330, 0.32, 0.05, 0.5);
    }
  }

  function startTicker() {
    if (tickerHandle) return;
    tickerHandle = window.setInterval(tick, 1000);
  }

  function tick() {
    if (!DATA) return;
    const session = activeSession();
    if (session && activeView === 'session') {
      const timer = session.timer || {};
      const display = $('#timer-display');
      const caption = $('#timer-caption');
      const box = $('#timer-box');
      if (display) {
        if (Number(timer.totalSec) > 0) {
          const left = timer.running && timer.endAt ? Math.max(0, Math.ceil((timer.endAt - Date.now()) / 1000)) : Math.max(0, Number(timer.leftSec) || 0);
          display.textContent = fmtClock(left);
          if (caption) caption.textContent = left === 0 ? 'Time up' : (timer.running ? 'Time left' : 'Paused');
          if (box) {
            box.classList.toggle('danger', left === 0);
            box.classList.toggle('warning', left > 0 && left <= 300);
            box.classList.toggle('paused', left > 0 && !timer.running);
          }
          if (timer.running && left > 0) {
            if (left <= 300 && !timer.warned5) {
              timer.warned5 = true;
              playTimerCue('warning');
              saveSoon();
            }
            if (left <= 60 && !timer.warned1) {
              timer.warned1 = true;
              playTimerCue('final');
              saveSoon();
            }
          }
          if (timer.running && left <= 0) expireTimer(session);
        } else {
          display.textContent = fmtClock(Math.max(0, (Date.now() - (session.startedAt || session.createdAt || Date.now())) / 1000));
        }
      }
    }
    const limited = aiRateRemaining() > 0;
    if (limited && Date.now() - lastAITick > 20000) {
      lastAITick = Date.now();
      refreshAIStatus();
    }
    if (!limited && aiStatus && aiStatus.rateLimited && Date.now() - lastAITick > 20000) {
      lastAITick = Date.now();
      refreshAIStatus();
    }
  }

  function expireTimer(session) {
    if (!session || session.timer.expiredNotified) return;
    playTimerCue('expire');
    session.timer.running = false;
    session.timer.leftSec = 0;
    session.timer.endAt = null;
    session.timer.expiredNotified = true;
    saveState();
    renderQuestionPanel();
    updateSessionProgress();
    openModal({
      kicker: 'Timer',
      title: 'Time is up',
      body: `<p class="small">Your answers are saved. The timer has stopped. You can mark the paper now, or finish and keep the record honest by leaving unmarked questions out of the accuracy figure.</p>`,
      footer: `<div class="row" style="justify-content:flex-end;width:100%;">
        <button class="btn btn-outline" type="button" data-action="timeup-review">Review and mark</button>
        <button class="btn btn-primary" type="button" data-action="timeup-finish">Finish session</button>
      </div>`,
    });
  }

  function pauseTimer() {
    const session = activeSession();
    if (!session || !session.timer.running) return;
    if (session.mode === 'mock') { toast('Strict mock: the clock cannot be paused by hand.', 'error'); return; }
    const left = Math.max(0, Math.ceil(((session.timer.endAt || Date.now()) - Date.now()) / 1000));
    session.timer.leftSec = left;
    session.timer.running = false;
    session.timer.endAt = null;
    saveState();
    viewSession();
  }

  function resumeTimer() {
    const session = activeSession();
    if (!session || session.timer.running) return;
    if (session.mode === 'mock') { toast('Strict mock: the clock cannot be paused or resumed by hand.', 'error'); return; }
    if (!session.timer.totalSec) return;
    const left = Number(session.timer.leftSec) || 0;
    if (left <= 0) { toast('The timer has expired. Add five minutes if you need more time.', 'error'); return; }
    session.timer.running = true;
    session.timer.endAt = Date.now() + left * 1000;
    session.timer.expiredNotified = false;
    session.timer.warned5 = session.timer.warned1 = false;
    saveState();
    viewSession();
  }

  function extendTimer(minutes) {
    const session = activeSession();
    if (!session) return;
    if (session.mode === 'mock' && session.status === 'active') {
      toast('Strict mock: extra time is disabled.', 'error');
      return;
    }
    const add = Math.max(1, Number(minutes) || 5) * 60;
    session.timer.totalSec = (Number(session.timer.totalSec) || 0) + add;
    if (session.timer.running && session.timer.endAt) session.timer.endAt += add * 1000;
    else session.timer.leftSec = (Number(session.timer.leftSec) || 0) + add;
    session.timer.expiredNotified = false;
    session.timer.warned5 = session.timer.warned1 = false;
    saveState();
    viewSession();
    toast(`Added ${minutes} minutes.`);
  }

  /* ------------------------------------------------------------------ */
  /* finishing                                                          */
  /* ------------------------------------------------------------------ */
  function openDiscardDialog() {
    const session = activeSession();
    if (!session) { navigate('#home'); return; }
    const answered = attemptsFor(session.id).filter(a => String(a.answer || '').trim()).length;
    openModal({
      kicker: 'Cancel session',
      title: 'Discard this paper?',
      body: `<p class="small">“${esc(session.title)}” will stop and be marked abandoned. ${answered ? `${answered} saved ${answered === 1 ? 'answer stays' : 'answers stay'} in Progress, but the paper will not count as completed.` : 'No answers are saved yet.'}</p>
        <div class="notice" style="margin-top:10px;">This is not a hand-in. Use <strong>Finish &amp; review</strong> instead if you want the paper scored. Discarding cannot be undone.</div>`,
      footer: `<div class="row" style="justify-content:flex-end;width:100%;">
        <button class="btn btn-outline" type="button" data-action="close-modal">Keep working</button>
        <button class="btn btn-danger" type="button" data-action="confirm-discard">Discard session</button>
      </div>`,
    });
  }

  function openFinishDialog() {
    const session = activeSession();
    if (!session) return;
    commitQuestionTime();
    const questions = sessionQuestions(session);
    const attempts = attemptsFor(session.id);
    const unanswered = questions.filter(q => {
      const a = attempts.find(x => x.key === q.key);
      return !a || !String(a.answer || '').trim();
    }).length;
    const unmarked = questions.filter(q => {
      const a = attempts.find(x => x.key === q.key);
      return !a || !Number.isFinite(a.awarded);
    }).length;
    const warn = unanswered || unmarked;
    openModal({
      kicker: 'Finish session',
      title: 'Close the paper?',
      body: `<div class="stat-grid" style="grid-template-columns:1fr 1fr 1fr;">
          <div class="stat"><div class="stat-value">${questions.length}</div><div class="stat-label">Questions</div></div>
          <div class="stat"><div class="stat-value">${unanswered}</div><div class="stat-label">Unanswered</div></div>
          <div class="stat"><div class="stat-value">${unmarked}</div><div class="stat-label">Unmarked</div></div>
        </div>
        <p class="small" style="margin-top:12px;">${warn
          ? 'Some questions are unanswered or unmarked. Finishing now keeps them out of the accuracy figure but includes them in the paper total. You can still mark them later; the session stays in Progress.'
          : 'Every question has a recorded mark. The summary will include a topic breakdown and an indicative grade where the boundaries allow one.'}</p>
        <div class="notice" style="margin-top:10px;">The session ends and the timer stops. This is the same action as handing in the paper.</div>`,
      footer: `<div class="row" style="justify-content:flex-end;width:100%;">
        <button class="btn btn-ghost btn-small" style="margin-right:auto;color:var(--rust);" type="button" data-action="discard-session">Discard</button>
        <button class="btn btn-outline" type="button" data-action="close-modal">Keep working</button>
        <button class="btn btn-outline" type="button" data-action="review-open">Review first</button>
        <button class="btn btn-primary" type="button" data-action="confirm-finish" data-allow-unmarked="${warn ? '1' : ''}">${warn ? 'Finish anyway' : 'Finish &amp; review'}</button>
      </div>`,
    });
  }

  function finishSession(allowUnmarked = false) {
    const session = activeSession();
    if (!session) { navigate('#home'); return; }
    commitQuestionTime();
    const questions = sessionQuestions(session);
    const attempts = attemptsFor(session.id);
    const unmarked = questions.filter(q => {
      const a = attempts.find(x => x.key === q.key);
      return !a || !Number.isFinite(a.awarded);
    }).length;
    if (unmarked && !allowUnmarked) { openFinishDialog(); return; }
    session.status = 'done';
    session.endedAt = Date.now();
    const timer = session.timer || { totalSec: 0, leftSec: 0, running: false, endAt: null };
    if (timer.running && timer.endAt) {
      timer.leftSec = Math.max(0, Math.ceil((timer.endAt - Date.now()) / 1000));
    } else {
      timer.leftSec = Number(timer.leftSec) || 0;
    }
    timer.running = false;
    timer.endAt = null;
    session.timer = timer;
    session.summaryAt = Date.now();
    state.activeSessionId = null;
    buildLocalMockReport(session);
    saveState();
    closeModal();
    toast('Session finished. Review ready.', 'success');
    navigate(`#review/${session.id}`);
    if (session.mode === 'mock' && state.settings.aiFeedback) {
      setTimeout(() => autoMarkAfterFinish(session), 500);
    }
  }

  /* ------------------------------------------------------------------ */
  /* post-mock report                                                   */
  /* ------------------------------------------------------------------ */
  function reportRef(q, index) {
    return `${index + 1}${q.partLabel || ''}`;
  }

  function specTextFor(subjectId, code) {
    const entry = DATA && DATA.subjects && DATA.subjects[subjectId] && DATA.subjects[subjectId].specPoints
      ? DATA.subjects[subjectId].specPoints[code] : null;
    if (!entry) return '';
    return String(entry.text || entry.title || '').replace(/\s+/g, ' ').trim();
  }

  function reportPayload(session) {
    const questions = sessionQuestions(session);
    const attempts = attemptsFor(session.id);
    const score = sessionScore(session);
    const totalMarks = sessionTotalMarks(session);
    const summary = summaryFor(session);
    const answered = questions.filter((q, index) => {
      const a = attempts.find(x => x.key === q.key);
      return a && String(a.answer || '').trim();
    }).length;
    const chapterMap = new Map();
    const specMap = new Map();
    const payloadQuestions = questions.map((q, index) => {
      const a = attempts.find(x => x.key === q.key);
      const marked = Boolean(a && Number.isFinite(a.awarded));
      const marks = Number(q.marks) || 0;
      const awarded = marked ? a.awarded : null;
      const ref = reportRef(q, index);
      const chapter = topicLabelFor(q);
      const specs = (Array.isArray(q.spec) ? q.spec : [])
        .map(code => String(code || '').trim())
        .filter(code => /^\d+\.\d+[A-Z]?$/.test(code));
      if (marked) {
        const chapterRow = chapterMap.get(chapter) || { name: chapter, earned: 0, possible: 0, parts: 0, refs: [] };
        chapterRow.earned += awarded;
        chapterRow.possible += marks;
        chapterRow.parts += 1;
        if (!chapterRow.refs.includes(ref)) chapterRow.refs.push(ref);
        chapterMap.set(chapter, chapterRow);
        for (const code of specs) {
          const specRow = specMap.get(code) || {
            code,
            title: specTextFor(session.subject, code).slice(0, 200),
            chapter,
            earned: 0,
            possible: 0,
            parts: 0,
            refs: [],
          };
          specRow.earned += awarded;
          specRow.possible += marks;
          specRow.parts += 1;
          if (!specRow.refs.includes(ref)) specRow.refs.push(ref);
          specMap.set(code, specRow);
        }
      }
      return {
        ref,
        topic: q.topic || '',
        chapter,
        spec: specs,
        question: q.questionPlain || q.questionMarkdown || '',
        marks,
        awarded,
        answer: a ? String(a.answer || '') : '',
        scheme: q.answerPlain || q.answerMarkdown || '',
        timeSec: a ? Number(a.timeSec) || 0 : 0,
        pageTurns: a ? Number(a.pageTurns) || 0 : 0,
        revisions: a ? Number(a.revisions) || 0 : 0,
        flagged: Boolean(a && a.flagged),
        markedMode: a ? (a.markedMode || '') : '',
      };
    });
    const chapters = Array.from(chapterMap.values()).map(row => ({
      ...row,
      accuracy: row.possible > 0 ? Math.round((row.earned / row.possible) * 100) : 0,
    }));
    const specs = Array.from(specMap.values()).map(row => ({
      ...row,
      accuracy: row.possible > 0 ? Math.round((row.earned / row.possible) * 100) : 0,
    }));
    return {
      subject: session.subject,
      title: session.title,
      mode: session.mode,
      score: {
        scored: score.scored,
        markedPossible: score.possible,
        paperMarks: totalMarks,
        markedCount: score.markedCount,
        totalQuestions: questions.length,
      },
      telemetry: {
        timeSec: attempts.reduce((sum, a) => sum + (Number(a.timeSec) || 0), 0),
        pageTurns: attempts.reduce((sum, a) => sum + (Number(a.pageTurns) || 0), 0),
        revisions: attempts.reduce((sum, a) => sum + (Number(a.revisions) || 0), 0),
        unanswered: questions.length - answered,
        flagged: attempts.filter(a => a.flagged).length,
      },
      topics: summary.topics.map(t => ({ name: t.name, earned: t.earned, possible: t.possible, accuracy: t.accuracy })),
      chapters,
      specs,
      questions: payloadQuestions,
    };
  }

  function fallbackReport(payload) {
    const score = payload.score || {};
    const marked = Number(score.markedCount) || 0;
    const total = Number(score.totalQuestions) || 0;
    const possible = Number(score.markedPossible) || 0;
    const scored = Number(score.scored) || 0;
    const pct = possible ? Math.round((scored / possible) * 100) : null;
    return {
      version: REPORT_VERSION,
      headline: pct == null ? 'No marks recorded yet — mark your answers to unlock a chapter and spec diagnosis.' : `${marked} of ${total} parts marked: ${pct}% on marked work.`,
      overview: pct == null
        ? 'No marks are recorded on this paper yet. Mark the answered parts or use the printed schemes, then rebuild the report.'
        : `The local report library did not load, so this is only the mark summary. ${scored}/${possible} marks on marked parts.`,
      positives: [pct == null ? 'No strengths can be diagnosed until at least one answer is marked.' : 'Your saved marks are shown above; use the printed schemes to check each part.'],
      negatives: ['The detailed report builder did not load, so chapter and spec diagnosis is unavailable in this view. Reload the page to rebuild the report.'],
      nextSteps: ['Reload the page so report.js can build the chapter and spec diagnosis from your saved answers.'],
      focus: null,
      questionNotes: [],
      confidence: 'local',
      source: 'local',
      generatedAt: Date.now(),
      chapters: payload.chapters || [],
      specs: payload.specs || [],
    };
  }

  function buildLocalMockReport(session) {
    if (!session) return null;
    const payload = reportPayload(session);
    const builder = window.OLM_REPORT && typeof window.OLM_REPORT.build === 'function' ? window.OLM_REPORT.build : null;
    const report = builder ? builder(payload) : fallbackReport(payload);
    report.version = REPORT_VERSION;
    report.chapters = payload.chapters || [];
    report.specs = payload.specs || [];
    report.source = 'local';
    report.generatedAt = Date.now();
    session.report = report;
    session.reportAt = report.generatedAt;
    session.reportSource = 'local';
    return report;
  }

  function ensureSessionReport(session) {
    if (!session) return null;
    if (!session.report || typeof session.report !== 'object' || session.report.version !== REPORT_VERSION) {
      buildLocalMockReport(session);
    }
    return session.report;
  }

  function reportListHtml(items, cls) {
    return `<ul class="report-list ${cls}">${(Array.isArray(items) ? items : []).map(item => `<li>${esc(item)}</li>`).join('')}</ul>`;
  }

  function setReportStatus(session, text) {
    if (!session) return;
    session.reportStatus = text || '';
    if (!session.reportStatus) session.cancelMark = false;
    let node = $('#report-progress');
    if (!node && session.reportStatus) {
      const actions = $('.mock-report .report-actions');
      if (actions && actions.parentNode) {
        node = document.createElement('p');
        node.className = 'report-progress';
        node.id = 'report-progress';
        node.setAttribute('role', 'status');
        const span = document.createElement('span');
        span.id = 'report-progress-text';
        node.appendChild(span);
        actions.parentNode.insertBefore(node, actions);
      }
    }
    if (node) {
      const textNode = $('#report-progress-text');
      const shown = session.cancelMark ? 'Stopping after the current batch…' : session.reportStatus;
      if (textNode) textNode.textContent = shown;
      else node.textContent = shown;
      node.hidden = !session.reportStatus;
      let stop = $('#report-stop');
      if (session.aiMarkRunning && !stop) {
        stop = document.createElement('button');
        stop.type = 'button';
        stop.id = 'report-stop';
        stop.className = 'btn btn-ghost btn-small report-stop';
        stop.dataset.action = 'cancel-mark';
        stop.dataset.session = session.id;
        stop.textContent = 'Stop AI marking';
        node.appendChild(stop);
      } else if (!session.aiMarkRunning && stop) {
        stop.remove();
      }
    }
    if (session.reportStatus) {
      $$('.mock-report .report-actions .btn').forEach(btn => { btn.disabled = true; });
    }
  }

  function shortReportTitle(title, max = 160) {
    const text = String(title || '').replace(/\s+/g, ' ').trim();
    return text.length > max ? `${text.slice(0, max - 1).trim()}…` : text;
  }

  function reportChapterRowsHtml(chapters) {
    const list = (Array.isArray(chapters) ? chapters : [])
      .filter(c => c && c.name && Number(c.possible) > 0)
      .sort((a, b) => (a.accuracy - b.accuracy) || (Number(b.possible) - Number(a.possible)) || String(a.name).localeCompare(String(b.name)));
    if (!list.length) return '';
    const multi = list.length > 1;
    const weakest = list[0];
    const strongest = list[list.length - 1];
    const rows = list.map(c => {
      const acc = Number(c.accuracy) || 0;
      const cls = acc < 50 ? 'low' : acc < 75 ? 'mid' : 'high';
      const weak = multi && c === weakest;
      const strong = multi && c === strongest && c !== weakest;
      return `<div class="diag-row" data-chapter="${attr(c.name)}">
        <div class="diag-row-head">
          <span class="diag-name">${esc(c.name)} ${weak ? '<span class="chip rust">weakest</span>' : ''}${strong ? '<span class="chip teal">strongest</span>' : ''}</span>
          <span class="tiny muted">${esc(c.earned)}/${esc(c.possible)} marks${Number(c.parts) ? ` · ${esc(c.parts)} part${Number(c.parts) === 1 ? '' : 's'}` : ''}</span>
          <strong class="diag-pct ${cls}">${esc(fmtPct(acc))}</strong>
        </div>
        <div class="bar-track"><div class="bar-fill ${cls === 'high' ? '' : cls}" style="width:${clamp(acc, 0, 100)}%"></div></div>
        ${Array.isArray(c.refs) && c.refs.length ? `<div class="diag-refs">${c.refs.slice(0, 12).map(ref => `<span class="chip">${esc(ref)}</span>`).join('')}</div>` : ''}
      </div>`;
    }).join('');
    return `<section class="report-diagnosis-block" id="report-chapters">
      <div class="diag-head-row"><h3 class="report-title">Chapter diagnosis</h3><span class="tiny muted">${multi ? 'Ranked weakest first' : 'Only this chapter was marked on the paper'}</span></div>
      <div class="diag-rows">${rows}</div>
    </section>`;
  }

  function reportSpecRowsHtml(specs, focusCode) {
    const list = (Array.isArray(specs) ? specs : [])
      .filter(s => s && s.code && Number(s.possible) > 0)
      .sort((a, b) => (a.accuracy - b.accuracy) || (Number(b.possible) - Number(a.possible)) || String(a.code).localeCompare(String(b.code)));
    if (!list.length) return '';
    const weak = list.filter(s => Number(s.accuracy) < 100);
    const shown = weak.length ? weak.slice(0, 5) : list.slice(0, 3);
    const rows = shown.map(s => {
      const acc = Number(s.accuracy) || 0;
      const cls = acc < 50 ? 'low' : acc < 100 ? 'mid' : 'high';
      const chip = acc < 50 ? 'rust' : acc < 100 ? 'gold' : 'teal';
      const refs = Array.isArray(s.refs) ? s.refs.slice(0, 8).join(', ') : '';
      return `<div class="spec-diag-row${focusCode && s.code === focusCode ? ' focus' : ''}" data-spec="${attr(s.code)}">
        <span class="chip ${chip}">${esc(s.code)}</span>
        <div class="spec-diag-main">
          <strong title="${attr(s.title || s.code)}">${esc(shortReportTitle(s.title || s.code, 150))}</strong>
          <span class="tiny muted">${esc(s.earned)}/${esc(s.possible)} marks${refs ? ` · ${esc(refs)}` : ''}${s.chapter ? ` · ${esc(s.chapter)}` : ''}</span>
        </div>
        <div class="spec-diag-score">
          <div class="bar-track"><div class="bar-fill ${cls === 'high' ? '' : cls}" style="width:${clamp(acc, 0, 100)}%"></div></div>
          <strong>${esc(fmtPct(acc))}</strong>
        </div>
      </div>`;
    }).join('');
    return `<section class="report-diagnosis-block" id="report-specs">
      <div class="diag-head-row"><h3 class="report-title">${weak.length ? 'Spec points to fix' : 'Spec points on this paper'}</h3><span class="tiny muted">${weak.length ? 'Lowest accuracy first' : 'Every marked spec point earned full marks'}</span></div>
      <div class="spec-diag-list">${rows}</div>
    </section>`;
  }

  function targetedFormState(sessionId) {
    if (!sessionId || ui.targeted.sessionId !== sessionId) return { request: '', specific: false, ready: true };
    const request = String(ui.targeted.request || '').trim();
    const specific = ui.targeted.specific === true;
    return { request, specific, ready: !specific || request.length >= 8 };
  }

  function targetedSourceLabel(lesson) {
    if (!lesson) return '';
    if (lesson.source === 'ai') return 'AI';
    if (lesson.source === 'composed') return 'Composed';
    if (lesson.source === 'local') return 'Local';
    return 'Lesson';
  }

  function syncTargetedGate() {
    const form = $('#targeted-form');
    if (!form) return;
    const sessionId = form.dataset.session || '';
    const formState = targetedFormState(sessionId);
    const session = sessionById(sessionId);
    const btn = $('#report-focus [data-action="build-targeted-lesson"]');
    if (btn && btn.dataset.busy !== '1') {
      btn.disabled = Boolean(session && session.reportStatus) || !formState.ready;
    }
    const hint = $('#targeted-gate');
    if (hint) {
      hint.textContent = formState.specific && !formState.ready
        ? 'A “very specific” request needs at least 8 characters saying what you want.'
        : formState.specific
          ? 'Very specific: the server will try AI from the master guide; if AI fails it falls back to the composed built-in lesson.'
          : 'Default: recombines the built-in lesson parts for your diagnosed mistakes. No AI needed.';
      hint.classList.toggle('warn', formState.specific && !formState.ready);
    }
  }

  function reportFocusHtml(session, focus) {
    if (!focus || !focus.code) return '';
    const existing = generatedLessonFor(session.subject, focus.code);
    const running = Boolean(session.reportStatus);
    const formState = targetedFormState(session.id);
    const title = shortReportTitle(focus.title || specTextFor(session.subject, focus.code) || focus.code, 170);
    const chapter = focus.chapter || (Array.isArray(session.report?.chapters) && session.report.chapters[0] ? session.report.chapters[0].name : '');
    const hintText = formState.specific && !formState.ready
      ? 'A “very specific” request needs at least 8 characters saying what you want.'
      : formState.specific
        ? 'Very specific: the server will try AI from the master guide; if AI fails it falls back to the composed built-in lesson.'
        : 'Default: recombines the built-in lesson parts for your diagnosed mistakes. No AI needed.';
    return `<section class="report-focus" id="report-focus" data-session="${attr(session.id)}" data-code="${attr(focus.code)}">
      <div class="report-focus-head">
        <div>
          <p class="kicker">Priority spec${chapter ? ` · ${esc(chapter)}` : ''}</p>
          <h3><span class="chip rust">${esc(focus.code)}</span> ${esc(title)}</h3>
        </div>
        <span class="chip gold">Teach this next</span>
      </div>
      <p class="report-focus-why"><strong>Why this one:</strong> ${esc(focus.why || '')}</p>
      <p class="report-focus-action"><strong>What to do:</strong> ${esc(focus.action || '')}</p>
      <div class="report-targeted-form" id="targeted-form" data-session="${attr(session.id)}">
        <label class="targeted-label" for="targeted-request">Optional: describe exactly what the lesson should cover <span class="tiny muted">(leave blank to compose from the built-in lesson parts)</span></label>
        <textarea class="textarea" id="targeted-request" rows="2" maxlength="500" placeholder="e.g. I keep losing marks on explaining how the gradient gives acceleration">${esc(formState.request)}</textarea>
        <label class="targeted-specific" for="targeted-specific"><input type="checkbox" id="targeted-specific" ${formState.specific ? 'checked' : ''}> <span>This request is very specific — let AI write a custom lesson from the master guide (fallback: composed lesson)</span></label>
        <span class="tiny muted${formState.specific && !formState.ready ? ' warn' : ''}" id="targeted-gate">${esc(hintText)}</span>
      </div>
      <div class="report-focus-actions">
        <button class="btn btn-primary btn-small" type="button" data-action="build-targeted-lesson" data-session="${attr(session.id)}" data-code="${attr(focus.code)}" ${running || !formState.ready ? 'disabled' : ''}>${icon('book')} ${existing ? 'Rebuild targeted lesson' : 'Build targeted lesson'} (10–15 min)</button>
        ${existing ? `<a class="btn btn-outline btn-small" href="#lesson/${attr(existing.id)}">${icon('arrow')} Open saved lesson · ${esc(targetedSourceLabel(existing))}</a>` : ''}
        <span class="tiny muted">Uses the master guide and this paper's answers; the generated lesson adds hover definitions for complex terms.</span>
      </div>
    </section>`;
  }

  function reportBlockHtml(session) {
    const report = ensureSessionReport(session);
    if (!report) return '';
    const questions = sessionQuestions(session);
    const attempts = attemptsFor(session.id);
    const answeredUnmarked = questions.filter(q => {
      const a = attempts.find(x => x.key === q.key);
      return a && String(a.answer || '').trim() && !Number.isFinite(a.awarded);
    }).length;
    const aiOn = Boolean(state.settings.aiFeedback && aiConfigured() && aiRateRemaining() === 0);
    const running = Boolean(session.reportStatus);
    const sourceLabel = report.source === 'ai' ? 'AI examiner' : 'Local diagnosis';
    const sourceClass = report.source === 'ai' ? 'teal' : 'gold';
    const notes = Array.isArray(report.questionNotes) ? report.questionNotes : [];
    const positives = Array.isArray(report.positives) ? report.positives : [];
    const negatives = Array.isArray(report.negatives) ? report.negatives : [];
    const nextSteps = Array.isArray(report.nextSteps) ? report.nextSteps : [];
    const focus = report.focus && report.focus.code ? report.focus : null;
    const chapters = Array.isArray(report.chapters) ? report.chapters : [];
    const specs = Array.isArray(report.specs) ? report.specs : [];
    const confidenceLabel = ['low', 'medium', 'high'].includes(report.confidence) ? ` · ${report.confidence} confidence` : '';
    return `<section class="card card-pad mock-report" id="mock-report" data-report-source="${attr(report.source || 'local')}" data-report-version="${esc(report.version || 1)}">
      <div class="report-head">
        <div>
          <p class="kicker">Post-mock diagnosis</p>
          <h2 class="card-title">${esc(report.headline || 'Report ready')}</h2>
          <p class="report-meta">${icon('clock')} ${esc(fmtDateTime(report.generatedAt || Date.now()))} · ${esc(sourceLabel)}${report.model ? ` · ${esc(report.model)}` : ''}${confidenceLabel}</p>
        </div>
        <span class="chip ${sourceClass}">${esc(sourceLabel)}</span>
      </div>
      ${session.reportError ? `<div class="report-error">${icon('flag')} ${esc(session.reportError.message || 'The AI report did not run. The local report is shown instead.')}</div>` : ''}
      ${report.overview ? `<p class="report-overview">${esc(report.overview)}</p>` : ''}
      ${(chapters.length || specs.length) ? `<div class="report-diagnosis">
        ${reportChapterRowsHtml(chapters)}
        ${reportSpecRowsHtml(specs, focus ? focus.code : '')}
      </div>` : ''}
      ${reportFocusHtml(session, focus)}
      <div class="report-grid">
        <div>
          <h3 class="report-title good">What is secure</h3>
          ${reportListHtml(positives, 'good')}
        </div>
        <div>
          <h3 class="report-title bad">What to fix</h3>
          ${reportListHtml(negatives, 'bad')}
        </div>
      </div>
      <div class="report-next">
        <h3 class="report-title">Next steps</h3>
        <ol class="report-steps">${nextSteps.map(item => `<li>${esc(item)}</li>`).join('')}</ol>
      </div>
      ${notes.length ? `<details class="report-notes"><summary>Question notes (${notes.length})</summary><ul>${notes.map(note => `<li><span class="chip">${esc(note.ref || '')}</span> ${esc(note.note || '')}</li>`).join('')}</ul></details>` : ''}
      <p class="report-progress" id="report-progress" role="status"${running ? '' : ' hidden'}><span id="report-progress-text">${esc(session.reportStatus || '')}</span>${session.aiMarkRunning ? `<button class="btn btn-ghost btn-small report-stop" id="report-stop" type="button" data-action="cancel-mark" data-session="${attr(session.id)}">Stop AI marking</button>` : ''}</p>
      <div class="report-actions">
        <button class="btn btn-primary btn-small" type="button" data-action="mark-ai" data-session="${attr(session.id)}" ${answeredUnmarked && aiOn && !running ? '' : 'disabled'} title="${answeredUnmarked ? (aiOn ? 'Mark every answered but unmarked part with the AI examiner' : 'AI marking is off, paused or not configured') : 'Every answered part already has a mark'}">${icon('check')} Mark answered parts with AI${answeredUnmarked ? ` (${answeredUnmarked})` : ''}</button>
        <button class="btn btn-outline btn-small" type="button" data-action="regenerate-report" data-session="${attr(session.id)}" ${aiOn && !running ? '' : 'disabled'}>${icon('refresh')} Regenerate with AI</button>
        <button class="btn btn-ghost btn-small" type="button" data-action="local-report" data-session="${attr(session.id)}" ${running ? 'disabled' : ''}>Local report</button>
      </div>
      <p class="report-footnote">${report.source === 'ai' ? 'The AI report diagnoses the marks already recorded. It never changes a mark; use the mark scheme to correct one.' : 'This diagnosis is built from your saved answers, scheme points, spec mapping and timing on this device. Marking and an AI diagnosis stay separate.'}</p>
    </section>`;
  }

  function lessonEvidenceFor(session, code, chapter) {
    const questions = sessionQuestions(session);
    const attempts = attemptsFor(session.id);
    const rows = [];
    questions.forEach((q, index) => {
      const specs = Array.isArray(q.spec) ? q.spec : [];
      if (!specs.includes(code)) return;
      const a = attempts.find(x => x.key === q.key);
      const answer = a ? String(a.answer || '') : '';
      const hasAnswer = Boolean(answer.trim());
      const awarded = a && Number.isFinite(a.awarded) ? a.awarded : null;
      const marks = Number(q.marks) || 0;
      const ratio = awarded !== null && marks > 0 ? awarded / marks : -1;
      const rank = hasAnswer && awarded !== null ? 0 : hasAnswer ? 1 : 2;
      rows.push({ index, rank, ratio, ref: reportRef(q, index), q, answer, awarded, marks });
    });
    if (!rows.length && chapter) {
      questions.forEach((q, index) => {
        if (topicLabelFor(q) !== chapter) return;
        const a = attempts.find(x => x.key === q.key);
        const answer = a ? String(a.answer || '') : '';
        const awarded = a && Number.isFinite(a.awarded) ? a.awarded : null;
        const marks = Number(q.marks) || 0;
        const ratio = awarded !== null && marks > 0 ? awarded / marks : -1;
        const rank = String(answer).trim() && awarded !== null ? 0 : String(answer).trim() ? 1 : 2;
        rows.push({ index, rank, ratio, ref: reportRef(q, index), q, answer, awarded, marks });
      });
    }
    rows.sort((a, b) => (a.rank - b.rank) || ((a.ratio < 0 ? 2 : a.ratio) - (b.ratio < 0 ? 2 : b.ratio)) || (a.index - b.index));
    return rows.slice(0, 4).map(row => ({
      ref: row.ref,
      question: row.q.questionPlain || row.q.questionMarkdown || '',
      answer: row.answer,
      scheme: row.q.answerPlain || row.q.answerMarkdown || '',
      marks: row.marks,
      awarded: row.awarded,
    }));
  }

  function targetedLessonPayload(session, focus) {
    const formState = targetedFormState(session.id);
    return {
      subject: session.subject,
      chapter: focus.chapter || '',
      focus: {
        code: focus.code,
        title: focus.title || specTextFor(session.subject, focus.code) || focus.code,
        why: focus.why || '',
        action: focus.action || '',
      },
      specCodes: [focus.code],
      evidence: lessonEvidenceFor(session, focus.code, focus.chapter),
      request: formState.request.slice(0, 500),
      specific: formState.specific && formState.request.length >= 8,
      mode: 'ai',
    };
  }

  async function generateTargetedLesson(session, code, button) {
    if (!session || !code) return;
    const report = ensureSessionReport(session);
    const specs = Array.isArray(report.specs) ? report.specs : [];
    let focus = report.focus && report.focus.code === code ? report.focus : null;
    if (!focus) {
      const spec = specs.find(s => s.code === code);
      if (!spec) {
        toast('That spec point is not on this paper.', 'error');
        return;
      }
      const refs = Array.isArray(spec.refs) ? spec.refs.slice(0, 3) : [];
      focus = {
        chapter: spec.chapter || '',
        code: spec.code,
        title: spec.title || spec.code,
        why: `${spec.earned}/${spec.possible} marks across ${refs.join(', ') || 'this paper'}.`,
        action: `Build the targeted lesson, then redo ${refs.slice(0, 2).join(' and ') || 'the part'} with the printed scheme covered.`,
      };
    }
    const original = button ? button.innerHTML : '';
    if (button) {
      button.disabled = true;
      button.dataset.busy = '1';
      button.innerHTML = `${icon('refresh')} Building lesson from the master guide…`;
    }
    try {
      const response = await fetch('/api/targeted-lesson', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(targetedLessonPayload(session, focus)),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok || !body || !body.ok || !body.lesson) {
        throw new Error(body && body.error && body.error.message ? body.error.message : `The lesson builder failed (HTTP ${response.status}).`);
      }
      const source = ['composed', 'ai', 'local'].includes(body.source)
        ? body.source
        : (body.lesson.composed === true || body.lesson.source === 'composed' ? 'composed' : 'local');
      const fallbackReason = body.fallbackReason || body.lesson.fallbackReason || '';
      const lesson = cleanGeneratedLesson({
        ...body.lesson,
        source,
        composed: source === 'composed' || body.lesson.composed === true,
        fallback: source === 'composed' && Boolean(fallbackReason),
        model: body.model || body.lesson.model || '',
        fallbackReason,
        specific: source === 'ai' && body.lesson.specific === true,
        request: body.lesson.request || '',
      });
      if (!lesson) throw new Error('The lesson builder returned an unusable lesson.');
      const list = generatedLessons().filter(item => item.id !== lesson.id && !(item.subject === lesson.subject && item.focus && lesson.focus && item.focus.code === lesson.focus.code));
      list.push(lesson);
      state.lessons.generated = list.slice(-MAX_GENERATED_LESSONS);
      ui.lesson.stepKey = '';
      ui.targeted.request = '';
      ui.targeted.specific = false;
      saveState();
      if (source === 'ai') toast('AI targeted lesson ready.', 'success');
      else if (source === 'composed' && fallbackReason) toast('AI was unavailable — composed a lesson from the built-in parts.', 'info');
      else if (source === 'composed') toast('Targeted lesson composed from the built-in lesson parts.', 'success');
      else toast('Built a local lesson from the master guide.', 'info');
      navigate(`#lesson/${lesson.id}`);
      renderRoute();
    } catch (err) {
      if (button) {
        button.disabled = false;
        delete button.dataset.busy;
        button.innerHTML = original;
      }
      toast(err && err.message ? err.message : 'The targeted lesson could not be built.', 'error');
    }
  }

  async function regenerateMockReport(session, useAI = true) {
    if (!session) return null;
    if (!useAI) {
      buildLocalMockReport(session);
      saveState();
      return session.report;
    }
    const payload = reportPayload(session);
    try {
      const response = await fetch('/api/mock-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const body = await response.json().catch(() => null);
      if (response.ok && body && body.ok && body.report) {
        session.report = {
          ...body.report,
          version: REPORT_VERSION,
          overview: body.report.overview || body.report.headline || '',
          chapters: payload.chapters || [],
          specs: payload.specs || [],
          source: 'ai',
          generatedAt: Date.now(),
          model: body.model || body.report.model || '',
        };
        session.reportSource = 'ai';
        session.reportAt = session.report.generatedAt;
        session.reportError = null;
        saveState();
        return session.report;
      }
      const message = body?.error?.message || `The AI report failed (HTTP ${response.status}).`;
      session.reportError = { message, at: Date.now() };
      if (body?.error?.code === 'rate_limit' && body.error.retryAfterMs) {
        state.ai.rateUntil = Date.now() + Number(body.error.retryAfterMs);
      }
    } catch (err) {
      session.reportError = { message: 'The local server did not answer the report request.', at: Date.now() };
    }
    buildLocalMockReport(session);
    saveState();
    return session.report;
  }

  function applyBatchAIMark(q, attempt, result, meta) {
    if (!q || !attempt || !result) return false;
    const awarded = clamp(Math.round(Number(result.marksAwarded) || 0), 0, q.marks);
    const strengths = Array.isArray(result.strengths) ? result.strengths.map(x => String(x || '').trim()).filter(Boolean).slice(0, 4) : [];
    const missing = Array.isArray(result.missing) ? result.missing.map(x => String(x || '').trim()).filter(Boolean).slice(0, 4) : [];
    const nextStep = String(result.nextStep || '').trim();
    recordMark(attempt, awarded, 'ai');
    attempt.awarded = awarded;
    attempt.markedMode = 'ai';
    attempt.markedAt = Date.now();
    attempt.updatedAt = Date.now();
    attempt.feedback = {
      marksAwarded: awarded,
      maxMarks: q.marks,
      verdict: awarded >= q.marks ? 'full' : awarded === 0 ? 'zero' : 'partial',
      strengths,
      missing,
      nextStep,
      summary: nextStep || (awarded >= q.marks ? 'Full marks.' : 'Some credit earned.'),
      confidence: 'medium',
      model: meta && meta.model ? meta.model : (DATA.ai.model || 'AI examiner'),
      source: 'batch',
    };
    attempt.aiError = null;
    attempt.revealed = false;
    return true;
  }

  async function postMockMarkBatch(session, chunk) {
    const payload = {
      subject: session.subject,
      items: chunk.map(item => ({
        ref: item.ref,
        question: item.q.promptPlain || item.q.questionPlain || item.q.questionMarkdown || item.q.promptMarkdown || '',
        markScheme: item.q.answerPlain || item.q.answerMarkdown || '',
        answer: String(item.a.answer || ''),
        marks: item.q.marks,
        topic: item.q.topic || '',
      })),
    };
    const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
    let lastError = null;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        const response = await fetch('/api/mock-mark', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const body = await response.json().catch(() => null);
        if (response.ok && body && body.ok === true && Array.isArray(body.results)) return body;
        const code = body && body.error ? body.error.code : '';
        lastError = new Error((body && body.error && body.error.message) || `The AI marker failed (HTTP ${response.status}).`);
        if (code === 'busy' && attempt < 2) { await wait(2500 * (attempt + 1)); continue; }
        if (response.status >= 500 && attempt < 1) { await wait(2000); continue; }
        throw lastError;
      } catch (err) {
        if (err === lastError) throw err;
        lastError = err;
        if (attempt < 1) { await wait(2000); continue; }
        throw err;
      }
    }
    throw lastError || new Error('The AI marker did not answer.');
  }

  async function markSessionWithAI(session) {
    if (!session || session.aiMarkRunning) return;
    const questions = sessionQuestions(session);
    const attempts = attemptsFor(session.id);
    const targets = [];
    questions.forEach((q, index) => {
      const a = attempts.find(x => x.key === q.key);
      if (a && String(a.answer || '').trim() && !Number.isFinite(a.awarded)) {
        targets.push({ q, a, ref: reportRef(q, index) });
      }
    });
    if (!targets.length) {
      await regenerateMockReport(session, true);
      saveState();
      if (activeView === 'review' || activeView === 'summary') renderRoute({ silent: true });
      toast('No answered parts are waiting for a mark.');
      return;
    }
    session.aiMarkRunning = true;
    session.reportError = null;
    session.cancelMark = false;
    setReportStatus(session, `AI examiner is marking… 0 of ${targets.length} answered parts.`);
    saveState();
    let marked = 0;
    let skipped = 0;
    let markError = null;
    let cancelled = false;
    try {
      const chunkSize = 5;
      for (let start = 0; start < targets.length; start += chunkSize) {
        if (session.cancelMark) { cancelled = true; break; }
        const chunk = targets.slice(start, start + chunkSize);
        const batchNo = Math.floor(start / chunkSize) + 1;
        setReportStatus(session, `AI examiner is marking… ${marked} of ${targets.length} answered parts (batch ${batchNo}).`);
        const body = await postMockMarkBatch(session, chunk);
        for (const result of body.results) {
          const target = chunk.find(item => item.ref === result.ref);
          if (target && applyBatchAIMark(target.q, target.a, result, body)) marked += 1;
        }
        skipped += Array.isArray(body.unmarkedRefs) ? body.unmarkedRefs.length : 0;
        saveState();
        if (session.cancelMark) { cancelled = true; break; }
        setReportStatus(session, `AI examiner is marking… ${marked} of ${targets.length} answered parts.`);
      }
      if (cancelled) {
        toast(`AI marking stopped. ${marked} part${marked === 1 ? '' : 's'} marked and saved.`, 'info');
      } else {
        toast(`AI marked ${marked} part${marked === 1 ? '' : 's'}${skipped ? `; ${skipped} left for the printed scheme` : ''}.`, 'success');
      }
    } catch (err) {
      markError = { message: String(err && err.message ? err.message : 'The AI marker did not finish.'), at: Date.now() };
      session.reportError = markError;
      toast('AI marking stopped. Your saved marks are unchanged; use the printed schemes for the rest.', 'error');
    } finally {
      session.aiMarkRunning = false;
      if (markError) {
        setReportStatus(session, '');
        // Marking failed: keep the honest local report and the error notice.
        // Do not let a successful AI report hide the fact that parts are unmarked.
        buildLocalMockReport(session);
        session.reportError = markError;
      } else if (cancelled) {
        setReportStatus(session, '');
        session.reportError = null;
        buildLocalMockReport(session);
      } else {
        setReportStatus(session, 'Marks saved. Writing your examiner report…');
        await regenerateMockReport(session, true);
        setReportStatus(session, '');
      }
      saveState();
      if (activeView === 'review' || activeView === 'summary') renderRoute({ silent: true });
    }
  }

  async function autoMarkAfterFinish(session) {
    if (!session || session.status !== 'done') return;
    await refreshAIStatus();
    if (!aiConfigured() || aiRateRemaining() > 0) {
      session.reportError = {
        message: aiRateRemaining() > 0
          ? 'The AI examiner is rate-limited, so this is the local report. Try again later.'
          : 'The AI examiner is not configured, so this is the local report.',
        at: Date.now(),
      };
      buildLocalMockReport(session);
      saveState();
      if (activeView === 'review') renderRoute({ silent: true });
      return;
    }
    await markSessionWithAI(session);
  }

  /* ------------------------------------------------------------------ */
  /* review                                                             */
  /* ------------------------------------------------------------------ */
  function topicLabelFor(q) {
    return q.topicFamily || q.topic || 'Mixed / synoptic';
  }

  function reviewBand(q, attempt) {
    if (attempt && Number.isFinite(attempt.awarded)) {
      if (attempt.awarded >= q.marks) return 'full';
      return attempt.awarded > 0 ? 'partial' : 'zero';
    }
    return attempt && String(attempt.answer || '').trim() ? 'unmarked' : 'unanswered';
  }

  function reviewNavHtml(session, questions, attempts) {
    const byKey = new Map((attempts || []).map(a => [a.key, a]));
    const qs = questions || sessionQuestions(session);
    const buttons = qs.map((q, i) => {
      const a = byKey.get(q.key);
      const band = reviewBand(q, a);
      const marked = Boolean(a && Number.isFinite(a.awarded));
      const flagged = Boolean(a && a.flagged);
      const cls = [
        marked ? 'marked' : '',
        band === 'unmarked' ? 'answered' : '',
        ['full', 'partial', 'zero'].includes(band) ? band : '',
        band === 'unanswered' ? 'unanswered' : '',
        flagged ? 'flagged' : '',
      ].filter(Boolean).join(' ');
      const ref = reportRef(q, i);
      const status = marked ? `${a.awarded}/${q.marks} marks` : band === 'unmarked' ? 'answered, not marked' : 'not answered';
      return `<button class="review-nav-btn ${cls}" type="button" data-action="review-jump" data-index="${i}" title="${esc(ref)} ${esc(q.id)} · ${esc(status)}${flagged ? ' · flagged' : ''}" aria-label="Question ${esc(ref)}: ${esc(status)}${flagged ? ', flagged' : ''}">${i + 1}</button>`;
    }).join('');
    return `${buttons}
      <div class="review-legend" aria-hidden="true">
        <span><i class="legend-dot full"></i>Full marks</span>
        <span><i class="legend-dot partial"></i>Partial</span>
        <span><i class="legend-dot zero"></i>Zero</span>
        <span><i class="legend-dot unmarked"></i>Answered, unmarked</span>
        <span><i class="legend-dot unanswered"></i>Unanswered</span>
        <span><i class="legend-dot flagged"></i>Flagged</span>
      </div>`;
  }

  function reviewSummaryHtml(session) {
    const questions = sessionQuestions(session);
    const attempts = attemptsFor(session.id);
    const byKey = new Map(attempts.map(a => [a.key, a]));
    const totalMarks = sessionTotalMarks(session);
    const score = sessionScore(session);
    const scored = score.scored;
    const markedPossible = score.possible;
    const markedCount = score.markedCount;
    const active = session.status === 'active';
    const pct = totalMarks ? percent(scored, totalMarks) : 0;
    const markedPct = percent(scored, markedPossible);
    const timeSec = attempts.reduce((sum, a) => sum + (Number(a.timeSec) || 0), 0);
    const pageTurns = attempts.reduce((sum, a) => sum + (Number(a.pageTurns) || 0), 0);
    const revisions = attempts.reduce((sum, a) => sum + (Number(a.revisions) || 0), 0);
    const summary = summaryFor(session);
    const topics = summary.topics.slice().sort((a, b) => {
      const az = a.possible > 0 ? 0 : 1;
      const bz = b.possible > 0 ? 0 : 1;
      if (az !== bz) return az - bz;
      if (az === 0) return a.accuracy - b.accuracy || b.possible - a.possible || a.name.localeCompare(b.name);
      return b.total - a.total || a.name.localeCompare(b.name);
    });
    let unanswered = 0;
    let unansweredMarks = 0;
    let answeredUnmarked = 0;
    let flaggedCount = 0;
    const markedRows = [];
    questions.forEach((q, index) => {
      const a = byKey.get(q.key);
      const answered = Boolean(a && String(a.answer || '').trim());
      if (!answered) { unanswered += 1; unansweredMarks += Number(q.marks) || 0; }
      else if (!(a && Number.isFinite(a.awarded))) answeredUnmarked += 1;
      if (a && a.flagged) flaggedCount += 1;
      if (a && Number.isFinite(a.awarded)) {
        const marks = Number(q.marks) || 0;
        const awarded = Number(a.awarded) || 0;
        markedRows.push({ q, a, index, marks, lost: Math.max(0, marks - awarded), ratio: marks ? awarded / marks : 0 });
      }
    });
    const lostMarks = Math.max(0, markedPossible - scored);
    const weakTopics = topics.filter(t => t.possible > 0 && t.accuracy < 65).slice(0, 3);
    const worstParts = markedRows
      .filter(r => r.lost > 0)
      .sort((a, b) => b.lost - a.lost || a.ratio - b.ratio || a.index - b.index)
      .slice(0, 5);
    const grade = summary.grade;
    const facts = [`${markedCount} of ${questions.length} part${questions.length === 1 ? '' : 's'} marked`];
    if (unanswered) facts.push(`${unanswered} unanswered`);
    if (flaggedCount) facts.push(`${flaggedCount} flagged`);
    const scorePct = markedCount ? fmtPct(pct) : '—';
    const markNote = markedCount && markedPossible < totalMarks ? `${fmtPct(markedPct)} on marked work (${scored}/${markedPossible})` : '';
    const gradeHtml = grade
      ? `<div class="rs-grade">
          <p class="rs-kicker">Indicative grade</p>
          <div class="rs-grade-line"><strong>${esc(grade.grade)}</strong><span>${esc(grade.series)} boundaries<br>${fmtPct(summary.markedPct)} on marked work</span></div>
          <p class="rs-grade-note">A percentage check, not a prediction.</p>
        </div>`
      : `<div class="rs-grade rs-grade-hint">
          <p class="rs-kicker">Indicative grade</p>
          <p>${active ? 'Finish and mark the paper to compare it with published boundaries.' : `Mark at least 60% of the paper to compare it with published boundaries (${markedCount}/${questions.length} marked).`}</p>
        </div>`;
    const topicHtml = topics.length
      ? topics.map(topicBarHtml).join('')
      : '<p class="small muted">No topics on this paper.</p>';
    const priorities = [];
    if (weakTopics.length) {
      priorities.push(`<div class="rs-priority-label">Weakest topics</div>
        <div class="rs-topic-jumps">${weakTopics.map(t => `<button class="rs-topic-jump" type="button" data-action="review-jump-topic" data-topic="${attr(t.name)}"><span>${esc(t.name)}</span><strong>${fmtPct(t.accuracy)}</strong><small>${t.earned}/${t.possible} marks</small></button>`).join('')}</div>`);
    }
    if (worstParts.length) {
      priorities.push(`<div class="rs-priority-label">${lostMarks ? 'Most marks lost' : 'Parts to check'}</div>
        <div class="rs-part-jumps">${worstParts.map(r => {
          const ref = reportRef(r.q, r.index);
          return `<button class="rs-part-jump" type="button" data-action="review-jump" data-index="${r.index}" title="${esc(r.q.id)} · ${esc(r.q.topic || '')}"><strong>${esc(ref)}</strong><span>${r.a.awarded}/${r.marks}</span></button>`;
        }).join('')}</div>`);
    }
    if (!weakTopics.length && !worstParts.length) {
      priorities.push(`<p class="rs-clear">${markedCount
        ? `Every marked part is at full marks — no marks dropped on recorded work.`
        : 'No marks recorded yet. Open a mark scheme below and record a mark.'}</p>`);
    }
    const notes = [];
    if (unanswered) notes.push(`<span class="rs-note rust">${unanswered} unanswered · ${unansweredMarks} marks</span>`);
    if (answeredUnmarked) notes.push(`<span class="rs-note gold">${answeredUnmarked} answered, unmarked</span>`);
    if (flaggedCount) notes.push(`<span class="rs-note">${flaggedCount} flagged</span>`);
    if (markedCount && markedPossible < totalMarks) notes.push(`<span class="rs-note">${totalMarks - markedPossible} marks unmarked — shown as 0 in ${fmtPct(pct)}</span>`);
    return `<section class="card review-summary" id="review-summary" aria-label="${active ? 'Session so far' : 'Session summary'}">
      <div class="rs-top">
        <div class="rs-score">
          <p class="rs-kicker">${active ? 'Session so far' : session.mode === 'mock' ? 'Mock result' : 'Session result'}</p>
          <div class="rs-score-line">
            <strong class="rs-earned">${scored}</strong>
            <span class="rs-den">/ ${totalMarks}</span>
            <span class="rs-pct">${scorePct}</span>
          </div>
          <p class="rs-caption">${esc(facts.join(' · '))}${markNote ? ` · ${esc(markNote)}` : ''}</p>
        </div>
        ${gradeHtml}
      </div>
      <div class="rs-body">
        <div class="review-stats">
          <div class="review-stat"><strong>${fmtDuration(timeSec)}</strong><span>Time on questions</span></div>
          <div class="review-stat"><strong>${pageTurns}</strong><span>Page turns</span></div>
          <div class="review-stat"><strong>${revisions}</strong><span>Answer revisions</span></div>
          <div class="review-stat"><strong>${markedCount}/${questions.length}</strong><span>Marked</span></div>
        </div>
        <div class="rs-grid">
          <div class="rs-topics">
            <h3 class="rs-title">Topics <span>weakest first</span></h3>
            <div class="topic-bars">${topicHtml}</div>
          </div>
          <div class="rs-priorities">
            <h3 class="rs-title">Fix first</h3>
            ${priorities.join('')}
            ${notes.length ? `<div class="rs-notes">${notes.join('')}</div>` : ''}
          </div>
        </div>
      </div>
    </section>`;
  }

  function viewReview() {
    const route = parseRoute();
    const session = route.param ? sessionById(route.param) : (activeSession() || latestEndedSession());
    if (!session) {
      app.innerHTML = `<div class="view">${viewHead('Review', 'Nothing to review yet', 'Finish a practice set or mock and it will appear here.')}
        <div class="card">${emptyState('No sessions yet', 'Your answers, mark schemes and feedback live inside each session.', '<a class="btn btn-primary" href="#practice">Start practising</a>', 'practice')}</div>
      </div>`;
      return;
    }
    const questions = sessionQuestions(session);
    const attempts = attemptsFor(session.id);
    const marked = markedAttemptsFor(session.id);
    const score = sessionScore(session);
    const totalMarks = sessionTotalMarks(session);
    const active = session.status === 'active';
    const parentCount = new Set(questions.map(q => q.parentKey || q.key)).size;
    const timeSec = attempts.reduce((sum, a) => sum + (Number(a.timeSec) || 0), 0);
    const pageTurns = attempts.reduce((sum, a) => sum + (Number(a.pageTurns) || 0), 0);
    const revisions = attempts.reduce((sum, a) => sum + (Number(a.revisions) || 0), 0);
    app.innerHTML = `<div class="view">
      <div class="session-top">
        <div class="session-title">
          <p class="kicker">${active ? 'Session in progress' : 'Completed session'} · ${esc(sessionSubject(session).code)}</p>
          <h1 class="display">Review: ${esc(session.title)}</h1>
          <div class="session-meta">
            <span class="chip teal">${parentCount < questions.length ? `${parentCount} questions · ${questions.length} parts` : `${questions.length} questions`}</span>
            <span class="chip">${totalMarks} marks</span>
            <span class="chip">${marked.length} marked</span>
            <span class="chip gold">${score.possible ? `${score.scored}/${score.possible} on marked` : 'No marks recorded'}</span>
          </div>
        </div>
        <div class="row">
          ${active ? `<button class="btn btn-primary" type="button" data-action="resume-session" data-session="${attr(session.id)}">${icon('play')} Resume</button>` : ''}
          ${active ? `<button class="btn btn-outline" type="button" data-action="finish-open">${icon('flag')} Finish</button>` : `<button class="btn btn-primary" type="button" data-action="open-summary" data-session="${attr(session.id)}">${icon('progress')} Summary</button>`}
        </div>
      </div>
      ${active ? '<div class="notice">This paper is still open. You can reveal a scheme, record a mark and return to the question. Nothing is submitted until you finish.</div>' : ''}

      ${reviewSummaryHtml(session)}

      ${!active ? reportBlockHtml(session) : ''}

      <nav class="review-nav" aria-label="Jump to a question">
        <div class="review-nav-grid">${reviewNavHtml(session, questions, attempts)}</div>
      </nav>

      <div class="review-list">
        ${questions.map((q, index) => reviewItemHtml(q, attempts.find(a => a.key === q.key), index, session)).join('')}
      </div>

      <div class="row" style="justify-content:flex-end;margin-top:18px;flex-wrap:wrap;">
        ${active ? `<button class="btn btn-ghost" style="color:var(--rust);margin-right:auto;" type="button" data-action="discard-session">Cancel session</button>
          <button class="btn btn-outline" type="button" data-action="resume-session" data-session="${attr(session.id)}">Back to questions</button>
          <button class="btn btn-primary" type="button" data-action="finish-open">Finish session</button>`
          : `<button class="btn btn-outline" type="button" data-action="nav" data-view="progress">Progress</button>
             <button class="btn btn-primary" type="button" data-action="open-summary" data-session="${attr(session.id)}">Open summary</button>`}
      </div>
    </div>`;
    $$('.review-item .qbody, .review-item .ms-body').forEach(node => decorateTerms(node, session.subject));
  }

  function refreshReviewMeta(session) {
    if (!session || activeView !== 'review') return;
    const meta = $('.session-meta');
    const questions = sessionQuestions(session);
    const parents = new Set(questions.map(q => q.parentKey || q.key)).size;
    const marked = markedAttemptsFor(session.id);
    const score = sessionScore(session);
    const totalMarks = sessionTotalMarks(session);
    if (meta) {
      meta.innerHTML = `<span class="chip teal">${parents < questions.length ? `${parents} questions · ${questions.length} parts` : `${questions.length} questions`}</span>
            <span class="chip">${totalMarks} marks</span>
            <span class="chip">${marked.length} marked</span>
            <span class="chip gold">${score.possible ? `${score.scored}/${score.possible} on marked` : 'No marks recorded'}</span>`;
    }
    const summary = $('#review-summary');
    if (summary) summary.outerHTML = reviewSummaryHtml(session);
    const nav = $('.review-nav');
    if (nav) nav.innerHTML = `<div class="review-nav-grid">${reviewNavHtml(session, questions, attemptsFor(session.id))}</div>`;
  }

  function reviewItemHtml(q, attempt, index, session) {
    const answer = attempt && String(attempt.answer || '').trim();
    const awarded = attempt && Number.isFinite(attempt.awarded) ? attempt.awarded : null;
    const points = q.markPoints || [];
    const pending = attempt && Number.isFinite(attempt.pending) ? attempt.pending : (awarded || 0);
    const feedback = attempt && attempt.feedback ? miniFeedbackHtml(q, attempt) : '';
    const timeSec = attempt ? Number(attempt.timeSec) || 0 : 0;
    const pageTurns = attempt ? Number(attempt.pageTurns) || 0 : 0;
    const revisions = attempt ? Number(attempt.revisions) || 0 : 0;
    const band = reviewBand(q, attempt);
    return `<article class="card review-item" id="review-item-${index + 1}" data-band="${band}" data-topic="${attr(topicLabelFor(q))}">
      <div class="review-item-head">
        <span class="qid">${index + 1}. ${esc(q.id)}${q.partLabel ? ` <span class="qpart-label">${esc(q.partLabel)}</span>` : ''}</span>
        ${rankBadge(q)}
        <span class="chip">${esc(q.topic || 'Mixed')}</span>
        <span class="qmarks">${q.marks} marks</span>
        <span class="spacer"></span>
        <span class="review-score ${band}">${awarded != null ? `<strong>${awarded}/${q.marks}</strong> recorded` : '<span class="muted">No mark recorded</span>'}</span>
      </div>
      <div class="review-meta">${icon('clock')} ${esc(fmtDuration(timeSec))} on this question · ${pageTurns} page turn${pageTurns === 1 ? '' : 's'} · ${revisions} revision${revisions === 1 ? '' : 's'}${q.parentKey ? ` · part ${esc(q.partLabel || '')} of ${esc(q.parentId || '')}` : ''}</div>
      <details class="review-question">
        <summary>Show the question</summary>
        <div class="qbody">${q.questionHtml || `<p>${esc(q.questionPlain || '')}</p>`}</div>
      </details>
      <div class="review-answer ${answer ? '' : 'empty'}">${answer ? esc(answer) : 'No answer was written for this question.'}</div>
      ${feedback}
      ${markHistoryHtml(attempt, q)}
      <details class="review-scheme">
        <summary>Mark scheme &amp; self-mark</summary>
        <div class="ms-body" style="margin-top:10px;">${q.answerHtml || `<p>${esc(q.answerPlain || '')}</p>`}</div>
        ${points.length ? `<div class="mark-points">
          <div class="mark-points-head"><strong>Credited points</strong><span>${points.length} points</span></div>
          ${points.map((point, i) => {
            const checked = attempt && Array.isArray(attempt.checked) && attempt.checked.includes(i);
            return `<label class="mark-point ${checked ? 'checked' : ''}"><input type="checkbox" data-field="markpoint" data-index="${i}" data-key="${attr(q.key)}" data-session="${attr(session.id)}" ${checked ? 'checked' : ''}><span>${point.html || esc(point.text)}</span></label>`;
          }).join('')}
        </div>` : ''}
        <div class="self-mark" data-scheme-key="${attr(q.key)}">
          <div class="row">
            <span class="self-mark-label">Score</span>
            <span class="tiny muted scheme-current">${attempt && attempt.awarded != null ? `Saved ${attempt.awarded}/${q.marks}` : 'Not saved yet'}</span>
          </div>
          <div class="score-picker">
            ${Array.from({ length: q.marks + 1 }, (_, s) => `<button class="score-btn${pending === s ? ' active' : ''}" type="button" data-action="score-pick" data-score="${s}" data-key="${attr(q.key)}" data-session="${attr(session.id)}" aria-pressed="${pending === s}">${s}</button>`).join('')}
          </div>
          <div class="row" style="margin-top:9px;justify-content:flex-end;">
            <button class="btn btn-primary btn-small" type="button" data-action="save-mark" data-q="${attr(q.key)}" data-session="${attr(session.id)}">${icon('check')} Save mark</button>
          </div>
        </div>
      </details>
    </article>`;
  }

  function miniFeedbackHtml(q, attempt) {
    const f = attempt.feedback;
    if (!f) return '';
    const full = f.marksAwarded >= q.marks;
    return `<div class="review-feedback ${full ? 'full' : ''}">
      <div class="row" style="gap:7px;justify-content:space-between;">
        <span class="chip teal">AI mark ${f.marksAwarded}/${q.marks}${f.confidence ? ` · ${esc(f.confidence)} confidence` : ''}</span>
        ${full ? '<span class="tiny" style="color:#15803d;font-weight:700;">Full marks</span>' : ''}
      </div>
      <p class="small" style="margin:5px 0 0;">${esc(f.summary || '')}</p>
      ${!full && f.missing && f.missing.length ? `<ul class="feedback-list missing" style="margin-top:6px;">${f.missing.map(item => `<li>${esc(item)}</li>`).join('')}</ul>` : ''}
      ${!full && f.nextStep ? `<p class="tiny" style="margin:6px 0 0;"><strong>Next:</strong> ${esc(f.nextStep)}</p>` : ''}
    </div>`;
  }

  /* ------------------------------------------------------------------ */
  /* summary                                                            */
  /* ------------------------------------------------------------------ */
  function summaryFor(session) {
    const questions = sessionQuestions(session);
    const attempts = attemptsFor(session.id);
    const totalMarks = questions.reduce((sum, q) => sum + (Number(q.marks) || 0), 0);
    const markedAttempts = attempts.filter(a => Number.isFinite(a.awarded) && questions.some(q => q.key === a.key));
    let scored = 0, markedPossible = 0;
    for (const a of markedAttempts) {
      const q = questionByKey(a.key, session);
      if (!q) continue;
      scored += a.awarded || 0;
      markedPossible += Number(q.marks) || 0;
    }
    const unmarked = questions.length - markedAttempts.length;
    const unmarkedMarks = totalMarks - markedPossible;
    const pct = percent(scored, totalMarks);
    const markedPct = percent(scored, markedPossible);
    const topicMap = new Map();
    for (const q of questions) {
      const name = q.topicFamily || q.topic || 'Mixed / synoptic';
      const item = topicMap.get(name) || { name, earned: 0, possible: 0, attempted: 0, total: 0, totalMarks: 0 };
      item.total += 1;
      item.totalMarks += q.marks;
      const a = attempts.find(x => x.key === q.key);
      if (a && Number.isFinite(a.awarded)) {
        item.attempted += 1;
        item.earned += a.awarded || 0;
        item.possible += q.marks;
      }
      topicMap.set(name, item);
    }
    const topics = Array.from(topicMap.values())
      .map(t => ({ ...t, accuracy: percent(t.earned, t.possible) }))
      .sort((a, b) => b.possible - a.possible);
    const grade = markedPct && markedAttempts.length >= Math.max(1, Math.ceil(questions.length * 0.6))
      ? gradeEstimate(session.subject, markedPct)
      : null;
    return {
      session, questions, attempts, totalMarks, scored, markedPossible, unmarked, unmarkedMarks,
      pct, markedPct, topics, grade,
      elapsed: Math.max(0, ((session.endedAt || Date.now()) - (session.startedAt || session.createdAt || Date.now())) / 1000),
      isMock: session.mode === 'mock',
    };
  }

  function gradeEstimate(subjectId, pct) {
    const reference = DATA.subjects[subjectId]?.reference;
    const series = reference?.boundaries?.[0];
    if (!series || !series.grades) return null;
    const total = EXAM_TOTAL[subjectId] || 180;
    for (const grade of GRADE_ORDER) {
      if (grade === 'U') continue;
      const raw = series.grades[grade];
      if (raw == null) continue;
      const boundaryPct = percent(raw, total);
      if (pct >= boundaryPct - 0.0001) {
        return { grade, series: series.series, boundary: raw, total, boundaryPct };
      }
    }
    return { grade: 'U', series: series.series, boundary: 0, total, boundaryPct: 0 };
  }

  function gradeBoxHtml(summary) {
    if (!summary.grade) {
      return `<section class="card card-pad grade-box">
        <p class="kicker">Indicative grade</p>
        <h3 class="card-title">Not enough marked work</h3>
        <p class="small muted" style="margin:6px 0 0;">Record at least 60% of the paper and an indicative grade appears here. It is a percentage check against published overall boundaries, not a prediction.</p>
      </section>`;
    }
    return `<section class="card card-pad grade-box">
      <p class="kicker">Indicative grade</p>
      <div class="grade-display"><span class="grade-number">${esc(summary.grade.grade)}</span><span class="grade-copy">if this percentage held across both papers</span></div>
      <div class="kv-list" style="margin-top:9px;">
        <div><span>Latest boundaries</span><strong>${esc(summary.grade.series)}</strong></div>
        <div><span>Grade ${esc(summary.grade.grade)} overall</span><strong>${summary.grade.boundary}/${summary.grade.total}</strong></div>
        <div><span>Your marked percentage</span><strong>${fmtPct(summary.markedPct)}</strong></div>
      </div>
      <p class="self-mark-note" style="margin-top:8px;">Boundaries move with the cohort. A single paper is not the qualification. This is a study signal, not a Pearson decision.</p>
    </section>`;
  }

  function viewSummary(param) {
    let session = param ? sessionById(param) : null;
    if (!session) session = latestEndedSession() || activeSession();
    if (!session) {
      app.innerHTML = `<div class="view">${viewHead('Summary', 'No session to summarise', 'Complete a set and the summary will appear here.')}
        <div class="card">${emptyState('Nothing recorded', 'Your first diagnostic produces a topic breakdown and a next step.', '<a class="btn btn-primary" href="#practice">Start a set</a>', 'progress')}</div>
      </div>`;
      return;
    }
    const s = summaryFor(session);
    const active = session.status === 'active';
    const weakest = s.topics.filter(t => t.possible > 0 && t.accuracy < 65).sort((a, b) => a.accuracy - b.accuracy).slice(0, 3);
    const strongest = s.topics.filter(t => t.possible > 0).sort((a, b) => b.accuracy - a.accuracy).slice(0, 3);
    app.innerHTML = `<div class="view">
      <section class="summary-hero">
        <div>
          <p class="kicker">${active ? 'Partial summary' : 'Session summary'} · ${esc(sessionSubject(session).code)} ${active ? '· still open' : ''}</p>
          <h1 class="display">${esc(session.title)}</h1>
          <p>${esc(state.profile.name || 'Student')} · ${esc(fmtDateTime(session.endedAt || session.createdAt))} · ${esc(fmtDuration(s.elapsed))} ${active ? 'so far' : 'recorded'}</p>
        </div>
        <div class="score-big">
          <div class="num">${s.scored}</div>
          <div class="den">of ${s.totalMarks} paper marks</div>
          <span class="pct">${fmtPct(s.pct)}</span>
        </div>
      </section>

      <div class="summary-grid">
        <section class="card card-pad">
          <p class="kicker">What the numbers mean</p>
          <h2 class="display" style="font-size:30px;">${s.markedPossible ? fmtPct(s.markedPct) : 'No marks yet'}</h2>
          <div class="summary-copy">
            <p><strong>${s.markedPossible ? `${s.scored} of ${s.markedPossible} marks on the questions you marked.` : 'No question has a recorded mark yet.'}</strong> ${s.unmarked ? `${plural(s.unmarked, 'question', 'questions')} (${s.unmarkedMarks} marks) remain unmarked and are excluded from the accuracy figure, not silently counted as zero.` : 'Every question has a recorded mark.'}</p>
            <p>The paper total above treats unmarked questions as unfinished. That is deliberate: a mock score should not flatter a paper you did not mark.</p>
          </div>
          <div class="topic-bars" style="margin-top:16px;">
            ${s.topics.length ? s.topics.map(topicBarHtml).join('') : '<p class="small muted">No topic data.</p>'}
          </div>
        </section>
        <aside class="stack">
          ${gradeBoxHtml(s)}
          <section class="card card-pad">
            <h3 class="card-title">Next actions</h3>
            <div class="stack" style="gap:8px;margin-top:8px;">
              ${weakest.length
                ? weakest.map(t => `<button class="btn btn-outline btn-small" type="button" data-action="start-topic" data-topic="${attr(t.name)}" style="justify-content:space-between;">${icon('flag')} ${esc(t.name)} <span>${fmtPct(t.accuracy)}</span></button>`).join('')
                : `<button class="btn btn-secondary btn-small" type="button" data-action="start-next" data-kind="section" data-value="rank4">${icon('arrow')} Move up a rank</button>`}
              <button class="btn btn-outline btn-small" type="button" data-action="repeat-session" data-session="${attr(session.id)}">${icon('refresh')} Repeat this paper</button>
              <a class="btn btn-secondary btn-small" href="#review/${esc(session.id)}">${icon('file')} Review every answer</a>
              <button class="btn btn-outline btn-small" type="button" data-action="nav" data-view="progress">${icon('progress')} Full progress</button>
            </div>
          </section>
          ${strongest.length ? `<section class="card card-pad card-teal">
            <h3 class="card-title">Holding up</h3>
            <ul class="list-reset" style="margin-top:7px;">${strongest.map(t => `<li class="row" style="justify-content:space-between;font-family:var(--sans);font-size:11px;padding:4px 0;"><span>${esc(t.name)}</span><strong>${fmtPct(t.accuracy)}</strong></li>`).join('')}</ul>
          </section>` : ''}
        </aside>
      </div>

      ${!active ? reportBlockHtml(session) : ''}

      <div class="summary-actions no-print">
        <a class="btn btn-secondary" href="#review/${esc(session.id)}">${icon('file')} Review paper</a>
        ${active
          ? `<button class="btn btn-primary" type="button" data-action="resume-session" data-session="${attr(session.id)}">${icon('play')} Resume session</button>
             <button class="btn btn-outline" type="button" data-action="finish-session">${icon('flag')} Finish session</button>`
          : `<button class="btn btn-outline" type="button" data-action="open-summary" data-session="${attr(session.id)}">${icon('refresh')} Refresh summary</button>`}
        <button class="btn btn-outline" type="button" data-action="print">${icon('print')} Print summary</button>
        <button class="btn btn-outline" type="button" data-action="copy-summary">${icon('file')} Copy student summary</button>
        <button class="btn btn-outline" type="button" data-action="download-summary">${icon('download')} Download .txt</button>
      </div>
      ${active ? '<div class="notice" style="margin-top:14px;"><strong>This paper is still open.</strong> The summary is partial. Finish the session when you want the timer to stop and the paper to be filed.</div>' : ''}
      <div class="print-only" style="margin-top:18px;"><p>O LEVEL MASTERY · ${esc(session.title)} · ${esc(fmtDate(session.endedAt))}</p></div>
    </div>`;
  }

  function topicBarHtml(topic) {
    const cls = !topic.possible ? 'zero' : topic.accuracy < 55 ? 'low' : '';
    const detail = topic.possible
      ? `${topic.earned}/${topic.possible} marks`
      : `${topic.total || 0} part${topic.total === 1 ? '' : 's'} · not marked yet`;
    return `<div class="topic-row" title="${attr(topic.name)}: ${esc(detail)}">
      <span class="name">${esc(topic.name)}<small>${esc(detail)}</small></span>
      <div class="bar-track"><div class="bar-fill ${cls}" style="width:${clamp(topic.accuracy, 0, 100)}%"></div></div>
      <span class="pct">${topic.possible ? fmtPct(topic.accuracy) : '—'}</span>
    </div>`;
  }

  /* ------------------------------------------------------------------ */
  /* student summary text                                               */
  /* ------------------------------------------------------------------ */
  function buildStudentSummary() {
    const overall = overallStats();
    const lines = [];
    lines.push('O LEVEL MASTERY — STUDENT SUMMARY');
    lines.push('=================================');
    lines.push(`Student: ${state.profile.name || 'Not named'}`);
    lines.push(`Generated: ${new Date().toLocaleString('en-GB')}`);
    lines.push(`Product: Edexcel International GCSE Physics 4PH1 & Biology 4BI1 (${DATA.product.edition})`);
    lines.push('');
    lines.push('OVERALL');
    lines.push(`Sessions completed: ${overall.sessionsDone}`);
    lines.push(`Questions with a recorded mark: ${overall.uniqueQuestions}`);
    lines.push(`Weighted accuracy (best recorded mark per question): ${overall.possible ? fmtPct(overall.accuracy) : '—'}`);
    lines.push(`Time logged in sessions: ${fmtDuration(overall.timeSec)}`);
    lines.push('');
    for (const subjectId of ['physics', 'biology']) {
      const stats = subjectStats(subjectId);
      const subject = stats.subject;
      lines.push(`${subject.name.toUpperCase()} ${subject.code}`);
      lines.push(`  Questions attempted: ${stats.uniqueQuestions}/${subject.questionCount}`);
      lines.push(`  Marked accuracy: ${stats.possible ? fmtPct(stats.accuracy) : '—'} (${stats.earned}/${stats.possible} marks on attempted questions)`);
      lines.push(`  Pack specification coverage: ${subject.coverage.direct}/${subject.coverage.total} direct points`);
      const topics = topicStats(subjectId).filter(t => t.attempted > 0);
      if (topics.length) {
        const strongest = topics.slice().sort((a, b) => b.accuracy - a.accuracy).slice(0, 2);
        const weakest = topics.slice().sort((a, b) => a.accuracy - b.accuracy).slice(0, 3);
        lines.push(`  Strongest marked topics: ${strongest.map(t => `${t.name} ${fmtPct(t.accuracy)}`).join('; ')}`);
        lines.push(`  Priority topics: ${weakest.map(t => `${t.name} ${fmtPct(t.accuracy)}`).join('; ')}`);
      } else {
        lines.push('  No topic marks recorded yet.');
      }
      lines.push('');
    }
    const recent = state.sessions.filter(s => s.status === 'done').sort((a, b) => (b.endedAt || 0) - (a.endedAt || 0)).slice(0, 8);
    lines.push('RECENT SESSIONS');
    if (!recent.length) lines.push('  None completed yet.');
    for (const session of recent) {
      const score = sessionScore(session);
      const total = sessionTotalMarks(session);
      lines.push(`  ${fmtDate(session.endedAt)} · ${sessionSubject(session).code} · ${session.title} · ${score.scored}/${total} paper marks · ${score.markedCount}/${sessionQuestions(session).length} marked`);
    }
    lines.push('');
    lines.push('AI USE');
    lines.push(`  Model: ${DATA.ai.provider}/${DATA.ai.modelID} · variant ${DATA.ai.variant}`);
    lines.push(`  This browser: ${state.ai.calls || 0} checks, ${state.ai.successes || 0} replies, ${state.ai.failures || 0} failures.`);
    lines.push(`  AI-generated questions are explicitly labelled and are not part of the verified pack.`);
    lines.push('');
    lines.push('HONESTY');
    lines.push('  Original, single-author practice material. Not endorsed by Pearson. No grade is guaranteed.');
    lines.push('  Accuracy uses the best recorded mark per question. Unmarked questions are excluded from accuracy, not treated as zero.');
    lines.push('  Indicative grades compare the marked percentage with published overall boundaries; they are not predictions.');
    lines.push('');
    lines.push('Generated locally by O LEVEL MASTERY. Progress never leaves this device unless you export it.');
    return lines.join('\n');
  }

  function copyText(text, message = 'Copied.') {
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(() => toast(message, 'success')).catch(() => fallbackCopy(text, message));
    } else {
      fallbackCopy(text, message);
    }
  }
  function fallbackCopy(text, message) {
    const area = document.createElement('textarea');
    area.value = text;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    try { document.execCommand('copy'); toast(message, 'success'); }
    catch { toast('Copy failed. Select the text and copy manually.', 'error'); }
    area.remove();
  }
  function downloadText(text, filename) {
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    toast('Download ready.', 'success');
  }

  /* ------------------------------------------------------------------ */
  /* mocks                                                              */
  /* ------------------------------------------------------------------ */
  function viewMocks() {
    const subject = subjectData();
    const papers = subject.mockPapers || [];
    const topics = subject.topics.filter(t => t.count > 0);
    const aiReady = Boolean(state.settings.aiQuestions && aiConfigured() && aiRateRemaining() === 0);
    app.innerHTML = `<div class="view">
      ${viewHead(
        `${subject.code} · ${subject.name}`,
        'Build a paper, then sit it',
        'A full mock uses the verified paper blueprint. A custom mock cuts across chapters, difficulty and time — from the bank or freshly generated questions.',
      )}

      <section>
        <div class="row" style="justify-content:space-between;align-items:flex-end;margin-bottom:10px;">
          <div><p class="kicker" style="margin-bottom:3px;">Verified papers</p><h2 class="display" style="font-size:28px;margin:0;">Full-mock mode</h2></div>
          <span class="chip gold">Official-style timing</span>
        </div>
        <div class="grid grid-2">
          ${papers.map(paper => {
            const section = sectionById(ui.subject, paper.id);
            return `<article class="card card-pad card-hover ${paper.paper === '1P' || paper.paper === '1B' ? 'card-teal' : 'card-gold'}">
              <div class="card-head">
                <div>
                  <p class="kicker" style="margin-bottom:2px;">${esc(paper.label)}</p>
                  <h3 class="card-title">${paper.paper === '1P' || paper.paper === '1B' ? 'Breadth paper' : 'Depth paper'}</h3>
                  <p class="card-sub">${esc(section?.description || 'Complete paper from the verified pack.')}</p>
                </div>
                <span class="rank-badge r-mock">${esc(paper.paper)}</span>
              </div>
              <div class="subject-stats" style="display:flex;gap:18px;padding:12px 0;border-top:1px dashed var(--line);margin-top:10px;">
                <div><strong>${paper.count}</strong><span>Questions</span></div>
                <div><strong>${paper.marks}</strong><span>Marks</span></div>
                <div><strong>${paper.minutes}</strong><span>Minutes</span></div>
              </div>
              <button class="btn btn-primary btn-wide" type="button" data-action="start-full-mock" data-paper="${paper.id}">${icon('play')} Start ${esc(paper.label)}</button>
            </article>`;
          }).join('')}
        </div>
      </section>

      <section class="section-gap">
        <div class="row" style="justify-content:space-between;align-items:flex-end;margin-bottom:10px;">
          <div><p class="kicker" style="margin-bottom:3px;">Your paper</p><h2 class="display" style="font-size:28px;margin:0;">Custom mock</h2></div>
          <span class="chip">20 / 30 / 40 / custom minutes</span>
        </div>
        <div class="split">
          <section class="card setup-card" id="mock-setup">
            <div class="setup-grid">
              <div class="field span-2">
                <span class="field-label">Question source</span>
                <div class="segmented" role="group" aria-label="Question source">
                  <button class="seg-btn${ui.mock.source === 'bank' ? ' active' : ''}" type="button" data-action="mock-source" data-source="bank">Verified bank</button>
                  <button class="seg-btn${ui.mock.source === 'ai' ? ' active' : ''}" type="button" data-action="mock-source" data-source="ai">AI-generated</button>
                </div>
                <p class="setup-note" style="margin-top:5px;">${ui.mock.source === 'bank' ? 'Questions and mark schemes from the packs. Safe by default.' : 'Written on request by the same model. Clearly labelled unverified; check every scheme.'}</p>
              </div>

              <div class="field span-2">
                <span class="field-label">Chapters / topics <span class="muted" style="font-weight:400;text-transform:none;letter-spacing:0;">(none selected = all)</span></span>
                <div class="topic-chips">
                  ${topics.map(t => `<label class="topic-chip"><input type="checkbox" data-field="mock-topic" value="${attr(t.name)}" ${ui.mock.topics.includes(t.name) ? 'checked' : ''}> ${esc(t.name)} <span class="count">${t.count}</span></label>`).join('')}
                </div>
              </div>

              <div class="field">
                <label for="mock-difficulty">Difficulty</label>
                <select class="select" id="mock-difficulty" data-field="mock-difficulty">
                  <option value="any"${ui.mock.difficulty === 'any' ? ' selected' : ''}>Mixed exam standard</option>
                  <option value="foundation"${ui.mock.difficulty === 'foundation' ? ' selected' : ''}>Foundation · Rank 1–2 / practicals</option>
                  <option value="standard"${ui.mock.difficulty === 'standard' ? ' selected' : ''}>Standard · Rank 2–3</option>
                  <option value="challenge"${ui.mock.difficulty === 'challenge' ? ' selected' : ''}>Challenge · Rank 4–5 / clinics</option>
                </select>
              </div>

              <div class="field">
                <label for="mock-count">Questions</label>
                <select class="select" id="mock-count" data-field="mock-count">
                  ${[3, 5, 8, 10, 12, 15, 20].map(n => `<option value="${n}"${ui.mock.count === n ? ' selected' : ''}>${n} questions</option>`).join('')}
                </select>
              </div>

              <div class="field span-2">
                <span class="field-label">Timer</span>
                <div class="segmented" role="group" aria-label="Timer length">
                  ${['20', '30', '40', 'custom'].map(value => `<button class="seg-btn${ui.mock.timer === value ? ' active' : ''}" type="button" data-action="mock-timer" data-timer="${value}">${value === 'custom' ? 'Custom' : `${value} min`}</button>`).join('')}
                </div>
                <div id="mock-custom-timer-wrap" class="row" style="margin-top:8px;" ${ui.mock.timer === 'custom' ? '' : 'hidden'}>
                  <label class="tiny muted" for="mock-timer-custom">Minutes</label>
                  <input class="input" id="mock-timer-custom" data-field="mock-timer-custom" type="number" min="1" max="300" step="1" value="${attr(ui.mock.timerCustom)}" style="max-width:110px;">
                  <span class="tiny muted">1–300 minutes</span>
                </div>
              </div>
            </div>

            ${ui.mock.aiError ? `<div class="ai-error" style="margin-top:14px;"><h3>Could not build the AI paper</h3><p>${esc(ui.mock.aiError.message || 'The model did not return usable questions.')}${ui.mock.aiError.retryAfterMs ? ` Reset in ${esc(fmtCountdown(ui.mock.aiError.retryAfterMs))}.` : ''} You can switch back to the verified bank.</p><div class="row" style="margin-top:8px;"><button class="btn btn-outline btn-small" type="button" data-action="mock-source" data-source="bank">Use the bank instead</button></div></div>` : ''}

            <div class="setup-foot">
              <button class="btn btn-primary" type="button" data-action="start-custom-mock" id="mock-start" ${ui.mock.source === 'ai' && !aiReady ? 'disabled' : ''}>${icon('play')} Start custom mock</button>
              <span class="setup-note" id="mock-ready-note">${ui.mock.source === 'ai' && !aiReady ? 'AI generation is unavailable right now. The verified bank always works.' : 'Questions are shuffled; the timer starts when the paper opens.'}</span>
            </div>
          </section>

          <aside class="stack">
            <section class="card card-pad" id="mock-preview"></section>
            <section class="card card-pad card-gold">
              <h3 class="card-title">Exam conditions</h3>
              <p class="small muted">Put the timer where you can see it, close the mark scheme, and write full answers. If time expires, the paper stops and your answers are saved; mark it afterwards with the printed scheme.</p>
            </section>
            <section class="card card-pad">
              <h3 class="card-title">AI reliability</h3>
              <p class="small muted" style="margin:0;">${esc(DATA.ai.model)} runs at variant ${esc(DATA.ai.variant)}. The selected model can be rate-limited and can make marking errors. AI-generated questions are not in the verified pack. The printed scheme always wins.</p>
            </section>
          </aside>
        </div>
      </section>
    </div>`;
    updateMockPreview();
  }

  function renderMocks() { viewMocks(); }

  function mockTimerMinutes() {
    if (ui.mock.timer === 'custom') {
      const value = Number(ui.mock.timerCustom);
      if (!Number.isFinite(value) || value < 1) return 0;
      return clamp(Math.round(value), 1, 300);
    }
    return clamp(Number(ui.mock.timer) || 30, 1, 300);
  }

  function selectedBankPool() {
    return bankQuestions(ui.subject, {
      topics: ui.mock.topics,
      topic: 'all',
      difficulty: ui.mock.difficulty,
    }).filter(q => ui.mock.topics.length === 0 || ui.mock.topics.includes(q.topic) || ui.mock.topics.includes(q.topicFamily));
  }

  function updateMockPreview() {
    const box = $('#mock-preview');
    if (!box) return;
    const subject = subjectData();
    const pool = selectedBankPool();
    const count = clamp(Number(ui.mock.count) || 8, 1, 20);
    const picked = Math.min(count, pool.length);
    const avg = pool.length ? pool.reduce((sum, q) => sum + q.marks, 0) / pool.length : 0;
    const estMarks = Math.round(avg * picked);
    const minutes = mockTimerMinutes();
    const aiReady = Boolean(state.settings.aiQuestions && aiConfigured() && aiRateRemaining() === 0);
    const customWrap = $('#mock-custom-timer-wrap');
    if (customWrap) customWrap.hidden = ui.mock.timer !== 'custom';

    if (ui.mock.source === 'ai') {
      box.innerHTML = `<h3 class="card-title">AI custom paper</h3>
        <div class="stat-grid" style="grid-template-columns:1fr 1fr;gap:9px;">
          <div class="stat"><div class="stat-value">${Math.min(count, 12)}</div><div class="stat-label">Questions</div></div>
          <div class="stat"><div class="stat-value">${minutes || '—'}</div><div class="stat-label">Minutes</div></div>
          <div class="stat"><div class="stat-value">3–8</div><div class="stat-label">Marks each</div></div>
          <div class="stat"><div class="stat-value">${ui.mock.topics.length || 'All'}</div><div class="stat-label">Topics</div></div>
        </div>
        <div class="kv-list">
          <div><span>Difficulty</span><strong>${esc(difficultyLabel(ui.mock.difficulty))}</strong></div>
          <div><span>Source</span><strong>${esc(DATA.ai.provider)} · ${esc(DATA.ai.variant)}</strong></div>
          <div><span>Verification</span><strong style="color:var(--rust);">Not verified</strong></div>
        </div>
        <div class="notice" style="margin-top:10px;"><strong>Unverified.</strong> The model writes the questions and schemes. Read both before trusting a mark. Diagrams are excluded.</div>
        ${!state.settings.aiQuestions ? '<p class="self-mark-note" style="margin-top:8px;">AI question generation is switched off in Settings.</p>' : ''}
        ${aiRateRemaining() > 0 ? `<p class="self-mark-note" style="margin-top:8px;">Usage limit: resets in ${esc(fmtCountdown(aiRateRemaining()))}.</p>` : ''}`;
      const start = $('#mock-start');
      if (start) start.disabled = !aiReady;
      const note = $('#mock-ready-note');
      if (note) note.textContent = aiReady ? 'The model will write the paper now. This can take up to three minutes.' : 'AI generation is unavailable right now. The verified bank always works.';
      return;
    }

    box.innerHTML = `<h3 class="card-title">Your custom paper</h3>
      <div class="stat-grid" style="grid-template-columns:1fr 1fr;gap:9px;">
        <div class="stat"><div class="stat-value">${picked}</div><div class="stat-label">Questions</div></div>
        <div class="stat"><div class="stat-value">~${estMarks}</div><div class="stat-label">Marks</div></div>
        <div class="stat"><div class="stat-value">${minutes || '—'}</div><div class="stat-label">Minutes</div></div>
        <div class="stat"><div class="stat-value">${pool.length}</div><div class="stat-label">In filter</div></div>
      </div>
      <div class="kv-list">
        <div><span>Subject</span><strong>${esc(subject.code)} ${esc(subject.name)}</strong></div>
        <div><span>Difficulty</span><strong>${esc(difficultyLabel(ui.mock.difficulty))}</strong></div>
        <div><span>Topics</span><strong>${esc(ui.mock.topics.length ? ui.mock.topics.length + ' selected' : 'All topics')}</strong></div>
        <div><span>Source</span><strong>Verified bank</strong></div>
      </div>
      <p class="self-mark-note" style="margin-top:9px;">${pool.length
        ? `A random selection of ${picked} from ${pool.length} matching questions. The exact mark total is set when the paper opens.`
        : 'No verified questions match these filters. Widen the topic or difficulty.'}</p>
      ${ui.mock.topics.length > 8 ? '<p class="self-mark-note">Only the first eight topics are used.</p>' : ''}`;
    const start = $('#mock-start');
    if (start) start.disabled = !pool.length;
    const note = $('#mock-ready-note');
    if (note) note.textContent = pool.length ? 'Questions are shuffled; the timer starts when the paper opens.' : 'No questions in this filter. Widen it before starting.';
  }

  function difficultyLabel(value) {
    return {
      foundation: 'Foundation · Rank 1–2',
      standard: 'Standard · Rank 2–3',
      challenge: 'Challenge · Rank 4–5',
      any: 'Mixed exam standard',
    }[value] || 'Mixed exam standard';
  }

  function startFullMock(paperId) {
    const papers = subjectData().mockPapers || [];
    const paper = papers.find(p => p.id === paperId) || papers[0];
    if (!paper) { toast('No full mock is available for this subject.', 'error'); return; }
    const section = sectionById(ui.subject, paper.id);
    const qs = DATA.questions.filter(q => q.subject === ui.subject && q.section === paper.id);
    if (!qs.length) { toast('That paper is missing from the pack.', 'error'); return; }
    withActiveGuard(() => createSession({
      subject: ui.subject,
      mode: 'mock',
      title: paper.label,
      sectionId: paper.id,
      topics: [],
      questionKeys: qs.map(q => q.key),
      minutes: section?.mock?.minutes || paper.minutes,
      source: 'bank',
    }));
  }

  async function startCustomMock() {
    const minutes = mockTimerMinutes();
    if (!minutes) { toast('Enter a timer between 1 and 300 minutes, or choose 20 / 30 / 40.', 'error'); return; }
    if (ui.mock.source === 'ai') {
      if (!state.settings.aiQuestions) { toast('AI question generation is switched off in Settings.', 'error'); return; }
      // Ask the server before trusting a cached client limit. A model switch,
      // server restart or earlier tab can leave state.ai.rateUntil stale.
      await refreshAIStatus();
      if (!aiConfigured()) { toast('The AI bridge is offline. Switch to the verified bank.', 'error'); openSettings(); return; }
      if (aiRateRemaining() > 0) {
        ui.mock.aiError = { code: 'rate_limit', message: 'The selected model has reached its usage limit.', retryAfterMs: aiRateRemaining() };
        renderMocks();
        return;
      }
      await startAICustomMock(minutes);
      return;
    }
    const pool = selectedBankPool();
    if (!pool.length) { toast('No bank questions match this filter.', 'error'); return; }
    const count = clamp(Number(ui.mock.count) || 8, 1, 20);
    const picked = shuffleArray(pool).slice(0, count);
    const topicLabel = ui.mock.topics.length === 1 ? ui.mock.topics[0] : ui.mock.topics.length ? `${ui.mock.topics.length} topics` : 'all topics';
    withActiveGuard(() => createSession({
      subject: ui.subject,
      mode: 'mock',
      title: `Custom mock · ${topicLabel}`,
      sectionId: 'all',
      topics: ui.mock.topics.slice(0, 8),
      questionKeys: picked.map(q => q.key),
      minutes,
      source: 'bank',
      difficulty: ui.mock.difficulty,
    }));
  }

  async function startAICustomMock(minutes) {
    const count = clamp(Number(ui.mock.count) || 8, 1, 12);
    const difficulty = difficultyLabel(ui.mock.difficulty);
    ui.mock.aiError = null;
    showBusy('Writing an original paper…', 'The model is composing questions and mark schemes. This can take up to three minutes on a free or busy provider.');
    try {
      const response = await fetch('/api/generate-questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: ui.subject,
          count,
          topics: ui.mock.topics.slice(0, 8),
          difficulty,
        }),
      });
      const body = await response.json().catch(() => null);
      if (body && body.ai) {
        aiStatus = body.ai;
        aiStatusAt = Date.now();
        renderAIChrome();
      }
      if (!response.ok || !body || body.ok !== true || !Array.isArray(body.questions) || !body.questions.length) {
        const error = body?.error || { code: 'bad_response', message: `The server returned HTTP ${response.status}.` };
        if (error.code === 'rate_limit') {
          state.ai.rateUntil = Date.now() + Math.max(60000, Number(error.retryAfterMs) || 60000);
          if (body?.ai) { aiStatus = body.ai; aiStatusAt = Date.now(); }
          renderAIChrome();
        }
        ui.mock.aiError = {
          code: error.code || 'error',
          message: error.message || 'The model did not return usable questions.',
          retryAfterMs: Number(error.retryAfterMs) || 0,
        };
        renderMocks();
        toast('The AI paper could not be built. The verified bank still works.', 'error');
        return;
      }
      const aiQuestions = normaliseAIQuestions(body.questions, ui.subject);
      if (!aiQuestions.length) {
        ui.mock.aiError = { code: 'bad_schema', message: 'The reply contained no usable questions.' };
        renderMocks();
        return;
      }
      const topicLabel = ui.mock.topics.length === 1 ? ui.mock.topics[0] : ui.mock.topics.length ? `${ui.mock.topics.length} topics` : 'mixed topics';
      withActiveGuard(() => createSession({
        subject: ui.subject,
        mode: 'mock',
        title: `AI custom mock · ${topicLabel}`,
        sectionId: 'all',
        topics: ui.mock.topics.slice(0, 8),
        questionKeys: aiQuestions.map(q => q.key),
        aiQuestions,
        minutes,
        source: 'ai',
        difficulty: ui.mock.difficulty,
      }));
    } catch (err) {
      ui.mock.aiError = { code: 'network', message: 'The local server did not answer. Confirm ./start.sh is still running.' };
      renderMocks();
      toast('The AI paper could not be built.', 'error');
    } finally {
      hideBusy();
    }
  }

  function normaliseAIQuestions(raw, subjectId) {
    const prefix = `ai-${Date.now().toString(36)}-${uid().slice(0, 5)}`;
    const out = [];
    let groupNumber = 0;
    for (const item of Array.isArray(raw) ? raw : []) {
      if (!item || typeof item !== 'object') continue;
      const topic = String(item.topic || 'Mixed / synoptic').trim();
      let parts = Array.isArray(item.parts) && item.parts.length
        ? item.parts.slice(0, 4)
        : (item.question ? [{ label: '(a)', prompt: item.question, marks: item.marks, markScheme: item.markScheme, answer: item.answer }] : []);
      parts = parts.map((part, index) => {
        if (!part || typeof part !== 'object') return null;
        const prompt = String(part.prompt || part.question || '').trim();
        let scheme = Array.isArray(part.markScheme) ? part.markScheme.map(x => String(x || '').trim()).filter(Boolean) : [];
        if (!prompt || !scheme.length) return null;
        const label = /^\([a-d]\)$/.test(String(part.label || '').trim())
          ? String(part.label).trim()
          : `(${'abcd'[index] || 'a'})`;
        return {
          label,
          prompt,
          scheme,
          marks: clamp(Number(part.marks) || scheme.length || 1, 1, 5),
          answer: String(part.answer || '').trim(),
        };
      }).filter(Boolean);
      if (!parts.length) continue;
      groupNumber += 1;
      const groupId = `AI-${String(groupNumber).padStart(2, '0')}`;
      const stem = String(item.stem || '').trim();
      const stemHtml = stem ? `<div class="ai-stem"><p>${nl2br(esc(stem))}</p></div>` : '';
      const tableHtml = safeTableHtml(item.table);
      const tablePlain = item.table && Array.isArray(item.table.headers)
        ? [item.table.headers.map(h => String(h || '')).join(' | '), ...((item.table.rows || []).map(row => (Array.isArray(row) ? row : []).map(cell => String(cell || '')).join(' | ')))].join('\n')
        : '';
      parts.forEach((part, index) => {
        const questionPlain = [stem, tablePlain, part.prompt].filter(Boolean).join('\n\n');
        const answerPlain = `${part.answer ? `Model answer:\n${part.answer}\n\n` : ''}Mark scheme:\n${part.scheme.map((point, i) => `${i + 1}. ${point}`).join('\n')}`;
        out.push({
          key: `${prefix}-${groupNumber}-${index + 1}`,
          subject: subjectId,
          id: groupId,
          aiGroup: groupId,
          partLabel: part.label,
          partIndex: index,
          section: 'custom',
          sectionLabel: 'AI custom mock',
          rank: 'AI generated',
          marks: part.marks,
          paper: 'AI',
          topic,
          topicFamily: topic,
          spec: [],
          order: groupNumber + index / 100,
          ai: true,
          questionMarkdown: questionPlain,
          questionHtml: `${stemHtml}${tableHtml}<p>${nl2br(esc(part.prompt))}</p>`,
          questionPlain,
          answerMarkdown: answerPlain,
          answerHtml: `${part.answer ? `<p><strong>Model answer.</strong></p><p>${nl2br(esc(part.answer))}</p>` : ''}<p><strong>Mark scheme</strong></p><ol>${part.scheme.map(point => `<li>${esc(point)}</li>`).join('')}</ol>`,
          answerPlain,
          markPoints: part.scheme.map(point => ({ text: point, html: esc(point) })),
          hasFigure: false,
        });
      });
    }
    return out;
  }

  function nl2br(text) {
    return String(text || '').replace(/\r\n?/g, '\n').replace(/\n/g, '<br>');
  }

  /* ------------------------------------------------------------------ */
  /* progress                                                           */
  /* ------------------------------------------------------------------ */
  function personalCoverage(subjectId) {
    const subject = DATA.subjects[subjectId];
    const spec = subject.specPoints || {};
    const covered = new Set();
    for (const item of bestAttempts(subjectId).values()) {
      for (const token of item.question.spec || []) {
        const key = spec[token] ? token : (token.endsWith('P') && spec[token.slice(0, -1)] ? token.slice(0, -1) : token);
        if (spec[key]) covered.add(key);
      }
    }
    return { covered: covered.size, total: subject.coverage.total, pct: percent(covered.size, subject.coverage.total) };
  }

  function viewProgress() {
    const overall = overallStats();
    const subject = subjectData();
    const stats = subjectStats(ui.subject);
    const topics = topicStats(ui.subject);
    const coverage = personalCoverage(ui.subject);
    const recent = state.sessions.slice().sort((a, b) => (b.endedAt || b.createdAt || 0) - (a.endedAt || a.createdAt || 0)).slice(0, 8);
    const sectionRows = sectionsForSubject(ui.subject).map(section => sectionProgress(ui.subject, section.id)).filter(row => row.section);
    const aiServer = aiStatus?.usage || state.ai.server || {};
    app.innerHTML = `<div class="view">
      ${viewHead(
        'Your record',
        state.profile.name ? `${esc(state.profile.name)}'s progress` : 'Progress & student summary',
        'Recorded on this device only. Accuracy uses the best recorded mark for each question, so a retake can show improvement without erasing the first attempt.',
        `<div class="row" style="margin-top:14px;">
          <button class="btn btn-outline btn-small" type="button" data-action="open-settings">${icon('settings')} Set name &amp; data</button>
          <button class="btn btn-outline btn-small" type="button" data-action="export-data">${icon('download')} Export progress</button>
          <button class="btn btn-outline btn-small" type="button" data-action="print">${icon('print')} Print</button>
        </div>`,
      )}

      ${activeSession() ? `<div class="next-card" style="margin-bottom:18px;"><div class="next-icon">${icon('play')}</div><div><h3>An open session is waiting</h3><p>${esc(activeSession().title)} · ${activeSessionQuestionCount(activeSession())} questions. Your timer and answers are saved.</p></div><button class="btn btn-secondary btn-small" type="button" data-action="resume-session" data-session="${attr(activeSession().id)}">Resume</button></div>` : ''}

      <div class="progress-kpis">
        <div class="kpi"><div class="kpi-value">${overall.uniqueQuestions}</div><div class="kpi-label">Questions marked</div><div class="kpi-delta">${overall.markedAttempts} marked attempts</div></div>
        <div class="kpi"><div class="kpi-value">${overall.possible ? fmtPct(overall.accuracy) : '—'}</div><div class="kpi-label">Weighted accuracy</div><div class="kpi-delta">${overall.earned}/${overall.possible} marks</div></div>
        <div class="kpi"><div class="kpi-value">${fmtDuration(overall.timeSec)}</div><div class="kpi-label">Time logged</div><div class="kpi-delta">Across all sessions</div></div>
        <div class="kpi"><div class="kpi-value">${overall.sessionsDone}</div><div class="kpi-label">Sessions completed</div><div class="kpi-delta">${state.sessions.filter(s => s.status === 'active').length} open</div></div>
      </div>

      <div class="summary-grid section-gap">
        <section class="card card-pad">
          <div class="row" style="justify-content:space-between;margin-bottom:12px;">
            <div><p class="kicker" style="margin-bottom:2px;">${esc(subject.code)}</p><h3 class="card-title" style="font-size:18px;">Topic mastery</h3></div>
            <span class="chip teal">${fmtPct(coverage.pct)} spec coverage</span>
          </div>
          <table class="topic-table">
            <thead><tr><th>Topic</th><th style="width:32%;">Accuracy</th><th style="width:70px;">Marked</th><th style="width:70px;">Pack</th></tr></thead>
            <tbody>
              ${topics.map(t => `<tr>
                <td>${esc(t.name)}<div class="tiny">${esc(t.summary ? t.summary.slice(0, 80) + (t.summary.length > 80 ? '…' : '') : '')}</div></td>
                <td><div class="row" style="gap:8px;flex-wrap:nowrap;"><div class="bar-track" style="flex:1;"><div class="bar-fill ${t.possible ? (t.accuracy < 55 ? 'low' : '') : 'zero'}" style="width:${clamp(t.accuracy, 0, 100)}%"></div></div><span class="tiny" style="width:38px;text-align:right;">${t.possible ? fmtPct(t.accuracy) : '—'}</span></div></td>
                <td>${t.attempted}</td>
                <td>${t.totalMarks} marks</td>
              </tr>`).join('')}
            </tbody>
          </table>
          <div class="row" style="margin-top:13px;">
            <button class="btn btn-outline btn-small" type="button" data-action="nav" data-view="library">${icon('library')} Coverage map</button>
            <button class="btn btn-outline btn-small" type="button" data-action="start-next" data-kind="topic" data-value="${attr(topics.filter(t => t.possible > 0).sort((a, b) => a.accuracy - b.accuracy)[0]?.name || '')}">${icon('flag')} Weakest topic</button>
          </div>
        </section>

        <aside class="stack">
          <section class="card card-pad card-teal">
            <h3 class="card-title">${esc(subject.name)} coverage</h3>
            <div class="row" style="justify-content:space-between;margin-top:8px;font-family:var(--sans);font-size:11px;"><span>Personal spec points</span><strong>${coverage.covered}/${coverage.total}</strong></div>
            <div class="bar-track" style="margin-top:6px;"><div class="bar-fill" style="width:${coverage.pct}%"></div></div>
            <div class="row" style="justify-content:space-between;margin-top:10px;font-family:var(--sans);font-size:11px;"><span>Questions attempted</span><strong>${stats.uniqueQuestions}/${subject.questionCount}</strong></div>
            <div class="bar-track" style="margin-top:6px;"><div class="bar-fill" style="width:${stats.coverage}%"></div></div>
            <p class="self-mark-note" style="margin-top:10px;">Pack coverage: ${subject.coverage.direct}/${subject.coverage.total} direct${subject.coverage.embedded ? ` + ${subject.coverage.embedded} embedded` : ''}. Personal coverage counts spec points touched by a marked question.</p>
          </section>

          <section class="card card-pad">
            <h3 class="card-title">Section completion</h3>
            <div class="stack" style="gap:7px;margin-top:8px;">
              ${sectionRows.map(row => `<div class="row" style="justify-content:space-between;gap:8px;font-family:var(--sans);font-size:10.5px;">
                <span style="min-width:90px;">${esc(row.section.label)}</span>
                <div class="bar-track" style="flex:1;"><div class="bar-fill ${row.accuracy && row.accuracy < 55 ? 'low' : ''}" style="width:${row.completion}%"></div></div>
                <span class="muted" style="width:64px;text-align:right;">${row.attempted}/${row.total}</span>
                <button class="text-link" type="button" data-action="start-section" data-section="${row.section.id}">start</button>
              </div>`).join('')}
            </div>
          </section>
        </aside>
      </div>

      <section class="card card-pad section-gap">
        <div class="row" style="justify-content:space-between;margin-bottom:6px;">
          <h3 class="card-title">Recent sessions</h3>
          <span class="tiny muted">${state.sessions.length} total</span>
        </div>
        ${recent.length ? `<div class="session-list">${recent.map(session => {
          const score = sessionScore(session);
          const total = sessionTotalMarks(session);
          const status = session.status === 'active' ? 'Open' : session.status === 'abandoned' ? 'Abandoned' : 'Completed';
          return `<div class="session-row">
            <div><div class="title">${esc(session.title)}</div><div class="date">${esc(fmtDateTime(session.endedAt || session.createdAt))} · ${esc(sessionSubject(session).code)} · ${status}</div></div>
            <div class="session-score">${score.scored}<span>/${total}</span><br><span>${score.markedCount}/${sessionQuestions(session).length} marked</span></div>
            ${session.status === 'active'
              ? `<button class="btn btn-outline btn-small" type="button" data-action="resume-session" data-session="${attr(session.id)}">Resume</button>`
              : `<div class="row" style="gap:6px;"><a class="btn btn-outline btn-small" href="#review/${esc(session.id)}">Review</a><button class="btn btn-outline btn-small" type="button" data-action="open-summary" data-session="${attr(session.id)}">Summary</button></div>`}
          </div>`;
        }).join('')}</div>` : emptyState('No sessions yet', 'Start with a diagnostic or a full mock.', '<a class="btn btn-primary" href="#practice">Start practising</a>', 'progress')}
      </section>

      <div class="summary-grid section-gap">
        <section class="card card-pad">
          <p class="kicker">Exportable</p>
          <h3 class="card-title">Student summary</h3>
          <p class="small muted" style="margin:6px 0 10px;">A plain-text record of sessions, accuracy, topic priorities, coverage and AI use. Suitable for a tutor or parent; it contains only the name you choose to type.</p>
          <div class="row">
            <button class="btn btn-primary btn-small" type="button" data-action="copy-summary">${icon('file')} Copy summary</button>
            <button class="btn btn-outline btn-small" type="button" data-action="download-summary">${icon('download')} Download .txt</button>
            <button class="btn btn-outline btn-small" type="button" data-action="print">${icon('print')} Print</button>
          </div>
        </section>
        <aside class="card card-pad card-gold">
          <p class="kicker">AI use</p>
          <h3 class="card-title">${esc(DATA.ai.model)}</h3>
          <div class="kv-list">
            <div><span>This browser</span><strong>${state.ai.calls || 0} checks · ${state.ai.successes || 0} replies</strong></div>
            <div><span>This server</span><strong>${Number(aiServer.feedbackCalls || 0) + Number(aiServer.questionCalls || 0)} calls</strong></div>
            <div><span>Failures</span><strong>${state.ai.failures || 0} local</strong></div>
            <div><span>Model ref</span><strong>${esc(DATA.ai.providerID)}/${esc(DATA.ai.modelID)}</strong></div>
            <div><span>Variant</span><strong>${esc(DATA.ai.variant)}</strong></div>
            <div><span>Status</span><strong>${aiRateRemaining() ? `limited · ${fmtCountdown(aiRateRemaining())}` : (aiConfigured() ? 'ready' : 'offline')}</strong></div>
          </div>
          <button class="btn btn-outline btn-small" style="margin-top:9px;" type="button" data-action="open-settings">${icon('settings')} AI details &amp; privacy</button>
        </aside>
      </div>
    </div>`;
  }

  /* ------------------------------------------------------------------ */
  /* lessons                                                            */
  /* ------------------------------------------------------------------ */
  const STEP_LABELS = {
    hook: 'Predict', explain: 'Learn', manipulate: 'Explore', check: 'Check',
    walkthrough: 'Worked example', worked: 'Worked example',
    apply: 'Exam practice', recap: 'Recap', teach: 'Teach it back',
    bridge: 'Bridge', 'self-explanation': 'Explain',
  };

  function generatedLessons() {
    return state.lessons && Array.isArray(state.lessons.generated) ? state.lessons.generated : [];
  }
  function generatedLessonFor(subjectId, code) {
    if (!code) return null;
    return generatedLessons().find(lesson => lesson.subject === subjectId && lesson.focus && lesson.focus.code === code) || null;
  }
  function lessonData() {
    const base = window.OLM_LESSONS && typeof window.OLM_LESSONS === 'object'
      ? window.OLM_LESSONS : { physics: [], biology: [] };
    const generated = generatedLessons();
    return {
      physics: [...(base.physics || []), ...generated.filter(lesson => lesson.subject === 'physics')],
      biology: [...(base.biology || []), ...generated.filter(lesson => lesson.subject === 'biology')],
    };
  }
  function lessonWidgets() {
    return window.OLM_WIDGETS && typeof window.OLM_WIDGETS === 'object' ? window.OLM_WIDGETS : {};
  }
  function allLessons() {
    const data = lessonData();
    return [...(data.physics || []), ...(data.biology || [])];
  }
  function lessonById(id) {
    return allLessons().find(lesson => lesson.id === id) || null;
  }
  function clampInt(value, min, max, fallback = 0) {
    if (!Number.isFinite(value)) return fallback;
    return Math.max(min, Math.min(max, Math.round(value)));
  }
  function cleanAnalysis(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const str = (value, limit) => (typeof value === 'string' ? value.trim().slice(0, limit) : '');
    const list = (value, count, limit) => (Array.isArray(value)
      ? value.map(item => str(item, limit)).filter(Boolean).slice(0, count)
      : []);
    const summary = str(raw.summary, 400);
    if (!summary) return null;
    return {
      summary,
      strengths: list(raw.strengths, 4, 300),
      gaps: list(raw.gaps, 4, 400),
      misconception: str(raw.misconception, 600) || null,
      nextAction: str(raw.nextAction, 400) || null,
      confidence: ['high', 'medium', 'low'].includes(raw.confidence) ? raw.confidence : 'medium',
      source: raw.source === 'ai' ? 'ai' : 'local',
      model: str(raw.model, 80),
      at: Number.isFinite(raw.at) ? raw.at : 0,
      fallbackReason: str(raw.fallbackReason, 200) || null,
    };
  }
  function safeTelemetryKey(key) {
    return typeof key === 'string' && TELEMETRY_KEY_RE.test(key)
      && !['__proto__', 'constructor', 'prototype'].includes(key);
  }
  function cleanStepTelemetry(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const mcq = {};
    if (raw.mcq && typeof raw.mcq === 'object') {
      for (const [key, row] of Object.entries(raw.mcq)) {
        if (!safeTelemetryKey(key) || !row || typeof row !== 'object') continue;
        mcq[key] = {
          attempts: clampInt(row.attempts, 0, 50),
          wrong: Array.isArray(row.wrong) ? row.wrong.filter(n => Number.isInteger(n) && n >= 0 && n <= 12).slice(0, 12) : [],
          hints: clampInt(row.hints, 0, 20),
          resolved: row.resolved === true,
          firstTry: row.firstTry === true,
          variant: clampInt(Number(row.variant), 0, 100, 0),
          tier: clampInt(Number(row.tier), 1, 3, 2),
          concept: typeof row.concept === 'string' ? row.concept.slice(0, 160) : '',
          reteach: row.reteach === true,
        };
      }
    }
    return {
      kind: STEP_KINDS.includes(raw.kind) ? raw.kind : '',
      attempts: clampInt(raw.attempts, 0, 50),
      wrong: Array.isArray(raw.wrong) ? raw.wrong.filter(n => Number.isInteger(n) && n >= 0 && n <= 20).slice(0, 12) : [],
      choice: Number.isInteger(raw.choice) ? raw.choice : null,
      sec: clampInt(raw.sec, 0, 36000),
      hints: clampInt(raw.hints, 0, 20),
      reteach: raw.reteach === true,
      resolved: raw.resolved === true,
      firstTry: raw.firstTry === true,
      text: typeof raw.text === 'string' ? raw.text.slice(0, 4000) : '',
      analysis: cleanAnalysis(raw.analysis),
      rotations: clampInt(raw.rotations, 0, 50),
      seen: Array.isArray(raw.seen) ? raw.seen.filter(safeTelemetryKey).slice(-60) : [],
      mcq,
    };
  }
  function decodeBasicEntities(text) {
    return String(text == null ? '' : text)
      .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
      .replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
  }

  function sanitizeGuideHtml(html) {
    const raw = String(html == null ? '' : html);
    if (!raw.trim()) return '';
    let clean = '';
    try {
      const template = document.createElement('template');
      template.innerHTML = raw.slice(0, 120000);
      const out = [];
      const walk = (node, depth) => {
        if (depth > 40 || out.join('').length > GUIDE_MAX_HTML + 2000) return;
        if (node.nodeType === 3) {
          out.push(esc(node.nodeValue));
          return;
        }
        if (node.nodeType !== 1) return;
        const tag = node.tagName.toLowerCase();
        if (GUIDE_DROP_TAGS.has(tag)) return;
        if (!GUIDE_ALLOWED_TAGS.has(tag)) {
          node.childNodes.forEach(child => walk(child, depth + 1));
          return;
        }
        const attrs = [];
        const setAttr = (name, value) => {
          if (value == null) return;
          attrs.push(` ${name}="${attr(String(value))}"`);
        };
        const classes = String(node.getAttribute('class') || '').split(/\s+/)
          .map(item => item.trim()).filter(item => GUIDE_ALLOWED_CLASSES.has(item));
        if (classes.length) setAttr('class', classes.join(' '));
        if (tag === 'img') {
          const src = String(node.getAttribute('src') || '').trim();
          if (!/^\/(?!\/)/.test(src)) return;
          setAttr('src', src.slice(0, 500));
          setAttr('alt', String(node.getAttribute('alt') || '').slice(0, 300));
          setAttr('decoding', 'async');
        } else if (tag === 'a') {
          const href = String(node.getAttribute('href') || '').trim();
          if (/^(?:\/(?!\/)|#|https?:\/\/)/i.test(href)) setAttr('href', href.slice(0, 800));
          const target = String(node.getAttribute('target') || '').trim().toLowerCase();
          if (target === '_blank') {
            setAttr('target', '_blank');
            setAttr('rel', 'noopener');
          } else if (target === '_self') {
            setAttr('target', '_self');
          }
          const title = node.getAttribute('title');
          if (title != null) setAttr('title', String(title).slice(0, 300));
        }
        if (tag !== 'img') {
          for (const name of ['title', 'alt']) {
            const value = node.getAttribute(name);
            if (value != null && !(tag === 'a' && name === 'title')) setAttr(name, String(value).slice(0, 300));
          }
          if (tag === 'td' || tag === 'th') {
            for (const name of ['colspan', 'rowspan']) {
              const value = String(node.getAttribute(name) || '').trim();
              if (/^\d{1,2}$/.test(value)) setAttr(name, value);
            }
            const scope = String(node.getAttribute('scope') || '').trim().toLowerCase();
            if (['row', 'col', 'rowgroup', 'colgroup'].includes(scope)) setAttr('scope', scope);
          }
          if (tag === 'ol') {
            const start = String(node.getAttribute('start') || '').trim();
            if (/^-?\d{1,3}$/.test(start)) setAttr('start', start);
          }
          for (const name of ['data-figure-file', 'data-guide-page']) {
            const value = node.getAttribute(name);
            if (value != null) setAttr(name, String(value).slice(0, 200));
          }
        } else {
          for (const name of ['data-figure-file', 'data-guide-page']) {
            const value = node.getAttribute(name);
            if (value != null) setAttr(name, String(value).slice(0, 200));
          }
        }
        const attrsStr = attrs.length ? attrs.join('') : '';
        if (GUIDE_VOID_TAGS.has(tag)) {
          out.push(`<${tag}${attrsStr}>`);
          return;
        }
        out.push(`<${tag}${attrsStr}>`);
        node.childNodes.forEach(child => walk(child, depth + 1));
        out.push(`</${tag}>`);
      };
      template.content.childNodes.forEach(child => walk(child, 0));
      clean = out.join('').trim();
    } catch (err) {
      clean = '';
    }
    if (clean && !/<[a-z]/i.test(clean)) clean = `<p>${clean}</p>`;
    if (clean.length > GUIDE_MAX_HTML) clean = clean.slice(0, GUIDE_MAX_HTML);
    return clean;
  }

  function cleanSpecCodeList(value, max) {
    const out = [];
    if (!Array.isArray(value)) return out;
    for (const item of value) {
      const code = String(item == null ? '' : item).trim().slice(0, 20);
      if (!SPEC_CODE_CLEAN_RE.test(code) || out.includes(code)) continue;
      out.push(code);
      if (out.length >= max) break;
    }
    return out;
  }
  function cleanLessonMathList(value, count, max) {
    return Array.isArray(value)
      ? value.map(item => String(item == null ? '' : item).replace(/\s+/g, ' ').trim().slice(0, max)).filter(Boolean).slice(0, count)
      : [];
  }
  function cleanLessonKeyPoints(value) {
    if (!Array.isArray(value)) return [];
    const out = [];
    for (const raw of value.slice(0, 8)) {
      if (!raw || typeof raw !== 'object') continue;
      const point = String(raw.point == null ? '' : raw.point).replace(/\s+/g, ' ').trim().slice(0, 400);
      if (!point) continue;
      const terms = Array.isArray(raw.terms)
        ? raw.terms.map(term => String(term == null ? '' : term).replace(/\s+/g, ' ').trim().slice(0, 60)).filter(Boolean).slice(0, 10)
        : [];
      out.push({ point, terms });
    }
    return out;
  }

  function cleanGeneratedLesson(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const str = (value, max) => String(value == null ? '' : value).replace(/\s+/g, ' ').trim().slice(0, max);
    const list = (value, count, max) => (Array.isArray(value)
      ? value.map(item => str(item, max)).filter(Boolean).slice(0, count) : []);
    const id = str(raw.id, 80);
    const subject = raw.subject === 'biology' || raw.subject === 'physics' ? raw.subject : '';
    if (!/^gen-[a-z0-9-]{3,74}$/i.test(id) || !subject) return null;
    const title = str(raw.title, 160);
    if (!title) return null;
    const focusRaw = raw.focus && typeof raw.focus === 'object' ? raw.focus : {};
    const focusCode = SPEC_CODE_CLEAN_RE.test(str(focusRaw.code, 20)) ? str(focusRaw.code, 20) : '';
    const source = ['composed', 'ai', 'local'].includes(raw.source)
      ? raw.source
      : (raw.composed === true ? 'composed' : 'local');
    const guidePdfRaw = str(raw.guidePdf, 240);
    const guidePdf = /^\/files\/.+\.pdf$/i.test(guidePdfRaw) ? guidePdfRaw : '';
    const guidePage = clampInt(Number(raw.guidePage) || 0, 0, 3000, 0);
    const steps = [];
    for (const step of Array.isArray(raw.steps) ? raw.steps.slice(0, 10) : []) {
      if (!step || typeof step !== 'object') continue;
      if (step.type === 'hook' || step.type === 'check') {
        const options = list(step.options, 4, 220);
        const correct = Number(step.correct);
        const prompt = str(step.prompt, 500);
        if (!prompt || options.length < 2 || !Number.isInteger(correct) || correct < 0 || correct >= options.length) continue;
        const reteachRaw = Array.isArray(step.reteach) && step.reteach.length === options.length
          ? step.reteach.map(item => String(item == null ? '' : item).replace(/\s+/g, ' ').trim().slice(0, 300))
          : [];
        steps.push({
          type: step.type, prompt, options, correct,
          feedback: str(step.feedback, 500), hint: str(step.hint, 500),
          ...(reteachRaw.length === options.length ? { reteach: reteachRaw } : {}),
        });
      } else if (step.type === 'explain') {
        const html = sanitizeGuideHtml(step.html);
        if (!html) continue;
        steps.push({ type: 'explain', title: str(step.title, 140), html, note: str(step.note, 300) });
      } else if (step.type === 'apply') {
        const scheme = list(step.scheme, 8, 400);
        const prompt = str(step.prompt, 900);
        if (!prompt || !scheme.length) continue;
        const promptHtmlRaw = typeof step.promptHtml === 'string' ? sanitizeGuideHtml(step.promptHtml).slice(0, 1600) : '';
        const resolved = {
          type: 'apply',
          prompt,
          promptHtml: promptHtmlRaw,
          marks: clampInt(Number(step.marks) || 1, 1, 12),
          scheme,
          model: str(step.model, 700),
          keyPoints: cleanLessonKeyPoints(step.keyPoints),
          ref: str(step.ref, 60),
          traps: list(step.traps, 6, 300),
          howToThink: list(step.howToThink, 6, 300),
          spec: cleanSpecCodeList(step.spec, 4),
        };
        if (['bank', 'hard', 'worked', 'trap'].includes(step.kind)) resolved.kind = step.kind;
        steps.push(resolved);
      } else if (step.type === 'teach') {
        const rubric = list(step.rubric, 5, 300);
        const prompt = str(step.prompt, 500);
        if (!prompt || rubric.length < 2) continue;
        steps.push({ type: 'teach', prompt, rubric, keywords: list(step.keywords, 8, 80) });
      } else if (step.type === 'recap') {
        const points = list(step.points, 4, 300);
        if (!points.length) continue;
        steps.push({ type: 'recap', points });
      }
    }
    if (!steps.length) return null;
    const provenance = (Array.isArray(raw.provenance) ? raw.provenance.slice(0, 3) : [])
      .filter(item => item && typeof item === 'object')
      .map(item => ({
        id: str(item.id, 90),
        title: str(item.title, 200),
        sectionCode: str(item.sectionCode, 20),
        sectionTitle: str(item.sectionTitle, 200),
        spec: cleanSpecCodeList(item.spec, 4),
        guidePage: clampInt(Number(item.guidePage) || 0, 0, 3000, 0),
        role: item.role === 'primary' ? 'primary' : 'support',
      }))
      .filter(item => item.id || item.title || item.sectionCode);
    const specCodes = cleanSpecCodeList(raw.specCodes, 6);
    const specMain = cleanSpecCodeList(raw.spec, 6);
    const chapterRaw = Number(raw.chapter);
    return {
      id,
      subject,
      title,
      subtitle: str(raw.subtitle, 200),
      outcome: str(raw.outcome, 300),
      topic: str(raw.topic, 160) || 'Targeted fix',
      practiceTopic: str(raw.practiceTopic, 160) || str(raw.topic, 160) || 'Targeted fix',
      unit: str(raw.unit, 80) || (focusCode ? `Targeted fix · ${focusCode}` : 'Targeted fix'),
      spec: specMain.length ? specMain : (focusCode ? [focusCode] : specCodes),
      specCodes,
      guideFile: str(raw.guideFile, 120),
      guidePath: str(raw.guidePath, 200),
      guidePdf,
      guidePage,
      chapterPage: clampInt(Number(raw.chapterPage) || 0, 0, 3000, 0),
      chapter: Number.isFinite(chapterRaw) && chapterRaw > 0 ? clampInt(chapterRaw, 1, 20) : 0,
      chapterTitle: str(raw.chapterTitle, 160),
      sectionCode: SPEC_CODE_CLEAN_RE.test(str(raw.sectionCode, 20)) ? str(raw.sectionCode, 20) : '',
      sectionTitle: str(raw.sectionTitle, 200),
      sectionRange: str(raw.sectionRange, 60),
      paperTag: str(raw.paperTag, 60),
      minutes: clampInt(Number(raw.minutes) || 12, 1, 60),
      generated: true,
      composed: raw.composed === true || source === 'composed',
      fallback: raw.fallback === true,
      source,
      model: str(raw.model, 80),
      fallbackReason: str(raw.fallbackReason, 240),
      request: str(raw.request, 500),
      specific: raw.specific === true,
      focus: focusCode ? {
        code: focusCode,
        title: str(focusRaw.title, 200),
        why: str(focusRaw.why, 400),
        action: str(focusRaw.action, 400),
      } : null,
      sources: (Array.isArray(raw.sources) ? raw.sources.slice(0, 4) : [])
        .map(item => ({ code: str(item && item.code, 20), title: str(item && item.title, 200) }))
        .filter(item => SPEC_CODE_CLEAN_RE.test(item.code)),
      provenance,
      steps,
    };
  }

  function cleanLessonRow(raw) {
    const source = raw && typeof raw === 'object' ? raw : {};
    const steps = {};
    if (source.steps && typeof source.steps === 'object') {
      for (const [key, row] of Object.entries(source.steps)) {
        if (!/^\d{1,3}$/.test(key)) continue;
        const clean = cleanStepTelemetry(row);
        if (clean) steps[key] = clean;
      }
    }
    const reviews = Array.isArray(source.reviews) ? source.reviews
      .filter(item => item && Number.isFinite(item.at))
      .slice(-20)
      .map(item => ({
        at: item.at,
        ok: item.ok === true,
        stage: clampInt(item.stage, 0, REVIEW_INTERVALS.length),
      })) : [];
    return {
      step: clampInt(source.step, 0, 100),
      done: source.done === true,
      attempt: clampInt(source.attempt, 0, 10000, 0),
      updatedAt: Number.isFinite(source.updatedAt) ? source.updatedAt : 0,
      startedAt: Number.isFinite(source.startedAt) ? source.startedAt : 0,
      totalSec: clampInt(source.totalSec, 0, MAX_LESSON_SECONDS),
      steps,
      analysis: cleanAnalysis(source.analysis),
      completedAt: Number.isFinite(source.completedAt) ? source.completedAt : 0,
      nextReviewAt: Number.isFinite(source.nextReviewAt) ? source.nextReviewAt : 0,
      reviewStage: clampInt(source.reviewStage, 0, REVIEW_INTERVALS.length),
      reviews,
    };
  }

  /* ------------------------------------------------------------------ */
  /* lesson runtime resolver: rotating, tiered, adaptive pools          */
  /* ------------------------------------------------------------------ */
  const POOL_ORDER = ['hook', 'manip1', 'check1', 'manip2', 'check2'];
  const POOL_SLOTS = { hook: 1, manip1: 2, manip2: 2, check1: 3, check2: 3 };
  const POOL_TIERS = { hook: [1], manip1: [1, 2], manip2: [2, 3], check1: [1, 2, 2] };
  const POOL_VARIANT_CACHE = new WeakMap();

  function lessonSlug(value) {
    return String(value == null ? '' : value).trim().toLowerCase()
      .replace(/[^a-z0-9/:_+.@-]+/g, '_') || 'item';
  }
  function hashString(value) {
    const text = String(value == null ? '' : value);
    let hash = 2166136261 >>> 0;
    for (let i = 0; i < text.length; i += 1) {
      hash ^= text.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
  }
  function seededRandom(seed) {
    let t = seed >>> 0;
    return () => {
      t = (t + 0x6D2B79F5) >>> 0;
      let r = t;
      r = Math.imul(r ^ (r >>> 15), r | 1);
      r ^= r + Math.imul(r ^ (r >>> 7), r | 61);
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }
  function seededOrder(items, seed, keyOf) {
    const array = items.slice();
    const random = seededRandom(seed);
    for (let i = array.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      [array[i], array[j]] = [array[j], array[i]];
    }
    const order = new Map();
    array.forEach((item, index) => order.set(keyOf(item), index));
    return order;
  }
  function lessonPoolItems(lesson) {
    if (!lesson || typeof lesson !== 'object') return {};
    if (POOL_VARIANT_CACHE.has(lesson)) return POOL_VARIANT_CACHE.get(lesson);
    const pools = lesson.pools && typeof lesson.pools === 'object' ? lesson.pools : {};
    const result = {};
    const variants = new Map();
    for (const poolName of POOL_ORDER) {
      const list = Array.isArray(pools[poolName]) ? pools[poolName] : [];
      result[poolName] = list.filter(item => item && typeof item === 'object').map(item => {
        const slug = lessonSlug(item.concept);
        const variant = variants.get(slug) || 0;
        variants.set(slug, variant + 1);
        return {
          key: `${slug}@${variant}`,
          concept: String(item.concept == null ? '' : item.concept),
          slug,
          variant,
          tier: clampInt(Number(item.tier), 1, 3, 2),
          skill: String(item.skill || ''),
          source: String(item.source || ''),
          prompt: String(item.prompt || ''),
          options: Array.isArray(item.options) ? item.options.map(opt => String(opt == null ? '' : opt)) : [],
          correct: Number.isInteger(item.correct) ? item.correct : -1,
          feedback: String(item.feedback || ''),
          hint: String(item.hint || ''),
          reteach: Array.isArray(item.reteach) ? item.reteach.map(text => String(text == null ? '' : text)) : [],
        };
      });
    }
    POOL_VARIANT_CACHE.set(lesson, result);
    return result;
  }
  function adaptiveCheck2Pattern(progress, stepIndex) {
    let evidence = 0;
    let slips = 0;
    for (let index = 0; index < stepIndex; index += 1) {
      const tel = progress && progress.steps ? progress.steps[String(index)] : null;
      if (!tel || (tel.kind !== 'check' && tel.kind !== 'manipulate') || !tel.mcq || typeof tel.mcq !== 'object') continue;
      for (const row of Object.values(tel.mcq)) {
        if (!row || !(row.attempts > 0)) continue;
        evidence += 1;
        slips += Math.max(0, row.attempts - (row.resolved ? 1 : 0));
      }
    }
    if (!evidence) return [2, 2, 3];
    if (slips === 0) return [3, 3, 3];
    if (slips === 1) return [3, 2, 3];
    return [2, 2, 3];
  }
  function seenRank(seen, key) {
    if (!Array.isArray(seen) || !seen.length) return -1;
    const index = seen.lastIndexOf(key);
    return index === -1 ? -1 : index;
  }
  function resolvePoolQuestions(lesson, poolName, stepIndex, slots, pattern, ctx, itemsByPool) {
    const items = itemsByPool[poolName] || [];
    if (!items.length) return [];
    const chosen = [];
    const chosenKeys = new Set();
    for (let slot = 0; slot < slots; slot += 1) {
      const baseTier = pattern[Math.min(slot, pattern.length - 1)] || 2;
      const preferred = ctx.rotations > 0 ? Math.min(3, baseTier + 1) : baseTier;
      let candidates = items.filter(item => !chosenKeys.has(item.key) && item.options.length >= 2 && item.correct >= 0);
      if (!candidates.length) candidates = items.filter(item => item.options.length >= 2 && item.correct >= 0);
      if (!candidates.length) break;
      const seed = hashString(`${lesson.id}|${stepIndex}|${poolName}|${ctx.attempt}|${ctx.rotations}|${slot}`);
      const order = seededOrder(candidates, seed, item => item.key);
      let best = null;
      let bestScore = null;
      for (const item of candidates) {
        const tierRank = item.tier === preferred ? 0 : 1 + Math.abs(item.tier - preferred);
        const conceptUsed = ctx.usedConcepts.has(item.slug) ? 1 : 0;
        const seen = seenRank(ctx.seen, item.key);
        const score = [tierRank, conceptUsed, seen === -1 ? -1000 : seen, order.get(item.key), item.key];
        if (!best || compareTuples(score, bestScore) < 0) {
          best = item;
          bestScore = score;
        }
      }
      if (!best) break;
      chosenKeys.add(best.key);
      ctx.usedConcepts.add(best.slug);
      chosen.push({
        key: best.key, concept: best.concept, variant: best.variant, tier: best.tier,
        skill: best.skill, source: best.source, prompt: best.prompt, options: best.options.slice(),
        correct: best.correct, feedback: best.feedback, hint: best.hint, reteach: best.reteach.slice(),
      });
    }
    return chosen;
  }
  function compareTuples(a, b) {
    for (let i = 0; i < Math.max(a.length, b.length); i += 1) {
      if (a[i] === b[i]) continue;
      return a[i] < b[i] ? -1 : 1;
    }
    return 0;
  }
  function resolveSinglePoolItem(lesson, poolName, stepIndex, ctx) {
    const pool = lesson.pools && Array.isArray(lesson.pools[poolName]) ? lesson.pools[poolName] : [];
    const candidates = pool.map((item, idx) => ({ item, idx, poolKey: `${poolName}:${idx}` })).filter(entry => entry.item && typeof entry.item === 'object');
    if (!candidates.length) return null;
    const seed = hashString(`${lesson.id}|${stepIndex}|${poolName}|${ctx.attempt}|${ctx.rotations}`);
    const order = seededOrder(candidates, seed, entry => entry.poolKey);
    let best = null;
    let bestScore = null;
    for (const entry of candidates) {
      const seen = seenRank(ctx.seen, entry.poolKey);
      const score = [seen === -1 ? -1000 : seen, order.get(entry.poolKey), entry.poolKey];
      if (!best || compareTuples(score, bestScore) < 0) {
        best = entry;
        bestScore = score;
      }
    }
    return best || null;
  }
  function stepRotations(progress, index) {
    const tel = progress && progress.steps ? progress.steps[String(index)] : null;
    return {
      rotations: clampInt(tel && tel.rotations, 0, 50, 0),
      seen: Array.isArray(tel && tel.seen) ? tel.seen.filter(safeTelemetryKey).slice(-60) : [],
    };
  }
  function resolveLessonRuntime(lesson) {
    if (!lesson || typeof lesson !== 'object') return null;
    if (lesson.runtime === true) return lesson;
    const progress = lessonProgress(lesson.id);
    const itemsByPool = lessonPoolItems(lesson);
    const usedConcepts = new Set();
    const attempt = clampInt(progress.attempt, 0, 10000, 0);
    const resolvedSteps = [];
    const rawSteps = Array.isArray(lesson.steps) ? lesson.steps : [];
    for (let index = 0; index < rawSteps.length; index += 1) {
      const step = rawSteps[index];
      if (!step || typeof step !== 'object') continue;
      const rotationState = stepRotations(progress, index);
      const ctx = { attempt, rotations: rotationState.rotations, seen: rotationState.seen, usedConcepts, stepIndex: index };
      if (step.type === 'hook' || step.type === 'check') {
        const poolName = step.pool;
        if (poolName && itemsByPool[poolName]) {
          let pattern;
          if (poolName === 'check2') pattern = adaptiveCheck2Pattern(progress, index);
          else pattern = (POOL_TIERS[poolName] || [2, 2, 2]).slice();
          const slots = POOL_SLOTS[poolName] || pattern.length;
          const questions = resolvePoolQuestions(lesson, poolName, index, slots, pattern, ctx, itemsByPool);
          resolvedSteps.push({ ...step, pooled: true, questions });
        } else {
          resolvedSteps.push({ ...step });
        }
      } else if (step.type === 'manipulate') {
        const poolName = step.pool;
        if (poolName && itemsByPool[poolName]) {
          const pattern = (POOL_TIERS[poolName] || [1, 2]).slice();
          const slots = POOL_SLOTS[poolName] || pattern.length;
          const questions = resolvePoolQuestions(lesson, poolName, index, slots, pattern, ctx, itemsByPool);
          resolvedSteps.push({ ...step, pooled: true, questions });
        } else {
          resolvedSteps.push({ ...step, pooled: true, questions: [] });
        }
      } else if (step.type === 'apply') {
        const picked = resolveSinglePoolItem(lesson, step.pool || 'apply', index, ctx);
        if (picked) {
          const item = picked.item;
          resolvedSteps.push({
            ...step, pooled: true, poolKey: picked.poolKey,
            prompt: String(item.prompt || ''),
            promptHtml: String(item.promptHtml || ''),
            marks: clampInt(Number(item.marks) || 1, 1, 20),
            scheme: Array.isArray(item.scheme) ? item.scheme.slice() : [],
            model: String(item.model || ''),
            keyPoints: Array.isArray(item.keyPoints) ? item.keyPoints.slice() : [],
            ref: String(item.ref || ''),
            traps: Array.isArray(item.traps) ? item.traps.slice() : [],
            howToThink: Array.isArray(item.howToThink) ? item.howToThink.slice() : [],
            spec: Array.isArray(item.spec) ? item.spec.slice() : (lesson.spec || []).slice(),
            kind: String(item.kind || ''),
          });
        } else {
          resolvedSteps.push({ ...step });
        }
      } else if (step.type === 'teach') {
        const picked = resolveSinglePoolItem(lesson, step.pool || 'teach', index, ctx);
        if (picked) {
          const item = picked.item;
          resolvedSteps.push({
            ...step, pooled: true, poolKey: picked.poolKey,
            prompt: String(item.prompt || ''),
            rubric: Array.isArray(item.rubric) ? item.rubric.slice() : [],
            keywords: Array.isArray(item.keywords) ? item.keywords.slice() : [],
          });
        } else {
          resolvedSteps.push({ ...step });
        }
      } else if (step.type === 'recap') {
        const picked = resolveSinglePoolItem(lesson, step.pool || 'recap', index, ctx);
        if (picked) {
          const item = picked.item;
          resolvedSteps.push({
            ...step, pooled: true, poolKey: picked.poolKey,
            points: Array.isArray(item.points) ? item.points.slice() : [],
          });
        } else {
          resolvedSteps.push({ ...step });
        }
      } else if (step.type === 'walkthrough') {
        resolvedSteps.push({
          ...step,
          howToThink: Array.isArray(step.howToThink) ? step.howToThink.slice() : [],
          traps: Array.isArray(step.traps) ? step.traps.slice() : [],
          scheme: Array.isArray(step.scheme) ? step.scheme.slice() : [],
        });
      } else {
        resolvedSteps.push({ ...step });
      }
    }
    return { ...lesson, steps: resolvedSteps, runtime: true };
  }
  function lessonProgress(id) {
    const row = state.lessons && state.lessons.progress ? state.lessons.progress[id] : null;
    return cleanLessonRow(row);
  }
  function lessonRow(id) {
    if (!state.lessons.progress[id] || typeof state.lessons.progress[id] !== 'object') {
      state.lessons.progress[id] = cleanLessonRow({ startedAt: Date.now() });
    }
    const row = state.lessons.progress[id];
    row.steps = row.steps && typeof row.steps === 'object' ? row.steps : {};
    return row;
  }
  function ensureLessonProgress(id) {
    return lessonRow(id);
  }
  function ensureStepTelemetry(id, index) {
    const row = lessonRow(id);
    const key = String(index);
    if (!row.steps[key] || typeof row.steps[key] !== 'object') {
      row.steps[key] = cleanStepTelemetry({});
    }
    return row.steps[key];
  }
  function lessonPercent(lesson) {
    const progress = lessonProgress(lesson.id);
    if (progress.done) return 100;
    return Math.round(clamp(progress.step / Math.max(1, lesson.steps.length), 0, 1) * 100);
  }
  function lessonStepIndex(lesson) {
    const progress = lessonProgress(lesson.id);
    if (progress.done) return lesson.steps.length - 1;
    return clamp(progress.step, 0, Math.max(0, lesson.steps.length - 1));
  }
  function currentLesson() {
    const route = parseRoute();
    if (route.view !== 'lesson') return null;
    const raw = lessonById(route.param);
    return raw ? resolveLessonRuntime(raw) : null;
  }
  function currentLessonStep() {
    const lesson = currentLesson();
    if (!lesson || !lesson.steps.length) return null;
    return lesson.steps[lessonStepIndex(lesson)] || null;
  }
  function resetLessonTransient(stepKey, lessonId = '', index = 0) {
    ui.lesson = {
      stepKey, lessonId, index,
      choice: null, acked: false, answers: {}, hints: {}, blanks: {},
      blankResult: null, blankRevealed: false, applyText: '', applyRevealed: false,
      teachText: '', rubric: {}, walkthroughText: '', walkthroughRevealed: false,
      hintOpen: false, analysisBusy: false, widgetMoved: false,
      enteredAt: Date.now(), review: null,
    };
  }
  function servedStepKeys(step) {
    if (!step) return [];
    if (Array.isArray(step.questions) && step.questions.length) return step.questions.map(q => q.key).filter(Boolean);
    if (step.poolKey && ['apply', 'teach', 'recap'].includes(step.type)) return [step.poolKey];
    return [];
  }
  function stepRotatable(step) {
    if (!step) return false;
    if (Array.isArray(step.questions) && step.questions.length) return true;
    return Boolean(step.poolKey && ['apply', 'teach', 'recap'].includes(step.type));
  }
  function pooledReady(step) {
    const questions = Array.isArray(step && step.questions) ? step.questions : [];
    return questions.length > 0 && questions.every(question => ui.lesson.answers[question.key] === question.correct);
  }
  function mcqTelRow(tel, question) {
    if (!tel.mcq || typeof tel.mcq !== 'object') tel.mcq = {};
    let row = tel.mcq[question.key];
    if (!row || typeof row !== 'object') {
      row = { attempts: 0, wrong: [], hints: 0, resolved: false, firstTry: false, variant: 0, tier: 2, concept: '', reteach: false };
      tel.mcq[question.key] = row;
    }
    row.wrong = Array.isArray(row.wrong) ? row.wrong : [];
    row.variant = clampInt(question.variant, 0, 100, 0);
    row.tier = clampInt(question.tier, 1, 3, 2);
    row.concept = String(question.concept || '').slice(0, 160);
    row.reteach = row.reteach === true;
    return row;
  }
  function widgetInputKey(el, host) {
    if (el.name) return el.name;
    const inputs = Array.from((host || el.closest('[data-widget]') || document).querySelectorAll('[data-widget-input]'));
    const index = inputs.indexOf(el);
    return `idx-${index < 0 ? 0 : index}`;
  }
  function markWidgetMoved() {
    if (!ui.lesson.widgetMoved) ui.lesson.widgetMoved = true;
    syncLessonGate();
  }
  function lessonGateMessage(step) {
    if (!step) return '';
    if (step.type === 'manipulate') {
      const questions = Array.isArray(step.questions) ? step.questions : [];
      const checksDone = !questions.length || pooledReady(step);
      if (!ui.lesson.widgetMoved && !checksDone) return 'Move the widget and answer every check to unlock Next.';
      if (!ui.lesson.widgetMoved) return 'Answer every check, then move the widget once to unlock Next.';
      if (!checksDone) return 'Widget moved. Answer every check to unlock Next.';
      return 'Step complete. Next is unlocked.';
    }
    if (step.type === 'walkthrough') {
      if (String(ui.lesson.walkthroughText || '').trim().length < 8) return 'Write at least 8 characters of planning, then reveal the worked solution.';
      if (!ui.lesson.walkthroughRevealed) return 'Reveal the worked solution to unlock Next.';
      return 'Step complete. Next is unlocked.';
    }
    if (step.type === 'apply') {
      if (String(ui.lesson.applyText || '').trim().length < 8) return 'Write at least a few words, then compare with the mark scheme.';
      if (!ui.lesson.applyRevealed) return 'Compare your answer with the mark scheme to unlock Next.';
      return 'Step complete. Next is unlocked.';
    }
    return lessonStepReady(step) ? 'Step complete. Next is unlocked.' : 'Complete the task to unlock Next.';
  }
  function syncLessonGate() {
    const step = currentLessonStep();
    if (!step) return;
    const ready = lessonStepReady(step);
    const next = $('#lesson-next');
    if (next) next.disabled = !ready;
    const message = lessonGateMessage(step);
    const gate = $('.lesson-gate');
    if (gate) gate.textContent = message;
    const widgetGate = $('#lesson-widget-gate');
    if (widgetGate) {
      widgetGate.textContent = message;
      widgetGate.classList.toggle('moved', Boolean(ui.lesson.widgetMoved));
    }
  }
  function lessonTermPresent(normalizedText, term) {
    const needle = normalizeLessonAnswer(term);
    if (!needle) return false;
    if (/^[a-z]{4,}$/.test(needle)) return normalizedText.includes(needle);
    try {
      return new RegExp(`(?:^|[^a-z0-9])${escapeRegExp(needle)}(?![a-z0-9])`, 'i').test(normalizedText);
    } catch (err) {
      return normalizedText.includes(needle);
    }
  }
  function keyPointState(keyPoint, text) {
    const normalized = normalizeLessonAnswer(text);
    if (!normalized) return { hit: false, matched: [] };
    const terms = keyPoint && Array.isArray(keyPoint.terms) ? keyPoint.terms : [];
    const matched = terms.filter(term => lessonTermPresent(normalized, term));
    return { hit: matched.length > 0, matched };
  }
  function keyPointPanelHtml(keyPoints, text) {
    const list = Array.isArray(keyPoints) ? keyPoints : [];
    if (!list.length) return '';
    return `<p class="tiny muted kp-title">Live key-point check <span class="kp-disclaimer">(rough guide only — the printed scheme marks the meaning)</span></p>
      <ul class="kp-list">${list.map(keyPoint => {
        const state = keyPointState(keyPoint, text);
        return `<li class="kp-item ${state.hit ? 'hit' : 'miss'}"><span class="kp-dot" aria-hidden="true">${state.hit ? '✓' : '○'}</span><span>${esc(keyPoint && keyPoint.point ? keyPoint.point : '')}</span>${state.matched.length ? `<em class="kp-terms">${esc(state.matched.slice(0, 3).join(', '))}</em>` : ''}</li>`;
      }).join('')}</ul>`;
  }
  function keyPointHitCount(keyPoints, text) {
    const list = Array.isArray(keyPoints) ? keyPoints : [];
    return list.filter(keyPoint => keyPointState(keyPoint, text).hit).length;
  }
  function lessonModelHtml(model) {
    const raw = String(model == null ? '' : model).replace(/\r\n?/g, '\n').trim();
    if (!raw) return '';
    const inline = value => esc(value)
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\[(\d{1,2})\]/g, '<span class="scheme-mark">[$1]</span>');
    let lines = raw.split('\n').map(line => line.trim()).filter(Boolean);
    if (lines.length === 1 && /^[-•]\s+/.test(lines[0])) {
      lines = lines[0].split(/\s+[-•]\s+/).map(line => line.trim()).filter(Boolean);
    }
    if (lines.length > 1 && lines.every(line => /^[-•]\s+/.test(line))) {
      return `<ul class="model-list">${lines.map(line => `<li>${inline(line.replace(/^[-•]\s+/, ''))}</li>`).join('')}</ul>`;
    }
    return `<p>${inline(raw).replace(/\n+/g, '<br>')}</p>`;
  }
  function persistLessonDraft(text, kind) {
    const lesson = currentLesson();
    if (!lesson) return;
    const index = lessonStepIndex(lesson);
    const tel = ensureStepTelemetry(lesson.id, index);
    const step = lesson.steps[index];
    tel.kind = kind || (step && step.type) || tel.kind;
    tel.text = String(text == null ? '' : text).slice(0, 4000);
    saveSoon();
  }
  function restoreWidgetState(root) {
    if (!root) return;
    suppressWidgetInteract = true;
    try {
      const inputs = Array.from(root.querySelectorAll('[data-widget-input]'));
      inputs.forEach((el, index) => {
        const key = el.name || `idx-${index}`;
        if (!Object.prototype.hasOwnProperty.call(widgetMemory.values, key)) return;
        const saved = widgetMemory.values[key];
        if (el.type === 'checkbox') {
          const next = saved === true || saved === 'true' || saved === 'on';
          if (el.checked !== next) {
            el.checked = next;
            el.dispatchEvent(new Event('change', { bubbles: true }));
          }
        } else {
          const next = String(saved);
          if (String(el.value) !== next) {
            el.value = next;
            el.dispatchEvent(new Event('input', { bubbles: true }));
            el.dispatchEvent(new Event('change', { bubbles: true }));
          }
        }
      });
      if (widgetMemory.graphTab) {
        const tab = root.querySelector(`[data-graph-tab="${widgetMemory.graphTab}"]`);
        if (tab && !tab.classList.contains('active')) tab.click();
      }
    } finally {
      suppressWidgetInteract = false;
    }
  }
  function commitLessonTime() {
    if (!ui.lesson.lessonId || !ui.lesson.enteredAt) return;
    const elapsed = Math.max(0, Math.min(3600, Math.round((Date.now() - ui.lesson.enteredAt) / 1000)));
    if (elapsed < 1) return;
    const row = lessonRow(ui.lesson.lessonId);
    const tel = ensureStepTelemetry(ui.lesson.lessonId, ui.lesson.index);
    tel.sec = clampInt((tel.sec || 0) + elapsed, 0, 36000);
    row.totalSec = clampInt((row.totalSec || 0) + elapsed, 0, MAX_LESSON_SECONDS);
    row.updatedAt = Date.now();
    ui.lesson.enteredAt = Date.now();
    saveSoon();
  }
  function lessonSummary(id) {
    const progress = lessonProgress(id);
    let checks = 0, attempts = 0, wrongSteps = 0, firstTry = 0, hints = 0, reteach = 0;
    for (const tel of Object.values(progress.steps)) {
      if (tel.kind === 'check' && tel.attempts > 0) {
        checks += 1;
        attempts += tel.attempts;
        if (tel.wrong.length) wrongSteps += 1;
        if (tel.firstTry) firstTry += 1;
        hints += tel.hints;
        if (tel.reteach) reteach += 1;
      }
      for (const row of Object.values(tel.mcq || {})) {
        if (row.attempts > 0) {
          checks += 1;
          attempts += row.attempts;
          if (row.wrong.length) wrongSteps += 1;
          if (row.firstTry) firstTry += 1;
          hints += row.hints;
          if (row.reteach) reteach += 1;
        }
      }
    }
    return {
      progress, checks, attempts, wrongSteps, firstTry, hints, reteach,
      firstTryPct: checks ? Math.round((firstTry / checks) * 100) : 0,
      minutes: Math.max(0, Math.round(progress.totalSec / 60)),
    };
  }
  function reviewDueAt(id) {
    const progress = lessonProgress(id);
    return progress.done && progress.nextReviewAt ? progress.nextReviewAt : 0;
  }
  function reviewStatus(id) {
    const progress = lessonProgress(id);
    if (!progress.done) return { state: 'not-ready', days: null };
    if (!progress.nextReviewAt) return { state: 'unscheduled', days: null };
    const days = Math.ceil((progress.nextReviewAt - Date.now()) / DAY_MS);
    if (days <= 0) return { state: 'due', days: 0 };
    if (days === 1) return { state: 'soon', days: 1 };
    return { state: 'scheduled', days };
  }
  function scheduleLessonReview(id, passed) {
    const row = lessonRow(id);
    const stage = clampInt(row.reviewStage, 0, REVIEW_INTERVALS.length);
    if (passed) {
      const interval = REVIEW_INTERVALS[Math.min(stage, REVIEW_INTERVALS.length - 1)];
      row.reviewStage = Math.min(stage + 1, REVIEW_INTERVALS.length);
      row.nextReviewAt = Date.now() + interval * DAY_MS;
      if (row.reviewStage >= REVIEW_INTERVALS.length) row.masteredAt = Date.now();
    } else {
      row.reviewStage = Math.max(0, stage - 1);
      row.nextReviewAt = Date.now() + DAY_MS;
    }
    row.reviews = Array.isArray(row.reviews) ? row.reviews : [];
    row.reviews.push({ at: Date.now(), ok: passed === true, stage: row.reviewStage });
    row.reviews = row.reviews.slice(-20);
    row.updatedAt = Date.now();
  }
  function normalizeProse(value) {
    return String(value || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function localLessonAnalysis(lesson, step, text) {
    const prose = normalizeProse(text);
    const words = prose ? prose.split(' ').length : 0;
    const keywords = (step.keywords || [])
      .map(term => ({ term, norm: normalizeProse(term) }))
      .filter(item => item.norm);
    const hit = keywords.filter(item => prose.includes(item.norm));
    const missed = keywords.filter(item => !prose.includes(item.norm));
    const strengths = hit.slice(0, 4).map(item => `You used “${item.term}”.`);
    const gaps = missed.slice(0, 4).map(item => `Does not mention ${item.term}.`);
    const ratio = keywords.length ? hit.length / keywords.length : (words >= 25 ? 1 : 0);
    let summary = 'The explanation is missing the core mechanism. Rebuild it from the key terms.';
    let confidence = 'low';
    if (words < 15) {
      summary = 'Too short to show the causal chain. Write the mechanism, not just the conclusion.';
    } else if (ratio >= 0.8) {
      summary = 'Covers most of the key ideas. Now tighten the cause-and-effect wording.';
      confidence = 'medium';
    } else if (ratio >= 0.5) {
      summary = 'The right area, but part of the mechanism is missing.';
      confidence = 'medium';
    }
    return {
      summary,
      strengths,
      gaps,
      misconception: null,
      nextAction: missed.length
        ? `Replay the lesson and add ${missed.slice(0, 2).map(item => item.term).join(' and ')} to your explanation.`
        : 'Answer the lesson check again from memory, then explain it without the notes.',
      confidence,
      source: 'local',
      model: '',
      at: Date.now(),
      fallbackReason: '',
    };
  }
  function normalizeLessonAnswer(value) {
    return String(value == null ? '' : value).trim().toLowerCase()
      .replace(/[−–—]/g, '-').replace(/\s+/g, ' ');
  }
  function answerMatches(given, expected) {
    const g = normalizeLessonAnswer(given);
    const e = normalizeLessonAnswer(expected);
    if (!g) return false;
    if (g === e) return true;
    const gNum = Number(g.replace(/[^0-9.-]/g, ''));
    const eNum = Number(e.replace(/[^0-9.-]/g, ''));
    if (g.replace(/[^0-9.-]/g, '') !== '' && e.replace(/[^0-9.-]/g, '') !== ''
      && Number.isFinite(gNum) && Number.isFinite(eNum) && Math.abs(gNum - eNum) < 1e-9) return true;
    if (e.length >= 3 && (g.includes(e) || e.includes(g))) return true;
    return false;
  }
  async function runLessonAnalysis(lesson, step, text, mode = 'ai', stepIndex = null) {
    if (ui.lesson.analysisBusy) return;
    const index = Number.isFinite(stepIndex) ? stepIndex : lessonStepIndex(lesson);
    const tel = ensureStepTelemetry(lesson.id, index);
    tel.text = text.slice(0, 4000);
    ui.lesson.analysisBusy = true;
    renderRoute({ silent: true });
    let analysis = null;
    let fallbackReason = '';
    const wantsAI = mode === 'ai' && aiConfigured() && state.settings.aiFeedback;
    if (wantsAI) {
      try {
        const response = await fetch('/api/lesson-analysis', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            subject: lesson.subject,
            lessonTitle: lesson.title,
            unit: lesson.unit || '',
            spec: (lesson.spec || []).join(', '),
            prompt: step.prompt || '',
            answer: text,
            rubric: step.rubric || [],
            keyPoints: step.rubric || [],
            keywords: step.keywords || [],
          }),
        });
        const payload = await response.json().catch(() => ({}));
        if (response.ok && payload.ok && payload.analysis) {
          analysis = cleanAnalysis({ ...payload.analysis, source: 'ai', model: payload.model || '', at: Date.now() });
        } else {
          fallbackReason = payload && payload.error && payload.error.message
            ? payload.error.message
            : `HTTP ${response.status}`;
        }
      } catch (error) {
        fallbackReason = error && error.message ? error.message : 'The AI bridge did not answer.';
      }
    } else if (mode === 'ai') {
      fallbackReason = 'AI is off, so this is the local diagnosis.';
    }
    if (!analysis) {
      analysis = cleanAnalysis({ ...localLessonAnalysis(lesson, step, text), fallbackReason });
    }
    const row = lessonRow(lesson.id);
    row.analysis = analysis;
    const freshTel = ensureStepTelemetry(lesson.id, index);
    freshTel.text = text.slice(0, 4000);
    freshTel.analysis = analysis;
    ui.lesson.analysisBusy = false;
    saveState();
    if (activeView === 'lesson') renderRoute({ silent: true });
    toast(analysis.source === 'ai' ? 'AI diagnosis ready.' : 'Local diagnosis ready.', analysis.source === 'ai' ? 'success' : 'info');
  }
  function reviewQuestions(lesson) {
    const runtime = lesson && lesson.runtime === true ? lesson : resolveLessonRuntime(lesson);
    if (!runtime) return [];
    const pool = [];
    const seen = new Set();
    const add = (question, kind) => {
      if (!question || typeof question !== 'object') return;
      const options = Array.isArray(question.options) ? question.options.map(opt => String(opt == null ? '' : opt)) : [];
      const correct = Number(question.correct);
      const prompt = String(question.prompt || '');
      if (!prompt || options.length < 2 || !Number.isInteger(correct) || correct < 0 || correct >= options.length) return;
      const key = typeof question.key === 'string' && question.key ? question.key : `${kind}:${pool.length}`;
      if (seen.has(key)) return;
      seen.add(key);
      pool.push({
        key,
        prompt,
        options,
        correct,
        feedback: String(question.feedback || ''),
        hint: String(question.hint || ''),
        reteach: Array.isArray(question.reteach) ? question.reteach.slice() : [],
        concept: String(question.concept || ''),
        kind,
      });
    };
    for (const step of runtime.steps || []) {
      if (Array.isArray(step.questions) && step.questions.length) {
        for (const question of step.questions) add(question, step.type);
      } else if ((step.type === 'hook' || step.type === 'check') && Array.isArray(step.options)) {
        add(step, step.type);
      }
    }
    if (pool.length <= 3) return pool;
    const picks = [pool[0], pool[Math.floor(pool.length / 2)], pool[pool.length - 1]];
    return picks.filter((item, index) => picks.indexOf(item) === index);
  }
  function lessonEvidence(subjectId) {
    const lessons = lessonData()[subjectId] || [];
    const due = [];
    const gaps = [];
    const stuck = [];
    for (const lesson of lessons) {
      const progress = lessonProgress(lesson.id);
      const summary = lessonSummary(lesson.id);
      if (progress.done && progress.nextReviewAt && progress.nextReviewAt <= Date.now()) {
        due.push({ lesson, progress, overdueDays: Math.max(0, Math.floor((Date.now() - progress.nextReviewAt) / DAY_MS)) });
      }
      if (progress.analysis && progress.analysis.gaps.length) {
        gaps.push({ lesson, progress, analysis: progress.analysis });
      }
      if (!progress.done && summary.wrongSteps > 0) {
        stuck.push({ lesson, progress, summary });
      }
    }
    due.sort((a, b) => a.progress.nextReviewAt - b.progress.nextReviewAt);
    stuck.sort((a, b) => b.summary.wrongSteps - a.summary.wrongSteps || b.summary.hints - a.summary.hints);
    return { lessons, due, gaps, stuck };
  }
  function topicScores(subjectId) {
    const rows = new Map();
    for (const attempt of state.attempts) {
      if (!Number.isFinite(attempt.awarded)) continue;
      const question = questionByKey(attempt.key);
      if (!question || question.subject !== subjectId) continue;
      const row = rows.get(question.topic) || { awarded: 0, marks: 0 };
      row.awarded += attempt.awarded;
      row.marks += question.marks;
      rows.set(question.topic, row);
    }
    return [...rows.entries()]
      .map(([topic, row]) => ({ topic, awarded: row.awarded, marks: row.marks, ratio: row.marks ? row.awarded / row.marks : 0 }))
      .filter(row => row.marks >= 3)
      .sort((a, b) => a.ratio - b.ratio);
  }
  function recommendedLesson(subjectId = ui.subject) {
    const { lessons, due, gaps, stuck } = lessonEvidence(subjectId);
    if (due.length) {
      const { lesson, overdueDays } = due[0];
      return {
        lesson,
        reason: overdueDays > 0
          ? `Retrieval is ${overdueDays} day${overdueDays === 1 ? '' : 's'} overdue.`
          : 'Retrieval is due today.',
        evidence: [{ kind: 'review', label: 'Spaced retrieval due' }],
      };
    }
    if (stuck.length) {
      const { lesson, summary } = stuck[0];
      return {
        lesson,
        reason: `${summary.wrongSteps} check${summary.wrongSteps === 1 ? '' : 's'} went wrong and the lesson is unfinished.`,
        evidence: [{ kind: 'check', label: `${summary.wrongSteps} unresolved check${summary.wrongSteps === 1 ? '' : 's'}` }],
      };
    }
    const gap = gaps.find(item => !item.progress.done) || gaps[0];
    if (gap) {
      return {
        lesson: gap.lesson,
        reason: `Your teach-back left a gap: ${gap.analysis.gaps[0]}`,
        evidence: [{ kind: 'analysis', label: `${gap.analysis.source === 'ai' ? 'AI' : 'Local'} diagnosis found a gap` }],
      };
    }
    for (const row of topicScores(subjectId)) {
      const match = lessons.find(lesson => (lesson.practiceTopic || lesson.topic) === row.topic && !lessonProgress(lesson.id).done);
      if (match) {
        return {
          lesson: match,
          reason: `${row.topic} is at ${Math.round(row.ratio * 100)}% in marked questions.`,
          evidence: [{ kind: 'marks', label: `${row.topic} ${Math.round(row.ratio * 100)}%` }],
        };
      }
    }
    const first = lessons.find(lesson => !lessonProgress(lesson.id).done);
    return first ? {
      lesson: first,
      reason: 'Next in the guide sequence, because there is no stronger evidence yet.',
      evidence: [{ kind: 'sequence', label: 'No higher-priority evidence' }],
    } : null;
  }

  function lessonCard(lesson) {
    const progress = lessonProgress(lesson.id);
    const summary = lessonSummary(lesson.id);
    const pct = lessonPercent(lesson);
    const review = reviewStatus(lesson.id);
    const status = progress.done
      ? (review.state === 'due' ? 'Retrieval due' : `Completed${progress.reviewStage ? ` · review stage ${progress.reviewStage}` : ''}`)
      : progress.step > 0 ? `Step ${Math.min(progress.step + 1, lesson.steps.length)} of ${lesson.steps.length}` : `${lesson.steps.length} steps · ${lesson.minutes} min`;
    const flag = review.state === 'due'
      ? '<span class="chip rust">Review due</span>'
      : progress.analysis && progress.analysis.gaps.length
        ? '<span class="chip gold">Gap found</span>'
        : !progress.done && summary.wrongSteps
          ? '<span class="chip gold">Needs a retry</span>'
          : '';
    return `<a class="card card-pad card-hover lesson-card" href="#lesson/${attr(lesson.id)}">
      <div class="lesson-card-top">
        <span class="chip ${lesson.subject === 'physics' ? 'teal' : 'gold'}">${lesson.subject === 'physics' ? 'Physics 4PH1' : 'Biology 4BI1'}</span>
        <span class="chip">${esc((lesson.spec || []).join(' · '))}</span>
        ${flag}
      </div>
      <h3>${esc(lesson.title)}</h3>
      <p class="small muted">${esc(lesson.subtitle)}</p>
      <p class="tiny muted lesson-topic">${esc(lesson.topic)}</p>
      <div class="lesson-bar" aria-hidden="true"><span style="width:${pct}%"></span></div>
      <div class="lesson-card-foot">
        <span class="tiny">${status}</span>
        <span class="text-link">${progress.done ? 'Review' : progress.step > 0 ? 'Continue' : 'Start'} ${icon('arrow')}</span>
      </div>
    </a>`;
  }

  function viewLearn() {
    const lessons = lessonData()[ui.subject] || [];
    const done = lessons.filter(lesson => lessonProgress(lesson.id).done).length;
    const overall = lessons.length
      ? Math.round(lessons.reduce((total, lesson) => total + lessonPercent(lesson), 0) / lessons.length)
      : 0;
    const recommended = recommendedLesson();
    const evidence = lessonEvidence();
    const summaries = lessons.map(lesson => lessonSummary(lesson.id));
    const checks = summaries.reduce((total, row) => total + row.checks, 0);
    const firstTry = summaries.reduce((total, row) => total + row.firstTry, 0);
    const hints = summaries.reduce((total, row) => total + row.hints, 0);
    const gapCount = lessons.filter(lesson => {
      const analysis = lessonProgress(lesson.id).analysis;
      return analysis && analysis.gaps.length;
    }).length;
    const misconceptionCount = lessons.filter(lesson => {
      const analysis = lessonProgress(lesson.id).analysis;
      return analysis && analysis.misconception;
    }).length;
    const firstTryPct = checks ? Math.round((firstTry / checks) * 100) : 0;
    app.innerHTML = `<div class="view">
      ${viewHead(
        `${subjectData().code} · interactive lessons`,
        'Learn the move first',
        'Predict, read, manipulate, check, then answer an exam-style part. Wrong answers get a targeted reteach and a hint ladder; teach-back gets a diagnosis; every completed lesson comes back on a retrieval schedule.',
      )}
      ${LESSON_LOAD_ERROR ? `<p class="notice notice-error lesson-load-error">${icon('flag')} The built-in lesson catalogue did not load (${esc(LESSON_LOAD_ERROR)}). Reload after checking <code>data/lessons.json</code> and the server; saved generated lessons are still available.</p>` : ''}
      <div class="lesson-overview">
        <div class="card card-pad lesson-overview-main">
          <div class="row" style="justify-content:space-between;">
            <div>
              <p class="kicker">Course progress</p>
              <h3>${done} of ${lessons.length} lessons complete</h3>
            </div>
            <strong class="lesson-overview-pct">${overall}%</strong>
          </div>
          <div class="lesson-bar large" aria-hidden="true"><span style="width:${overall}%"></span></div>
          <div class="lesson-profile">
            <div><strong>${firstTryPct}%</strong><span>First-try checks</span></div>
            <div><strong>${hints}</strong><span>Hints used</span></div>
            <div><strong>${gapCount}</strong><span>Lessons with a gap</span></div>
            <div><strong>${misconceptionCount}</strong><span>Misconceptions found</span></div>
          </div>
        </div>
        ${recommended ? `<div class="card card-pad card-teal lesson-recommend">
          <p class="kicker">Recommended next</p>
          <h3>${esc(recommended.lesson.title)}</h3>
          <p class="small muted">${esc(recommended.reason)}</p>
          <div class="evidence-row">
            ${(recommended.evidence || []).map(item => `<span class="evidence-chip" data-kind="${attr(item.kind)}">${esc(item.label)}</span>`).join('')}
          </div>
          <a class="btn btn-secondary btn-small" href="#lesson/${attr(recommended.lesson.id)}">Open lesson ${icon('arrow')}</a>
        </div>` : `<div class="card card-pad lesson-recommend">
          <p class="kicker">All done</p>
          <h3>Every lesson is complete</h3>
          <p class="small muted">Replay any lesson for a refresher, or move to interleaved practice.</p>
          <a class="btn btn-outline btn-small" href="#practice">Open practice ${icon('arrow')}</a>
        </div>`}
      </div>
      ${evidence.due.length ? `<section class="lesson-due card card-pad">
        <div class="lesson-due-head">
          <div>
            <p class="kicker">Spaced retrieval</p>
            <h3>${evidence.due.length} lesson${evidence.due.length === 1 ? '' : 's'} due now</h3>
          </div>
          <span class="tiny muted">A passed retrieval moves the next review further away.</span>
        </div>
        <div class="lesson-due-list">
          ${evidence.due.map(({ lesson, overdueDays }) => `<a class="lesson-due-item" href="#lesson/${attr(lesson.id)}">
            <span>${esc(lesson.title)}</span>
            <span class="tiny muted">${overdueDays > 0 ? `${overdueDays} day${overdueDays === 1 ? '' : 's'} overdue` : 'Due today'} ${icon('arrow')}</span>
          </a>`).join('')}
        </div>
      </section>` : ''}
      ${lessonUnitSections(lessons)}
      <section class="section-gap card card-pad lesson-how">
        <p class="kicker">How a lesson works</p>
        <div class="lesson-how-grid">
          <div><span class="step-num">1</span><h3>Commit to an answer</h3><p class="small muted">A prediction before the explanation makes the correct idea stick.</p></div>
          <div><span class="step-num">2</span><h3>Change one thing</h3><p class="small muted">Widgets show the relationship moving, not just a static diagram.</p></div>
          <div><span class="step-num">3</span><h3>Get the exact reteach</h3><p class="small muted">Each wrong option maps to its own slip, with a hint ladder and a retry.</p></div>
          <div><span class="step-num">4</span><h3>Explain, diagnose, retrieve</h3><p class="small muted">Teach-back gets a diagnosis; the lesson returns on a spaced schedule.</p></div>
        </div>
      </section>
    </div>`;
  }

  function lessonQuestionCard(question, index, step, lesson) {
    const answer = ui.lesson.answers[question.key];
    const answered = answer !== undefined && answer !== null;
    const chosen = answered ? Number(answer) : null;
    const correct = answered && chosen === question.correct;
    const wrong = answered && !correct;
    const progress = lessonProgress(lesson.id);
    const tel = progress.steps[String(index)] || null;
    const row = tel && tel.mcq ? tel.mcq[question.key] || null : null;
    const hintOpen = Boolean(ui.lesson.hints[question.key]) || Boolean(wrong && row && row.attempts >= 2);
    const firstTry = Boolean(correct && row && row.firstTry);
    const reteach = wrong && Number.isInteger(chosen) && Array.isArray(question.reteach)
      ? question.reteach[chosen] || ''
      : '';
    const hintButton = question.hint
      ? `<button class="text-link" type="button" data-action="lesson-hint" data-qkey="${attr(question.key)}">${hintOpen ? 'Hint shown' : 'Give me a hint'}</button>`
      : '';
    return `<div class="lesson-check pooled" data-qkey="${attr(question.key)}">
      <div class="check-head">
        <p class="check-prompt"><span class="check-number">${index + 1}</span>${esc(question.prompt)}</p>
        <span class="tiny muted check-meta">${esc(question.skill || 'check')}${question.tier ? ` · tier ${question.tier}` : ''}</span>
      </div>
      <div class="lesson-options compact">
        ${question.options.map((option, choice) => {
          let cls = '';
          if (correct && choice === question.correct) cls = ' correct';
          if (wrong && choice === chosen) cls = ' wrong';
          return `<button class="lesson-option ${cls}" type="button" data-action="lesson-mcq" data-qkey="${attr(question.key)}" data-choice="${choice}" ${answered ? 'disabled' : ''}>
            <span class="opt-key">${String.fromCharCode(65 + choice)}</span><span>${esc(option)}</span>
          </button>`;
        }).join('')}
      </div>
      ${wrong ? `<div class="lesson-reteach">
        <p class="reteach-label">${icon('book')} <strong>Not quite — here is the exact slip</strong></p>
        <p>${esc(reteach || 'That choice does not match the guide. Check the exact definition, then retry.')}</p>
        <div class="row lesson-reteach-actions">
          <button class="text-link" type="button" data-action="lesson-retry" data-qkey="${attr(question.key)}">Try again</button>
          ${hintButton}
        </div>
      </div>` : ''}
      ${!answered && question.hint && !hintOpen ? `<div class="lesson-hint-row">${hintButton}</div>` : ''}
      ${hintOpen && question.hint ? `<div class="lesson-hint">${icon('book')}<div><strong>Hint</strong><p>${esc(question.hint)}</p></div></div>` : ''}
      ${correct ? `<div class="lesson-feedback ok">${esc(question.feedback || 'Correct.')}${firstTry ? ' <span class="chip teal">First try</span>' : ''}</div>` : ''}
    </div>`;
  }

  function lessonRotateButton(step, label = 'Fresh set') {
    if (!stepRotatable(step)) return '';
    return `<button class="btn btn-ghost btn-small lesson-rotate" type="button" data-action="lesson-rotate">${icon('refresh')} ${esc(label)}</button>`;
  }

  function lessonPoolFooter(step) {
    const questions = Array.isArray(step.questions) ? step.questions : [];
    if (!questions.length) return '';
    const correct = questions.filter(question => ui.lesson.answers[question.key] === question.correct).length;
    return `<div class="lesson-pool-footer">
      <span class="tiny muted">${correct} / ${questions.length} checks correct${correct === questions.length ? ' · unlocked' : ''}</span>
      ${lessonRotateButton(step, 'Rotate questions')}
    </div>`;
  }

  function applyKindLabel(kind) {
    return ({
      bank: 'Exam-style', hard: 'Hard problem', worked: 'Worked example', trap: 'Trap check',
    })[kind] || 'Exam-style';
  }

  function lessonWalkthroughSolution(step) {
    const how = Array.isArray(step.howToThink) ? step.howToThink.filter(Boolean) : [];
    const traps = Array.isArray(step.traps) ? step.traps.filter(Boolean) : [];
    const scheme = Array.isArray(step.scheme) ? step.scheme.filter(Boolean) : [];
    return `<div class="lesson-walkthrough-solution">
      ${how.length ? `<section class="walkthrough-block"><h4>How to think</h4><ol>${how.map(item => `<li>${esc(item)}</li>`).join('')}</ol></section>` : ''}
      <section class="walkthrough-block"><h4>Mark scheme</h4><ol class="scheme-list">${scheme.map(point => `<li>${esc(point)}</li>`).join('')}</ol></section>
      ${step.model ? `<div class="model-answer"><h4>Worked answer</h4>${lessonModelHtml(step.model)}</div>` : ''}
      ${traps.length ? `<details class="apply-traps"><summary>Common traps (${traps.length})</summary><ul>${traps.map(item => `<li>${esc(item)}</li>`).join('')}</ul></details>` : ''}
    </div>`;
  }

  function lessonStepBody(step, index, lesson) {
    const questions = Array.isArray(step.questions) ? step.questions : [];
    switch (step.type) {
      case 'hook': {
        if (questions.length) {
          return `<p class="lesson-instruction">${icon('book')}<span>Predict first. Answer every check; a wrong choice shows the exact slip, then you retry.</span></p>
            <div class="lesson-checks">${questions.map((question, qi) => lessonQuestionCard(question, qi, step, lesson)).join('')}</div>
            ${lessonPoolFooter(step)}`;
        }
        const chosen = ui.lesson.choice;
        return `<p class="lesson-prompt">${esc(step.prompt)}</p>
          <div class="lesson-options">
            ${step.options.map((option, choice) => {
              let cls = '';
              if (chosen !== null) cls = choice === step.correct ? ' correct' : choice === chosen ? ' wrong' : '';
              return `<button class="lesson-option ${cls}" type="button" data-action="lesson-choice" data-choice="${choice}" ${chosen !== null ? 'disabled' : ''}>
                <span class="opt-key">${String.fromCharCode(65 + choice)}</span><span>${esc(option)}</span>
              </button>`;
            }).join('')}
          </div>
          ${chosen !== null ? `<div class="lesson-feedback ${chosen === step.correct ? 'ok' : 'no'}">${esc(step.feedback)}</div>` : ''}`;
      }
      case 'explain':
        return `<div class="lesson-prose">${step.html || ''}</div>
          ${step.note ? `<p class="lesson-note">${icon('book')}<span>${esc(step.note)}</span></p>` : ''}
          <button class="btn btn-outline btn-small" type="button" data-action="lesson-ack" ${ui.lesson.acked ? 'disabled' : ''}>
            ${ui.lesson.acked ? `${icon('check')} Read` : 'I have read this'}
          </button>`;
      case 'manipulate': {
        const widget = lessonWidgets()[step.widget];
        return `<p class="lesson-prompt">${esc(step.task || 'Change one variable and watch the relationship move.')}</p>
          ${widget ? widget.render(step) : `<p class="notice">This widget is missing. Reload the page.</p>`}
          <div class="widget-gate-row">
            <span class="tiny widget-gate-status${ui.lesson.widgetMoved ? ' moved' : ''}" id="lesson-widget-gate">${esc(lessonGateMessage(step))}</span>
            ${lessonRotateButton(step, 'Rotate questions')}
          </div>
          ${questions.length ? `<div class="lesson-checks">${questions.map((question, qi) => lessonQuestionCard(question, qi, step, lesson)).join('')}</div>` : ''}`;
      }
      case 'check': {
        if (questions.length) {
          return `<p class="lesson-instruction">${icon('book')}<span>Answer every check. A wrong choice gives the exact reteach; retry until the idea is secure.</span></p>
            <div class="lesson-checks">${questions.map((question, qi) => lessonQuestionCard(question, qi, step, lesson)).join('')}</div>
            ${lessonPoolFooter(step)}`;
        }
        const chosen = ui.lesson.choice;
        const ready = chosen === step.correct;
        const tel = lessonProgress(lesson.id).steps[String(index)] || null;
        const attemptCount = tel ? tel.attempts : 0;
        const wrongChoices = tel ? tel.wrong : [];
        const hintVisible = ui.lesson.hintOpen || (chosen !== null && !ready && attemptCount >= 2);
        const reteachText = chosen !== null && !ready && step.reteach && step.reteach[chosen]
          ? step.reteach[chosen]
          : '';
        const extraReteach = attemptCount >= 2
          ? [...new Set(wrongChoices.map(choice => step.reteach && step.reteach[choice]).filter(Boolean))]
          : [];
        return `<p class="lesson-prompt">${esc(step.prompt)}</p>
          <div class="lesson-options">
            ${step.options.map((option, choice) => {
              let cls = '';
              if (chosen !== null) cls = choice === step.correct ? ' correct' : choice === chosen ? ' wrong' : '';
              return `<button class="lesson-option ${cls}" type="button" data-action="lesson-choice" data-choice="${choice}" ${ready || (chosen !== null && choice === chosen) ? 'disabled' : ''}>
                <span class="opt-key">${String.fromCharCode(65 + choice)}</span><span>${esc(option)}</span>
              </button>`;
            }).join('')}
          </div>
          ${chosen !== null && !ready ? `<div class="lesson-reteach">
            <p class="reteach-label">${icon('book')} <strong>Not quite — here is the exact slip</strong></p>
            <p>${esc(reteachText || 'Check the relationship, then try a different option.')}</p>
            ${extraReteach.length > 1 ? `<ul class="reteach-list">${extraReteach.slice(1).map(item => `<li>${esc(item)}</li>`).join('')}</ul>` : ''}
            <div class="row" style="margin-top:10px;">
              <button class="text-link" type="button" data-action="lesson-choice-retry">Try again</button>
              ${step.hint ? `<button class="text-link" type="button" data-action="lesson-hint">${hintVisible ? 'Hint shown' : 'Give me a hint'}</button>` : ''}
            </div>
          </div>` : ''}
          ${hintVisible && step.hint ? `<div class="lesson-hint">${icon('book')}<div><strong>Hint</strong><p>${esc(step.hint)}</p></div></div>` : ''}
          ${ready ? `<div class="lesson-feedback ok">${esc(step.feedback)}${tel && tel.firstTry ? ' <span class="chip teal">First try</span>' : ''}</div>` : ''}`;
      }
      case 'walkthrough': {
        const revealed = ui.lesson.walkthroughRevealed === true;
        return `<p class="lesson-prompt">${esc(step.prompt)}</p>
          <div class="lesson-meta-row">
            <span class="chip teal">${Number(step.marks) || 1} mark${Number(step.marks) === 1 ? '' : 's'}</span>
            ${step.ref ? `<span class="chip">${esc(step.ref)}</span>` : ''}
            <span class="tiny muted">Plan before you look: equation, substitution, unit.</span>
          </div>
          <p class="tiny muted">Write the steps you would put on the answer line, then reveal the worked solution and compare.</p>
          <textarea class="textarea lesson-textarea" id="lesson-walkthrough" rows="4" placeholder="Write your plan and working…">${esc(ui.lesson.walkthroughText)}</textarea>
          <div class="row lesson-toolbar">
            <button class="btn btn-outline btn-small" type="button" data-action="lesson-walkthrough-reveal">${revealed ? 'Hide worked solution' : `${icon('book')} Reveal worked solution`}</button>
            <span class="tiny muted" id="lesson-walkthrough-count">${wordCount(ui.lesson.walkthroughText)} words</span>
          </div>
          ${revealed ? lessonWalkthroughSolution(step) : ''}`;
      }
      case 'worked':
        return `<p class="lesson-prompt">${esc(step.prompt)}</p>
          <div class="lesson-blanks">
            ${(step.blanks || []).map((blank, i) => {
              const tried = ui.lesson.blankResult === false;
              const wrong = tried && !answerMatches(ui.lesson.blanks[i], blank.answer);
              return `<label class="lesson-blank">
              <span>${esc(blank.label)}</span>
              <span class="blank-input"><input class="input${wrong ? ' input-wrong' : ''}" type="text" data-blank="${i}" value="${attr(ui.lesson.blanks[i] || '')}" autocomplete="off" spellcheck="false" ${ui.lesson.blankResult === true || ui.lesson.blankRevealed ? 'disabled' : ''}><em>${esc(blank.unit || '')}</em></span>
            </label>`;
            }).join('')}
          </div>
          <div class="row" style="margin-top:12px;">
            <button class="btn btn-outline btn-small" type="button" data-action="lesson-check-blanks" ${ui.lesson.blankResult === true || ui.lesson.blankRevealed ? 'disabled' : ''}>Check answers</button>
            <button class="btn btn-ghost btn-small" type="button" data-action="lesson-show-solution" ${ui.lesson.blankRevealed ? 'disabled' : ''}>Show solution</button>
          </div>
          ${ui.lesson.blankResult === true ? `<div class="lesson-feedback ok">Correct. ${esc(step.solution)}</div>` : ''}
          ${ui.lesson.blankResult === false ? `<div class="lesson-feedback no">Not yet. Check the unit and the arithmetic, then try again.</div>` : ''}
          ${ui.lesson.blankRevealed ? `<div class="lesson-solution"><strong>Solution:</strong> ${esc(step.solution)}</div>` : ''}`;
      case 'apply': {
        const promptHtml = step.promptHtml ? sanitizeGuideHtml(step.promptHtml) : '';
        const spec = Array.isArray(step.spec) ? step.spec : [];
        const how = Array.isArray(step.howToThink) ? step.howToThink.filter(Boolean) : [];
        const traps = Array.isArray(step.traps) ? step.traps.filter(Boolean) : [];
        return `<div class="lesson-prompt-html">${promptHtml || `<p class="lesson-prompt">${esc(step.prompt)}</p>`}</div>
          <div class="lesson-meta-row">
            <span class="chip teal">${Number(step.marks) || 1} mark${Number(step.marks) === 1 ? '' : 's'}</span>
            ${step.kind ? `<span class="chip gold">${esc(applyKindLabel(step.kind))}</span>` : ''}
            ${step.ref ? `<span class="chip">${esc(step.ref)}</span>` : ''}
            ${spec.length ? `<span class="chip">Spec ${esc(spec.join(' · '))}</span>` : ''}
          </div>
          <p class="tiny muted">Write the answer as you would in the exam, then compare it with the printed scheme.</p>
          <textarea class="textarea lesson-textarea" id="lesson-apply" rows="5" placeholder="Write your answer…">${esc(ui.lesson.applyText)}</textarea>
          ${Array.isArray(step.keyPoints) && step.keyPoints.length ? `<div class="kp-panel" id="lesson-keypoints">${keyPointPanelHtml(step.keyPoints, ui.lesson.applyText)}</div>` : ''}
          <div class="row lesson-toolbar">
            <button class="btn btn-outline btn-small" type="button" data-action="lesson-reveal">${ui.lesson.applyRevealed ? 'Hide mark scheme' : 'Compare with mark scheme'}</button>
            <span class="tiny muted" id="lesson-apply-count">${wordCount(ui.lesson.applyText)} words</span>
          </div>
          ${ui.lesson.applyRevealed ? `<div class="lesson-scheme">
            <h4>Mark scheme</h4>
            <ol class="scheme-list">${(step.scheme || []).map(point => `<li>${esc(point)}</li>`).join('')}</ol>
            ${step.model ? `<div class="model-answer"><h4>Model answer</h4>${lessonModelHtml(step.model)}</div>` : ''}
            ${how.length ? `<section class="apply-scaffold"><h5>How to think</h5><ol>${how.map(item => `<li>${esc(item)}</li>`).join('')}</ol></section>` : ''}
            ${traps.length ? `<details class="apply-traps"><summary>Common traps (${traps.length})</summary><ul>${traps.map(item => `<li>${esc(item)}</li>`).join('')}</ul></details>` : ''}
          </div>` : ''}`;
      }
      case 'recap':
        return `<div class="lesson-recap">
          <p class="kicker">Take these three things</p>
          <ul>${(step.points || []).map(point => `<li>${esc(point)}</li>`).join('')}</ul>
        </div>`;
      case 'teach': {
        const analysis = lessonProgress(lesson.id).analysis;
        const busy = ui.lesson.analysisBusy;
        const keywords = Array.isArray(step.keywords) ? step.keywords.filter(Boolean) : [];
        return `<p class="lesson-prompt">${esc(step.prompt)}</p>
          <p class="tiny muted">Write it as if your friend has not seen the lesson. At least a couple of sentences.</p>
          ${keywords.length ? `<p class="tiny muted lesson-keywords">Use these terms where they fit: ${keywords.map(term => `<span class="chip">${esc(term)}</span>`).join(' ')}</p>` : ''}
          <textarea class="textarea lesson-textarea" id="lesson-teach" rows="5" placeholder="Explain it in your own words…">${esc(ui.lesson.teachText)}</textarea>
          <div class="lesson-rubric">
            <p class="tiny">Tick what you covered:</p>
            ${(step.rubric || []).map((item, i) => `<label class="rubric-item"><input type="checkbox" data-rubric="${i}" ${ui.lesson.rubric[i] ? 'checked' : ''}> <span>${esc(item)}</span></label>`).join('')}
          </div>
          <div class="lesson-analyse-bar">
            <button class="btn btn-outline btn-small" type="button" data-action="lesson-analyse" ${busy ? 'disabled' : ''}>${busy ? 'Diagnosing…' : `${icon('check')} Check my explanation`}</button>
            <button class="btn btn-ghost btn-small" type="button" data-action="lesson-analyse" data-mode="local" ${busy ? 'disabled' : ''}>Quick local check</button>
            <span class="tiny muted">${analysis ? `Last check: ${analysis.source === 'ai' ? 'AI' : 'local'} · ${esc(analysis.confidence)} confidence` : 'Finds the exact gap, not just a score.'}</span>
          </div>
          ${analysis ? lessonAnalysisCard(analysis) : ''}`;
      }
      case 'bridge':
      case 'self-explanation':
        return `<p class="lesson-prompt">${esc(step.prompt || '')}</p>
          <div class="lesson-prose">${step.html || ''}</div>
          <button class="btn btn-outline btn-small" type="button" data-action="lesson-ack" ${ui.lesson.acked ? 'disabled' : ''}>${ui.lesson.acked ? `${icon('check')} Done` : 'I have thought about this'}</button>`;
      default:
        return `<p class="lesson-prompt">${esc(step.prompt || 'This step has no content.')}</p>`;
    }
  }

  function lessonStepReady(step) {
    if (!step) return false;
    const questions = Array.isArray(step.questions) ? step.questions : [];
    switch (step.type) {
      case 'hook': return questions.length ? pooledReady(step) : ui.lesson.choice !== null;
      case 'explain': return ui.lesson.acked === true;
      case 'manipulate': {
        const checksDone = questions.length ? pooledReady(step) : true;
        return ui.lesson.widgetMoved === true && checksDone;
      }
      case 'check': return questions.length ? pooledReady(step) : ui.lesson.choice === step.correct;
      case 'walkthrough':
        return ui.lesson.walkthroughRevealed === true
          && String(ui.lesson.walkthroughText || '').trim().length >= 8;
      case 'worked': return ui.lesson.blankResult === true || ui.lesson.blankRevealed === true;
      case 'apply': return ui.lesson.applyRevealed === true && String(ui.lesson.applyText || '').trim().length >= 8;
      case 'teach': {
        const textReady = String(ui.lesson.teachText || '').trim().length >= 20;
        const ticked = Object.values(ui.lesson.rubric || {}).filter(Boolean).length;
        const lesson = currentLesson();
        const analysed = Boolean(lesson && lessonProgress(lesson.id).analysis);
        return textReady && (ticked >= 2 || analysed);
      }
      case 'recap': return true;
      case 'bridge':
      case 'self-explanation': return ui.lesson.acked === true;
      default: return true;
    }
  }

  function lessonGuideHref(lesson) {
    if (!lesson || !lesson.guidePage) return '';
    const subject = subjectData(lesson.subject);
    const base = lesson.guidePdf || (subject && subject.guidePdf) || '';
    if (!base) return '';
    return `${base}#page=${Number(lesson.guidePage) || 1}`;
  }

  function lessonGuideLine(lesson) {
    if (lesson.generated) {
      const code = lesson.focus && lesson.focus.code ? lesson.focus.code : (lesson.spec || [])[0] || '';
      const sourceLabel = lesson.source === 'ai'
        ? `AI tutor lesson${lesson.model ? ` · ${lesson.model}` : ''}`
        : lesson.source === 'composed'
          ? (lesson.fallback ? 'Composed lesson · AI unavailable' : 'Composed from built-in lessons')
          : 'Local guide lesson';
      const sources = (lesson.sources || []).map(item => `Spec ${item.code}: ${item.title}`).join(' · ');
      const provenance = (lesson.provenance || []).slice(0, 3)
        .map(item => `${item.role === 'primary' ? 'Primary' : 'Support'}: §${item.sectionCode || item.spec?.[0] || ''} ${item.sectionTitle || item.title || ''}${item.guidePage ? ` (p. ${item.guidePage})` : ''}`)
        .join(' · ');
      const href = lessonGuideHref(lesson);
      const guideLink = href
        ? `<a class="lesson-guide-link" href="${attr(href)}" target="_blank" rel="noopener">Master guide p. ${Number(lesson.guidePage) || 1} ${icon('arrow')}</a>`
        : '';
      const chapterBits = [
        lesson.chapter ? `Ch. ${lesson.chapter}${lesson.chapterTitle ? ` · ${lesson.chapterTitle}` : ''}` : '',
        lesson.sectionCode ? `§${lesson.sectionCode}` : '',
        lesson.paperTag || '',
      ].filter(Boolean).join(' · ');
      return `<div class="lesson-guide generated ${attr(lesson.source || 'local')}">${icon('book')} <span>${esc(sourceLabel)}${code ? ` · spec ${esc(code)}` : ''}</span>${guideLink}
        <span class="tiny muted">${sources ? `Master guide: ${esc(sources)}` : 'Master guide section not found; built from the printed scheme.'}${chapterBits ? ` · ${esc(chapterBits)}` : ''}${provenance ? ` · ${esc(provenance)}` : ''}${lesson.fallbackReason ? ` · AI unavailable: ${esc(lesson.fallbackReason)}` : ''}</span>
        ${lesson.request ? `<span class="tiny muted lesson-request">Specific request: ${esc(lesson.request)}</span>` : ''}</div>`;
    }
    const href = lessonGuideHref(lesson);
    const spec = Array.isArray(lesson.spec) ? lesson.spec.join(' · ') : '';
    const chapter = lesson.chapter
      ? `Ch. ${lesson.chapter}${lesson.chapterTitle ? ` · ${lesson.chapterTitle}` : ''}`
      : '';
    const section = lesson.sectionCode
      ? `§${lesson.sectionCode}${lesson.sectionTitle ? ` · ${lesson.sectionTitle}` : ''}`
      : '';
    const bits = [spec ? `Spec ${spec}` : '', chapter, section, lesson.paperTag || ''].filter(Boolean).join(' · ');
    const label = lesson.chapterTitle || lesson.unit || lesson.topic || lesson.title || 'Master guide';
    if (!href) {
      return `<p class="lesson-guide">${icon('book')} <span>${esc(label)}</span>${bits ? `<span class="tiny muted">${esc(bits)}</span>` : ''}</p>`;
    }
    return `<p class="lesson-guide">${icon('book')} <a href="${attr(href)}" target="_blank" rel="noopener">${esc(label)} · master guide p. ${Number(lesson.guidePage) || 1}</a>${bits ? `<span class="tiny muted">${esc(bits)}</span>` : ''}</p>`;
  }

  function lessonUnitSections(lessons) {
    if (!lessons.length) return emptyState('No lessons for this subject yet', 'Switch subject in the header, or open the content library.', '');
    const order = [];
    const groups = new Map();
    for (const lesson of lessons) {
      const unit = lesson.unit || 'Lessons';
      if (!groups.has(unit)) {
        groups.set(unit, []);
        order.push(unit);
      }
      groups.get(unit).push(lesson);
    }
    return order.map(unit => {
      const items = groups.get(unit);
      return `<section class="lesson-unit">
        <div class="lesson-unit-head">
          <h3>${esc(unit)}</h3>
          <span class="tiny muted">${items.length} lesson${items.length === 1 ? '' : 's'}</span>
        </div>
        <div class="lesson-grid">${items.map(lessonCard).join('')}</div>
      </section>`;
    }).join('');
  }

  function lessonAnalysisCard(analysis) {
    if (!analysis) return '';
    const source = analysis.source === 'ai'
      ? `AI diagnosis${analysis.model ? ` · ${analysis.model}` : ''}`
      : 'Local diagnosis';
    return `<section class="lesson-diagnosis ${analysis.source}">
      <div class="diag-head">
        <span class="chip ${analysis.source === 'ai' ? 'teal' : 'gold'}">${esc(source)}</span>
        <span class="tiny muted">${esc(analysis.confidence)} confidence</span>
      </div>
      <p class="diag-summary">${esc(analysis.summary)}</p>
      ${analysis.misconception ? `<div class="diag-misconception"><strong>Misconception:</strong> ${esc(analysis.misconception)}</div>` : ''}
      <div class="diag-grid">
        <div>
          <p class="kicker">What you got right</p>
          ${analysis.strengths.length ? `<ul>${analysis.strengths.map(item => `<li>${esc(item)}</li>`).join('')}</ul>` : '<p class="small muted">Nothing detected yet — write a fuller explanation.</p>'}
        </div>
        <div>
          <p class="kicker">What is missing</p>
          ${analysis.gaps.length ? `<ul>${analysis.gaps.map(item => `<li>${esc(item)}</li>`).join('')}</ul>` : '<p class="small muted">No gaps detected in the key ideas.</p>'}
        </div>
      </div>
      ${analysis.nextAction ? `<p class="diag-next">${icon('arrow')} <span>${esc(analysis.nextAction)}</span></p>` : ''}
      ${analysis.fallbackReason ? `<p class="tiny muted diag-fallback">${esc(analysis.fallbackReason)}</p>` : ''}
    </section>`;
  }

  function slowestLessonStep(lesson) {
    const progress = lessonProgress(lesson.id);
    let best = null;
    for (const [key, tel] of Object.entries(progress.steps)) {
      const step = lesson.steps[Number(key)];
      if (!step || !tel.sec) continue;
      if (!best || tel.sec > best.sec) best = { step, sec: tel.sec };
    }
    return best;
  }

  function lessonReportHtml(lesson) {
    const summary = lessonSummary(lesson.id);
    const progress = summary.progress;
    const status = reviewStatus(lesson.id);
    const slow = slowestLessonStep(lesson);
    const next = recommendedLesson(lesson.subject);
    const reviewLabel = status.state === 'due'
      ? 'Due now'
      : status.state === 'scheduled'
        ? `In ${status.days} day${status.days === 1 ? '' : 's'}`
        : 'Not scheduled';
    return `<div class="lesson-report">
      <div class="report-grid">
        <div class="report-stat"><strong>${summary.minutes || '<1'} min</strong><span>Time on task</span></div>
        <div class="report-stat"><strong>${summary.firstTry}/${summary.checks}</strong><span>First-try checks</span></div>
        <div class="report-stat"><strong>${summary.hints}</strong><span>Hints used</span></div>
        <div class="report-stat"><strong>${summary.reteach}</strong><span>Reteach triggers</span></div>
      </div>
      <p class="report-meta tiny muted">
        ${summary.attempts} attempt${summary.attempts === 1 ? '' : 's'} ·
        ${slow ? `Slowest step: ${esc(STEP_LABELS[slow.step.type] || slow.step.type)} (${fmtDuration(slow.sec)})` : 'No step timing recorded'} ·
        Reviewed ${progress.reviews.length} time${progress.reviews.length === 1 ? '' : 's'}
      </p>
      ${progress.analysis
        ? lessonAnalysisCard(progress.analysis)
        : `<div class="lesson-report-callout">${icon('book')}<div><strong>No diagnosis yet.</strong><p class="small muted">Replay the teach-back step and run the check to see the exact gap.</p></div></div>`}
      ${progress.analysis && progress.analysis.source === 'local'
        ? `<div class="row" style="margin-top:10px;"><button class="btn btn-outline btn-small" type="button" data-action="lesson-analyse-deep">${icon('check')} Upgrade to AI diagnosis</button><span class="tiny muted">The local check is deterministic. The AI reads the causal chain.</span></div>`
        : ''}
      ${reviewQuestions(lesson).length ? `<div class="review-card">
        <div>
          <p class="kicker">Spaced retrieval</p>
          <h3>${reviewLabel}</h3>
          <p class="small muted">${progress.reviewStage ? `Stage ${progress.reviewStage} of ${REVIEW_INTERVALS.length}. ` : ''}A short retrieval check moves the next review further away. Pass it and the gap grows; miss it and it returns tomorrow.</p>
        </div>
        <button class="btn btn-outline btn-small" type="button" data-action="lesson-review-start">${icon('refresh')} Retrieval check</button>
      </div>` : `<div class="review-card">
        <div>
          <p class="kicker">Retrieval task</p>
          <h3>Redo the applied question from memory</h3>
          <p class="small muted">This generated lesson has no multiple-choice retrieval set yet. Re-do the applied part and the teach-back tomorrow without notes.</p>
        </div>
      </div>`}
      ${next && next.lesson.id !== lesson.id ? `<div class="report-next">
        <p class="kicker">Recommended next</p>
        <h3>${esc(next.lesson.title)}</h3>
        <p class="small muted">${esc(next.reason)}</p>
        <a class="btn btn-outline btn-small" href="#lesson/${attr(next.lesson.id)}">Open lesson ${icon('arrow')}</a>
      </div>` : ''}
    </div>`;
  }

  function lessonReviewHtml(lesson) {
    const review = ui.lesson.review;
    if (!review) return '';
    const questions = reviewQuestions(lesson);
    if (!questions.length) {
      return `<article class="card card-pad lesson-review"><p>No retrieval questions are available for this lesson.</p>
        <button class="btn btn-outline btn-small" type="button" data-action="lesson-review-exit">Back to report</button></article>`;
    }
    if (review.done && Number.isFinite(review.passed) && review.passed !== false) {
      const progress = lessonProgress(lesson.id);
      return `<article class="card card-pad lesson-review">
        <p class="kicker">Retrieval saved</p>
        <h2>${review.correct} / ${review.total} correct</h2>
        <p class="lead">Passed. The next retrieval is scheduled for ${fmtDate(progress.nextReviewAt)} (stage ${progress.reviewStage} of ${REVIEW_INTERVALS.length}).</p>
        <button class="btn btn-primary btn-small" type="button" data-action="lesson-review-exit">Back to report</button>
      </article>`;
    }
    if (review.done) {
      return `<article class="card card-pad lesson-review">
        <p class="kicker">Retrieval check</p>
        <h2>${review.correct} / ${review.total} correct</h2>
        <p class="lead">${review.correct >= Math.ceil(review.total * 0.67)
          ? 'Passed. Save the result to push the next review further away.'
          : 'Not passed. Saving this brings the lesson back tomorrow at an earlier stage.'}</p>
        <div class="row" style="margin-top:14px;">
          <button class="btn btn-primary" type="button" data-action="lesson-review-finish">Save result</button>
          <button class="btn btn-ghost" type="button" data-action="lesson-review-exit">Back to report</button>
        </div>
      </article>`;
    }
    const question = questions[review.index];
    const chosen = review.answers[review.index];
    const answered = chosen !== undefined;
    return `<article class="card card-pad lesson-review">
      <div class="lesson-step-head">
        <span class="chip teal">Retrieval</span>
        <span class="lesson-step-count">${review.index + 1} / ${review.total}</span>
      </div>
      <p class="lesson-prompt">${esc(question.prompt)}</p>
      <div class="lesson-options">
        ${question.options.map((option, choice) => {
          let cls = '';
          if (answered) cls = choice === question.correct ? ' correct' : choice === chosen ? ' wrong' : '';
          return `<button class="lesson-option ${cls}" type="button" data-action="lesson-review-answer" data-choice="${choice}" ${answered ? 'disabled' : ''}>
            <span class="opt-key">${String.fromCharCode(65 + choice)}</span><span>${esc(option)}</span>
          </button>`;
        }).join('')}
      </div>
      ${answered ? `<div class="lesson-feedback ${chosen === question.correct ? 'ok' : 'no'}">
        ${chosen === question.correct ? esc(question.feedback || 'Correct.') : `The answer is <strong>${esc(question.options[question.correct])}</strong>. ${esc(question.feedback || '')}`}
        <div class="row" style="margin-top:10px;">
          <button class="btn btn-primary btn-small" type="button" data-action="lesson-review-next">${review.index < review.total - 1 ? 'Next question' : 'See result'}</button>
        </div>
      </div>` : ''}
    </article>`;
  }

  function lessonCompleteView(lesson) {
    const recap = lesson.steps.find(step => step.type === 'recap');
    const next = (lessonData()[lesson.subject] || []).find(item => item.id !== lesson.id && !lessonProgress(item.id).done);
    return `<article class="card card-pad lesson-complete">
      <div class="complete-mark">${icon('check')}</div>
      <p class="kicker">Lesson complete</p>
      <h2>${esc(lesson.title)}</h2>
      <p class="lead">You worked through every gate. Here is the evidence, the diagnosis and the next retrieval date — then retrieve it under exam conditions instead of rereading it.</p>
      ${lessonReportHtml(lesson)}
      ${recap ? `<details class="lesson-recap-wrap"><summary>Recap the three ideas</summary><div class="lesson-recap"><ul>${(recap.points || []).map(point => `<li>${esc(point)}</li>`).join('')}</ul></div></details>` : ''}
      <div class="row" style="margin-top:18px;">
        <button class="btn btn-primary" type="button" data-action="lesson-practise" data-topic="${attr(lesson.practiceTopic || lesson.topic)}">${icon('practice')} Practise this topic</button>
        ${next ? `<a class="btn btn-outline" href="#lesson/${attr(next.id)}">Next lesson: ${esc(next.title)}</a>` : ''}
        <a class="btn btn-outline" href="#learn">All lessons</a>
        <button class="btn btn-ghost" type="button" data-action="lesson-replay" data-lesson="${attr(lesson.id)}">Replay</button>
      </div>
    </article>`;
  }

  function viewLesson(id) {
    const raw = lessonById(id);
    const lesson = raw ? resolveLessonRuntime(raw) : null;
    if (!lesson) {
      app.innerHTML = `<div class="view">${viewHead('Lesson', 'Lesson not found')}
        <div class="card card-pad"><p>The lesson <code>${esc(id)}</code> is not in the library.</p>
        ${LESSON_LOAD_ERROR ? `<p class="notice notice-error">The lesson catalogue did not load: ${esc(LESSON_LOAD_ERROR)}</p>` : ''}
        <p><a class="btn btn-primary" href="#learn">Back to lessons</a></p></div></div>`;
      return;
    }
    if (lesson.subject !== ui.subject) {
      ui.subject = lesson.subject;
      state.settings.subject = lesson.subject;
      saveState();
    }
    const steps = lesson.steps || [];
    const progress = lessonProgress(lesson.id);
    if (progress.done) {
      ui.lesson.lessonId = '';
      ui.lesson.enteredAt = 0;
      app.innerHTML = `<div class="view lesson-view">
        <div class="lesson-top"><a class="text-link" href="#learn">← All lessons</a><span class="tiny muted">${esc(lesson.topic)} · ${lesson.minutes} min</span></div>
        <header class="lesson-header">
          <div>
            <p class="kicker">${lesson.subject === 'physics' ? 'Physics 4PH1' : 'Biology 4BI1'} · Lesson</p>
            <h1 class="display">${esc(lesson.title)}</h1>
            <p class="lead">${esc(lesson.subtitle)}</p>
            ${lessonGuideLine(lesson)}
          </div>
        </header>
        ${ui.lesson.review ? lessonReviewHtml(lesson) : lessonCompleteView(lesson)}
      </div>`;
      decorateTerms($('.lesson-view', app), lesson.subject);
      return;
    }
    if (!steps.length) {
      app.innerHTML = `<div class="view">${viewHead('Lesson', lesson.title)}<div class="card card-pad"><p>This lesson has no steps yet.</p></div></div>`;
      return;
    }
    const index = lessonStepIndex(lesson);
    const step = steps[index];
    const stepKey = `${lesson.id}:${index}`;
    const stepChanged = ui.lesson.stepKey !== stepKey;
    if (stepChanged) {
      commitLessonTime();
      resetLessonTransient(stepKey, lesson.id, index);
      widgetMemory = { stepKey, values: {}, graphTab: '' };
      const tel = lessonProgress(lesson.id).steps[String(index)] || null;
      const savedText = tel && typeof tel.text === 'string' ? tel.text : '';
      if (savedText) {
        if (step.type === 'apply') ui.lesson.applyText = savedText;
        else if (step.type === 'teach') ui.lesson.teachText = savedText;
        else if (step.type === 'walkthrough') ui.lesson.walkthroughText = savedText;
      }
    } else if (widgetMemory.stepKey !== stepKey) {
      widgetMemory = { stepKey, values: {}, graphTab: '' };
    }
    const final = index === steps.length - 1;
    const ready = lessonStepReady(step);
    const gateMessage = lessonGateMessage(step);
    const pct = Math.round(((index + (ready ? 1 : 0)) / steps.length) * 100);

    app.innerHTML = `<div class="view lesson-view">
      <div class="lesson-top">
        <a class="text-link" href="#learn">← All lessons</a>
        <span class="tiny muted">${esc(lesson.topic)} · ${lesson.minutes} min · ${steps.length} steps</span>
      </div>
      <header class="lesson-header">
        <div>
          <p class="kicker">${lesson.subject === 'physics' ? 'Physics 4PH1' : 'Biology 4BI1'} · Lesson</p>
          <h1 class="display">${esc(lesson.title)}</h1>
          <p class="lead">${esc(lesson.subtitle)}</p>
          ${lessonGuideLine(lesson)}
        </div>
        <div class="lesson-progress">
          <span class="tiny">Step ${index + 1} of ${steps.length}</span>
          <div class="lesson-bar large" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><span style="width:${pct}%"></span></div>
        </div>
      </header>
      <article class="card lesson-stage" data-lesson-id="${attr(lesson.id)}" data-step-index="${index}">
        <div class="lesson-step-head">
          <span class="chip teal">${esc(STEP_LABELS[step.type] || step.type)}</span>
          ${step.title ? `<span class="tiny muted">${esc(step.title)}</span>` : ''}
          ${Array.isArray(step.questions) && step.questions.length ? `<span class="chip">${step.questions.length} checks</span>` : ''}
          <span class="lesson-step-count">${index + 1} / ${steps.length}</span>
        </div>
        <div class="lesson-step-body">${lessonStepBody(step, index, lesson)}</div>
      </article>
      <div class="lesson-nav">
        <button class="btn btn-outline" type="button" data-action="lesson-back" ${index === 0 ? 'disabled' : ''}>← Back</button>
        <span class="tiny muted lesson-gate">${esc(gateMessage)}</span>
        <button class="btn btn-primary" type="button" id="lesson-next" data-action="${final ? 'lesson-finish' : 'lesson-next'}" ${ready ? '' : 'disabled'}>
          ${final ? `Finish lesson ${icon('check')}` : `Next step ${icon('arrow')}`}
        </button>
      </div>
    </div>`;

    const widget = step.type === 'manipulate' ? lessonWidgets()[step.widget] : null;
    if (widget) {
      const root = app.querySelector('[data-widget]');
      if (root && typeof widget.mount === 'function') {
        widgetMemory.stepKey = stepKey;
        widget.mount(root, step);
        restoreWidgetState(root);
        syncLessonGate();
      }
    }
    decorateTerms($('.lesson-stage', app), lesson.subject);
  }

  /* ------------------------------------------------------------------ */
  /* past-paper archive                                                 */
  /* ------------------------------------------------------------------ */
  let PAPERS = null;
  let papersPromise = null;

  function papersIndex() {
    if (PAPERS) return Promise.resolve(PAPERS);
    if (!papersPromise) {
      papersPromise = fetch('/data/papers-index.json', { cache: 'no-store' })
        .then(response => {
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          return response.json();
        })
        .then(data => {
          PAPERS = data;
          return data;
        })
        .catch(error => {
          papersPromise = null;
          throw error;
        });
    }
    return papersPromise;
  }

  function paperRecMap(subject) {
    const map = new Map();
    for (const record of subject.papers || []) map.set(record.id, record);
    return map;
  }

  function paperKindLink(map, stem, kind, label) {
    const record = map.get(stem);
    if (!record) return `<span class="doc-btn missing">No ${label}</span>`;
    return `<a class="doc-btn" href="${fileHref(record.pdf)}" target="_blank" rel="noopener" title="${esc(label)} PDF">
      <strong>${esc(label)}</strong><span>PDF</span></a>
      ${record.hasText ? `<a class="doc-btn text" href="${fileHref(record.text)}" target="_blank" rel="noopener" title="${esc(label)} as text">Text</a>` : ''}`;
  }

  function papersResultsHtml(subject) {
    const map = paperRecMap(subject);
    const query = ui.papers.query.trim().toLowerCase();
    const sessions = (subject.sessions || []).filter(session => {
      if (ui.papers.year !== 'all' && String(session.year) !== ui.papers.year) return false;
      if (ui.papers.variant !== 'all' && session.variant !== ui.papers.variant) return false;
      if (ui.papers.completeOnly && !session.complete) return false;
      if (!query) return true;
      return `${session.year} ${session.series} ${session.session} ${session.code} ${session.paper} ${session.variant}`.toLowerCase().includes(query);
    }).sort((a, b) => (b.year - a.year) || String(b.session).localeCompare(String(a.session)) || String(a.paper).localeCompare(String(b.paper)));

    if (!sessions.length) {
      return emptyState('No papers match those filters', 'Clear the year or variant filter, or turn off “complete pairs only”.', '<button class="btn btn-outline btn-small" type="button" data-action="papers-reset">Clear filters</button>');
    }

    let currentYear = null;
    const rows = [];
    for (const session of sessions) {
      if (session.year !== currentYear) {
        currentYear = session.year;
        rows.push(`<h3 class="archive-year">${session.year}</h3>`);
      }
      const paperLabel = `Paper ${String(session.paper).toUpperCase()}${session.variant === 'r' ? 'R' : ''}`;
      rows.push(`<div class="paper-row">
        <div class="paper-meta">
          <div class="paper-title">${esc(session.series)} ${session.year} · ${esc(session.code.toUpperCase())}</div>
          <div class="paper-sub">${esc(paperLabel)} ${session.variant === 'r' ? '<span class="chip rust">R paper</span>' : ''}
            ${session.complete ? '<span class="chip teal">QP + MS</span>' : `<span class="chip gold">Missing ${esc(session.missing.join(', ').toUpperCase())}</span>`}
          </div>
        </div>
        <div class="paper-docs">
          ${paperKindLink(map, session.docs.qp, 'qp', 'Question paper')}
          ${paperKindLink(map, session.docs.ms, 'ms', 'Mark scheme')}
          ${paperKindLink(map, session.docs.er, 'er', 'Examiner report')}
        </div>
      </div>`);
    }
    return rows.join('');
  }

  function viewPapers() {
    if (!PAPERS) {
      app.innerHTML = `<div class="view">
        ${viewHead('Past papers', 'Paper archive', 'Every ungated past paper and mark scheme in the local corpus, with R papers kept separate.')}
        <div class="card card-pad archive-loading"><p>Reading <code>data/papers-index.json</code>…</p></div>
      </div>`;
      papersIndex().then(() => {
        if (activeView === 'papers') renderRoute({ silent: true });
      }).catch(error => {
        if (activeView !== 'papers') return;
        app.innerHTML = `<div class="view">
          ${viewHead('Past papers', 'Paper archive')}
          <div class="card card-pad"><p>The archive index could not load (${esc(error.message)}). Rebuild it with <code>python3 tools/build_corpus.py</code>, then refresh.</p></div>
        </div>`;
      });
      return;
    }

    const subject = PAPERS.subjects[ui.subject];
    if (!subject) {
      app.innerHTML = `<div class="view">${viewHead('Past papers', 'Paper archive')}<div class="card card-pad">No corpus for this subject yet.</div></div>`;
      return;
    }
    const coverage = subject.coverage;
    const years = (coverage.years || []).slice().sort((a, b) => b - a);
    const yearOptions = ['<option value="all">All years</option>', ...years.map(year => `<option value="${year}" ${String(year) === ui.papers.year ? 'selected' : ''}>${year}</option>`)].join('');
    const displayed = papersResultsHtml(subject);
    app.innerHTML = `<div class="view">
      ${viewHead(
        `${subject.label} · local corpus`,
        'Paper archive',
        `${coverage.documents} PDFs · ${coverage.completePairs} of ${coverage.sessions} sessions have both question paper and mark scheme · ${coverage.rSessions} R-paper sessions. R papers are a separate variant and are never merged with the standard paper.`,
      )}
      <div class="archive-kpis">
        <div class="kpi"><strong>${coverage.documents}</strong><span>Documents</span></div>
        <div class="kpi"><strong>${coverage.years.length ? `${coverage.years[0]}–${coverage.years[coverage.years.length - 1]}` : '—'}</strong><span>Years</span></div>
        <div class="kpi"><strong>${coverage.completePairs}/${coverage.sessions}</strong><span>QP + MS pairs</span></div>
        <div class="kpi"><strong>${coverage.rSessions}</strong><span>R sessions</span></div>
      </div>
      <div class="archive-toolbar card">
        <div class="segmented" role="group" aria-label="Subject">
          <button class="seg-btn ${ui.subject === 'physics' ? 'active' : ''}" type="button" data-action="papers-subject" data-subject="physics">Physics</button>
          <button class="seg-btn ${ui.subject === 'biology' ? 'active' : ''}" type="button" data-action="papers-subject" data-subject="biology">Biology</button>
        </div>
        <label class="field archive-search"><span class="field-label">Search</span><input class="input" type="search" id="papers-search" value="${attr(ui.papers.query)}" placeholder="Year, session, paper…"></label>
        <label class="field"><span class="field-label">Year</span><select class="select" id="papers-year">${yearOptions}</select></label>
        <div class="field"><span class="field-label">Variant</span><div class="segmented">
          <button class="seg-btn ${ui.papers.variant === 'all' ? 'active' : ''}" type="button" data-action="papers-variant" data-variant="all">All</button>
          <button class="seg-btn ${ui.papers.variant === 'standard' ? 'active' : ''}" type="button" data-action="papers-variant" data-variant="standard">Standard</button>
          <button class="seg-btn ${ui.papers.variant === 'r' ? 'active' : ''}" type="button" data-action="papers-variant" data-variant="r">R</button>
        </div></div>
        <label class="archive-check"><input type="checkbox" id="papers-complete" ${ui.papers.completeOnly ? 'checked' : ''}> Complete pairs only</label>
      </div>
      <div class="archive-results" id="papers-results">${displayed}</div>
      <p class="tiny muted archive-foot">PDFs open through the local file server. Text links are build-time extractions (<code>pdftotext -layout</code>), so nothing is parsed in the browser. Three Physics R-paper examiner reports are truncated at source; their text is unavailable.</p>
    </div>`;
  }

  /* ------------------------------------------------------------------ */
  /* library                                                            */
  /* ------------------------------------------------------------------ */
  const QID_CACHE = {};

  function scopedSubjectIds() {
    return ui.libSubject === 'all' ? ['physics', 'biology'] : [ui.libSubject];
  }

  function docSubject(path) {
    const value = String(path || '');
    if (value.startsWith('edexcel_physics')) return 'physics';
    if (value.startsWith('edexcel_bio')) return 'biology';
    return '';
  }

  function questionKeyById(subjectId, id) {
    if (!QID_CACHE[subjectId]) {
      QID_CACHE[subjectId] = new Map();
      for (const q of DATA.questions) {
        if (q.subject === subjectId) QID_CACHE[subjectId].set(q.id, q.key);
      }
    }
    return QID_CACHE[subjectId].get(id) || '';
  }

  function viewLibrary() {
    const counts = libraryCounts();
    app.innerHTML = `<div class="view">
      ${viewHead(
        'The whole folder',
        'Content library',
        'Every PDF, master-guide chapter, question bank, mark scheme, tracker, figure and research folder is linked here. The app does not replace the printed packs; it gives you a faster way into them.',
        `<div class="row" style="margin-top:14px;">
          <a class="btn btn-outline btn-small" href="/files/" target="_blank" rel="noopener">${icon('file')} Raw file browser</a>
          <button class="btn btn-outline btn-small" type="button" data-action="nav" data-view="practice">${icon('practice')} Practise instead</button>
        </div>`,
      )}

      <div class="lib-tabs" role="tablist" aria-label="Library sections">
        ${[
          ['documents', 'Documents', counts.documents],
          ['questions', 'Question bank', counts.questions],
          ['glossary', 'Glossary', counts.glossary],
          ['reference', 'Reference', counts.reference],
          ['coverage', 'Coverage', counts.coverage],
        ].map(([id, label, count]) => `<button class="lib-tab${ui.libraryTab === id ? ' active' : ''}" type="button" role="tab" aria-selected="${ui.libraryTab === id}" data-action="library-tab" data-tab="${id}">${esc(label)} <span class="muted">${count}</span></button>`).join('')}
      </div>

      <div class="lib-toolbar">
        <div class="segmented" role="group" aria-label="Filter by subject">
          <button class="seg-btn${ui.libSubject === 'all' ? ' active' : ''}" type="button" data-action="lib-subject" data-subject="all">Both</button>
          <button class="seg-btn${ui.libSubject === 'physics' ? ' active' : ''}" type="button" data-action="lib-subject" data-subject="physics">Physics</button>
          <button class="seg-btn${ui.libSubject === 'biology' ? ' active' : ''}" type="button" data-action="lib-subject" data-subject="biology">Biology</button>
        </div>
        <div class="search">
          ${icon('search')}
          <input class="input" id="library-search" type="search" autocomplete="off" placeholder="${attr(librarySearchPlaceholder())}" value="${attr(ui.libQuery)}" aria-label="Search the library">
        </div>
        <span class="tiny muted" id="lib-count"></span>
      </div>
      <div id="library-results"></div>
    </div>`;
    renderLibraryResults();
  }

  function renderLibrary() {
    viewLibrary();
  }

  function libraryCounts() {
    const subjectIds = scopedSubjectIds();
    let docs = 0, questions = 0, glossary = 0, coverage = 0;
    for (const subjectId of subjectIds) {
      const subject = DATA.subjects[subjectId];
      docs += subject.documents.length;
      questions += subject.questionCount;
      glossary += subject.glossary.length;
      coverage += subject.coverage.total;
    }
    return { docs, questions, glossary, coverage, documents: docs, reference: subjectIds.length * 4 };
  }

  function librarySearchPlaceholder() {
    return {
      documents: 'Search files, PDFs and folders…',
      questions: 'Search question text, answer, topic or spec…',
      glossary: 'Search a term or definition…',
      reference: 'Filter equations, command words, boundaries…',
      coverage: 'Search a specification point…',
    }[ui.libraryTab] || 'Search…';
  }

  function renderLibraryResults() {
    const results = $('#library-results');
    if (!results) return;
    const query = ui.libQuery.trim().toLowerCase();
    $$('.lib-tab').forEach(tab => {
      const on = tab.dataset.tab === ui.libraryTab;
      tab.classList.toggle('active', on);
      tab.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    $$('.lib-toolbar [data-action="lib-subject"]').forEach(button => {
      button.classList.toggle('active', button.dataset.subject === ui.libSubject);
    });
    const search = $('#library-search');
    if (search) search.placeholder = librarySearchPlaceholder();
    const countNode = $('#lib-count');
    if (countNode) countNode.textContent = '';

    if (ui.libraryTab === 'documents') results.innerHTML = documentsTab(query);
    else if (ui.libraryTab === 'questions') results.innerHTML = questionsTab(query);
    else if (ui.libraryTab === 'glossary') results.innerHTML = glossaryTab(query);
    else if (ui.libraryTab === 'reference') results.innerHTML = referenceTab(query);
    else if (ui.libraryTab === 'coverage') results.innerHTML = coverageTab(query);
  }

  function documentsTab(query) {
    const subjectIds = scopedSubjectIds();
    const docs = [];
    for (const subjectId of subjectIds) {
      const subject = DATA.subjects[subjectId];
      for (const doc of subject.documents) {
        const haystack = `${doc.label} ${doc.desc} ${doc.path} ${doc.group}`.toLowerCase();
        if (query && !haystack.includes(query)) continue;
        docs.push({ ...doc, subjectId });
      }
    }
    const countNode = $('#lib-count');
    if (countNode) countNode.textContent = `${docs.length} linked file${docs.length === 1 ? '' : 's'}`;
    if (!docs.length) {
      return emptyState('No matching files', 'Try a broader search, or open the raw file browser.', '<a class="btn btn-outline" href="/files/" target="_blank" rel="noopener">Open every file</a>', 'file');
    }
    const order = ['Complete packs', 'Guide & reference', 'Question banks', 'Mark schemes', 'Trackers & audit', 'Master guide chapters', 'Research & figures'];
    const groups = new Map();
    for (const doc of docs) {
      if (!groups.has(doc.group)) groups.set(doc.group, []);
      groups.get(doc.group).push(doc);
    }
    const sortedGroups = Array.from(groups.entries()).sort((a, b) => {
      const ai = order.indexOf(a[0]); const bi = order.indexOf(b[0]);
      return (ai < 0 ? 99 : ai) - (bi < 0 ? 99 : bi);
    });
    return sortedGroups.map(([group, items]) => `<section class="doc-group">
      <div class="doc-group-head"><h3>${esc(group)}</h3><span>${items.length} item${items.length === 1 ? '' : 's'}</span></div>
      <div class="doc-grid">
        ${items.map(doc => documentCard(doc)).join('')}
      </div>
    </section>`).join('');
  }

  function documentCard(doc) {
    const kind = doc.kind || 'file';
    const iconName = kind === 'pdf' ? 'file' : kind === 'dir' ? 'library' : 'file';
    const code = kind === 'pdf' ? 'PDF' : kind === 'dir' ? 'DIR' : kind.toUpperCase().slice(0, 4);
    const meta = kind === 'dir' ? 'Folder' : fmtBytes(doc.size);
    const href = doc.url || fileHref(doc.path);
    const target = kind === 'pdf' || kind === 'dir' ? ' target="_blank" rel="noopener"' : ' target="_blank" rel="noopener"';
    return `<a class="doc-card" href="${attr(href)}"${target}>
      <span class="doc-icon ${kind}">${kind === 'pdf' ? icon('file') : kind === 'dir' ? icon('library') : code}</span>
      <span class="doc-meta"><strong>${esc(doc.label)}</strong><span>${esc(doc.desc)}</span><em>${esc(doc.subjectId === 'physics' ? '4PH1' : doc.subjectId === 'biology' ? '4BI1' : '')} · ${esc(meta)} · ${esc(doc.group)}</em></span>
    </a>`;
  }

  function questionsTab(query) {
    const subjectIds = scopedSubjectIds();
    let list = DATA.questions.filter(q => subjectIds.includes(q.subject));
    if (query) {
      list = list.filter(q => `${q.id} ${q.topic} ${q.topicFamily} ${q.sectionLabel} ${q.spec.join(' ')} ${q.questionPlain} ${q.answerPlain}`.toLowerCase().includes(query));
    }
    const countNode = $('#lib-count');
    if (countNode) countNode.textContent = `${list.length} of ${DATA.questions.length} questions`;
    if (!list.length) return emptyState('No questions match', 'Search a topic, a grade rank, a spec point or a phrase.', '', 'practice');
    list = list.slice(0, 60);
    return `<div class="notice">Showing ${list.length} matching questions. Open one to read the full question and mark scheme without starting a session, or practise it with saved progress.</div>
      <div class="lib-question-list">
        ${list.map(q => `<article class="lib-question">
          <div class="review-item-head">
            <span class="qid">${esc(q.id)}</span>
            <span class="chip ${q.subject === 'physics' ? 'teal' : 'gold'}">${esc(q.subject === 'physics' ? '4PH1' : '4BI1')}</span>
            ${rankBadge(q)}
            <span class="chip">${esc(q.topic)}</span>
            <span class="qmarks">${q.marks} marks</span>
            <span class="spacer"></span>
            <button class="btn btn-outline btn-small" type="button" data-action="view-question" data-key="${attr(q.key)}" data-subject="${q.subject}">Open</button>
            <button class="btn btn-ghost btn-small" type="button" data-action="practise-question" data-key="${attr(q.key)}">Practise</button>
          </div>
          <p class="lib-question-text">${esc(truncate(q.questionPlain, 280))}</p>
          <div class="tiny muted">Spec ${esc(q.spec.join(', ') || 'not tagged')} · ${esc(q.sectionLabel)}</div>
        </article>`).join('')}
      </div>
      ${DATA.questions.filter(q => subjectIds.includes(q.subject)).length > 60 ? '<p class="self-mark-note">Refine the search to see beyond the first 60 results.</p>' : ''}`;
  }

  function glossaryTab(query) {
    const subjectIds = scopedSubjectIds();
    let entries = [];
    for (const subjectId of subjectIds) {
      for (const entry of DATA.subjects[subjectId].glossary) {
        if (query && !`${entry.term} ${entry.definition} ${entry.example}`.toLowerCase().includes(query)) continue;
        entries.push({ ...entry, subjectId });
      }
    }
    entries.sort((a, b) => a.term.localeCompare(b.term));
    const countNode = $('#lib-count');
    if (countNode) countNode.textContent = `${entries.length} terms`;
    if (!entries.length) return emptyState('No terms match', 'Try a shorter phrase, or switch the subject filter.', '', 'book');
    const shown = entries.slice(0, ui.glossaryLimit);
    return `<div class="notice">Hover a dotted term anywhere in a question or mark scheme for the short definition. These cards are the full glossary extracted from the master guides.</div>
      <div class="glossary-grid">
        ${shown.map(entry => `<article class="gloss-card">
          <div class="row" style="justify-content:space-between;gap:6px;"><span class="gloss-term">${esc(entry.term)}</span><span class="chip">${esc(entry.subjectId === 'physics' ? '4PH1' : '4BI1')}</span></div>
          <p class="gloss-def">${esc(entry.definition)}</p>
          ${entry.example ? `<p class="gloss-ex">${esc(entry.example)}</p>` : ''}
          <div class="tiny muted" style="margin-top:4px;">${esc(entry.source)}</div>
        </article>`).join('')}
      </div>
      ${entries.length > shown.length ? `<div class="row" style="justify-content:center;margin-top:14px;"><button class="btn btn-outline btn-small" type="button" data-action="glossary-more">Show ${Math.min(120, entries.length - shown.length)} more</button></div>` : ''}`;
  }

  function referenceTab(query) {
    const subjectIds = scopedSubjectIds();
    let output = '';
    let exact = 0;
    for (const subjectId of subjectIds) {
      const subject = DATA.subjects[subjectId];
      const ref = subject.reference || {};
      const blocks = [];
      for (const group of ref.equations || []) {
        let rows = group.rows || [];
        if (query) rows = rows.filter(row => row.join(' ').toLowerCase().includes(query) || group.group.toLowerCase().includes(query));
        if (!rows.length) continue;
        exact += rows.length;
        blocks.push(`<div class="ref-section"><h3>${esc(group.group)}</h3>
          <table class="ref-table"><thead><tr><th>Quantity</th><th>Equation</th><th>Unit / use</th></tr></thead><tbody>
          ${rows.map(row => `<tr><td>${esc(row[0] || '')}</td><td><code>${esc(row[1] || '')}</code></td><td>${esc(row[2] || '')}</td></tr>`).join('')}
          </tbody></table></div>`);
      }
      let commands = ref.commandWords || [];
      if (query) commands = commands.filter(row => `${row.command} ${row.needs} ${row.zero}`.toLowerCase().includes(query));
      if (commands.length) {
        exact += commands.length;
        blocks.push(`<div class="ref-section"><h3>Command words</h3>
          <table class="ref-table"><thead><tr><th>Command</th><th>What earns the mark</th><th>What earns zero</th></tr></thead><tbody>
          ${commands.map(row => `<tr><td><strong>${esc(row.command)}</strong></td><td>${esc(row.needs)}</td><td>${esc(row.zero)}</td></tr>`).join('')}
          </tbody></table></div>`);
      }
      let practicals = ref.practicals || [];
      if (query) practicals = practicals.filter(row => `${row.spec} ${row.practical} ${row.paper}`.toLowerCase().includes(query));
      if (practicals.length) {
        exact += practicals.length;
        blocks.push(`<div class="ref-section"><h3>Core practicals</h3>
          <table class="ref-table"><thead><tr><th>Spec</th><th>Practical</th><th>Paper</th></tr></thead><tbody>
          ${practicals.map(row => `<tr><td>${esc(row.spec)}</td><td>${esc(row.practical)}</td><td>${esc(row.paper)}</td></tr>`).join('')}
          </tbody></table></div>`);
      }
      let boundaries = ref.boundaries || [];
      if (query) boundaries = boundaries.filter(row => row.series.toLowerCase().includes(query));
      if (boundaries.length && !query) {
        blocks.push(`<div class="ref-section"><h3>Published grade boundaries</h3>
          <div class="boundary-grid">
            ${boundaries.slice(0, 4).map(row => `<div class="boundary-card"><div class="series">${esc(row.series)}</div><div class="grades">${GRADE_ORDER.filter(g => g !== 'U').map(g => row.grades[g] != null ? `<span class="grade">${g} <strong>${row.grades[g]}</strong></span>` : '').join('')}</div></div>`).join('')}
          </div>
          <p class="self-mark-note">Grade boundaries move with the cohort. The app uses the latest series for an indicative check only.</p>
        </div>`);
      }
      if (!query && ref.limitations && ref.limitations.length) {
        blocks.push(`<div class="ref-section"><h3>Limitations and honesty</h3><ul class="small" style="margin:0;padding-left:18px;">${ref.limitations.map(item => `<li style="margin-bottom:4px;">${esc(item)}</li>`).join('')}</ul><p class="tiny muted" style="margin-top:6px;">${esc(ref.honesty || '')}</p></div>`);
      }
      output += `<section style="margin-bottom:28px;">
        <div class="row" style="justify-content:space-between;align-items:baseline;margin-bottom:9px;">
          <h2 class="display" style="font-size:30px;margin:0;">${esc(subject.name)} ${esc(subject.code)}</h2>
          <span class="chip">${esc(subject.reference?.boundaries?.[0]?.series || 'Reference')}</span>
        </div>
        ${blocks.join('') || '<p class="small muted">No reference rows match that search.</p>'}
      </section>`;
    }
    const countNode = $('#lib-count');
    if (countNode) countNode.textContent = query ? `${exact} matching reference rows` : 'Equation sheets, command words, boundaries, practicals';
    return output;
  }

  function coverageTab(query) {
    const subjectIds = scopedSubjectIds();
    const entries = [];
    for (const subjectId of subjectIds) {
      const subject = DATA.subjects[subjectId];
      for (const [key, point] of Object.entries(subject.specPoints || {})) {
        const qids = point.questions || [];
        const haystack = `${key} ${point.text || ''} ${qids.join(' ')}`.toLowerCase();
        if (query && !haystack.includes(query)) continue;
        if (ui.covGaps && qids.length) continue;
        entries.push({ subjectId, key, point, qids });
      }
    }
    entries.sort((a, b) => a.subjectId.localeCompare(b.subjectId) || a.key.localeCompare(b.key, undefined, { numeric: true }));
    const gaps = entries.filter(e => !e.qids.length).length;
    const countNode = $('#lib-count');
    if (countNode) countNode.textContent = `${entries.length} points · ${gaps} without a direct question`;
    const shown = entries.slice(0, ui.coverageLimit);
    return `<div class="notice" style="display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap;">
        <span>Direct tags come from the packs. A point without a direct question may still be taught inside another question or the master guide.</span>
        <button class="btn ${ui.covGaps ? 'btn-primary' : 'btn-outline'} btn-small" type="button" data-action="coverage-gaps">${ui.covGaps ? 'Showing gaps only' : `Only gaps (${entries.filter(e => !e.qids.length).length})`}</button>
      </div>
      ${shown.length ? `<div class="coverage-list">
        ${shown.map(entry => {
          const subject = DATA.subjects[entry.subjectId];
          return `<div class="cov-item">
            <span class="cov-key">${esc(entry.key)}</span>
            <span class="cov-text">${esc(entry.point.text || '')} <span class="chip">${esc(subject.code)}</span>${entry.point.paper ? `<span class="chip">${esc(entry.point.paper)}</span>` : ''}</span>
            <span class="cov-q">${entry.qids.length
              ? entry.qids.slice(0, 5).map(id => {
                  const key = questionKeyById(entry.subjectId, id);
                  return key ? `<button type="button" data-action="view-question" data-key="${attr(key)}" data-subject="${entry.subjectId}" title="Open question ${esc(id)}">${esc(id)}</button>` : '';
                }).join('') + (entry.qids.length > 5 ? `<span class="embedded">+${entry.qids.length - 5}</span>` : '')
              : '<span class="embedded">Embedded / guide</span>'}</span>
          </div>`;
        }).join('')}
      </div>` : emptyState('No spec points match', 'Clear the search or turn off the gaps filter.', '', 'progress')}
      ${entries.length > shown.length ? `<div class="row" style="justify-content:center;margin-top:14px;"><button class="btn btn-outline btn-small" type="button" data-action="coverage-more">Show ${Math.min(80, entries.length - shown.length)} more</button></div>` : ''}`;
  }

  function truncate(value, length) {
    const text = String(value || '').replace(/\s+/g, ' ').trim();
    return text.length > length ? `${text.slice(0, length - 1).trim()}…` : text;
  }

  function openQuestionModal(key, subjectId) {
    const q = Q_BY_KEY.get(key);
    if (!q) { toast('That question is not in the bank.', 'error'); return; }
    const subject = DATA.subjects[q.subject];
    const section = sectionById(q.subject, q.section);
    const qdoc = section?.qDoc ? fileHref(section.qDoc) : '';
    const adoc = section?.aDoc ? fileHref(section.aDoc) : '';
    const points = q.markPoints || [];
    openModal({
      kicker: `${subject.code} · ${q.sectionLabel}`,
      title: `${q.id} · ${q.topic}`,
      body: `<div class="row" style="margin-bottom:11px;">
          ${rankBadge(q)}<span class="qmarks">${q.marks} marks</span><span class="chip">${esc(paperLabel(q.paper))}</span><span class="chip">Spec ${esc(q.spec.join(', ') || '—')}</span>
        </div>
        <div class="qbody" id="modal-question">${q.questionHtml || `<p>${esc(q.questionPlain)}</p>`}</div>
        <hr>
        <h3 class="card-title" style="margin-bottom:7px;">Mark scheme</h3>
        <div class="ms-body" id="modal-answer">${q.answerHtml || `<p>${esc(q.answerPlain)}</p>`}</div>
        ${points.length ? `<div class="mark-points"><div class="mark-points-head"><strong>Credited points</strong><span>${points.length} listed</span></div>${points.map(point => `<div class="mark-point"><span>${point.html || esc(point.text)}</span></div>`).join('')}</div>` : ''}`,
      footer: `<div class="row" style="justify-content:space-between;width:100%;">
        <div class="row">
          ${qdoc ? `<a class="btn btn-ghost btn-small" href="${attr(qdoc)}" target="_blank" rel="noopener">${icon('external')} Question source</a>` : ''}
          ${adoc ? `<a class="btn btn-ghost btn-small" href="${attr(adoc)}" target="_blank" rel="noopener">${icon('external')} Mark-scheme source</a>` : ''}
        </div>
        <button class="btn btn-primary btn-small" type="button" data-action="practise-question" data-key="${attr(q.key)}">${icon('play')} Practise this question</button>
      </div>`,
      onMount(root) {
        decorateTerms($('#modal-question', root), q.subject);
        decorateTerms($('#modal-answer', root), q.subject);
      },
    });
  }

  /* ------------------------------------------------------------------ */
  /* settings, export, reset                                            */
  /* ------------------------------------------------------------------ */
  function openSettings() {
    const overall = overallStats();
    openModal({
      kicker: 'Local app · no account',
      title: 'Settings, AI & privacy',
      body: `<div class="settings-grid">
        <section class="settings-block">
          <h3>Student</h3>
          <div class="field">
            <label for="profile-name">Name on summaries</label>
            <input class="input" id="profile-name" type="text" maxlength="80" autocomplete="off" placeholder="Optional — first name is enough" value="${attr(state.profile.name)}" data-autofocus>
          </div>
          <p style="margin-top:7px;">This name is stored only in this browser and appears only in summaries you export or print.</p>
        </section>

        <section class="settings-block">
          <h3>Preferences</h3>
          <div class="setting-row">
            <div class="setting-copy"><strong>AI examiner feedback</strong><span>Show the “Check with AI” control in new sessions. Self-marking is always available.</span></div>
            <label class="switch"><input type="checkbox" data-field="setting-ai-feedback" ${state.settings.aiFeedback ? 'checked' : ''} aria-label="Enable AI feedback"><span></span></label>
          </div>
          <div class="setting-row">
            <div class="setting-copy"><strong>AI-generated questions</strong><span>Allow the custom mock builder to write fresh questions. They are always labelled unverified.</span></div>
            <label class="switch"><input type="checkbox" data-field="setting-ai-questions" ${state.settings.aiQuestions ? 'checked' : ''} aria-label="Enable AI question generation"><span></span></label>
          </div>
          <div class="setting-row">
            <div class="setting-copy"><strong>Timer sounds</strong><span>Two short beeps at 5 minutes, three at 1 minute, and a low cue when time expires. Never plays during a lesson.</span></div>
            <label class="switch"><input type="checkbox" data-field="setting-sound" ${state.settings.sound ? 'checked' : ''} aria-label="Enable timer sounds"><span></span></label>
          </div>
          <p style="margin-top:8px;">Changes to AI feedback apply to sessions started after the change. A session already open keeps its own switch.</p>
        </section>

        <section class="settings-block">
          <h3>AI examiner</h3>
          <div id="settings-ai-live"></div>
        </section>

        <section class="settings-block">
          <h3>Privacy</h3>
          <p>Progress, answers and settings are stored in this browser's localStorage. There is no account, analytics, advertising or cloud sync.</p>
          <p>AI is used only when you press <strong>Check with AI</strong> or <strong>Build an AI paper</strong>. The local Python server then sends the question, its printed mark scheme and your typed answer to the OpenCode service. Your name and progress record are not sent.</p>
          <p>The OpenCode password stays in the server process and is never sent to the browser. The server listens on <code class="model-code">127.0.0.1</code> only.</p>
        </section>

        <section class="settings-block">
          <h3>Your data</h3>
          <div class="kv-list" style="margin-bottom:10px;">
            <div><span>Sessions</span><strong>${state.sessions.length}</strong></div>
            <div><span>Saved attempts</span><strong>${state.attempts.length}</strong></div>
            <div><span>Questions with a mark</span><strong>${overall.uniqueQuestions}</strong></div>
            <div><span>Time logged</span><strong>${fmtDuration(overall.timeSec)}</strong></div>
          </div>
          <div class="row">
            <button class="btn btn-outline btn-small" type="button" data-action="export-data">${icon('download')} Export JSON</button>
            <button class="btn btn-outline btn-small" type="button" data-action="import-data">${icon('file')} Import JSON</button>
            <button class="btn btn-ghost btn-small" type="button" data-action="reset-data" style="color:var(--rust);">Reset progress</button>
          </div>
          <input id="import-file" data-field="import-file" type="file" accept="application/json,.json" hidden>
          <p style="margin-top:8px;">Export before importing or resetting. Import replaces the current record after a confirmation.</p>
        </section>

        <section class="settings-block">
          <h3>What this app is not</h3>
          <p>Not a Pearson product. Not a guarantee of a grade. The questions and mark schemes are original, single-author material. The practice packs are the source of truth; this app is a local layer over them.</p>
          <p>AI marks are a second opinion and can be wrong. AI-generated questions are not verified. When the selected model is rate-limited, every local feature keeps working and the app shows the reset time instead of pretending to mark.</p>
          <p class="tiny muted" style="margin-top:8px;">O LEVEL MASTERY ${esc(APP_VERSION)} · data generated ${esc(fmtDate(DATA.generatedAt))} · ${DATA.product.fileCount.toLocaleString('en-GB')} files linked.</p>
        </section>
      </div>`,
      footer: `<div class="row" style="justify-content:space-between;width:100%;">
        <span class="tiny muted">There is no cloud copy. Export if the record matters.</span>
        <button class="btn btn-primary btn-small" type="button" data-action="close-modal">Done</button>
      </div>`,
      onMount() {
        renderSettingsAI();
        refreshAIStatus();
      },
    });
  }

  async function fetchAIModels() {
    try {
      const res = await fetch('/api/ai-models', { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (e) {
      return { ok: false, current: null, available: [] };
    }
  }

  async function setAIModel(providerID, modelID, variant) {
    try {
      const res = await fetch('/api/ai-set-model', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ providerID, modelID, variant })
      });
      const payload = await res.json();
      if (!res.ok || !payload.ok) throw new Error(payload.error?.message || 'Failed to set model');
      // The cached limit belonged to the previous model. Clear it locally as
      // well as server-side (the switch endpoint clears the server cache).
      state.ai.rateUntil = 0;
      for (const a of state.attempts) {
        if (a && a.aiError && a.aiError.code === 'rate_limit') a.aiError = null;
      }
      if (ui.mock && ui.mock.aiError && ui.mock.aiError.code === 'rate_limit') ui.mock.aiError = null;
      saveState();
      // Refresh AI status to get updated model info
      await refreshAIStatus();
      if ($('#settings-ai-live')) renderSettingsAI();
      toast('AI model updated.', 'success');
    } catch (e) {
      toast('Could not change model: ' + e.message, 'error');
    }
  }

  function renderSettingsAI() {
    const live = $('#settings-ai-live');
    if (!live || !DATA) return;
    const limited = aiRateRemaining() > 0;
    const configured = aiConfigured();
    const server = aiStatus?.usage || {};
    live.innerHTML = `<div class="ai-status-box" id="settings-ai-status">
      <div class="row"><span><strong>Status</strong></span><span class="chip ${limited ? 'rust' : configured ? 'teal' : 'gold'}">${limited ? 'Usage limit' : configured ? 'Bridge ready' : 'Offline'}</span></div>
      <div class="kv-list">
        <div><span>Model</span><strong>${esc(DATA.ai.model)}</strong></div>
        <div><span>Exact reference</span><strong><span class="model-code">${esc(DATA.ai.providerID)}/${esc(DATA.ai.modelID)}</span></strong></div>
        <div><span>Variant</span><strong>${esc(DATA.ai.variant)}</strong></div>
        <div><span>Context / output</span><strong>${DATA.ai.context.toLocaleString('en-GB')} / ${DATA.ai.output.toLocaleString('en-GB')} tokens</strong></div>
        <div><span>Provider cost</span><strong>${DATA.ai.cost ? '$' + DATA.ai.cost + '/1M tokens' : '$0 · free model'}</strong></div>
        <div><span>Local checks</span><strong>${state.ai.calls || 0} calls · ${state.ai.successes || 0} replies · ${state.ai.failures || 0} failures</strong></div>
        <div><span>This server</span><strong>${Number(server.feedbackCalls || 0) + Number(server.questionCalls || 0)} calls · ${Number(server.feedbackSuccess || 0) + Number(server.questionSuccess || 0)} successes</strong></div>
        <div><span>Reset</span><strong>${limited ? fmtCountdown(aiRateRemaining()) : '—'}</strong></div>
      </div>
      ${limited ? `<p class="tiny" style="color:var(--rust);margin:2px 0 0;">${esc(aiStatus?.message || 'The selected model has reached its usage limit.')} Use self-marking until the reset; the mark schemes are complete.</p>` : ''}
      ${!configured ? `<p class="tiny" style="color:var(--amber);margin:2px 0 0;">${esc(aiStatus?.message || 'Start the app with ./start.sh to enable the local bridge.')}</p>` : ''}
      <div class="row" style="margin-top:3px;gap:14px;">
        <button class="text-link" type="button" data-action="refresh-ai">Refresh status</button>
        ${limited ? '<button class="text-link" type="button" data-action="ai-recheck">Check the limit again</button>' : ''}
      </div>
    </div>
    <div style="margin-top:9px;">
      ${(DATA.ai.notes || []).map(note => `<p class="tiny muted" style="margin:0 0 4px;">${esc(note)}</p>`).join('')}
      <p class="tiny muted">Reliability: the model can misread a permissive scheme or miss a unit. The printed mark scheme and your own check decide the recorded mark. The app never silently substitutes another model or provider.</p>
    </div>
    <div id="ai-model-selector" style="margin-top:14px;"></div>`;
    // Load and render model selector
    renderModelSelector();
  }

  async function renderModelSelector() {
    const container = $('#ai-model-selector');
    if (!container) return;
    const modelsData = await fetchAIModels();
    if (!modelsData.ok || !modelsData.available?.length) {
      container.innerHTML = `<p class="tiny muted">Could not load available models.</p>`;
      return;
    }
    const current = modelsData.current || {};
    const currentKey = `${current.providerID}/${current.modelID}#${current.variant}`;
    let html = `<h4 style="margin:0 0 8px;">Switch AI Model</h4>
      <p class="tiny muted" style="margin:0 0 8px;">Changes take effect immediately. Current model is marked.</p>
      <div style="display:flex;flex-direction:column;gap:6px;max-height:300px;overflow:auto;">`;
    for (const m of modelsData.available) {
      const key = `${m.providerID}/${m.modelID}#${m.variant}`;
      const isCurrent = key === currentKey;
      const costStr = m.cost && m.cost > 0 ? `$${m.cost}/1M tokens` : 'Free';
      const providerLabel = m.providerID === 'opencode' ? 'OpenCode' : 'OpenRouter';
      html += `<label style="display:flex;align-items:center;gap:10px;padding:8px 10px;border:1px solid ${isCurrent ? 'var(--rust)' : 'var(--border)'};border-radius:6px;background:${isCurrent ? 'rgba(205,79,39,0.08)' : 'transparent'};cursor:pointer;">
        <input type="radio" name="ai-model-choice" value="${esc(key)}" ${isCurrent ? 'checked' : ''} style="width:16px;height:16px;accent-color:var(--rust);" onchange="window.setAIModelChoice('${esc(m.providerID)}','${esc(m.modelID)}','${esc(m.variant)}')">
        <div style="flex:1;min-width:0;">
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <strong style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(m.name)}</strong>
            <span class="chip" style="font-size:10px;">${esc(providerLabel)}</span>
            <span class="chip" style="font-size:10px;">${esc(m.variant)}</span>
            <span class="chip" style="font-size:10px;">${esc(m.context.toLocaleString())} ctx</span>
            <span class="chip" style="font-size:10px;">${esc(costStr)}</span>
            ${isCurrent ? '<span class="chip teal" style="font-size:10px;">Current</span>' : ''}
          </div>
          <div class="tiny muted" style="margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(m.description || m.modelID)}</div>
        </div>
      </label>`;
    }
    html += `</div>`;
    container.innerHTML = html;
    // Expose setter globally for inline onchange
    window.setAIModelChoice = (providerID, modelID, variant) => setAIModel(providerID, modelID, variant);
  }

  function exportData() {
    const payload = {
      app: 'O LEVEL MASTERY',
      version: APP_VERSION,
      exportedAt: new Date().toISOString(),
      note: 'Local progress export. Import on the same or another O LEVEL MASTERY install.',
      state,
    };
    const date = new Date().toISOString().slice(0, 10);
    downloadText(JSON.stringify(payload, null, 2), `O-LEVEL-MASTERY-progress-${date}.json`);
  }

  function importData(input) {
    const file = input.files && input.files[0];
    input.value = '';
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) { toast('That file is too large to be a progress export.', 'error'); return; }
    const reader = new FileReader();
    reader.onload = () => {
      let parsed = null;
      try { parsed = JSON.parse(String(reader.result || '')); }
      catch { toast('That file is not valid JSON.', 'error'); return; }
      const candidate = parsed?.state || parsed;
      if (!candidate || typeof candidate !== 'object' || !Array.isArray(candidate.sessions) || !Array.isArray(candidate.attempts)) {
        toast('That JSON does not look like an O LEVEL MASTERY progress file.', 'error');
        return;
      }
      const next = normalizeState(candidate, DEFAULT_STATE());
      openModal({
        kicker: 'Import progress',
        title: 'Replace the local record?',
        body: `<p class="small">The file contains <strong>${next.sessions.length} sessions</strong> and <strong>${next.attempts.length} saved attempts</strong>${next.profile?.name ? ` for <strong>${esc(next.profile.name)}</strong>` : ''}.</p>
          <div class="notice" style="margin-top:10px;">This replaces everything currently stored in this browser. It cannot be undone unless you exported the current record first.</div>`,
        footer: `<div class="row" style="justify-content:flex-end;width:100%;">
          <button class="btn btn-outline" type="button" data-action="close-modal">Cancel</button>
          <button class="btn btn-primary" type="button" data-action="confirm-import" data-import-token="1">Import &amp; replace</button>
        </div>`,
      });
      modalRoot.dataset.importPayload = JSON.stringify(next);
    };
    reader.onerror = () => toast('Could not read that file.', 'error');
    reader.readAsText(file);
  }

  function confirmImport() {
    try {
      const next = normalizeState(JSON.parse(modalRoot.dataset.importPayload || 'null'), DEFAULT_STATE());
      replaceState(next);
      saveState();
      closeModal();
      ui.subject = state.settings.subject;
      ui.practice.section = defaultSection(ui.subject);
      toast('Progress imported.', 'success');
      navigate('#home');
      renderRoute();
    } catch {
      toast('The import could not be applied.', 'error');
    } finally {
      delete modalRoot.dataset.importPayload;
    }
  }

  function replaceState(next) {
    for (const key of Object.keys(state)) delete state[key];
    Object.assign(state, next);
  }

  function openResetDialog() {
    openModal({
      kicker: 'Destructive action',
      title: 'Erase all local progress?',
      body: `<p class="small">This deletes every session, every saved answer, every recorded mark, the timer state and the local AI counters from this browser.</p>
        <div class="notice" style="margin-top:10px;"><strong>Your name and preferences stay.</strong> Your exported JSON files and the four source folders are untouched. If the record matters, close this and export first.</div>`,
      footer: `<div class="row" style="justify-content:flex-end;width:100%;">
        <button class="btn btn-outline" type="button" data-action="export-data">Export first</button>
        <button class="btn btn-outline" type="button" data-action="close-modal">Cancel</button>
        <button class="btn btn-danger" type="button" data-action="confirm-reset">Erase progress</button>
      </div>`,
    });
  }

  function resetAll() {
    state.attempts = [];
    state.sessions = [];
    state.activeSessionId = null;
    state.ai = { calls: 0, successes: 0, failures: 0, lastAt: null, rateUntil: 0 };
    questionEnteredAt = 0;
    questionEnteredKey = '';
    saveState();
    closeModal();
    toast('Local progress erased. The packs and PDFs are untouched.', 'success');
    navigate('#home');
    renderRoute();
  }

  /* ------------------------------------------------------------------ */
  /* boot                                                               */
  /* ------------------------------------------------------------------ */
  function wireEvents() {
    document.addEventListener('pointerdown', () => { ensureAudio(); }, { once: true });
    document.addEventListener('click', onClick);
    document.addEventListener('change', onChange);
    document.addEventListener('input', onInput);
    document.addEventListener('keydown', onKey);
    window.addEventListener('hashchange', () => renderRoute());
    document.addEventListener('mouseover', event => {
      const term = event.target.closest('.term');
      if (term) showTip(term);
    });
    document.addEventListener('mouseout', event => {
      const term = event.target.closest('.term');
      if (term && !term.contains(event.relatedTarget)) hideTip();
    });
    document.addEventListener('focusin', event => {
      const term = event.target.closest('.term');
      if (term) showTip(term);
    });
    document.addEventListener('focusout', event => {
      if (event.target.closest('.term')) hideTip();
    });
    window.addEventListener('scroll', hideTip, { passive: true, capture: true });
    window.addEventListener('resize', hideTip);
    window.addEventListener('focus', () => {
      if (Date.now() - aiStatusAt > 5000) refreshAIStatus();
    });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && Date.now() - aiStatusAt > 5000) refreshAIStatus();
    });
    window.addEventListener('beforeunload', () => {
      commitQuestionTime();
      saveState();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        commitQuestionTime();
        saveState();
      }
    });
  }

  function renderBootError(title, message) {
    app.innerHTML = `<div class="view error-page">
      <div class="boot-mark" style="margin-bottom:16px;">OLM</div>
      <p class="kicker">Start the local app</p>
      <h1 class="display" style="font-size:40px;">${esc(title)}</h1>
      <p>${message}</p>
      <div class="notice" style="text-align:left;margin-top:16px;">
        <p style="margin:0 0 6px;"><strong>Open a terminal in the product folder and run:</strong></p>
        <p style="margin:0;"><code class="model-code">./start.sh</code></p>
        <p style="margin:6px 0 0;">If the script is not executable: <code class="model-code">bash start.sh</code>. The app opens at <code class="model-code">http://127.0.0.1:8767</code> unless that port is busy.</p>
      </div>
      <p class="small" style="margin-top:14px;">The PDFs and Markdown files are still readable directly from <a href="/files/">the file browser</a> when the server is running.</p>
    </div>`;
  }

  async function loadLessonCatalog() {
    try {
      const response = await fetch('/data/lessons.json', { cache: 'no-store' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const payload = await response.json();
      const list = payload && payload.lessons && typeof payload.lessons === 'object' ? payload.lessons : null;
      if (!list || !Array.isArray(list.physics) || !Array.isArray(list.biology)) throw new Error('Unexpected lesson catalogue shape');
      LESSON_CATALOG = { physics: list.physics, biology: list.biology };
      LESSON_META = {
        schema: payload.schema || 0,
        generatedAt: payload.generatedAt || '',
        source: payload.source || '',
        counts: payload.counts || null,
      };
      window.OLM_LESSONS = LESSON_CATALOG;
      LESSON_LOAD_ERROR = '';
    } catch (err) {
      LESSON_CATALOG = { physics: [], biology: [] };
      LESSON_META = null;
      window.OLM_LESSONS = LESSON_CATALOG;
      LESSON_LOAD_ERROR = err && err.message ? err.message : 'The lesson catalogue could not be loaded.';
      console.error('Lesson catalogue failed to load', err);
    }
  }

  async function init() {
    if (location.protocol === 'file:') {
      renderBootError('The app must be served, not opened as a file', 'Your browser blocks local JSON and the AI bridge when this page is opened with a <code>file://</code> address. Use the launcher so the browser and the server share an origin.');
      return;
    }
    try {
      const response = await fetch('/data/app-data.json', { cache: 'no-store' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      DATA = await response.json();
      if (!DATA || !DATA.subjects || !Array.isArray(DATA.questions)) throw new Error('Unexpected data shape');
    } catch (err) {
      console.error(err);
      renderBootError('The app data could not load', 'The page is running, but <code>data/app-data.json</code> is missing or unreadable. Regenerate it with the exporter, then restart the server.');
      return;
    }
    await loadLessonCatalog();
    buildIndexes();
    ui.subject = state.settings.subject === 'biology' ? 'biology' : 'physics';
    ui.practice.section = defaultSection(ui.subject);
    wireEvents();
    if (!location.hash) history.replaceState(null, '', '#home');
    renderRoute();
    startTicker();
    refreshAIStatus();
    window.__OLM = {
      version: APP_VERSION,
      state,
      data: () => DATA,
      lessonsMeta: () => ({
        schema: LESSON_META ? LESSON_META.schema : 0,
        generatedAt: LESSON_META ? LESSON_META.generatedAt : '',
        source: LESSON_META ? LESSON_META.source : '',
        counts: LESSON_META ? LESSON_META.counts : null,
        loaded: allLessons().length,
        error: LESSON_LOAD_ERROR,
      }),
      resolveLesson: id => {
        const raw = lessonById(id);
        return raw ? resolveLessonRuntime(raw) : null;
      },
      resolveStep: (id, index) => {
        const raw = lessonById(id);
        if (!raw) return null;
        const runtime = resolveLessonRuntime(raw);
        const at = clampInt(Number(index), 0, Math.max(0, runtime.steps.length - 1), 0);
        return runtime.steps[at] || null;
      },
      lessonProgress: id => lessonProgress(id),
      lessonSummary: id => lessonSummary(id),
      reviewQuestions: id => {
        const raw = lessonById(id);
        return raw ? reviewQuestions(raw) : [];
      },
    };
  }

  init();
})();
