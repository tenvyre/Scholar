'use strict';
/* Math Exercise Book — editor page (runs inside the native window's embedded view; fully offline). */
(() => {
  const send = (o) => { try { window.webkit.messageHandlers.mb.postMessage(JSON.stringify(o)); } catch (_) {} };
  const $ = (id) => document.getElementById(id);
  const linesEl = $('lines'), acEl = $('ac');

  MathfieldElement.fontsDirectory = new URL('vendor/mathlive/fonts', location.href).href.replace(/\/$/, '');
  MathfieldElement.soundsDirectory = null;
  try { MathfieldElement.keypressSound = null; MathfieldElement.plonkSound = null; } catch (_) {}

  const SHORTCUTS = { '<=': '\\le', '>=': '\\ge', '!=': '\\ne', '+-': '\\pm', '-+': '\\mp', '->': '\\to', '<-': '\\leftarrow',
    '=>': '\\Rightarrow', '*': '\\times', '~=': '\\approx', '...': '\\ldots' };

  let lines = [];            // [{row, mf}]
  let active = 0;
  let usage = {};
  const undoStack = [], redoStack = [];
  let cur = null, commitTimer = null, sendTimer = null, restoring = false;

  /* ---------- helpers ---------- */
  const stateOf = (mf) => JSON.stringify([mf.position, mf.selection && mf.selection.ranges]);
  const rawLatex = (mf) => mf.getValue('latex-expanded');
  const SLOT_RE = /\\placeholder(?:\[[^\]]*\])?\{([^{}]*)\}/g;
  function readArg(s, i) {                       // one TeX argument starting at i -> [text, next] | null
    while (s[i] === ' ') i++;
    if (i >= s.length) return null;
    if (s[i] === '{') {
      let d = 0;
      for (let j = i; j < s.length; j++) {
        if (s[j] === '\\') { j++; continue; }
        if (s[j] === '{') d++;
        else if (s[j] === '}' && --d === 0) return [s.slice(i + 1, j), j + 1];
      }
      return null;
    }
    if (s[i] === '\\') { let j = i + 1; if (/[A-Za-z]/.test(s[j] || '')) { while (/[A-Za-z]/.test(s[j] || '')) j++; } else j++; return [s.slice(i, j), j]; }
    return [s[i], i + 1];
  }
  function braceArgs(s) {                        // \frac12 -> \frac{1}{2},  \sqrt2 -> \sqrt{2}
    const re = /\\(dfrac|tfrac|frac|binom|tbinom|sqrt)(?![A-Za-z])/g;
    let out = '', last = 0, m;
    while ((m = re.exec(s))) {
      let i = m.index + m[0].length, opt = '';
      if (m[1] === 'sqrt' && s[i] === '[') { const e = s.indexOf(']', i); if (e > 0) { opt = s.slice(i, e + 1); i = e + 1; } }
      const a = readArg(s, i); if (!a) continue;
      let text = '\\' + m[1] + opt + '{' + braceArgs(a[0]) + '}', next = a[1];
      if (m[1] !== 'sqrt') { const b = readArg(s, next); if (!b) continue; text += '{' + braceArgs(b[0]) + '}'; next = b[1]; }
      out += s.slice(last, m.index) + text; last = next; re.lastIndex = next;
    }
    return out + s.slice(last);
  }
  const cleanLatex = (mf) => braceArgs(rawLatex(mf).replace(SLOT_RE, (_, inner) => inner || '').replace(/\\!/g, '').trim());
  const slotCount = (mf) => (rawLatex(mf).match(SLOT_RE) || []).length;

  function configure(mf) {
    mf.mathVirtualKeyboardPolicy = 'manual';
    mf.smartFence = true;
    mf.smartMode = false;
    mf.smartSuperscript = true;
    mf.popoverPolicy = 'off';
    mf.defaultMode = 'math';
    mf.inlineShortcuts = SHORTCUTS;
    try { mf.menuItems = []; } catch (_) {}
  }

  /* ---------- lines ---------- */
  function renumber() {
    lines.forEach((l, i) => { l.row.querySelector('.num').textContent = i + 1; });
    document.body.classList.toggle('empty', lines.length === 1 && !lines[0].mf.value);
  }
  function setActive(i) {
    active = Math.max(0, Math.min(lines.length - 1, i));
    lines.forEach((l, k) => l.row.classList.toggle('active', k === active));
    send({ t: 'active', i: active });
  }
  function makeLine(latex = '', ref = null) {
    const row = document.createElement('div'); row.className = 'line';
    row.innerHTML = '<div class="gutter"><button class="cp" title="Copy this line as LaTeX" tabindex="-1">⧉</button><span class="num"></span></div>';
    const mf = document.createElement('math-field');
    row.appendChild(mf);
    linesEl.insertBefore(row, ref);          // MathLive must be mounted before it can be configured
    configure(mf);
    const L = { row, mf };
    if (latex) mf.setValue(latex, { silenceNotifications: true });
    mf.addEventListener('input', () => { if (!restoring) changed(); });
    mf.addEventListener('move-out', (e) => e.preventDefault());     // MathLive must never hand focus to another line by itself
    mf.addEventListener('focusin', () => { setActive(lines.indexOf(L)); });
    mf.addEventListener('keydown', (e) => onKey(e, L), true);
    mf.addEventListener('paste', (e) => onPaste(e, L), true);
    mf.addEventListener('click', () => setTimeout(updateSuggest, 0));
    row.querySelector('.cp').addEventListener('mousedown', (e) => e.preventDefault());
    row.querySelector('.cp').addEventListener('click', () => send({ t: 'copyline', i: lines.indexOf(L) }));
    return L;
  }
  function insertLine(index, latex = '', focus = true) {
    const ref = lines[index] ? lines[index].row : null;
    const L = makeLine(latex, ref);
    lines.splice(index, 0, L);
    renumber();
    if (focus) { L.mf.focus(); setActive(index); }
    return L;
  }
  function removeLine(index) {
    if (lines.length <= 1) { lines[0].mf.setValue('', { silenceNotifications: true }); return; }
    lines[index].row.remove(); lines.splice(index, 1); renumber();
    const t = Math.min(index, lines.length - 1);
    lines[t].mf.focus(); lines[t].mf.executeCommand('moveToMathfieldEnd'); setActive(t);
  }
  const focusLine = (i, where) => {
    if (i < 0 || i >= lines.length) return false;
    const mf = lines[i].mf; mf.focus();
    mf.executeCommand(where === 'start' ? 'moveToMathfieldStart' : 'moveToMathfieldEnd');
    setActive(i); return true;
  };

  /* ---------- document-level undo / redo ---------- */
  const snap = () => ({ lines: lines.map((l) => l.mf.getValue('latex-expanded')), active, pos: lines[active] ? lines[active].mf.position : 0 });
  const sameDoc = (a, b) => a && b && a.lines.length === b.lines.length && a.lines.every((v, i) => v === b.lines[i]);
  function commitNow() {
    clearTimeout(commitTimer); commitTimer = null;
    const s = snap();
    if (sameDoc(s, cur)) { cur = s; return; }
    if (cur) { undoStack.push(cur); if (undoStack.length > 400) undoStack.shift(); }
    cur = s; redoStack.length = 0;
  }
  function restore(s) {
    restoring = true;
    while (lines.length > s.lines.length) { lines[lines.length - 1].row.remove(); lines.pop(); }
    while (lines.length < s.lines.length) insertLine(lines.length, '', false);
    s.lines.forEach((v, i) => { if (lines[i].mf.getValue('latex-expanded') !== v) lines[i].mf.setValue(v, { silenceNotifications: true }); });
    renumber();
    const i = Math.min(s.active, lines.length - 1);
    lines[i].mf.focus(); setActive(i);
    try { lines[i].mf.position = s.pos; } catch (_) {}
    restoring = false; hideSuggest(); pushDoc();
  }
  function undo() { commitNow(); if (!undoStack.length) return; redoStack.push(cur); cur = undoStack.pop(); restore(cur); }
  function redo() { commitNow(); if (!redoStack.length) return; undoStack.push(cur); cur = redoStack.pop(); restore(cur); }

  function changed() {
    clearTimeout(commitTimer); commitTimer = setTimeout(commitNow, 450);
    schedulePush(); updateSuggest(); renumber();
  }
  function schedulePush() { clearTimeout(sendTimer); sendTimer = setTimeout(pushDoc, 30); }
  function pushDoc() {
    clearTimeout(sendTimer);
    send({ t: 'doc', lines: lines.map((l) => cleanLatex(l.mf)), slots: lines.reduce((a, l) => a + slotCount(l.mf), 0), active });
  }

  /* ---------- inserting ---------- */
  const A = () => lines[active] || lines[lines.length - 1];
  function insertTex(tex) {
    const mf = A().mf; mf.focus();
    mf.insert(tex, { format: 'latex', insertionMode: 'replaceSelection', selectionMode: 'placeholder', focus: true, feedback: false, scrollIntoView: true });
    changed(); commitNow();
  }
  function typeText(s) {
    const mf = A().mf; mf.focus();
    mf.executeCommand(['typedText', s, { focus: true, feedback: false, simulateKeystroke: true }]);
    changed();
  }
  const guarded = (mf, cmd) => mf.executeCommand(cmd);
  const depthAt = (mf) => { try { const i = mf.getElementInfo(Math.max(0, mf.position - 1)); return i && i.depth || 0; } catch (_) { return 0; } };
  function tabNav(mf, dir) {
    const before = stateOf(mf), saved = JSON.parse(JSON.stringify(mf.selection));
    mf.executeCommand(dir > 0 ? 'moveToNextPlaceholder' : 'moveToPreviousPlaceholder');
    const r = mf.selection.ranges[0];
    if (stateOf(mf) !== before && r[0] !== r[1] && /placeholder/.test(mf.getValue(r[0], r[1], 'latex'))) return;   // landed on an empty slot
    try { mf.selection = saved; } catch (_) {}
    if (depthAt(mf) > 0) {                       // inside a template: hop to the next/previous slot, filled or not
      const rr = mf.selection.ranges[0];
      mf.position = dir > 0 ? Math.max(rr[0], rr[1]) : Math.min(rr[0], rr[1]);
      mf.executeCommand(dir > 0 ? 'moveToGroupEnd' : 'moveToGroupStart');
      mf.executeCommand(dir > 0 ? 'moveToNextChar' : 'moveToPreviousChar');
      if (stateOf(mf) !== before) return;
    }
    if (dir > 0) { if (!focusLine(active + 1, 'start')) { insertLine(lines.length, ''); commitNow(); } }
    else focusLine(active - 1, 'end');
  }
  function collapseSelection(mf) {
    const r = mf.selection && mf.selection.ranges && mf.selection.ranges[0];
    if (r) mf.position = Math.max(r[0], r[1]);
  }

  /* ---------- keyboard ---------- */
  function onKey(e, L) {
    const mf = L.mf; const k = e.key; const mod = e.ctrlKey || e.metaKey;
    if (!acEl.hidden) {
      if (k === 'ArrowDown') { moveSel(1); return stop(e); }
      if (k === 'ArrowUp') { moveSel(-1); return stop(e); }
      if (k === 'Enter' || (k === 'Tab' && !e.shiftKey)) { acceptSuggest(); return stop(e); }
      if (k === 'Escape') { hideSuggest(true); return stop(e); }
    }
    if (mod && !e.altKey && (k === 'z' || k === 'Z')) { e.shiftKey ? redo() : undo(); return stop(e); }
    if (mod && (k === 'y' || k === 'Y')) { redo(); return stop(e); }
    if (e.altKey || (mod && k !== 'Enter')) return;
    if (k === 'Tab') { tabNav(mf, e.shiftKey ? -1 : 1); changed(); return stop(e); }
    if (k === 'Enter') {
      if (e.shiftKey && inArray(mf) && mf.executeCommand('addRowAfter') !== false) { changed(); return stop(e); }
      const i = lines.indexOf(L); insertLine(i + 1, ''); commitNow(); schedulePush(); return stop(e);
    }
    const empty = !mf.value;
    if ((k === 'Backspace' || k === 'Delete') && empty && lines.length > 1) { const i = lines.indexOf(L); removeLine(i); if (k === 'Backspace' && i > 0) { lines[i - 1].mf.executeCommand('moveToMathfieldEnd'); } commitNow(); schedulePush(); return stop(e); }
    if (e.shiftKey) return;
    if (k === 'ArrowUp' || k === 'ArrowDown') {
      const b = stateOf(mf);
      mf.executeCommand(k === 'ArrowUp' ? 'moveUp' : 'moveDown');
      if (stateOf(mf) === b) focusLine(lines.indexOf(L) + (k === 'ArrowUp' ? -1 : 1), 'end');
      return stop(e);
    }
    if (k === 'ArrowLeft' && mf.selectionIsCollapsed && mf.position === 0 && lines.indexOf(L) > 0) { focusLine(lines.indexOf(L) - 1, 'end'); return stop(e); }
    if (k === 'ArrowRight' && mf.selectionIsCollapsed && mf.position >= mf.lastOffset && lines.indexOf(L) < lines.length - 1) { focusLine(lines.indexOf(L) + 1, 'start'); return stop(e); }
  }
  const stop = (e) => { e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); };
  function inArray(mf) { const b = mf.getValue(0, mf.position, 'latex'); return (b.match(/\\begin\{/g) || []).length > (b.match(/\\end\{/g) || []).length; }

  function onPaste(e, L) {
    const txt = (e.clipboardData || window.clipboardData).getData('text/plain') || '';
    if (!/\n/.test(txt.trim())) return;
    stop(e);
    const parts = txt.split(/\r?\n/).map((s) => s.trim().replace(/^\$\$?|\$\$?$/g, '').replace(/^\\\[|\\\]$/g, '').replace(/\\\\\s*$/, '').trim()).filter((s) => s && !/^\\(begin|end)\{(align|gather|equation)\*?\}$/.test(s));
    let i = lines.indexOf(L);
    parts.forEach((p, n) => { if (n === 0 && !L.mf.value) L.mf.setValue(p); else { insertLine(i + 1, p, false); i++; } });
    commitNow(); renumber(); pushDoc();
  }

  /* ---------- smart autocomplete ---------- */
  const AC = window.MB_AC || [];
  const markupCache = new Map();
  let sugg = [], sel = 0, dismissedFor = null, curWord = '';
  const markup = (tex) => {
    if (!markupCache.has(tex)) markupCache.set(tex, window.MathLive.convertLatexToMarkup(tex, { defaultMode: 'inline-math' }));
    return markupCache.get(tex);
  };
  function wordBeforeCaret(mf) {
    if (!mf.selectionIsCollapsed || mf.position < 2) return null;
    const before = mf.getValue(0, mf.position, 'latex');
    const m = before.match(/(?:^|[^A-Za-z\\])([a-z]{2,10})$/);
    if (!m) return null;
    if (/\\text\{[^}]*$/.test(before)) return null;
    return { word: m[1], before };
  }
  function inScript(before) {
    const st = [];
    for (let i = 0; i < before.length; i++) {
      const c = before[i];
      if (c === '\\') { i++; continue; }
      if (c === '{') st.push(before[i - 1] === '^' || before[i - 1] === '_');
      else if (c === '}') st.pop();
    }
    return st.some(Boolean);
  }
  function rank(word, ctx) {
    const out = [];
    AC.forEach((e, order) => {
      let best = 9;
      for (const kw of e.kw) {
        if (kw === word) best = Math.min(best, 0);
        else if (word.length >= 3 && kw.startsWith(word)) best = Math.min(best, 1 + (kw.length - word.length) * 0.01);
      }
      if (best === 9) return;
      if (ctx.script && e.big) return;
      out.push({ e, s: best - Math.min(0.4, (usage[e.id] || 0) * 0.05), order });
    });
    out.sort((a, b) => a.s - b.s || a.order - b.order);
    return out.slice(0, 7).map((x) => x.e);
  }
  function updateSuggest() {
    const L = A(); if (!L || document.activeElement !== L.mf) return hideSuggest();
    const w = wordBeforeCaret(L.mf);
    if (!w) return hideSuggest();
    if (dismissedFor === w.word + '@' + L.mf.position) return;
    const list = rank(w.word, { script: inScript(w.before) });
    if (!list.length) return hideSuggest();
    sugg = list; sel = 0; curWord = w.word; renderSuggest(L);
  }
  function renderSuggest(L) {
    acEl.innerHTML = '';
    sugg.forEach((e, i) => {
      const d = document.createElement('div'); d.className = 'item' + (i === sel ? ' sel' : '');
      d.innerHTML = '<span class="pv">' + markup(e.pv) + '</span><span class="nm"></span>';
      d.querySelector('.nm').textContent = e.name;
      d.addEventListener('mousedown', (ev) => { ev.preventDefault(); sel = i; acceptSuggest(); });
      acEl.appendChild(d);
    });
    const f = document.createElement('div'); f.className = 'foot'; f.textContent = '↑↓ choose · Enter insert · Esc dismiss'; acEl.appendChild(f);
    acEl.hidden = false; positionSuggest(L);
  }
  function positionSuggest(L) {
    const mf = L.mf; const rowR = L.row.getBoundingClientRect();
    let x = rowR.left + 80;
    try { const info = mf.getElementInfo(mf.position - 1); if (info && info.bounds) x = info.bounds.left; } catch (_) {}
    const below = window.innerHeight - rowR.bottom - 8, above = rowR.top - 8;
    const useBelow = below >= Math.min(acEl.scrollHeight, 170) || below >= above;   // prefer below the line
    acEl.style.maxHeight = Math.max(80, Math.min(330, useBelow ? below : above)) + 'px';
    const w = acEl.offsetWidth, h = acEl.offsetHeight;
    x = Math.max(8, Math.min(x, window.innerWidth - w - 8));
    const y = useBelow ? rowR.bottom + 3 : Math.max(4, rowR.top - h - 3);   // never covers the line being edited
    acEl.style.left = x + 'px'; acEl.style.top = y + 'px';
  }
  function moveSel(d) {
    sel = (sel + d + sugg.length) % sugg.length;
    [...acEl.querySelectorAll('.item')].forEach((n, i) => n.classList.toggle('sel', i === sel));
    const n = acEl.querySelectorAll('.item')[sel]; if (n && n.scrollIntoView) n.scrollIntoView({ block: 'nearest' });
  }
  function hideSuggest(remember) {
    if (remember) { const L = A(); dismissedFor = curWord + '@' + L.mf.position; }
    acEl.hidden = true; sugg = [];
  }
  function acceptSuggest() {
    const e = sugg[sel]; if (!e) return hideSuggest();
    const mf = A().mf; const n = curWord.length;
    hideSuggest();
    for (let i = 0; i < n; i++) mf.executeCommand('deleteBackward');
    usage[e.id] = (usage[e.id] || 0) + 1; send({ t: 'usage', id: e.id });
    insertTex(e.tex);
  }

  /* ---------- public API (called by the native window) ---------- */
  window.MB = {
    insert: insertTex, type: typeText, undo, redo,
    cmd(name) {
      const mf = A().mf; mf.focus();
      switch (name) {
        case 'backspace': mf.executeCommand('deleteBackward'); changed(); break;
        case 'delete': mf.executeCommand('deleteForward'); changed(); break;
        case 'deselect': collapseSelection(mf); break;
        case 'nextSlot': tabNav(mf, 1); break;
        case 'prevSlot': tabNav(mf, -1); break;
        case 'newLine': insertLine(active + 1, ''); commitNow(); schedulePush(); break;
        case 'deleteLine': removeLine(active); commitNow(); schedulePush(); break;
        case 'addRow': mf.executeCommand('addRowAfter'); changed(); break;
        case 'addCol': mf.executeCommand('addColumnAfter'); changed(); break;
        case 'delRow': mf.executeCommand('removeRow'); changed(); break;
        case 'delCol': mf.executeCommand('removeColumn'); changed(); break;
        case 'clearPage': lines.slice(1).forEach((l) => l.row.remove()); lines = lines.slice(0, 1); lines[0].mf.setValue('', { silenceNotifications: true }); renumber(); setActive(0); lines[0].mf.focus(); commitNow(); pushDoc(); break;
      }
    },
    focus() { A().mf.focus(); },
    load(arr) {
      restoring = true;
      lines.forEach((l) => l.row.remove()); lines = [];
      (arr && arr.length ? arr : ['']).forEach((v, i) => insertLine(i, v, false));
      restoring = false; setActive(0); renumber(); cur = snap(); undoStack.length = 0; redoStack.length = 0; pushDoc();
    },
    init(opts) { usage = opts.usage || {}; this.load(opts.lines || []); this.focus(); },
    state() { return { lines: lines.map((l) => cleanLatex(l.mf)), raw: lines.map((l) => rawLatex(l.mf)), active, suggest: acEl.hidden ? null : sugg.map((s) => s.name), undo: undoStack.length, redo: redoStack.length,
      pos: A().mf.position, sel: A().mf.selection.ranges, activeIsMf: document.activeElement === A().mf }; },
    eachKeyCheck() { return lines.length; },
  };
  window.addEventListener('resize', () => { if (!acEl.hidden) positionSuggest(A()); });
  document.addEventListener('mousedown', (e) => { if (!acEl.contains(e.target)) hideSuggest(); });
  window.MB.load(['']);
  send({ t: 'ready' });
})();
