# TODO — O LEVEL MASTERY

Last updated: **17 Dec 2026** (Asia/Dhaka). Keep this list current; see
`WORK_LOG.md` for what was done and `MEMORY.md` / `memory/` for context.

## 🧭 Rebuild roadmap (proposed 15 Dec 2026, updated 16 Dec 2026)

The full plan is in `ROADMAP.md`. The first vertical slice is now shipped:
content pipeline, paper archive, interactive lessons and strict answer locks.
Work continues in this order because lesson recommendations are only
trustworthy after strict exam data exists.

- [x] **Phase 0 — Content pipeline and corpus** — Biology 307 PDFs (2007–2025,
  101/112 QP+MS pairs, 30 R sessions), Physics 337 PDFs (2005–2025, 112/125
  pairs, 32 R sessions), build-time text, SHA-256 manifest verified.
- [~] **Phase 0.1** — regression tests for lessons and integrity added
  (`tools/e2e/lessons.js`, `tools/e2e/integrity.js`); freeze, part-parser
  inventory and backup still open.
- [~] **Phase 1** — answer locks after mark/scheme/time-up, strict-mock timer
  auto-pause, no manual pause/+5 in mocks, and the mark-override audit trail
  (time, from → to, source): **done and tested**. Calculator policy/overlap
  fix still open.
- [~] **Phase 2** — structured parts, storage and event log. **Shipped:**
  186 bank parents carry 613 parts, AI generation v2 returns `{stem, table,
  parts[]}`, the client expands parts as virtual `(a)/(b)/(c)` questions with
  per-part answers/schemes/marks, and time/page turns/revisions are recorded
  per part (`tools/test_parts.py` 19/19, `test_ai_parts.py` 64/64,
  `tools/e2e/mock.js` 43/43). **Still open:** persisted part keys/IndexedDB
  migration, calculation scaffold, typed answer inputs, keystroke/idle/
  visibility telemetry, R-paper `paperVariant` filters and stats split.
- [x] **Phase 3** — strict mock page model: top/bottom Previous/Next,
  question position, 3-second page-turn gate on empty answers, keyboard
  Left/Right, finish-on-last-question, finish always opens review
  (`#review/<id>`) which lists every question, answer, scheme, mark, time,
  page turns and revisions (`tools/e2e/mock.js` 43/43). The review page was
  redesigned 17 Dec: result summary first, colour-banded navigator, collapsed
  examiner report, no sparkle icon.
- [x] **Phase 4 — interactive learning slice:** Learn route, keyboard-first
  lesson player with eight gated step types, three widgets (`GraphLab`,
  `OsmosisLab`, `SliderLab`), twelve lessons (six per subject) grouped by master-guide
  unit with page links, lesson progress
  in localStorage, Today recommendation. Retrieval drill wiring still open.
- [ ] **Phase 5** — calculator rebuild: docked layout, Casio ES-class keypad,
  memory/fractions/DEG-RAD/history, paper policy.
- [~] **Phase 6** — diagnosis and all-in-one examiner report. **Shipped:**
  post-mock local report always built on finish (`assets/report.js`), AI
  batch marking of answered parts (`/api/mock-mark`), AI examiner report
  with positives/negatives/next steps/question notes (`/api/mock-report`),
  rendered on review and summary, persisted on `session.report`, with local
  fallback and visible error notice (`tools/test_mock_report.py` 62/62,
  `tools/test_report.js` 11/11, `tools/e2e/report.js` 50/50). **Still open:**
  idle/typing metrics, error tags, evidence links into lessons, study-plan
  recommendation cards, report print/PDF layout.
- [ ] **Phase 7** — mastery and planning: Full Marks Protocol gates, study plan,
  mock schedule, reminders, `.ics`.
- [ ] **Phase 8** — lesson library and adaptive expansion: 12 Physics/Biology
  lessons, remaining widgets, prerequisite graph.
- [~] **Phase 9** — timer sounds at 5 min, 1 min and expiry with a mute
  setting: **done**. Page-turn sound, submit cue, accessibility and Firefox
  checks still open.
- [ ] **Phase 10** — additional subjects (below).
- [ ] **Phase 11** — Full Marks Protocol validation: three consecutive ≥95%
  strict papers and gate evidence.

### Content pipeline tasks (Phase 0) — complete

- [x] Run `python3 tools/fetch_papers.py --subject biology --jobs 3`
- [x] Run `python3 tools/build_corpus.py` (both subjects)
- [x] Verify `data/papers-index.json`: 101/112 Biology pairs, 112/125 Physics pairs
- [x] Confirm R-paper separation: 32 Physics, 30 Biology R sessions
- [x] Run `python3 tools/verify_corpus.py` — 644 files hashed and verified
- [x] Add corpus stats to app: Paper Archive route, year/session/R filters, PDF +
  build-time text links, completeness badges
- [x] Exclude Pearson's `/secure/silver/` tree even when the search record is
  not flagged as gated (2026 papers are behind sign-in)

### UI architecture tasks

- [x] Navigation shell: Home / Learn / Practise / Mocks / Progress; Library and
  Past papers in the footer
- [x] Paper Archive route: subject/year/variant/search filters, PDF + text
  links, QP/MS/ER badges, R-paper chips
- [~] Mock UI: page model (marks budget), Next/Submit, 3s gate still open;
  timer warnings + sounds and strict clock policy are done
- [x] Lesson player: step progress, `hook`/`explain`/`manipulate`/`check`/
  `worked`/`apply`/`recap`/`teach-back` step types with hard Next gates
- [ ] Calculator ES-class: keypad grid, modes (COMP/STAT/TABLE/EQN/VECTOR), `S⇔D`, `Ans`, memory, history

### Habit engine (ROADMAP §1.5)

Five hard gates: report closure, secure means retained, mock eligibility, lesson
completion, recommendation closure. The rest are scheduled or default.

- [ ] Habit contract at onboarding: target per paper, exam dates, study window,
  stop time, mock day, strictness (standard / strict / exam camp).
- [ ] Today queue: exactly three slots (overdue review, open loop, one thing).
- [ ] Pre-test `hook` before every lesson; no read-first control.
- [ ] Faded worked example with a hint counter (three hints triggers another
  example).
- [ ] Self-explanation step ("why?"), compared with a model answer.
- [ ] Teach-back step (60 seconds, rubric, optional AI check) once per topic.
- [ ] Spaced-review scheduler (1/3/7/21 days); Secure requires a 21-day pass.
- [ ] Error-log closure gate: every lost mark has a cause and one action.
- [ ] Replay from blank; scheme pass; command-word clinic.
- [ ] Weekly review ritual that produces next week's plan.
- [ ] Cram detector and stop-time guard; optional sleep log.
- [ ] Habit metrics: retrieval days, reviews kept, logs closed, redos,
  teach-backs, strict mocks, overruns, unforced errors.
- [ ] Anti-habit removal: no passive reader, no reveal-first, no scheme copying,
  no easy-only practice, no login streak.

### Non-practical surfaces to remove or demote (approved plan §0.5)

- [ ] Delete the marketing home hero, product ledger, file count and promo cards;
  replace with the Today worklist.
- [ ] Move Library to Reference in the footer; remove the raw file browser from
  the main loop.
- [ ] Collapse the custom mock builder to presets plus Advanced.
- [ ] Collapse the practice builder to one-tap drills plus a secondary custom set.
- [ ] Move the AI model/limits strip from Home into Settings.

### Planned subjects

- [ ] Chemistry 4CH1.
- [ ] Maths A 4MA1.
- [ ] Maths B 4MB1.
- [ ] Further Pure Maths 4PM1 (scientific calculator, radians).
- [ ] English Language B 4EB1.
- [ ] Bangla (confirm specification code before content work).
- [ ] ICT 4IT1.

## ✅ Done and verified

- [x] **Model selection** — `config.json` lists 8 models; Settings radio list;
  `GET /api/ai-models`, `POST /api/ai-set-model` validated and persisted.
- [x] **Live AI marking** — `openrouter/meta/muse-ember-1.1:free` · `max`:
  precise Biology 3/3, vague Biology 0/3 with wording correction, Physics
  wrong-unit calculation 2/3 with unit correction.
- [x] **Live AI-generated papers** — default 8-question Physics paper (49
  marks, 117 s) and 3-question Biology variants (including topic + challenge +
  custom 20-minute timer, 165 s), all labelled `AI-generated · unverified`.
- [x] **AI schema caps aligned** — generation 3–8 marks; feedback missing
  points capped at 4 in both prompt and validator.
- [x] **AI “Check again”** — clears cached 429 in server and all client
  `rate_limit` errors (including `ui.mock.aiError`), never bypasses a real limit.
- [x] **One origin, one server** — default port **8767**; `start.sh` reuses an
  existing OLM server there instead of starting a duplicate, and warns when its
  model differs from `config.json`.
- [x] **Review mark correction refreshes the header** — `refreshReviewMeta()`
  updates question/mark/marked/score chips in place.
- [x] **Full playtest, Chromium, 1440×1000** — diagnostic; all four full mocks
  with exact counts/marks/timers; Physics and Biology figures; practice in both
  subjects; custom mock topics/difficulty/25-minute timer; open-session guard;
  reload persistence; calculator; progress; summary; review; print.
- [x] **Print layout** — `.no-print` hidden, `.print-only` shown, PDF written;
  calculator and session chrome hidden.
- [x] **Mobile/tablet layout** — 390×844 and 820×1180: no horizontal overflow;
  calculator 338 px, finish modal 343 px, settings modal 350 px.
- [x] **Library sweep** — all routes, five tabs and searches, subject filters,
  all 104 document/PDF/figure URLs HTTP 200, `/files/` listing.
- [x] **Settings and interactions** — 8-model list, live Muse status, name
  persistence, AI toggles, corrupt-storage recovery, glossary load-more and
  tooltip, coverage gaps, question modal, single-question practice.
- [x] **FLOWS / stale-limit / ai-live / ai-generate** — all pass on 8767.
- [x] **Docs** — `README.md`, `AUDIT.md`, `MEMORY.md`, `memory/*`, `AGENTS.md`,
  `WORK_LOG.md`, `TODO.md`, `tools/e2e/README.md`.

## 🟠 High — remaining verification gaps

- [ ] **Firefox E2E** — Chromium only so far; run the main flow in Firefox.
- [ ] **Paid-model marking** — the two paid OpenRouter options are selectable
  but have not been live-marked; the free Muse Ember model is the verified one.
- [ ] **Long-run storage pruning** — fill toward the 4.2 MB / 200-session guard;
  verify pruning and import limits.
- [ ] **Multi-tab coordination** — add `storage` event handling or an “another
  tab is open” warning; current last-writer-wins.

## 🟡 Medium — reliability and coverage

- [ ] **Origin check / per-session token** on `/api/feedback`,
  `/api/generate-questions`, `/api/ai-set-model` (and maybe `/api/ai-recheck`).
- [ ] **Review of new paths** — re-read cancel / recheck / model-switch for
  state, navigation and XSS regressions.
- [ ] **Regenerate `data/app-data.json`** after any default-model or content
  change; run `/home/tawhid/O LEVEL MASTERY/edexcel_bio_4bi1_master/.venv/bin/python tools/build_app_data.py`
  and update hashes in `memory/product.md` and `AUDIT.md`.
- [ ] **Stale paths in `edexcel_bio_4bi1_master/assets/candidates/meta.json`** —
  old absolute paths; not used at runtime. Decide whether to clean or leave.

## 🟢 Low — options expansion (from `memory/product.md`)

- [ ] **Custom mock presets** — save/load topic + difficulty + timer + count
  combinations.
- [ ] **Practice timer presets** — quick 5/10/15/20 min buttons; practice
  currently only has an exam-timer toggle.
- [ ] **Review bulk actions** — mark all remaining unanswered zero, filter
  unanswered, jump-to-unmarked, export reviewed subset.
- [ ] **Calculator history/memory** — M+, M−, MR, MC, last 10 results; fraction
  display.
- [ ] **AI in-flight cancel** — AbortController for `/api/feedback` and
  `/api/generate-questions`; cancel while an AI paper is being written.
- [ ] **Inline PDF viewer** — open guide/mark-scheme PDFs in a modal (iframe or
  pdf.js); links already open the served files.
- [ ] **Accessibility/display settings** — font size, high contrast, reduced
  motion.
- [ ] **Calculator docking / position memory** — it overlays the session side
  panel on wide screens; dock or remember position.
- [ ] **Deeper reporting** — per-spec-point export and longitudinal trend line.

## 📝 Maintenance / process

- [ ] Update `WORK_LOG.md` and this file after each session.
- [ ] Update `MEMORY.md` status table and `memory/testing.md` when features are
  verified.
- [ ] Take a dated backup after risky edits:
  `cd /home/tawhid && tar -czf "O_LEVEL_MASTERY_backup_$(date +%Y%m%d_%H%M%S).tar.gz" --exclude="__pycache__" --exclude="*.tar.gz" "O LEVEL MASTERY"`
- [ ] No git repository exists; rely on dated tar.gz backups and the work log.

---

## Quick commands

```bash
# Launch (without opening a browser); reuses a server already on 8767
cd "/home/tawhid/O LEVEL MASTERY" && NO_OPEN=1 ./start.sh

# Syntax checks
cd "/home/tawhid/O LEVEL MASTERY"
python3 -m py_compile server.py tools/build_app_data.py
node --check assets/app.js
bash -n start.sh

# E2E (server on 8767)
export NODE_PATH=/tmp/olm-test/node_modules
export OLM_BASE=http://127.0.0.1:8767
node tools/e2e/flows.js
node tools/e2e/stale-limit.js
node tools/e2e/ai-live.js
node tools/e2e/ai-generate.js
node tools/e2e/ai-variants.js
node tools/e2e/sessions-playtest.js
node tools/e2e/library-sweep.js
node tools/e2e/settings-playtest.js
node tools/e2e/interactions.js
node tools/e2e/mobile-playtest.js

# Rebuild data index
'/home/tawhid/O LEVEL MASTERY/edexcel_bio_4bi1_master/.venv/bin/python' tools/build_app_data.py
```

## Model notes (OpenCode / OpenRouter)

- Active at time of writing: `openrouter/meta/muse-ember-1.1:free` · variant
  `max` (free, live-verified). Stored in `config.json`, not hard-coded.
- Other configured choices include `opencode/deepseek-v4.1-flash-free` (free,
  can return 429), Flint 1.1 free, Toolcall free, LFM3-1.7B free, Nemotron 3.5
  Super VL free, and two cheap paid DeepSeek models. See `config.json` for the
  full list and exact IDs.
- Limit copy is model-neutral (“selected AI model”), because paid OpenRouter
  models are in the list.
