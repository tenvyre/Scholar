# Mock rebuild — plan and task board

Started: 16 Dec 2026
Owner: lead agent (app.js, CSS, integration)
Deadline: 5 hours from start. No scope creep outside this file.

## Why

The mock is not an exam paper yet:

- No Next / Previous button in the question view. `nextQuestion()` exists but is dead code.
- Finishing jumps to the summary. Review is hidden at `#review/<id>` and not linked prominently.
- Multi-part questions are one prose blob with one answer box and one mark, so `(a)`, `(b)`, `(c)` cannot be answered or marked separately.
- AI questions are a single string. Tables are explicitly forbidden by the prompt, so data questions look nothing like the real paper.
- No page-turn gate, page-turn count, revision count or per-question time in the review.

## Non-negotiable acceptance tests

1. In a mock, `Previous` and `Next` are visible at the top and bottom of the question card, and work with the keyboard arrows.
2. `Next` on an empty mock answer shows a 3-second gate, then unlocks. A written answer or a flag skips the gate.
3. Finishing a mock lands on `#review/<sessionId>`, and every question, answer, mark scheme and mark is visible.
4. Review is reachable from the summary, Progress, the session sidebar and the mock finish dialog.
5. A multi-part bank question appears as separate `(a)`, `(b)`, `(c)` questions, each with its own marks, answer box, mark scheme and mark.
6. An AI question can contain a stem, a real table, and parts `(a)`, `(b)`, `(c)`; each part is a separate question in the session.
7. Review shows time on question, page turns and revisions.
8. `node --check`, `python3 -m py_compile`, `tools/e2e/mock.js` and `tools/e2e/integrity.js` pass.

## Data contracts

### Bank question parts (tools/build_app_data.py)

Each parent question may gain:

```json
"parts": [
  {
    "label": "(a)",
    "marks": 2,
    "promptMarkdown": "Calculate the acceleration …",
    "promptHtml": "<p>Calculate the acceleration …</p>",
    "promptPlain": "Calculate the acceleration …",
    "answerMarkdown": "…",
    "answerHtml": "…",
    "answerPlain": "…",
    "markPoints": [{"text": "…", "html": "…"}]
  }
]
```

Rules:

- Stem is everything before the first `(a)` marker. Keep it on the parent.
- Split on line-start `**(a)**`, `(a)`, `**a**` markers, in order.
- Part marks come from the trailing `**(n)**` on the part. If any part has no tag, do not split; omit `parts`.
- Sum of part marks must equal the parent `marks`. If not, do not split.
- Answer parts split on the same labels in `answerMarkdown`. If the answer has no labels, use the whole answer for every part and no `markPoints` split.
- `markPoints` for a part are the `[1]` chunks inside that answer part.
- Parent fields stay unchanged. Totals and section counts stay unchanged.

### AI question parts (server.py)

`/api/generate-questions` returns:

```json
{
  "questions": [
    {
      "topic": "Structures & functions",
      "difficulty": "Standard · Rank 2–3",
      "stem": "A student investigates …",
      "table": {
        "caption": "Table 1",
        "headers": ["Temperature / °C", "Time / s"],
        "rows": [["10", "600"], ["20", "300"]]
      },
      "parts": [
        {
          "label": "(a)",
          "prompt": "Calculate the rate …",
          "marks": 2,
          "markScheme": ["…", "…"],
          "answer": "…"
        }
      ]
    }
  ]
}
```

Rules:

- 2–4 parts per question, total 3–10 marks.
- Each part has its own mark scheme, one credited point per mark where possible.
- `table` is optional. Allowed: `caption`, `headers` (2–6 strings), `rows` (1–12 rows, each same length as headers). No HTML.
- No markdown tables inside `prompt`; use the `table` object.
- Backwards compatible: old `question` + `markScheme` shape becomes one part labelled `(a)`.

## File ownership (do not cross)

| Owner | Files |
| --- | --- |
| Lead | `assets/app.js`, `assets/app.css`, `index.html`, `tools/e2e/mock.js` |
| Agent A | `tools/build_app_data.py`, `data/app-data.json`, `tools/test_parts.py` |
| Agent B | `server.py`, `tools/test_ai_parts.py` |
| Agent C | docs only: `WORK_LOG.md`, `ROADMAP.md`, `TODO.md`, `memory/decisions.md`, `memory/testing.md` after lead says code is frozen |

## Task board

### Lead — app.js

- [x] Part expansion: `PART_BY_KEY`, `questionByKey`, `sessionQuestions`, `sessionTotalMarks`.
- [x] `bestAttempts` and `topicScores` resolve part keys.
- [x] Next/Previous top and bottom, question position, last-question label.
- [x] 3-second page-turn gate for empty mock answers.
- [x] Keyboard Left/Right.
- [x] Page-turn and revision telemetry.
- [x] Finish → review; review links from summary, Progress, sidebar, finish dialog.
- [x] Review item shows part label, time, page turns, revisions, and a question navigator.
- [x] AI normaliser accepts `parts` + `table`, builds part-level questions and safe table HTML.
- [x] Render part label and marks in the question header.

### Lead — CSS / design

- [x] `.qnav` sticky bottom bar, top bar, gate notice.
- [x] Table styling inside `.qbody`.
- [x] Review navigator, review stats, part chips.
- [x] Mobile: nav does not cover the answer box.

### Agent A — bank parts

- [x] Parser for question parts and answer parts.
- [x] `parts` added to `data/app-data.json` without changing totals.
- [x] `tools/test_parts.py` checks: D3 has 3 parts with 2/1/1; totals unchanged; at least 150 questions have parts; no part sum mismatch.
- [x] Run `tools/build_app_data.py` with the project venv and report counts.

### Agent B — AI parts

- [x] New prompt schema with stem/table/parts.
- [x] `validate_generated` returns parts, validates marks and table shape, caps sizes.
- [x] Old shape accepted as one part.
- [x] `tools/test_ai_parts.py` with fake model replies: valid, old shape, bad table, mark mismatch.
- [x] `python3 -m py_compile server.py` passes.

### Agent C — docs (after freeze)

- [x] Work log entry with the bug list and fixes.
- [x] Roadmap §13 update.
- [x] Decision record: parts are virtual questions, parent totals unchanged.
- [x] Testing record with new test counts.

## Log

- 16 Dec: plan written. Mock declared broken. Agents A and B started on data/server contracts; lead starts app.js navigation and review.
- 16 Dec: Agent A parts done (186 parents / 613 parts, 19/19); Agent B AI parts done (64/64); Agent E `/api/mock-mark` + `/api/mock-report` done (62/62); Agent F local report builder done (10/10); Agent G `tools/e2e/report.js` done (46/46) after lead fixed silent-failure bug.
- 17 Dec: post-mock report integrated in app.js/app.css. Auto AI marking runs non-blocking with inline progress in the report block; batch size 5 with retry on busy/5xx; local report always shown first and kept with a visible error if AI fails. Report prompt tightened against false superlatives, sampled unmarked topics and speculation. Live OpenCode outage during 17 Dec test correctly produced the local report + error notice. Docs updated; code frozen.
- Test state at freeze: `tools/e2e/mock.js` 37/37, `tools/e2e/report.js` 46/46, `sessions-playtest.js` 85/85, `interactions.js` 17/17, `lessons.js` 37/37, `test_parts.py` 19/19, `test_ai_parts.py` 64/64, `test_mock_report.py` 62/62, `test_report.js` 10/10.
- 17 Dec (post-freeze): review/summary redesign — removed `i-spark` and all sparkle icons, added `.chip svg` 11px sizing guard, added `#review-summary` result card above the collapsed `<details>` examiner report, banded navigator + legend, banded score pills, summary page report moved after the numbers/grade grid. `tools/e2e/mock.js` now 43/43 with four redesign guards; all unit and e2e suites re-run green; docs updated.

## Addendum — post-mock AI report (16 Dec, after user report)

The review page exists, but finishing a mock does not produce the promised all-in-one report and does not mark the paper with AI. This addendum is now part of the contract.

### Required behaviour

1. Finishing a mock builds a local report immediately and stores it on the session (`session.report`). Review can never be empty.
2. If AI is configured and enabled, finishing a mock starts a batch AI mark of every answered, unmarked part, with a progress indicator and a cancel/skip control. Unanswered parts stay unmarked. *(Implemented 17 Dec: inline non-blocking progress in the report block + `Stop AI marking` button, instead of a blocking modal, so review stays readable; stopping skips the AI report call and keeps the local report with marks already saved.)*
3. After batch marking, the client requests `/api/mock-report` and stores the returned report on the session.
4. Review shows a report block above the question list with: headline, positives, negatives, next steps, question notes, and the marking source (AI or local).
5. The report block always offers `Mark unanswered with AI` (marks only answered parts), `Regenerate report`, and `Build local report`.
6. If AI fails or is rate-limited, the local report stays visible with a clear notice. No silent failure.
7. Reports survive reload because they live in `session.report`, not in DOM state.

### `/api/mock-mark` contract

Request:
```json
{"subject":"physics","items":[
  {"ref":"3(a)","question":"...","markScheme":"...","answer":"...","marks":2,"topic":"Forces and motion"}
]}
```
Max 15 items. Response:
```json
{"ok":true,"results":[
  {"ref":"3(a)","marksAwarded":1,"strengths":["..."],"missing":["..."],"nextStep":"..."}
]}
```
Rules: marksAwarded integer 0..marks; 0-4 strengths; 0-4 missing; one nextStep; no HTML; unknown refs dropped; every input ref returned at most once; malformed items skipped. `AIError` if no usable result.

### `/api/mock-report` contract

Request:
```json
{"subject":"physics","title":"Paper 1P","score":{"scored":42,"markedPossible":70,"paperMarks":110,"markedCount":20,"totalQuestions":50},
 "telemetry":{"timeSec":5400,"pageTurns":30,"revisions":4,"unanswered":12,"flagged":3},
 "topics":[{"name":"Forces and motion","earned":10,"possible":20,"accuracy":50}],
 "questions":[{"ref":"1(a)","topic":"Forces and motion","marks":2,"awarded":1,"answer":"...","scheme":"...","timeSec":90,"pageTurns":1,"revisions":0,"flagged":false,"markedMode":"ai"}]}
```
Response:
```json
{"ok":true,"report":{"headline":"...","positives":["..."],"negatives":["..."],"nextSteps":["..."],
 "questionNotes":[{"ref":"1(a)","note":"..."}],"confidence":"medium","model":"..."}}
```
Rules: 3-6 positives, 3-6 negatives, 3-6 next steps, max 12 question notes, refs must exist in the request, all strings <=300 chars, no HTML. The model must not re-mark; it explains the given marks. If the reply is unusable, `AIError`.

### Local fallback (`assets/report.js`)

Global `window.OLM_REPORT.build(payload)` returns the same report shape with `source:"local"`. It must use only the supplied marks, topics, time, page turns, revisions and flags. No invented content. It must always return a non-empty headline and at least one next step.

### New ownership

| Owner | Files |
| --- | --- |
| Agent E | `server.py` (mock-mark + mock-report only), `tools/test_mock_report.py` |
| Agent F | `assets/report.js`, `tools/test_report.js` |
| Agent G | `tools/e2e/report.js` after integration |
| Lead | `assets/app.js`, `assets/app.css`, report UI and batch marking |
