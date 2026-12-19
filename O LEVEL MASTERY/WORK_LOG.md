# Work Log — O LEVEL MASTERY

## 2026-12-14

### Morning Session
- Created backup: `O_LEVEL_MASTERY_backup_20261214_212330.tar.gz` (412M)
- Created backup: `O_LEVEL_MASTERY_backup_20261214_212427.tar.gz` (404M)
- Cleaned `__pycache__` directories across all subfolders
- Listed all available OpenCode models (OpenRouter provider only - 97 models)
- Key free models available:
  - `openrouter/meta/muse-ember-1.1:free` (variants: minimal, low, medium, high, xhigh, max)
  - `openrouter/recursive/flint-v1.1:free` (no variants)
  - `openrouter/scaledown/toolcall:free` (no variants)
  - `openrouter/liquid/lfm-3-1.7b:free` (no variants)
  - `openrouter/nvidia/nemotron-3.5-super-vl:free` (variants: none, thinking)
  - `openrouter/~deepseek/deepseek-flash-latest` ($0.026/$0.26)
  - `openrouter/deepseek/deepseek-v4.1-flash` ($0.05/$0.48)

### Project State (from MEMORY.md)
- **Content**: 250 questions / 1,098 marks (143 Physics / 598 marks, 107 Biology / 500 marks)
- **Coverage**: Physics 184/195 direct + 11 embedded; Biology 176/176 direct
- **Full mocks**: 1P (12Q/110m/120min), 2P (8Q/70m/75min), 1B (12Q/110m/120min), 2B (8Q/70m/75min)
- **Server**: Python stdlib, binds 127.0.0.1, auto-increments from 8765 (8766 at that time; later pinned to 8767 — see the final 15 Dec entry)
- **AI (at that time)**: `opencode/deepseek-v4.1-flash-free`, variant `max`, context 200k, output 32k — later superseded by selectable models
- **Recent fixes** (all verified):
  - Custom mocks labelled "Custom mock" (not "Full mock")
  - Cancel/discard: sidebar, Finish dialog, Review — all confirmed, return home, mark abandoned
  - AI recheck: `POST /api/ai-recheck` clears cached 429; next AI call re-probes provider
  - Timer expiry: E2E pass via `addInitScript` patching localStorage on next boot
  - Export/import/reset: E2E pass (3 sessions/3 attempts, label persisted, reset to 0)
  - Figures load eagerly, no glossary terms in active mocks
  - Undo preserved via result slots (`#error-slot`, `#feedback-slot`, `#scheme-slot`)
  - Calculator: basic/scientific, degrees, print-hidden, FAB + inline button

### Unverified / Remaining Work (morning snapshot — superseded by later entries below)
1. **Live AI marking** — free tier returns 429; need to test when quota available (precise, vague, blank, wrong-unit answers)
2. **AI-generated paper** — build 5 questions, verify labels, schemes, figures, finish, review
3. **Pause/resume/extend timer buttons** — expiry verified; others code-inspected only
4. **Print layout** — not screenshot-verified
5. **Mobile/narrow layout** — calculator, palette, header not tested at narrow widths
6. **Firefox E2E** — only Chromium recorded
7. **Long-run storage pruning** — 4.2 MB limit, 200 sessions not tested
8. **Multi-tab concurrency** — no test for two tabs saving same localStorage key
8. **Accessibility** — font-size/high-contrast settings, calculator docking on wide screens
9. **Options expansion** (from product.md): custom mock presets, practice timer presets, review bulk actions, calculator history, AI in-flight cancel, inline PDF viewer

### Documentation
- `README.md` — user-facing docs (459 lines)
- `AUDIT.md` — technical audit (updated with current verified status)
- `MEMORY.md` — main handoff
- `memory/product.md` — requirements, content inventory, option gaps
- `memory/architecture.md` — file map, schema, endpoints, invariants
- `memory/decisions.md` — decision log, fixed/remaining issues
- `memory/testing.md` — verified results, known gaps, test harness details
- `tools/e2e/flows.js` — passing Playwright flow
- `tools/e2e/README.md` — test setup

### Server Configuration
- `server.py` — static server, `/files/` browser, AI proxy, `/api/ai-recheck`, rate cache
- `start.sh` — launcher, auto port increment
- OpenCode auth: Basic `opencode` + password from `~/.config/opencode/service.json`

---

## Next Actions (Priority Order)
1. Test live AI marking when quota resets (check `~/.config/opencode/service.json` for provider config)
2. Test AI-generated paper when quota available
3. Screenshot print layout + mobile/narrow widths
4. Run Firefox E2E if needed
5. Implement options from product.md gap list if user requests
### Afternoon/Evening — Model selection and live AI verification (14 Dec 2026)
- Added `config.json` as the source of truth for the active AI model and
  `availableModels` (8 entries: free OpenRouter models plus DeepSeek free/paid).
- Added `GET /api/ai-models` and `POST /api/ai-set-model`; the server validates a
  switch against the list and persists it. `config.json` keeps `server` and
  `app` sections.
- Added Settings → AI model selector (radio list with provider, variant, context
  and cost chips; current model marked).
- `tools/build_app_data.py` now reads AI metadata from `config.json`; regenerated
  `data/app-data.json` → 250 Q / 1,098 marks, SHA-256
  `2d8d3450b3fd12b6b4073646a2f3ab4bf3c4232eb37b193d777b4633eba259f1`.
- Live-verified `openrouter/meta/muse-ember-1.1:free` · `max`:
  - precise Biology 3/3, “Full marks.”;
  - vague Biology 0/3 with osmosis wording correction;
  - Physics wrong-unit calculation 2/3 with “Use N, not kg, for force.”;
  - blank Biology 0/3, “The answer is blank.”.
- Live-verified AI-generated paper: 3 Biology questions, 21 marks,
  `AI-generated · unverified` chip, built through the UI.
- Added `tools/e2e/ai-live.js` (model list, click-through switch to DeepSeek and
  back, live feedback, textarea preservation) and `tools/e2e/ai-generate.js`.
- `recheckAI()` now clears every cached `rate_limit` attempt error and
  `ui.mock.aiError`, not only the active session.
- Added 3-question option to custom mocks.
- Aligned AI schema caps: generation 3–8 marks; feedback `missing` capped at 4
  in prompt and validator.
- Updated README, AUDIT, MEMORY, memory/*, AGENTS, TODO and this log.
- Test results after final edits:
  - syntax: `python3 -m py_compile server.py tools/build_app_data.py` and
    `node --check assets/app.js` → OK;
  - `tools/e2e/flows.js` → FLOWS OK, 8 model choices, no browser errors;
  - `tools/e2e/ai-live.js` → AI LIVE OK, model switch and live marking;
  - `tools/e2e/ai-generate.js` → AI GENERATE OK.
- Backups taken earlier: `O_LEVEL_MASTERY_backup_20261214_212330.tar.gz` and
  `O_LEVEL_MASTERY_backup_20261214_212427.tar.gz`.

### Late follow-up — timer controls (15 Dec 2026)
- Fixed `timerBoxHtml`: a paused session now shows **Paused** immediately
  instead of waiting for the next tick to relabel “Time left”.
- Extended `tools/e2e/flows.js` to assert pause freezes the display, resume
  counts down, and `+5` raises `totalSec` by 300 and the display by ~5 minutes.
- Final `flows.js` run: pause `20:00 → 20:00`, resume `19:59`, `+5` →
  `24:58`, total `1200 → 1500`, expiry modal and review route pass,
  **FLOWS OK**, no browser errors.
- Print and narrow/mobile screenshots remain unverified; no extra browser
  contexts were launched to keep memory use low.
- Lightweight app-layer backup after the final edits:
  `/home/tawhid/O_LEVEL_MASTERY_app_backup_20261215_000648.tar.gz` (306 KB;
  code, data, tools and docs only — PDFs unchanged, full backups already exist).

### 15 Dec 2026 — “limit reached” false positive
- User reported a failed AI paper with a “limit reached” message while the
  provider was not actually limited.
- Root causes found and fixed:
  1. An open tab could keep a cached `state.ai.rateUntil` (or stale
     `aiStatus.retryAfterMs`) after the server/model was ready, and
     `startCustomMock` / `checkWithAI` blocked locally without re-asking the
     server. The app now re-syncs `/api/ai-status` before AI actions, on route
     changes, window focus/visibility and while paused; when the server is
     ready it clears `rateUntil`, stale `rate_limit` attempt errors and
     `ui.mock.aiError`, and re-enables the Mocks Start button.
  2. Settings/Home/Mocks read build-time `DATA.ai` (DeepSeek from the earlier
     rebuild) instead of the server’s active model. `refreshAIStatus()` now
     pushes the live model/variant/context/output into `DATA.ai`, and
     `setAIModel()` clears the old model’s cached limit before refreshing.
  3. `config.json` and `data/app-data.json` were out of sync (config had
     DeepSeek active while the server held Muse). Config was set back to
     `openrouter/meta/muse-ember-1.1:free` · `max`, AI notes made generic, and
     `data/app-data.json` rebuilt → SHA-256
     `07d0f2fb3b2a246e23e230263bbe3fb373f820bb6f67411c28e7ecd491d6b8f5`
     (rebuilt again later the same day with model-neutral limit copy — see the
     final 15 Dec entry; current SHA is `80fd1f78…`).
- Banner/error copy no longer blames the “OpenCode free tier” for every model.
- Added `tools/e2e/stale-limit.js` (stale one-hour cached limit injected on
  boot; recovers, hides banner, enables Start, shows Muse Ember in Settings).
- Re-verified after the fix:
  - `stale-limit.js` → STALE LIMIT OK;
  - `flows.js` → FLOWS OK, no browser errors;
  - `ai-live.js` → AI LIVE OK;
  - `ai-generate.js` → 3 Biology questions, 20 marks, unverified chip, AI GENERATE OK.

### 15 Dec 2026 — full playtest, single-origin launcher, review-header fix

- **Root cause of the recurring “AI still failing” report:** two servers were
  alive. A stale copy on 8767 still ran the old DeepSeek config and held a
  cached 429, while tests were hitting a different port. Stopped it and left one
  server on 8767 with `openrouter/meta/muse-ember-1.1:free` · `max`,
  `rateLimited:false`.
- **Launcher hardened.** `start.sh` now defaults to **8767** and probes
  `/api/health` first. If OLM answers, it reuses that server, prints the live
  model and exits — it cannot start a second copy by accident. If the running
  model differs from `config.json`, it prints a restart warning. `server.py`
  `--port` default and `config.json` `server.port` both point to 8767.
- **Review-header bug fixed.** Correcting a mark on Review updated the question
  card but left the header at “0 marked / No marks recorded”. `refreshReviewMeta()`
  now recalculates the question, mark, marked and score chips in place.
- **Limit copy made model-neutral.** Messages say “selected AI model”, not
  “OpenCode free tier”, because the eight-model list includes paid OpenRouter
  choices.
- **Live AI verified on the single server:**
  - default 8-question Physics paper through the UI: 8 questions / 49 marks in
    **117.3 s**; all eight answered, finished, 8/8 answers in Review;
  - 3-question Biology paper: 20 marks, unverified chip;
  - Biology topic + challenge + custom 20-minute variant: 3 questions / 23
    marks in **165.2 s**; live feedback in **9.8 s**; scheme 8 points;
  - `ai-generate.js` → AI GENERATE OK; `ai-live.js` → AI LIVE OK (model switch
    to DeepSeek and back); `stale-limit.js` → STALE LIMIT OK; `flows.js` →
    FLOWS OK.
- **New regression suites added under `tools/e2e/`:**
  - `sessions-playtest.js` — 59/59: diagnostic, 1P/2P/1B/2B exact counts, marks
    and timers, Physics and Biology figures, practice both subjects, custom
    mock options, open-session guard, reload persistence, calculator, progress,
    summary, review, print.
  - `library-sweep.js` — all routes, five tabs/searches, subject filters, all
    104 document/PDF/figure URLs HTTP 200, `/files/` listing.
  - `settings-playtest.js` — 13/13: 8-model list, live Muse status, name
    persistence, AI feedback/questions toggles, corrupt-storage recovery.
  - `interactions.js` — 14/14: flag, progress shortcuts, glossary load-more and
    tooltip, coverage gaps (11 rows), question modal, single-question practice,
    review correction and header refresh.
  - `mobile-playtest.js` — 390×844 and 820×1180, no horizontal overflow;
    calculator 338 px, finish modal 343 px, settings modal 350 px.
  - `ai-variants.js` — topic/challenge/custom-timer generation plus live
    feedback on the generated question.
- Print verification: `@media print` hides `.no-print` (header, footer, aside,
  actions, calculator) and shows `.print-only`; a PDF was generated.
- `data/app-data.json` rebuilt with generic limit notes: 1,046,227 bytes,
  SHA-256 `80fd1f7845a29f7d8d4bd517cf6dc1240b0c0bf6c9fec661467084c40df86228`.
- Docs updated: `README.md`, `MEMORY.md`, `AGENTS.md`, `memory/architecture.md`,
  `memory/testing.md`, `memory/decisions.md`, `memory/product.md`, `AUDIT.md`,
  `TODO.md`, `tools/e2e/README.md`.
- Still unverified: Firefox E2E; long-run storage pruning and multi-tab
  concurrency; live marking with the two paid OpenRouter models.
- Final CLI checks: `py_compile`, `node --check assets/app.js` and `bash -n
  start.sh` pass. Final `flows.js` → FLOWS OK and `stale-limit.js` → STALE LIMIT
  OK on 8767.
- App-layer backup after all edits:
  `/home/tawhid/O_LEVEL_MASTERY_app_backup_20261215_120219.tar.gz` (298 KB,
  SHA-256 `f1c4c32940e2706f1c476f4ed7d2989ef1174c8547ffe795af692df71532d72c`;
  code, data, tools, tests and docs; no PDFs).

### 15 Dec 2026 — product rebuild planned (no rebuild code started)

- User review found the app is still a practice/mock viewer, not a mastery
  system: answers editable after AI/scheme, timer running during feedback,
  pause/+5 in mocks, prose-blob AI questions, no parts, no Next/page model,
  calculator overlay with no policy, no telemetry/diagnosis, no lessons,
  schedule, reminders or sounds, and a session-only summary.
- Wrote `ROADMAP.md`: code-level audit, target domain model, session state
  machine, IndexedDB migration, structured-part and AI-generation schemas,
  strict mock rules, page/Next model, calculator policy and Casio ES-class
  keypad, telemetry and error taxonomy, examiner report, mastery gates,
  lesson engine, planner/reminders, sounds, subject plan, phases 0–11 and
  acceptance criteria.
- Defined the **Full Marks Protocol**: eight evidence gates (coverage, topic
  mastery, paper mastery, 180 aggregate, timing, error budget, retention,
  three strict ≥95% mocks). It is the honest limit of a “180/180” claim; the
  external grade remains Pearson’s.
- No app, server, data or PDF behaviour changed. `TODO.md` now carries the
  rebuild backlog and the remaining subjects; `MEMORY.md` and `README.md`
  point to `ROADMAP.md`.
- Next action is Phase 0: failing regression tests, part-parser inventory and
  a dated backup, then Phase 1 exam integrity.

### 15 Dec 2026 — interactivity audit and roadmap revision

- Accepted the critique that the app was drifting into exam administration. The
  audit found **zero occurrences of "lesson"** in `assets/app.js`; the only real
  interaction is one textarea plus mark-scheme checkboxes.
- Added `ROADMAP.md` §0.5: the interactivity loop, an eight-level interaction
  ladder, a nine-rule contract, a non-practical surface inventory with line
  counts, and a cut/demote/simplify/keep table.
- New navigation: **Today / Learn / Practise / Mocks / Progress**, with Library
  demoted to Reference in the footer. Today is a worklist, not a landing page.
- Rewrote the lesson engine (§4.9): eleven step types, adaptive branching,
  predict → manipulate → check, and a ten-widget kit.
- Added §5.11 drills (unit, command-word, equation, graph, precision, retrieval,
  replay) with pass criteria.
- Reordered the phases: integrity → structured parts/storage/events → pages →
  **interactive learning slice (Phase 4, go/no-go)** → calculator → diagnosis and
  report → mastery/plan → lesson library → polish → subjects.
- No app, server, data or PDF behaviour changed. Decisions 1–9 await approval.

### 15 Dec 2026 — habit engine researched and specified

- Asked what world-highest students do. Finding: there is no published dataset
  of “Top in the World” winners' habits; the awards are exam-based, and
  interviews are anecdotal and survivorship-biased.
- Synthesised the controlled evidence instead: Dunlosky et al. (2013) rates
  practice testing and distributed practice as high utility; interleaving,
  self-explanation and elaborative interrogation as promising; rereading,
  highlighting and summarisation as low utility. Ericsson's deliberate-practice
  criteria are included, with the Macnamara et al. (2014) correction that
  deliberate practice explains about 4% of variance in education.
- Added `ROADMAP.md` §1.5: 26 habits in five groups, the five enforcement levels
  (block, schedule, default, detect, prompt), the five hard gates, the habit
  contract, the Today queue, the weekly review, habit metrics, the anti-habits
  the app blocks, and what cannot be forced.
- New product features: pre-test hooks, faded worked examples, self-explanation,
  teach-back, spaced scheduler, error-log closure, replay from blank, command-word
  clinic, pace trainer, cram detector, stop time, teacher question sheet,
  evidence streak.
- Phase 4 now includes self-explanation, teach-back and the spaced stub; Phase 6
  adds scheme-pass and error-log gates and the pace report; Phase 7 adds the
  habit contract, Today queue, weekly review and habit metrics.
- No app code changed.

### 15 Dec 2026 — content pipeline and UI architecture

- **Corpus inventory complete**: Physics `corpus20` has 337 PDFs across 2005–2025
  (21 year folders, 125 sessions, 112 complete QP+MS pairs, 32 R-paper sessions
  from 2013–2025). Biology `corpus20` is empty; Pearson Algolia index shows 321
  available PDFs (2007–2026, 43 R sessions).
- Built `tools/fetch_papers.py`: queries Pearson's public Algolia index
  (`L639T95U5A` / `qualifications-uk_LIVE_master-content`), downloads only
  ungated QP/MS/ER PDFs, writes SHA-256 + URL + fetch time to
  `research/corpus20/manifest.json`. No third-party mirrors, no guessed URLs.
- Built `tools/build_corpus.py`: parses canonical filenames, runs
  `pdftotext -layout` into `text20/<year>__<session>__<stem>.txt`, produces
  `data/papers-index.json` with completeness matrix, R-paper flags, missing
  pieces, year coverage. Browser never parses PDFs.
- R-paper handling: `paperVariant: "standard" | "r"` in the item schema; mock
  filters and stats split by variant; R papers never merged.
- Added `ROADMAP.md` **Phase 0 — Content pipeline and corpus** (5–8 days) with
  exit criteria; updated Phase 2 for R-paper support; added decisions 11–14
  for Biology fetch, R handling, text extraction, provenance.
- Added `ROADMAP.md` **§4.12 UI architecture**: five-route nav (Today/Learn/
  Practise/Mocks/Progress), Paper Library route with filters/PDF+text/completeness
  badges, mock page model (marks budget, 3s gate, timer warnings, calculator
  policy), lesson player (11 step types, keyboard-first), ES-class calculator
  (Casio fx-83/991ES PLUS grid, COMP/STAT/TABLE/EQN/VECTOR, S⇔D, Ans, memory).
- Updated `TODO.md` with Phase 0 content pipeline tasks and UI architecture tasks.
- Updated `MEMORY.md` corpus status and rebuild plan reference.
- **Pipeline verified:** `fetch_papers.py --subject biology --limit 3` downloaded
  three November 2007 4325 question papers (215 KB–586 KB, valid PDFs), wrote
  `manifest.json` with URL + SHA-256, and `build_corpus.py` indexed them plus
  extracted their text. The full 321-file Biology fetch is on standby at the
  user's request.
- Note: piping the fetcher into `head` can stall it (SIGPIPE); redirect to a log
  file and grep instead.
- **Provenance backfill:** `build_corpus.py --manifest` hashed the 337 pre-existing
  Physics PDFs into `manifest.json` (no source URL, marked "pre-existing corpus").
  `verify_corpus.py` now passes for both subjects and can detect future drift or
  tampering.

## 16 December 2026 — Biology corpus, lessons, archive, strict integrity

### Biology corpus completed

- Finished `tools/fetch_papers.py --subject biology --jobs 3`: 307 ungated
  PDFs (2007–2025), 101/112 complete QP+MS pairs, 30 R-paper sessions.
- Found and closed a pipeline hole: Pearson search records for future 2026
  papers point at `/secure/silver/…` and do not always carry the `gating` flag.
  `classify()` now rejects any `/secure/` URL; the 10 gated records were never
  written to disk because downloads validate the `%PDF` signature first.
- `build_corpus.py` extracted Biology text to `research/text20/` and wrote the
  combined index (363 KB). `verify_corpus.py` now verifies **644 files**
  (337 Physics + 307 Biology) against `manifest.json`.

### Lessons (new)

- `assets/lessons.js`: six lessons — Motion graphs, Ohm's law, Specific heat
  capacity (Physics); Osmosis, Enzymes, Photosynthesis (Biology). Each has
  eight gated steps: `hook → explain → manipulate → check → worked → apply →
  recap → teach`.
- Three widgets: `graphLab` (distance–time / velocity–time), `osmosisLab`
  (water-potential slider), `sliderLab` (two-slider formula/curve lab).
- `assets/app.js`: Learn grid with per-lesson progress, recommendation banner
  from weak topics, lesson player with hard Next gates, retry on wrong checks,
  blurred-answer textarea for apply steps, scheme reveal, self-marked blank
  checks, teach-back rubric, completion screen and replay.
- Lesson progress persists in `state.lessons.progress[id]`; replay resets only
  that lesson. The Home page surfaces the recommended lesson for the active
  subject.

### Paper archive (new)

- `#papers` route reads `data/papers-index.json`: subject, year, variant and
  free-text filters; per-session QP/MS/ER badges; R-paper chips; direct PDF
  links and build-time text links. Missing documents are shown explicitly, not
  hidden.
- `hasText` added per corpus record, so a missing `pdftotext` output is visible
  rather than a dead link.
- Footer links: Lessons, Past papers, Content library, All files. Main nav is
  Home / Learn / Practise / Mocks / Progress, matching ROADMAP §4.12.

### Strict integrity slice

- Answer locking model:
  - locks after a recorded mark (AI or self),
  - locks permanently once the mark scheme has been revealed (`schemeSeen`),
  - locks when a mock clock reaches zero,
  - locks when the session is handed in.
  Read-only textarea plus an input-event guard, so removing the attribute in
  DevTools does not reopen the answer.
- Strict mocks hide manual pause and `+5`; the clock auto-pauses only while the
  AI examiner or mark scheme is open, then resumes from the same second.
- `expireTimer()` re-renders the answer panel so time-up locking is immediate.
- Timer sounds via Web Audio: two beeps at 5 minutes, three at 1 minute, a low
  cue at expiry. Settings gains a mute switch (default on); sound is never
  required for an action.

### Tests

- `tools/e2e/lessons.js`: **18/18** — six lessons end-to-end, resume mid-step,
  wrong-answer retry, 125 Physics / 112 Biology archive rows, no mobile
  overflow at 390 px, no console errors.
- `tools/e2e/integrity.js`: **20/20** — mock clock policy, answer lock after
  scheme/mark, forced-edit rejection, hide-scheme stays locked, time-up lock
  reason, sound setting, no console errors.
- Existing corpus check: `verify_corpus.py` passes for all 644 files.

### Known limitations

- Three Physics R-paper examiner reports are truncated at source and still fail
  `pdftotext`; ER only.
- 2026 Biology/Physics papers are behind Pearson sign-in and are deliberately
  absent from the corpus.
- Part-level question splitting, page-turn mock UI and the ES-class calculator
  rebuild are still open.

## 16 December 2026 (later) — lesson library doubled, mark audit

### Six more lessons

- Physics: **The wave equation** (`v = fλ`, refraction), **Series and parallel
  circuits** (current/p.d. rules, resistance totals), **Half-life** (count
  half-lives, decay curve).
- Biology: **Diffusion** (gradient, distance, surface area), **Respiration**
  (aerobic, anaerobic, oxygen debt), **Monohybrid inheritance** (Punnett
  squares, 3:1 ratio).
- All follow the same eight-step pattern: hook → explain → manipulate → check
  → worked → apply → recap → teach. Genetics uses two checks instead of a
  widget; the other five reuse `sliderLab`.
- `assets/lessons.js` now exports 12 lessons (6 per subject). The Learn grid,
  recommendation banner and lesson player pick them up with no route changes.
- `tools/e2e/lessons.js` now expects 12 lessons and walks all of them:
  **26/26**.

### Mark-override audit trail

- `attempt.markHistory` stores `{ at, from, to, mode }` on every mark change,
  including the first mark (`from: null`). Capped at 20 entries per attempt.
- A mark can still be corrected after the answer is locked; the history makes
  the correction visible instead of silent.
- The history is shown as a collapsible “Mark history (n)” block in the answer
  panel and in the review list.
- `normalizeState()` validates and caps history on load/import.
- `tools/e2e/integrity.js`: **23/23** — adds “mark history shown”, “mark
  override audited” and “mark override visible”.

### Documentation

- `ROADMAP.md`: status header, Phase 0 figures and exit criteria, subject table
  and a new §13 “Shipping status and open work” now match the code.
- `README.md`, `TODO.md`, `MEMORY.md`, `memory/testing.md` updated for 12
  lessons and the audit trail.

### Lessons grounded in the master guide

- Every lesson now carries `unit`, `spec` and `guidePage`. The Learn page groups
  lessons by guide unit (Physics: Units 1, 2, 3, 5, 7; Biology: Units 2, 3),
  and the lesson header links to the master guide PDF at the exact page.
- Corrected guessed specification tags against the guide's own section map:
  motion graphs `1.3–1.5 / 1.6–1.10` (not 1.2/1.5), Ohm's law `2.13` (not
  2.4/2.6), specific heat `5.12P–5.14P` (not 4.2/4.3), wave equation
  `3.5–3.7 / 3.9` (not 3.1/3.3), series/parallel `2.7–2.9 / 2.18–2.19`,
  half-life `7.11–7.13`, osmosis `2.15` (not 2.14/2.15), photosynthesis
  `2.18–2.20`, diffusion `2.15–2.16` (not 2.12/2.13), respiration `2.34–2.38`
  (not 2.21–2.23), genetics `3.19–3.22 / 3.23–3.25` (not 3.14–3.16).
- Specific heat content now uses the specification notation `ΔQ = mcΔT` and
  `ΔT`, not `E = mcΔθ`, and the practice topic is the real bank topic
  `Solids, liquids & gases`.
- `tools/e2e/lessons.js` — **29/29**: adds guide-page mapping, per-lesson guide
  link, unit grouping (5 Physics / 2 Biology) and completion-screen link checks.

## 16–17 Dec 2026 — Strict mock rebuild and post-mock report

The mock was rebuilt to the contract in `MOCK_REBUILD_PLAN.md`, then extended
with the post-mock AI report addendum after the review page finished without
marking or feedback.

### Mock rebuild

- **Bank parts** (Agent A): parser splits multi-part questions into `parts`
  with per-part marks, prompts, mark schemes and mark points. 186 parents now
  carry 613 parts; totals unchanged (250 questions, Physics 143/598, Biology
  107/500). Stems keep figures/tables; `stemMarkdown`, `stemHtml`, `stemPlain`
  added. `tools/test_parts.py` 19/19.
- **AI parts** (Agent B): `/api/generate-questions` returns `{stem, table,
  parts[]}`; old single-blob shape still accepted as one part; safe table
  object (no HTML). `tools/test_ai_parts.py` 64/64.
- **Client part model** (lead): parts are virtual questions expanded at
  runtime (`sessionQuestions`, `questionByKey`, `PART_BY_KEY`). Parent counts,
  mark totals and best attempts unchanged.
- **Mock navigation** (lead): Previous/Next top and bottom, position counter,
  part chips, 3-second page-turn gate for empty unflagged answers, keyboard
  Left/Right, page-turn and revision telemetry.
- **Review** (lead): finish now lands on `#review/<sessionId>`; review shows
  every expanded part with answer, scheme, marks, time, page turns, revisions
  and a question navigator. Summary, Progress, sidebar and finish dialog link
  to review. `.qcard`/`.review-item` scroll margins fix sticky-header overlap;
  smooth global scroll-behavior removed so route changes land at the top.
- `tools/e2e/mock.js` — 39/39 (adds flag-skips-gate check and Previous return).

### Post-mock AI mark and report

- **Server** (Agent E): `/api/mock-mark` (max 15 items, returns integer
  `marksAwarded` 0..marks, strengths, missing, nextStep, `unmarkedRefs` for
  dropped/missing refs) and `/api/mock-report` (headline, 3–6 positives,
  3–6 negatives, 3–6 nextSteps, max 12 questionNotes; explains recorded
  marks and never re-marks). `tools/test_mock_report.py` 62/62.
- **Local fallback** (Agent F): `assets/report.js` builds an honest report from
  saved marks, topics and telemetry; never invents marks or topics; always
  3/3/3. `tools/test_report.js` 10/10. Fixed: 0/0 topics were listed as
  "Weak topics: … 0%" — now topics with no possible marks are ignored.
- **Client** (lead): finishing a mock builds and stores a local report on
  `session.report` immediately, then (if AI is on) starts `markSessionWithAI`
  after 500 ms. Answered unmarked parts are sent in batches of 5 to
  `/api/mock-mark` with one retry on `busy`/5xx; marks are saved with
  `markedMode:'ai'`; then `/api/mock-report` writes the AI examiner report.
  Unanswered parts stay unmarked. Review and summary render the same report
  block (`#mock-report`) with source chip, What went well / What to fix / Next
  steps / Question notes, and buttons *Mark answered parts with AI*,
  *Regenerate with AI*, *Local report*. Reports live in `localStorage`
  (`session.report`) so they survive reload.
- **Fixed silent failure** (found by `tools/e2e/report.js`): if AI marking
  failed but the report call succeeded, the error notice was overwritten.
  Marking errors now keep the local report and restore `session.reportError`.
- **Non-blocking progress + stop control**: post-mock marking/report no longer
  uses the full-screen blocking overlay. `session.reportStatus` renders inline
  (`.report-progress`) in the report block so the review is readable while AI
  runs; a blocking overlay after finish was blocking the review until AI
  finished. A `Stop AI marking` button (`data-action="cancel-mark"`) appears
  while marking and stops after the in-flight batch; saved marks stay, the AI
  report call is skipped and the local report is rebuilt. A reload mid-marking
  resets stale `aiMarkRunning`/`reportStatus` in `normalizeState()`.
- **Finish builds the report explicitly**: `finishSession()` now calls
  `buildLocalMockReport(session)` before `saveState()`, so `session.report`
  exists the moment the paper is handed in (not only when review renders).
- **Report prompt tightened**: no superlatives unless literally the max/min
  (a live report called 1(b) 210 s "the longest" when 2(a) was 260 s); list the
  complete set of unmarked topics (live report omitted Radioactivity); no
  inferred intent/confidence/recovery; distinct facts per bullet. Prompt
  assertions added to `tools/test_mock_report.py`.
- **Live verification**: during an OpenCode service restart a real mock got
  `502` from `/api/mock-mark`; the review kept the local report and displayed
  `Could not reach the local OpenCode service. Is it running?` in
  `.report-error` — no silent failure. After the service returned, a 1-item
  live mark took 5 s; real report calls return evidence-based British-English
  reports with valid refs and no HTML.
- `tools/e2e/report.js` — 50/50 (stubbed body shapes, local fallback,
  persistence across reload, summary block, mark-failure notice, regenerate,
  and Stop AI marking control).

### Regression state at freeze

- `python3 tools/test_parts.py` 19/19; `python3 tools/test_ai_parts.py` 64/64;
  `python3 tools/test_mock_report.py` 62/62; `node tools/test_report.js` 10/10.
- `tools/e2e/sessions-playtest.js` 85/85; `interactions.js` 17/17;
  `lessons.js` 37/37; `integrity.js` 23/23; `ai-generate.js` 16/16;
  `mock.js` 39/39; `report.js` 50/50.

### Review and summary redesign (17 Dec 2026)

The post-finish review was technically complete but unreadable: it led with a
wall-of-text report and showed a giant star icon where the AI feedback chip
should be.

- **Giant star root cause**: `.chip svg` had no size constraint, so the
  `i-spark` symbol inside `.review-feedback` expanded to the replaced-element
  default (300×150). Removed the `i-spark` symbol from `index.html` and every
  `icon('spark')` usage (AI orb, AI check buttons, feedback chip, report mark
  button, lesson notes/hints/source chips) — now `check`, `book`, or no icon.
  Added `.chip svg { width: 11px; height: 11px; flex: none; }` as a general
  sizing guard.
- **Review result summary**: new `#review-summary` card above the report.
  Dark score band (`68/110`, percentage, facts), indicative grade from the
  June 2025 boundaries when ≥60% of the paper is marked, the four session
  stats, weakest-first topic bars with earned/possible marks, and a
  **Fix first** column with weak-topic and most-marks-lost part jumps. Items
  carry `data-band`/`data-topic`; `.review-score` pills are banded
  (full/partial/zero/unmarked/unanswered); `saveSelfMark()` refreshes the
  item band, summary and navigator via `refreshReviewMeta()`.
- **Colour-coded navigator**: full (teal), partial (gold), zero (rust),
  answered-unmarked (pale teal), unanswered (paper) and a flagged dot, with a
  six-item legend.
- **Examiner report collapsed**: `#mock-report` keeps headline, source chip,
  actions and progress always visible; the full positives/negatives/next
  steps/notes live inside `<details class="report-details">` with counts.
  Summary order is hero → numbers/grade/next actions → report → actions.
- **Verified**: `node --check` all touched JS; unit suites 19/19, 64/64,
  62/62, 11/11; E2E `mock.js` 43/43 (adds four redesign guards: summary
  first + topic rows, navigator bands + legend, report starts collapsed, no
  spark symbol and zero oversized SVGs), `report.js` 50/50,
  `sessions-playtest.js` 85/85, `interactions.js` 17/17, `integrity.js`
  23/23, `lessons.js` 37/37, `ai-generate.js` 16/16. Visually checked at
  1440px and 390px (review top/mid/item/report-open; summary top/mid;
  mobile review top/mid) with no overflow or oversized icons.

