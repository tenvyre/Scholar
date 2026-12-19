/* O LEVEL MASTERY — local post-mock diagnosis builder.
   Dependency-free browser global (window.OLM_REPORT) and CommonJS export.
   Pure: uses only the supplied payload; invents no marks, topics, spec codes
   or refs. The diagnosis is deterministic and evidence-based: every claim
   points at a chapter, spec code or question ref supplied in the payload. */
(function () {
  'use strict';

  var HEADLINE_MAX = 300;
  var OVERVIEW_MAX = 500;
  var LINE_MAX = 300;
  var NOTE_MAX = 240;
  var FOCUS_MAX = 400;
  var REF_MAX = 80;
  var TITLE_MAX = 200;
  var MAX_ITEMS = 6;
  var MAX_NOTES = 12;
  var SPEC_CODE_RE = /^\d+\.\d+[A-Z]?$/;

  var NO_MARKS_HEADLINE = 'No marks recorded yet \u2014 mark your answers to unlock the chapter and spec diagnosis.';
  var NO_MARKS_OVERVIEW = 'No marks are recorded yet, so this report cannot diagnose a chapter or spec. Mark the answered parts or record marks from the printed scheme, then rebuild the report.';

  var STOP_WORDS = (function () {
    var words = [
      'allow', 'allowed', 'accept', 'accepted', 'credit', 'credited', 'award', 'awarded',
      'mark', 'marks', 'point', 'points', 'answer', 'answers', 'correct', 'correctly',
      'candidate', 'response', 'ignore', 'ignored', 'reject', 'rejected', 'penalise',
      'penalised', 'ecf', 'ora', 'seen', 'unclear', 'contradiction', 'contradicts',
      'neutral', 'benefit', 'doubt', 'must', 'should', 'required', 'require', 'requires',
      'stated', 'state', 'states', 'describe', 'explain', 'explains', 'calculate', 'give',
      'gives', 'given', 'using', 'used', 'use', 'uses', 'also', 'only', 'with', 'from',
      'that', 'this', 'these', 'those', 'their', 'there', 'then', 'than', 'when', 'where',
      'which', 'what', 'into', 'onto', 'over', 'under', 'each', 'every', 'both', 'all',
      'some', 'more', 'most', 'less', 'least', 'such', 'same', 'other', 'another', 'about',
      'above', 'below', 'between', 'through', 'during', 'before', 'after', 'while',
      'because', 'therefore', 'however', 'example', 'etc', 'one', 'two', 'three', 'four',
      'five', 'six', 'seven', 'eight', 'nine', 'ten', 'part', 'parts', 'value', 'values',
      'number', 'numbers', 'total', 'alternative', 'equivalent', 'stated', 'ignore',
      'note', 'notes', 'accept', 'accepts', 'allowance', 'max', 'maximum', 'minimum'
    ];
    var set = {};
    for (var i = 0; i < words.length; i++) set[words[i]] = true;
    return set;
  })();

  var GENERIC_SCHEME_TERMS = {
    'student': true, 'question': true, 'scheme': true, 'paper': true, 'figure': true,
    'table': true, 'graph': true, 'shown': true, 'shows': true, 'following': true,
    'statement': true, 'explanation': true, 'description': true, 'reason': true,
    'reasons': true, 'because': true, 'therefore': true, 'however': true, 'although': true,
    'usually': true, 'normally': true, 'generally': true, 'simply': true, 'clearly': true,
    'something': true, 'anything': true, 'everything': true, 'nothing': true
  };

  function isObject(v) {
    return v !== null && typeof v === 'object' && !Array.isArray(v);
  }

  function hasOwn(obj, key) {
    return Object.prototype.hasOwnProperty.call(obj, key);
  }

  function rawString(v) {
    if (v === null || v === undefined) return '';
    if (typeof v === 'string') return v;
    if (typeof v === 'number' || typeof v === 'boolean') return String(v);
    return '';
  }

  function stripHtml(v) {
    var s = rawString(v);
    s = s.replace(/<!--[\s\S]*?-->/g, ' ');
    s = s.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, ' ');
    s = s.replace(/<(script|style)\b[^>]*>[\s\S]*$/gi, ' ');
    s = s.replace(/<[^>]*>/g, ' ');
    s = s.replace(/[<>]/g, ' ');
    return s;
  }

  function clean(v, maxLen) {
    var s = stripHtml(v).replace(/\s+/g, ' ').trim();
    if (!s) return '';
    if (typeof maxLen === 'number' && maxLen > 0 && s.length > maxLen) {
      if (maxLen === 1) s = s.slice(0, 1);
      else s = s.slice(0, maxLen - 1).replace(/\s+$/g, '') + '\u2026';
    }
    if (typeof maxLen === 'number' && maxLen > 0 && s.length > maxLen) {
      s = s.slice(0, maxLen);
    }
    return s.trim();
  }

  function num(v) {
    if (typeof v === 'number' && isFinite(v)) return v;
    if (typeof v === 'string') {
      var t = v.trim();
      if (t !== '' && /^-?(?:\d+|\d*\.\d+)$/.test(t)) {
        var n = Number(t);
        if (isFinite(n)) return n;
      }
    }
    return null;
  }

  function roundPct(earned, possible) {
    if (earned === null || possible === null || possible <= 0) return 0;
    return Math.round((earned / possible) * 100);
  }

  function fmt(n) {
    if (n === null || n === undefined || !isFinite(n)) return '';
    var rounded = Math.round(n * 10) / 10;
    if (Math.abs(rounded - Math.round(rounded)) < 1e-9) return String(Math.round(rounded));
    return String(rounded);
  }

  function plural(n, one, many) {
    return n === 1 ? one : many;
  }

  function pushUnique(list, value) {
    if (value && list.indexOf(value) === -1) list.push(value);
  }

  function shortTitle(title, maxLen) {
    var s = clean(title, 0);
    if (!s) return '';
    if (s.length <= maxLen) return s;
    var cut = s.slice(0, maxLen - 1);
    var space = cut.lastIndexOf(' ');
    if (space >= Math.floor(maxLen * 0.55)) cut = cut.slice(0, space);
    return cut.replace(/[\s,;:.\-]+$/g, '') + '\u2026';
  }

  function plainForMatch(v) {
    return stripHtml(v)
      .replace(/\*\*|__|`/g, '')
      .replace(/\*/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }

  function escapeRegExp(value) {
    return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function answerHasTerm(answerPlain, key) {
    if (!answerPlain || !key) return false;
    var re = new RegExp('(^|[^a-z0-9])' + escapeRegExp(key) + '([^a-z0-9]|$)');
    return re.test(answerPlain);
  }

  function schemeTerms(scheme, maxTerms) {
    var text = stripHtml(scheme)
      .replace(/\*\*|__|`/g, '')
      .replace(/\[[0-9]+\]/g, ' ');
    var tokens = text.match(/[A-Za-z][A-Za-z'\-\u2019]{2,}/g) || [];
    var seen = {};
    var out = [];
    for (var i = 0; i < tokens.length; i++) {
      var label = tokens[i].replace(/[\u2019]/g, "'");
      var key = label.toLowerCase();
      if (key.length < 3) continue;
      if (key.length === 3 && !/^[A-Z]{2,3}$/.test(label)) continue;
      if (STOP_WORDS[key] || GENERIC_SCHEME_TERMS[key]) continue;
      if (seen[key]) continue;
      seen[key] = true;
      out.push({ key: key, label: label });
      if (out.length >= (maxTerms || 18)) break;
    }
    return out;
  }

  function normaliseChapters(rawChapters, questions) {
    var map = {};
    var order = [];
    function add(row) {
      if (!row || !row.name) return;
      var name = clean(row.name, 120);
      if (!name) return;
      var earned = num(row.earned);
      var possible = num(row.possible);
      if (earned === null) earned = 0;
      if (possible === null) possible = 0;
      if (possible <= 0) return;
      var key = name.toLowerCase();
      if (!map[key]) {
        map[key] = {
          name: name,
          earned: 0,
          possible: 0,
          accuracy: 0,
          parts: 0,
          refs: []
        };
        order.push(key);
      }
      var item = map[key];
      item.earned += earned;
      item.possible += possible;
      item.parts += Math.max(0, Math.round(num(row.parts) || 0));
      if (Array.isArray(row.refs)) {
        row.refs.forEach(function (ref) {
          pushUnique(item.refs, clean(ref, REF_MAX));
        });
      }
    }
    if (Array.isArray(rawChapters)) {
      for (var i = 0; i < rawChapters.length; i++) {
        var raw = rawChapters[i];
        if (!isObject(raw)) continue;
        add({
          name: raw.name || raw.chapter || raw.topic,
          earned: raw.earned,
          possible: raw.possible,
          parts: raw.parts,
          refs: raw.refs
        });
      }
    }
    if (!order.length) {
      for (var j = 0; j < questions.length; j++) {
        var q = questions[j];
        if (q.awarded === null || q.marks === null || q.marks <= 0) continue;
        var chapterName = q.chapter || 'Mixed / synoptic';
        var key = chapterName.toLowerCase();
        if (!map[key]) {
          map[key] = { name: chapterName, earned: 0, possible: 0, accuracy: 0, parts: 0, refs: [] };
          order.push(key);
        }
        var item = map[key];
        item.earned += q.awarded;
        item.possible += q.marks;
        item.parts += 1;
        if (q.ref) pushUnique(item.refs, q.ref);
      }
    }
    return order.map(function (key) {
      var item = map[key];
      item.accuracy = roundPct(item.earned, item.possible);
      return item;
    }).filter(function (item) { return item.possible > 0; });
  }

  function normaliseSpecs(rawSpecs, questions) {
    var map = {};
    var order = [];
    function add(row) {
      if (!row || !row.code) return;
      var code = clean(row.code, 20).trim();
      if (!SPEC_CODE_RE.test(code)) return;
      var earned = num(row.earned);
      var possible = num(row.possible);
      if (earned === null) earned = 0;
      if (possible === null) possible = 0;
      if (possible <= 0) return;
      if (!map[code]) {
        map[code] = {
          code: code,
          title: clean(row.title, TITLE_MAX) || code,
          chapter: clean(row.chapter, 120) || 'Mixed / synoptic',
          earned: 0,
          possible: 0,
          accuracy: 0,
          parts: 0,
          refs: []
        };
        order.push(code);
      }
      var item = map[code];
      item.earned += earned;
      item.possible += possible;
      item.parts += Math.max(0, Math.round(num(row.parts) || 0));
      if (Array.isArray(row.refs)) {
        row.refs.forEach(function (ref) {
          pushUnique(item.refs, clean(ref, REF_MAX));
        });
      }
      if ((!item.title || item.title === code) && clean(row.title, TITLE_MAX)) {
        item.title = clean(row.title, TITLE_MAX);
      }
    }
    if (Array.isArray(rawSpecs)) {
      for (var i = 0; i < rawSpecs.length; i++) {
        if (isObject(rawSpecs[i])) add(rawSpecs[i]);
      }
    }
    if (!order.length) {
      for (var j = 0; j < questions.length; j++) {
        var q = questions[j];
        if (q.awarded === null || q.marks === null || q.marks <= 0) continue;
        for (var k = 0; k < q.spec.length; k++) {
          var code = q.spec[k];
          if (!SPEC_CODE_RE.test(code)) continue;
          if (!map[code]) {
            map[code] = {
              code: code,
              title: code,
              chapter: q.chapter || 'Mixed / synoptic',
              earned: 0,
              possible: 0,
              accuracy: 0,
              parts: 0,
              refs: []
            };
            order.push(code);
          }
          var item = map[code];
          item.earned += q.awarded;
          item.possible += q.marks;
          item.parts += 1;
          if (q.ref) pushUnique(item.refs, q.ref);
        }
      }
    }
    return order.map(function (code) {
      var item = map[code];
      item.accuracy = roundPct(item.earned, item.possible);
      return item;
    }).filter(function (item) { return item.possible > 0; });
  }

  function normaliseQuestions(rawQuestions) {
    var questions = [];
    if (!Array.isArray(rawQuestions)) return questions;
    for (var i = 0; i < rawQuestions.length; i++) {
      var raw = rawQuestions[i];
      if (!isObject(raw)) continue;
      var marks = num(raw.marks);
      var awarded = num(raw.awarded);
      if (marks !== null && marks <= 0) marks = 0;
      var hasAnswerField = hasOwn(raw, 'answer');
      var answer = clean(raw.answer, 0);
      var ref = clean(raw.ref, REF_MAX);
      var chapter = clean(raw.chapter || raw.topic || 'Mixed / synoptic', 120);
      var specs = [];
      if (Array.isArray(raw.spec)) {
        for (var s = 0; s < raw.spec.length; s++) {
          var code = clean(raw.spec[s], 20).trim();
          if (SPEC_CODE_RE.test(code)) pushUnique(specs, code);
        }
      }
      var unanswered = answer === '' && !(awarded !== null && awarded > 0);
      if (!hasAnswerField && awarded !== null && awarded > 0) unanswered = false;
      var flagged = raw.flagged === true || raw.flagged === 1 || raw.flagged === 'true';
      questions.push({
        index: i,
        ref: ref,
        chapter: chapter,
        spec: specs,
        question: clean(raw.question, 700),
        scheme: clean(raw.scheme, 900),
        answer: answer,
        marks: marks === null ? 0 : marks,
        awarded: awarded,
        unanswered: unanswered,
        hasAnswer: answer !== '',
        flagged: flagged,
        timeSec: num(raw.timeSec),
        pageTurns: num(raw.pageTurns),
        revisions: num(raw.revisions)
      });
    }
    return questions;
  }

  function findSpecParts(specs, code) {
    var out = [];
    for (var i = 0; i < specs.length; i++) {
      if (specs[i].spec.indexOf(code) !== -1) out.push(specs[i]);
    }
    return out;
  }

  function missingTermsFor(q) {
    if (!q || !q.scheme) return { terms: [], present: [], missing: [] };
    var terms = schemeTerms(q.scheme, 18);
    var answerPlain = plainForMatch(q.answer);
    var present = [];
    var missing = [];
    for (var i = 0; i < terms.length; i++) {
      if (answerHasTerm(answerPlain, terms[i].key)) present.push(terms[i]);
      else missing.push(terms[i]);
    }
    return { terms: terms, present: present, missing: missing };
  }

  function quoteTerms(terms, count) {
    var labels = [];
    for (var i = 0; i < terms.length && labels.length < count; i++) {
      labels.push("'" + terms[i].label + "'");
    }
    return labels.join(', ');
  }

  function evidenceForPart(q) {
    if (!q) return '';
    if (q.unanswered) {
      return q.ref + ' was left blank, so the cause is unknown; redo it against the printed scheme first.';
    }
    if (q.scheme) {
      var info = missingTermsFor(q);
      if (!info.terms.length) {
        return q.ref + ' (' + fmt(q.awarded) + '/' + fmt(q.marks) + ') lost marks; compare the working step by step with the printed scheme.';
      }
      if (info.missing.length) {
        if (info.present.length) {
          return q.ref + ' (' + fmt(q.awarded) + '/' + fmt(q.marks) + ") uses '" + info.present[0].label +
            "' but omits the scheme terms " + quoteTerms(info.missing, 2) + '.';
        }
        return q.ref + ' (' + fmt(q.awarded) + '/' + fmt(q.marks) + ') does not include the scheme terms ' +
          quoteTerms(info.missing, 3) + '.';
      }
      return q.ref + ' (' + fmt(q.awarded) + '/' + fmt(q.marks) + ') has the scheme vocabulary but still lost marks; check precision or units against the scheme.';
    }
    return q.ref + ' (' + fmt(q.awarded) + '/' + fmt(q.marks) + ') lost marks; compare the answer with the printed scheme to name the missing point.';
  }

  function missingList(label, items, emptyText) {
    var out = [];
    for (var i = 0; i < items.length; i++) pushUnique(out, clean(items[i], label === 'notes' ? NOTE_MAX : LINE_MAX));
    if (!out.length) {
      var fallback = clean(emptyText, label === 'notes' ? NOTE_MAX : LINE_MAX);
      if (fallback) out.push(fallback);
    }
    return out.slice(0, MAX_ITEMS);
  }

  function pickFocus(specs, questions) {
    var weak = specs.filter(function (s) { return s.accuracy < 100; });
    if (!weak.length) return null;
    weak.sort(function (a, b) {
      return (a.accuracy - b.accuracy) ||
        (b.possible - a.possible) ||
        (b.parts - a.parts) ||
        a.code.localeCompare(b.code);
    });
    var spec = weak[0];
    var parts = findSpecParts(questions, spec.code).filter(function (q) {
      return q.awarded !== null && q.marks > 0 && q.awarded < q.marks;
    });
    parts.sort(function (a, b) {
      var ra = a.awarded / a.marks;
      var rb = b.awarded / b.marks;
      return (ra - rb) || (a.index - b.index);
    });
    var part = parts[0] || null;
    var refs = spec.refs.slice(0, 4).join(', ');
    var why = 'Spec ' + spec.code + ' lost ' + fmt(spec.possible - spec.earned) + ' of ' + fmt(spec.possible) +
      ' marks across ' + (refs || 'this paper') + '. ' + (part ? evidenceForPart(part) : '');
    var action = 'Build the targeted lesson for ' + spec.code + ', then redo ' +
      (refs || 'the part') + ' with the printed scheme covered in 10 minutes.';
    return {
      chapter: spec.chapter,
      code: spec.code,
      title: spec.title,
      accuracy: spec.accuracy,
      earned: spec.earned,
      possible: spec.possible,
      refs: spec.refs.slice(0, 6),
      why: clean(why, FOCUS_MAX),
      action: clean(action, FOCUS_MAX)
    };
  }

  function chaptersFromSpecs(specs) {
    var map = {};
    var order = [];
    for (var i = 0; i < specs.length; i++) {
      var spec = specs[i];
      var name = spec.chapter || 'Mixed / synoptic';
      if (!map[name]) {
        map[name] = { name: name, earned: 0, possible: 0, accuracy: 0, parts: 0, refs: [] };
        order.push(name);
      }
      var row = map[name];
      row.earned += spec.earned;
      row.possible += spec.possible;
      row.parts += spec.parts;
      for (var r = 0; r < spec.refs.length; r++) pushUnique(row.refs, spec.refs[r]);
    }
    return order.map(function (name) {
      var row = map[name];
      row.accuracy = roundPct(row.earned, row.possible);
      return row;
    });
  }

  function build(payload) {
    var p = isObject(payload) ? payload : {};
    var scoreSrc = isObject(p.score) ? p.score : {};
    var rawQuestions = Array.isArray(p.questions) ? p.questions : [];
    var questions = normaliseQuestions(rawQuestions);
    var chapters = normaliseChapters(p.chapters, questions);
    var specs = normaliseSpecs(p.specs, questions);
    if (!chapters.length && specs.length) chapters = chaptersFromSpecs(specs);

    var derivedScored = 0;
    var derivedPossible = 0;
    var derivedMarked = 0;
    for (var i = 0; i < questions.length; i++) {
      var q = questions[i];
      if (q.awarded !== null && q.marks > 0) {
        derivedMarked += 1;
        derivedScored += q.awarded;
        derivedPossible += q.marks;
      }
    }
    var scored = num(scoreSrc.scored);
    var markedPossible = num(scoreSrc.markedPossible);
    var markedCount = num(scoreSrc.markedCount);
    if (scored === null) scored = derivedScored;
    if (markedPossible === null) markedPossible = derivedPossible;
    if (markedCount === null) markedCount = derivedMarked;
    if (scored < 0) scored = 0;
    if (markedPossible < 0) markedPossible = 0;
    if (markedCount < 0) markedCount = 0;
    var markedPct = roundPct(scored, markedPossible);

    var focus = pickFocus(specs, questions);
    var sortedChapters = chapters.slice().sort(function (a, b) {
      return (a.accuracy - b.accuracy) ||
        (b.possible - a.possible) ||
        a.name.localeCompare(b.name);
    });
    var sortedSpecs = specs.slice().sort(function (a, b) {
      return (a.accuracy - b.accuracy) ||
        (b.possible - a.possible) ||
        a.code.localeCompare(b.code);
    });
    var weakSpecs = sortedSpecs.filter(function (s) { return s.accuracy < 100; });
    var secureSpecs = specs.filter(function (s) { return s.accuracy >= 80; }).sort(function (a, b) {
      return (b.accuracy - a.accuracy) || (b.possible - a.possible) || a.code.localeCompare(b.code);
    });
    var fullParts = questions.filter(function (q) {
      return q.awarded !== null && q.marks > 0 && q.awarded >= q.marks;
    });
    var blankParts = questions.filter(function (q) { return q.unanswered; });
    var answeredUnmarked = questions.filter(function (q) {
      return !q.unanswered && q.awarded === null && q.marks > 0;
    });
    var hasMarks = markedCount > 0 && markedPossible > 0;

    /* ---- headline and overview ---- */
    var headline;
    var overview;
    if (!hasMarks) {
      headline = NO_MARKS_HEADLINE;
      overview = NO_MARKS_OVERVIEW;
    } else {
      var weakChapter = sortedChapters.length ? sortedChapters[0] : null;
      var strongChapter = sortedChapters.length > 1 ? sortedChapters[sortedChapters.length - 1] : null;
      if (focus && sortedChapters.length === 1) {
        headline = 'Only ' + sortedChapters[0].name + ' was sampled; spec ' + focus.code +
          ' (' + shortTitle(focus.title, 70) + ') is the priority at ' + focus.accuracy + '%.';
        var chapterSpecs = specs.filter(function (s) { return s.chapter === sortedChapters[0].name; });
        var strongestSpec = chapterSpecs.slice().sort(function (a, b) {
          return (b.accuracy - a.accuracy) || (b.possible - a.possible) || a.code.localeCompare(b.code);
        })[0] || null;
        var strengthText = strongestSpec && strongestSpec.code === focus.code
          ? 'it is also the only marked spec in that chapter'
          : (strongestSpec
            ? 'the strongest is spec ' + strongestSpec.code + ' at ' + strongestSpec.accuracy + '% (' +
              fmt(strongestSpec.earned) + '/' + fmt(strongestSpec.possible) + ')'
            : 'no other spec point was marked');
        overview = 'Only ' + sortedChapters[0].name + ' was marked on this paper (' +
          fmt(sortedChapters[0].parts) + ' ' + plural(sortedChapters[0].parts, 'part', 'parts') + ', ' +
          fmt(sortedChapters[0].possible) + ' marks), so it cannot compare chapters across the course. ' +
          'Within that chapter, the weakest spec is ' + focus.code + ' (' + shortTitle(focus.title, 80) +
          ') at ' + focus.accuracy + '% (' + fmt(focus.earned) + '/' + fmt(focus.possible) + '); ' +
          strengthText + '. Unmarked parts are excluded.';
      } else if (focus && weakChapter) {
        headline = weakChapter.name + ' is the weakest chapter (' + weakChapter.accuracy +
          '%); start with spec ' + focus.code + ' (' + shortTitle(focus.title, 70) + ') at ' + focus.accuracy + '%.';
        overview = 'Marked work covers ' + sortedChapters.length + ' chapter' + (sortedChapters.length === 1 ? '' : 's') + '. ' +
          'Weakest: ' + weakChapter.name + ' (' + weakChapter.accuracy + '%, ' + fmt(weakChapter.earned) + '/' + fmt(weakChapter.possible) + ')' +
          (strongChapter ? '; strongest: ' + strongChapter.name + ' (' + strongChapter.accuracy + '%, ' + fmt(strongChapter.earned) + '/' + fmt(strongChapter.possible) + ')' : '') +
          '. Priority spec: ' + focus.code + ' (' + shortTitle(focus.title, 80) + ') at ' + focus.accuracy + '% (' +
          fmt(focus.earned) + '/' + fmt(focus.possible) + '). Unmarked parts are excluded from these figures.';
      } else if (specs.length) {
        headline = 'Every marked spec point is secure (' + markedPct + '% on marked parts); no teaching gap found on this paper.';
        overview = 'Marked work covers ' + sortedChapters.length + ' chapter' + (sortedChapters.length === 1 ? '' : 's') + '. ' +
          'Every marked spec point earned full marks, so no single priority gap can be named. ' +
          (strongChapter ? 'Strongest chapter: ' + strongChapter.name + ' (' + strongChapter.accuracy + '%). ' : '') +
          'Test another chapter under timed conditions before assuming the course is secure.';
      } else if (sortedChapters.length) {
        headline = 'Marks are recorded, but no spec-point mapping was supplied; only chapter totals can be diagnosed.';
        overview = 'Marked work covers ' + sortedChapters.length + ' chapter' + (sortedChapters.length === 1 ? '' : 's') +
          ', but no spec code was mapped to the marked parts. Spec wording and a priority spec cannot be named from this payload.';
      } else {
        headline = 'Marks are recorded, but no chapter or spec mapping was supplied for this paper.';
        overview = 'Marks are recorded, but there is no chapter or spec mapping in the payload, so this report can only summarise the marked parts.';
      }
      var overviewClean = clean(overview, OVERVIEW_MAX);
      overview = overviewClean || clean(headline, OVERVIEW_MAX);
    }
    headline = clean(headline, HEADLINE_MAX);

    /* ---- strengths that are actually secure ---- */
    var positives = [];
    if (hasMarks) {
      secureSpecs.slice(0, 3).forEach(function (spec) {
        var refs = spec.refs.slice(0, 4).join(', ');
        positives.push('Secure: spec ' + spec.code + ' (' + shortTitle(spec.title, 80) + ') \u2014 ' +
          fmt(spec.earned) + '/' + fmt(spec.possible) + ' marks' + (refs ? ' across ' + refs : '') + '.');
      });
      if (!positives.length) {
        if (sortedSpecs.length) {
          var bestSpec = sortedSpecs.slice().sort(function (a, b) {
            return (b.accuracy - a.accuracy) || (b.possible - a.possible) || a.code.localeCompare(b.code);
          })[0];
          positives.push('No spec point is secure yet: the best is spec ' + bestSpec.code + ' (' +
            shortTitle(bestSpec.title, 70) + ') at ' + bestSpec.accuracy + '% (' +
            fmt(bestSpec.earned) + '/' + fmt(bestSpec.possible) + ').');
          if (fullParts.length) {
            positives.push(fmt(fullParts.length) + ' marked ' + plural(fullParts.length, 'part', 'parts') +
              ' earned full marks (' + fullParts.slice(0, 4).map(function (x) { return x.ref || '?'; }).join(', ') +
              '), but no spec point is secure across all its parts yet.');
          }
        } else if (fullParts.length) {
          positives.push(fmt(fullParts.length) + ' marked ' + plural(fullParts.length, 'part', 'parts') +
            ' earned full marks (' + fullParts.slice(0, 4).map(function (x) { return x.ref || '?'; }).join(', ') +
            ').');
        } else {
          positives.push('No spec-point mapping was supplied, so no spec-level strength can be named.');
        }
      } else if (secureSpecs.length < 2 && fullParts.length > secureSpecs.length) {
        positives.push(fmt(fullParts.length) + ' marked ' + plural(fullParts.length, 'part', 'parts') +
          ' earned full marks, but only the secure spec' + (secureSpecs.length === 1 ? '' : 's') + ' above can be called a strength.');
      }
    } else {
      positives.push('No strengths can be diagnosed until at least one answer is marked.');
    }
    positives = missingList('positives', positives, 'No secure spec point can be named yet.');

    /* ---- weaknesses with the next action attached ---- */
    var negatives = [];
    if (hasMarks) {
      weakSpecs.slice(0, 4).forEach(function (spec) {
        var parts = findSpecParts(questions, spec.code).filter(function (q) {
          return q.awarded !== null && q.marks > 0 && q.awarded < q.marks;
        }).sort(function (a, b) {
          return ((a.awarded / a.marks) - (b.awarded / b.marks)) || (a.index - b.index);
        });
        var refs = spec.refs.slice(0, 4).join(', ');
        var evidence = evidenceForPart(parts[0] || null);
        negatives.push('Spec ' + spec.code + ' (' + shortTitle(spec.title, 70) + '): lost ' +
          fmt(spec.possible - spec.earned) + ' of ' + fmt(spec.possible) + ' marks across ' +
          (refs || 'this paper') + '. ' + evidence);
      });
      if (!negatives.length) {
        if (specs.length) {
          negatives.push('No marked spec lost marks on this paper. That does not prove the chapter is exam-ready: use a timed paper that samples other chapters.');
        } else {
          negatives.push('No spec codes were mapped to the marked parts, so lost marks cannot be attributed to a spec point. Compare each answer with its printed scheme.');
        }
      }
    } else {
      negatives.push('No marked parts yet, so no weakness can be named. Mark the answered parts first.');
    }
    negatives = missingList('negatives', negatives, 'No weakness can be diagnosed from the current payload.');

    /* ---- next steps ---- */
    var nextSteps = [];
    if (!hasMarks) {
      if (answeredUnmarked.length) {
        nextSteps.push('Mark the answered parts with no recorded mark (' +
          answeredUnmarked.slice(0, 4).map(function (x) { return x.ref || '?'; }).join(', ') +
          ') or record marks from the printed scheme, then rebuild this report.');
      } else if (questions.length) {
        var firstRef = questions[0].ref || '1(a)';
        nextSteps.push('Write an answer for ' + firstRef + ', then mark it with the printed scheme in 5 minutes and rebuild this report.');
      } else {
        nextSteps.push('Answer at least one question, mark it with the printed scheme, then rebuild this report.');
      }
    } else {
      if (focus) {
        var focusRefs = (specs.filter(function (s) { return s.code === focus.code; })[0] || { refs: [] }).refs.slice(0, 3).join(', ');
        nextSteps.push('Build the targeted lesson for spec ' + focus.code + ' (' + shortTitle(focus.title, 70) +
          '), then redo ' + (focusRefs || 'the part') + ' with the printed scheme covered in 10 minutes.');
        var focusParts = findSpecParts(questions, focus.code).filter(function (q) {
          return q.awarded !== null && q.marks > 0 && q.awarded < q.marks;
        });
        if (focusParts.length && focusParts[0].scheme) {
          nextSteps.push('Write the missing scheme points for ' + (focusParts[0].ref || 'the weakest part') +
            ' from memory, then try one new question on ' + focus.code + ' under a 5-minute limit.');
        }
      }
      weakSpecs.slice(1, 3).forEach(function (spec) {
        var refs = spec.refs.slice(0, 3).join(', ');
        nextSteps.push('Redo ' + (refs || 'the parts') + ' for spec ' + spec.code + ' (' + shortTitle(spec.title, 60) +
          ') and tick each printed scheme point your answer matches.');
      });
      if (blankParts.length) {
        nextSteps.push('Write an answer for the blank ' + plural(blankParts.length, 'part', 'parts') + ' (' +
          blankParts.slice(0, 5).map(function (x) { return x.ref || '?'; }).join(', ') +
          '); blank answers score zero even when the topic is known.');
      }
      if (answeredUnmarked.length) {
        nextSteps.push('Mark the answered parts with no recorded mark (' +
          answeredUnmarked.slice(0, 4).map(function (x) { return x.ref || '?'; }).join(', ') +
          ') so the next diagnosis includes them.');
      }
      if (!focus && !specs.length && questions.length) {
        nextSteps.push('Redo ' + questions.slice(0, 4).map(function (x) { return x.ref; }).filter(Boolean).join(', ') +
          ' and tick each printed scheme point; spec mapping is needed before a targeted lesson can be built.');
      }
      if (!focus && specs.length) {
        var allRefs = questions.slice(0, 4).map(function (x) { return x.ref; }).filter(Boolean).join(', ');
        nextSteps.push('Retry ' + (allRefs || 'this paper') +
          ' under timed conditions, then attempt a mixed paper from another chapter to test whether the skill transfers.');
      }
    }
    nextSteps = missingList('nextSteps', nextSteps, 'Attempt one timed question from another chapter and check it with the printed scheme.');

    /* ---- per-question notes as evidence, not the whole report ---- */
    var notes = [];
    for (var n = 0; n < questions.length && notes.length < MAX_NOTES; n++) {
      var question = questions[n];
      if (!question.ref) continue;
      var below = question.awarded !== null && question.marks > 0 && question.awarded < question.marks;
      if (!question.unanswered && !below && !question.flagged) continue;
      var specLabel = question.spec.length ? 'Spec ' + question.spec.slice(0, 2).join('/') : question.chapter;
      var note;
      if (question.unanswered) {
        note = specLabel + ': no answer saved. Write the command-word response, then check it against every scheme point.';
      } else if (below) {
        note = specLabel + ' \u2014 ' + fmt(question.awarded) + '/' + fmt(question.marks) + '. ' + evidenceForPart(question);
      } else {
        note = specLabel + ': flagged during the paper but full marks recorded. Check the working and unit under time pressure.';
      }
      notes.push({ ref: question.ref, note: clean(note, NOTE_MAX) });
    }

    return {
      headline: headline,
      overview: overview,
      positives: positives,
      negatives: negatives,
      nextSteps: nextSteps,
      focus: focus,
      questionNotes: notes,
      chapters: chapters,
      specs: specs,
      confidence: 'local'
    };
  }

  var api = { build: build };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.OLM_REPORT = api;
})();
