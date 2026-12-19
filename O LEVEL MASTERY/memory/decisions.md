# Decision log

Newest decisions at the bottom. Record *why*, not just *what*.

## Product shape

- **One folder, one app.** The four Edexcel projects were moved inside
  `O LEVEL MASTERY`; the app serves every file. The PDFs remain the source of
  truth. The app is a practice/tracking layer, not a replacement.
- **No frameworks, no build step.** Vanilla HTML/CSS/JS and a standard-library
  Python server. Reason: modest laptop, low background load, easy recovery.
- **Local server instead of static file only.** Needed to keep the OpenCode
  password out of the browser and to proxy authenticated AI calls.
- **One active session at a time.** Prevents split timers and dishonest
  summaries; a guard offers resume or abandon.
- **Local-only progress.** `localStorage`, export/import JSON, no account,
  analytics, advertising or cloud sync.

## Content

- Physics remains **143 Q / 598 marks**; Biology **107 Q / 500 marks**.
- Biology coverage remains all **176 spec points directly**.
- Physics is **184 direct + 11 embedded = 195/195**; do not “fix” the 184 by
  inventing questions without checking the pack.
- Full papers: Physics 1P (12 Q / 110 marks / 120 min), 2P (8 / 70 / 75);
  Biology 1B (12 / 110 / 120), 2B (8 / 70 / 75).
- AI-generated questions are explicitly labelled unverified and must include
  mark schemes; verified bank is the default.

## AI

- **Model is user-selectable** in Settings (requested 14 Dec 2026, superseding the
  earlier single fixed model). `config.json` is the source of truth: it lists the
  active model and `availableModels`. The UI never invents a model; switching is
  validated by `POST /api/ai-set-model` and persisted.
- No silent substitution. The selected model, exact reference and variant are
  always shown in Settings, the session and the feedback disclaimer. If the
  selected model is limited, say so and keep self-marking fully usable; never
  pretend to mark.
- Live-verified free model: `openrouter/meta/muse-ember-1.1:free`, variant `max`.
  The old default `opencode/deepseek-v4.1-flash-free` remains selectable and is
  still subject to its provider 429.
- Use a strict examiner prompt; whole marks; accept equivalent science; reject
  vague wording explicitly; full marks → one line, no lecture.
- AI feedback is a second opinion. The printed scheme always wins; accepting an
  AI mark is optional and overridable.
- **A cached client-side limit must never outlive the server’s.** On every AI
  action, route change, window focus and while paused, the app re-checks
  `/api/ai-status`. If the server says ready, it clears `state.ai.rateUntil`,
  stale `rate_limit` attempt errors and `ui.mock.aiError`. Settings and the
  Mocks preview read the live status model, not only the build-time copy.
- Keep the provider password server-side; Basic auth to the local OpenCode
  service. Browser only talks to `127.0.0.1`.
- AI calls only on explicit user action (Check with AI / Build AI paper).

## UI / UX

- Match the PDF theme: ink/teal/gold/warm paper, serif body, sans labels, gold
  rule. The user explicitly likes this design; do not drift to generic SaaS.
- Figures must render reliably after panel re-renders: **eager** images,
  `decoding="async"`, no `loading="lazy"`.
- Glossary highlights add value in practice/review but must be **off during
  active mocks** (exam conditions). Decoration returns in review.
- Revealing a scheme or self-marking must preserve the student's native textarea
  undo. Implemented with stable `#error-slot`, `#feedback-slot`,
  `#scheme-slot`; only these slots update.
- Calculator beside questions: floating “Calc” tab plus inline button, basic and
  scientific, degrees for trig, themed and print-hidden.
- Session result controls update in place; flagging only re-renders the palette,
  not the question card.
- Full mocks use official paper timing. Custom mocks offer 20/30/40/custom
  minutes.
- Figures are clickable to open the source file; captions are short.
- Print view hides navigation, calculator, session aside and toolbars.

## Session controls (14 Dec 2026)

- **Cancel is separate from hand-in.** “Finish & review” scores the paper;
  “Cancel session” / “Discard” marks the session abandoned and returns home.
  Saved answers stay in Progress but the paper does not count as completed.
  A confirmation step is mandatory because discard cannot be undone.
- **Full vs custom mock is derived from `sectionId`.** Full papers use
  `mock1p`/`mock2p`/`mock1b`/`mock2b`; custom mocks use `all`. A dedicated
  `fullMock` flag would also work, but sectionId avoids a schema migration.
- **AI recheck clears only the cached 429.** `POST /api/ai-recheck` must never
  award or skip a real provider check. The next explicit AI action re-probes the
  provider; if it is still limited, the cache and countdown return. This exists
  because the provider quota can reset before the cached retry time.
- **Recheck must not re-render the session card.** It updates the AI button,
  error slot and banner in place so the textarea undo history survives.

## Testing / verification

- Export validation asserts published totals and coverage. Do not weaken it to
  make a build pass.
- Use Playwright for real browser checks (Chromium available locally). Test
  figures, term suppression, undo, self-mark, calculator, summary, export/import,
  reset and timer expiry.
- Headless Firebase/Firefox lazy-image behaviour caused blank figures; Chromium
  with eager images is the verified path.
- The OpenCode free tier is genuinely rate-limited. A 429 is a valid, expected
  state; test the fallback rather than hiding it.

## Fixed on 14 Dec 2026

- **Custom mocks were labelled “Full mock”.** Fixed with a `modeLabel` derived
  from `sectionId`; full papers still say Full mock, custom mocks say Custom mock.
- **No direct cancel/discard from inside a session.** Fixed: sidebar “Cancel
  session” and Finish-dialog “Discard”, both with a confirmation, then home.
- **No user-facing recheck for a stale cached AI limit.** Fixed: “Check again”
  in the paused banner, the inline AI error and Settings calls
  `POST /api/ai-recheck`, then updates the UI without re-rendering the card.

## 15 Dec 2026 — one origin, no duplicate servers

- **Default port is now 8767**, not 8765. The student's progress lives in the
  `http://127.0.0.1:8767` origin; starting a new copy on 8766 quietly showed an
  empty record and was part of the “AI still broken” confusion.
- `start.sh` probes the preferred port before launching. If an OLM health
  response is already there, it reuses that server, prints its live AI model and
  exits. It never spawns a second OLM copy by accident. If the running model
  differs from `config.json`, it prints a restart warning.
- The server no longer caches a different picture from the one `config.json`
  describes after a restart; `config.json` `server.port` and the CLI default
  both point to 8767.
- **Review mark correction now refreshes the header.** Saving a corrected score
  updated the question card but left “0 marked” in the review header. A small
  `refreshReviewMeta()` updates the question/mark/marked/score chips in place.
- **Limit copy is model-neutral.** The model list includes paid OpenRouter
  options, so messages no longer blame the “OpenCode free tier” for every 429.

## Remaining known gaps (as of 15 Dec 2026)

- No in-flight cancel for AI requests; no custom mock presets; no practice timer
  presets; no calculator history/memory keys. See `product.md` for the full
  options-gap list and `TODO.md` for prioritised orphans.
- The calculator overlays the session side panel on wide screens; acceptable as
  a floating tool, but position persistence/docking is still a candidate.
- Firefox and long-run storage/multi-tab checks are not recorded.
- The two paid OpenRouter models are selectable but not live-marked.

## Resolved on 14 Dec 2026

- **Live AI marking and AI-generated papers verified** with
  `openrouter/meta/muse-ember-1.1:free` · variant `max`: precise 3/3, vague 0/3
  with wording correction, wrong-unit calculation 2/3; blank 0/3; 3-question
  Biology AI paper built through the UI with the unverified chip.
- **Stale “limit reached” fixed (15 Dec 2026).** An open tab could keep a cached
  rate limit after the server/model was ready, and Settings displayed the
  build-time model name. The app now re-syncs on AI actions, route changes,
  focus and while paused; the live model metadata is pushed into the UI.
  `tools/e2e/stale-limit.js` injects a one-hour stale limit on boot and verifies
  recovery, an enabled Start button and the correct model name.
- **Model switching added:** `config.json`, `/api/ai-models`,
  `/api/ai-set-model`, Settings radio list.
- **AI schema caps aligned:** generation 3–8 marks and feedback missing list
  capped at 4 in validator as well as prompt.
- **Timer-expiry test artefact.** Directly editing `localStorage` before reload
  is overwritten by `beforeunload`. The proper `addInitScript` test now verifies
  the “Time is up” modal and review route. Not an app bug.
- Pack README old absolute paths fixed to
  `../edexcel_bio_4bi1_master/.venv/bin/python`.
- Temporary `debug-figure*.html` and `__pycache__` removed.
- Full Playwright flow run passes, including export/import/reset.

## Content pipeline (15 Dec 2026)

- **Source of papers:** Pearson's own public exam-materials index (the Algolia
  index behind the site search). Only documents with `gating: false` are
  downloaded. No third-party mirrors, no guessed URLs, no scraping behind a
  password or login.
- **Canonical layout:** `research/corpus20/<year>/<session>/<session>-<code>-<paper>[r]-<kind>.pdf`.
  Existing physics files already follow it; Biology will use the same shape.
- **R papers are a variant, not a separate subject.** `paperVariant: "standard" | "r"`
  on items and sessions. Mock selection, stats and coverage filter on it. The
  `r` stays in the filename (`1pr`, `2br`) so a paper can never be mistaken for
  its standard twin.
- **Text extraction is a build step, not a browser feature.** `pdftotext -layout`
  writes `text20/<year>__<session>__<stem>.txt`. The browser cannot reliably
  strip PDFs, and doing it per request would be slow and inconsistent.
- **Provenance is mandatory.** `manifest.json` stores URL, SHA-256, byte size and
  fetch time per file; `tools/verify_corpus.py` re-hashes and fails on drift.
- **Biology is the known gap.** Physics has 337 PDFs (2005–2025). Biology has
  0 local PDFs; Pearson exposes 321 (2007–2026). The fetch is on standby by
  user request and must run before Phase 1.
- **Corrupt files found:** three Physics R-paper examiner reports fail
  `pdftotext` with “Couldn't find trailer dictionary” (truncated downloads):
  `jun22-4ph1-1pr-er.pdf`, `jun23-4ph1-1pr-er.pdf`, `jun25-4ph1-2pr-er.pdf`.
  They are ER only; re-fetch or delete before relying on ER analysis.

## Strict answer locking (16 Dec 2026)

- An answer locks when **any** of these becomes true:
  - a mark is recorded by AI or by self-marking;
  - the mark scheme has been revealed at least once (`attempt.schemeSeen`);
  - the session has been handed in;
  - the session is a strict mock and its clock has reached zero.
- Hiding the scheme does **not** unlock the answer. `revealed` is the current
  visibility flag; `schemeSeen` is the permanent gate.
- The textarea is `readonly`, but the input handler also rejects writes. This is
  deliberate defence in depth; a DOM edit must not reopen an answer.
- Marks can still be reviewed and corrected after locking. Locking protects the
  answer, not the mark.
- Manual pause and `+5` are hidden and rejected in strict mocks. The only
  automatic pause is while the AI examiner or mark scheme is open; it resumes
  from the same second. Practice sessions retain the manual controls.
- Time-up is enforced in `answerLocked()` rather than only in the UI, so a
  reload cannot recover an editable answer.
- Timer sounds are optional (default on), use Web Audio and never block an
  action. The mute switch is in Settings → Preferences.

## Pearson secure tree (16 Dec 2026)

- Some search records for 2026 papers point at
  `qualifications.pearson.com/content/dam/secure/silver/…` but do not carry the
  Algolia `gating` flag. Requesting them returns HTML, not a PDF.
- `fetch_papers.py` now rejects any URL containing `/secure/` before download.
  This keeps the “ungated only” promise and avoids noise in the failure log.
- Downloads still validate the `%PDF` signature before replacing a destination
  file, so a gated HTML response can never masquerade as a paper.

## Lesson content model (16 Dec 2026)

- Lessons live in `assets/lessons.js`, not in generated app data. They are
  authored content and stay versioned with the UI.
- Step types are gated by `lessonStepReady()`. `explain` requires an explicit
  acknowledgement; `check` and `manipulate` require correct answers; `worked`
  requires correct blanks or a revealed solution; `apply` requires text before
  the scheme can be opened; `teach` requires at least 20 characters.
- `hook` accepts a wrong prediction and still unlocks Next: the purpose is
  commitment before instruction, not assessment.
- Wrong manipulative answers offer a retry. The correct option is shown after
  the attempt so the feedback teaches rather than merely scores.
- Lesson progress is per lesson (`step`, `done`, `updatedAt`) and is included in
  export/import through the normal state object.

## Mark-override audit (16 Dec 2026)

- Every change to `attempt.awarded` records `{ at, from, to, mode }` in
  `attempt.markHistory`, capped at 20 entries. `mode` is `self` or `ai`.
- The first mark has `from: null`. Re-saving the same mark from the same source
  is a no-op, so the history does not fill with duplicate rows.
- Marking stays available after the answer locks; the audit trail is how a
  correction stays honest. The history is visible in the answer panel and the
  review list, and it survives export/import via `normalizeState()`.

## Lessons cite the guide (16 Dec 2026)

- Lessons are authored teaching sequences, not extracts from the master guide.
  They now declare `unit`, `spec` and `guidePage`; the lesson header links to
  the guide PDF at that page, and the Learn page groups by unit.
- Spec tags must be copied from the guide's `##` section headings, never
  guessed. The first pass guessed eight ranges wrongly (for example respiration
  was tagged 2.21–2.23, which is leaf structure and photosynthesis; the correct
  range is 2.34–2.38). Check the heading, then the `Spec` lines underneath.
- The PDF page number comes from the first page containing `Spec <code>` in
  `pdftotext -layout` output. That page is the one the `#page=` fragment opens.
- Physics specific heat capacity uses `ΔQ = mcΔT`; the app now uses the
  specification's symbols rather than `E = mcΔθ`.

## Mock rebuild: parts are virtual questions (16 Dec 2026)

- Bank and AI questions may carry `parts`, but parts are NOT separate keys in
  `data/app-data.json` and they do not change parent counts or mark totals.
  `expandQuestionParts()` builds derived questions with key `parentKey#n` at
  runtime; review/navigation/topic stats resolve the parent when needed.
- Mark totals are always the sum of part marks, never a per-part guess.

## Post-mock report and AI marking (16–17 Dec 2026)

- Finishing a mock builds a **local** report immediately (`session.report`)
  from `sessionQuestions()` and attempts, using `assets/report.js`. Review is
  never blank even if AI fails or is off.
- `session.report` is the single source of truth for the report block; it
  persists in `localStorage` (`olm.v1.state`) and renders on both review and
  summary. `session.report.source` is `ai` or `local`.
- AI marking is the only path allowed to write `markedMode: 'ai'`; it marks
  only answered, unmarked parts. Unanswered parts stay unmarked. The AI report
  explains recorded marks and never re-marks.
- Batch marking sends at most 5 parts per request with one retry on `busy` or
  HTTP 5xx. `/api/mock-mark` itself caps at 15 items; `/api/mock-report`
  returns 3–6 positives/negatives/nextSteps and max 12 valid-ref notes.
- Post-mock AI runs **non-blocking**: progress is shown inline as
  `session.reportStatus` (`.report-progress`) in the report block instead of
  the full-screen busy overlay, so review stays readable. The overlay blocked
  the review page and the user's next click while AI worked.
- There is a **Stop AI marking** control while marking runs. Cancelling stops
after the in-flight batch (cannot abort an in-flight HTTP request), keeps the
marks already saved, skips `/api/mock-report`, and rebuilds the local report.
`normalizeState()` clears `aiMarkRunning`/`reportStatus` on load because a
reload kills the in-flight request. `finishSession()` builds the local report
explicitly before saving.
- On any AI failure: keep/set the local report, store `session.reportError`,
  and render `.report-error` with the real message. A successful report call
  must never clear a marking error.
- Report quality rules are enforced in the prompt and prompt tests: no
  superlatives unless literally the max/min, list the complete set of
  unmarked topics (or "including … and N more"), never infer intent or
  recovery, distinct evidence per bullet, British spelling, no HTML.
- Local report `accuracy` for a topic with `possible === 0` is meaningless:
  topics with no possible marks are excluded from weak/ranked lists.

## Review design: summary first, report collapsed, no sparkles (17 Dec 2026)

- The review page must open with a result the student can act on, not a wall
  of AI prose. `#review-summary` leads with score, indicative grade, four
  session stats, weakest-first topic bars and a **Fix first** panel (weak
  topics plus individual parts losing the most marks), each jumpable.
- The navigator encodes mark band by colour (full, partial, zero,
  answered-unmarked, unanswered) and carries a visible legend. Review items
  expose `data-band` and `data-topic`; the summary item pill uses the same
  bands. Correcting a mark in review rebuilds the summary and navigator.
- The examiner report is collapsed by default inside
  `<details class="report-details">`, keeping headline, marking source,
  actions and progress visible. The summary page shows it after the
  numbers/grade/next-actions grid. Report actions stay outside `<details>`.
- No sparkle icon in review/lesson surfaces: `i-spark` was removed from the
  sprite and all `icon('spark')` usages were replaced with `check`, `book`, or
  nothing. Reason: a missing `.chip svg` size rule let the symbol balloon to
  300×150 in `.review-feedback`. `.chip svg` is now fixed at 11px so no future
  chip icon can expand an SVG.

