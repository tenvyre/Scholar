# Testing, results and next steps

## Environment

- Chromium: `~/.cache/ms-playwright/chromium-1254/chrome-linux64/chrome`
- Playwright: `playwright-core` installed in `/tmp/olm-test` (temporary; reinstall
  after `/tmp` is cleared)
- Server: `./start.sh` on **8767**; the launcher reuses an existing OLM server instead of starting a duplicate
- Screenshots: `/tmp/olm-*.png` (temporary)
- Test scripts: `tools/e2e/*.js` (kept in the project)

Install/run:

```bash
mkdir -p /tmp/olm-test && cd /tmp/olm-test
npm init -y && npm install playwright-core
cd "/home/tawhid/O LEVEL MASTERY"
NODE_PATH=/tmp/olm-test/node_modules OLM_BASE=http://127.0.0.1:8767 \
  node tools/e2e/flows.js
```

Syntax checks:

```bash
node --check assets/app.js
python3 -m py_compile server.py tools/build_app_data.py
```

## Verified results

### Full mock and figure (Chromium, 1440×1000)

- Home, Mocks, full Physics Paper 1P start: pass.
- Figure `fig_vt_graph.svg`: HTTP 200, `complete: true`, natural size 820×460,
  visible; no console errors.
- Mock term highlights: **0**.
- Scheme reveal in mock: textarea value unchanged; `Ctrl+Z` still undoes typed
  text; scheme shows correctly; scheme terms **0**.
- Self-mark 3/8: recorded chip updates, textarea untouched.
- Calculator basic `12*30 = 360`; scientific `sin(30) = 0.5`; panel opens/closes.
- Finish → summary: score, accuracy, topic breakdown, grade box render.
- Practice set start: question loads, practice term highlights = 4.
- No browser console/page errors in these runs.

### Custom mock / fallback / data flows

Run on 14 Dec 2026 while the free tier was limited:

- Fresh home next action: “Start diagnostic”; diagnostic starts with 12 questions.
- AI banner: “AI feedback paused… Resets in 1h 8m”; pill “AI paused”.
- Custom Biology bank mock: 5 requested, selected topic narrowed pool to 3
  questions; timer `20:00`; palette 3; **terms in mock 0**.
- AI button label: “AI paused — self-mark”; opens scheme directly.
- Scheme terms in active mock: 0.
- Textarea unchanged through scheme reveal and self-mark.
- `Ctrl+Z` after self-mark changes the typed text → native undo preserved.
- Recorded chip: `1/10 recorded` (question total marks 10).
- Summary title: “Custom mock · Nature & variety”.
- Historical: an earlier build labelled custom mocks “FULL MOCK”; the current build says “CUSTOM MOCK” and this is covered by `flows.js`.
- Export/import/reset were attempted but the test stopped at the timer step
  before completing them; they were verified earlier by inspection, not yet by
  this final run.

### Timer expiry and data round-trip (14 Dec 2026, final run)

- Timer expiry: **verified**. The test patches the stored state on the next boot
  via `addInitScript` (overriding `Storage.prototype.getItem` once), reloads, and
  gets the “Time is up” modal. `timeup-review` lands on `#review`.
- The old failure was a test artefact: editing `localStorage` directly is
  overwritten by the app's `beforeunload` save. The app timer was not broken.
- Export: **verified** — downloaded `O-LEVEL-MASTERY-progress-2026-12-14.json`
  with 3 sessions and 3 attempts.
- Import: **verified** — changed a session label, imported, confirmed the modal,
  and the label persisted in `localStorage`.
- Reset: **verified** — sessions and attempts both return to 0.
- Full run: **FLOWS OK**, no browser console/page errors.
- Test pitfall: scope Settings buttons to `.modal`. The Progress page has its own
  export button behind the modal; an unscoped locator clicks the wrong one.

### AI 429 path

Direct `POST /api/feedback` on 14 Dec 2026:

```json
{
  "ok": false,
  "error": {
    "code": "rate_limit",
    "message": "The selected AI model has reached its usage limit...",
    "retryAfterMs": 4271000
  }
}
```

- Server caches the rate state and returns `rateLimited: true` from
  `/api/ai-status`.
- UI shows paused chrome with a live countdown; no fake marks.
- First 429 on 13 Dec had ~16.5 h retry; the 14 Dec one had ~71 min, then a new
  one appeared after restart. The quota window is short/rolling and the provider
  can return a new 429 after a server restart.
- **Live AI verification (14 Dec 2026):** switching to
  `openrouter/meta/muse-ember-1.1:free` · variant `max` cleared the 429 problem.
  Direct `POST /api/feedback` results:
  - precise Biology answer: 3/3, verdict `full`, summary “Full marks.”;
  - vague Biology answer (“the plant needs water”): 0/3 with a specific
    `wording` correction about osmosis;
  - Physics calculation with wrong final unit (`3000 kg`): 2/3, missing “3000 N”,
    wording “Use N, not kg, for force.”;
  - blank answer: 0/3, summary “The answer is blank.”, missing all three
    credited points, high confidence.
- Browser test `tools/e2e/ai-live.js`: 8 model choices listed, exactly 1
  checked, live feedback rendered, textarea content preserved, no console
  errors → **AI LIVE OK**.
- AI generation API: 3 Biology questions, 6/8/7 marks, scheme point counts
  6/8/7, ~102 s.
- Browser test `tools/e2e/ai-generate.js`: 3-question Biology custom mock built
  through the UI; kicker `4BI1 BIOLOGY · CUSTOM MOCK`; meta `3 questions 21
  marks`; chip `AI-generated · unverified`; palette 3 → **AI GENERATE OK**.
- The 429 path remains valid when a limited model is selected, and the paused
  fallback was verified earlier. The default model in `config.json` is now the
  working free OpenRouter model; `opencode/deepseek-v4.1-flash-free` remains
  selectable.

### Full-app playtest (15 Dec 2026, Chromium)

One server was running on **8767** with `openrouter/meta/muse-ember-1.1:free` ·
`max`, `rateLimited:false`.

- Default 8-question AI Physics paper through the UI: **117.3 s**, 8 questions,
  49 marks, unverified chip, palette 8. Answered all eight, finished, reviewed
  8/8 answers, no errors → **AI8 UI OK**.
- AI variant: Biology, one topic, challenge difficulty, custom 20-minute timer,
  3 questions / 23 marks, **165.2 s**; live feedback **9.8 s**; scheme 8 points;
  no glossary terms in the mock; textarea preserved → **AI VARIANT OK**.
- Sessions: diagnostic; 1P/2P/1B/2B with exact counts, marks and timers; Physics
  figures and a Biology visual figure; practice in both subjects; custom mock
  with topic + foundation difficulty + 25:00; open-session guard; answer and
  timer survive reload; calculator basic/scientific; progress; summary; review;
  print → **59/59 checks, SESSIONS PLAYTEST OK**.
- Library: all routes, five tabs, searches, subject filters, **104/104** file
  URLs 200, `/files/` listing → **LIBRARY SWEEP OK**.
- Settings: 8 models, live Muse Ember status, name persistence, AI feedback and
  AI questions toggles, corrupt-state recovery → **13/13 checks, SETTINGS
  PLAYTEST OK**.
- Interactions: flag, progress weakest-topic and section shortcuts, glossary
  load-more and hover tooltip, coverage gaps (11 rows), question modal,
  single-question practice, review mark correction and header refresh →
  **14/14 checks, INTERACTIONS OK**.
- Mobile 390×844 and tablet 820×1180: no horizontal overflow; calculator
  338 px wide; finish modal 343 px; settings modal 350 px → **MOBILE OK**.
- Print media: `.no-print` hidden, `.print-only` shown, PDF written; print CSS
  also hides the calculator and session chrome.
- Bug fixed during the playtest: saving a corrected mark on Review updated the
  question card but left the header at “0 marked”. `refreshReviewMeta()` now
  recalculates the header chips and score immediately.

### New controls (14 Dec 2026)

- Custom mock header now reads `4PH1 PHYSICS · CUSTOM MOCK`; full Paper 1P still
  reads `FULL MOCK`.
- Sidebar “Cancel session” opens a confirmation; “Discard session” marks the
  session abandoned, clears `activeSessionId`, returns `#home`, and the home
  heading renders.
- Finish dialog has a separate **Discard** action; it is not a hand-in. Both
  discard paths were verified to leave `activeSessionId: null` and session
  status `abandoned`.
- Review view also has “Cancel session” for an active paper; verified to return
  `#home` and clear the active session.
- Paused banner shows **Check again**. Clicking it clears the cached 429, hides
  the banner, sets `state.ai.rateUntil = 0`, and shows “AI ready”.
- The next real AI check after recheck returned 429 again, correctly restoring
  the paused error with `Check limit again` and self-marking. This proves the
  button does not bypass the provider.
- Textarea content survived the 429 and the recheck path.
- No browser console/page errors in this run.

## Corpus verification (15 Dec 2026)

| Check | Result |
| --- | --- |
| Physics corpus files | 337 PDFs, 2005–2025, 21 year folders |
| Physics sessions | 125 (QP/MS/ER slots), 112 complete QP+MS pairs |
| Physics R sessions | 32, from `jun13` (4PH0) to `nov25` (4PH1) |
| Biology corpus files | 307 PDFs (2007–2025), 101/112 QP+MS pairs, 30 R sessions; `verify_corpus.py` passes |
| Biology available from Pearson | 321 PDFs, 2007–2026, 43 R sessions |
| Text extraction | 334/337 Physics + 307/307 Biology PDFs extracted to `text20/`; `hasText` flags the misses |
| Corrupt PDFs | 3 R-paper ERs truncated: `jun22-4ph1-1pr-er`, `jun23-4ph1-1pr-er`, `jun25-4ph1-2pr-er` |
| Index | `data/papers-index.json` (187 KB), built by `tools/build_corpus.py` |
| R-paper parsing | `1pr`/`2pr`/`1br`/`2br` split into paper + variant; never merged |
| Provenance | 644 PDFs hashed in `manifest.json`; `verify_corpus.py` passes |

Commands:

```bash
python3 tools/build_corpus.py            # index + extract
python3 tools/fetch_papers.py --subject biology --dry-run
python3 tools/verify_corpus.py           # re-hash manifest (after a fetch)
```

## Bugs / gaps to fix (priority order)

1. **Calculator layout.** On wide screens it overlays the session side panel.
   Acceptable as a floating tool, but consider remembering position or docking
   on narrow screens.
2. **Firefox E2E** and long-run storage/multi-tab checks. Not recorded.
3. **Paid-model marking.** The two paid OpenRouter options can be selected but
   have not been live-marked; the free Muse Ember model is the verified one.
4. **Options expansion.** See `product.md` and `TODO.md` for the remaining gaps
   (presets, practice timer, review bulk actions, calculator history, etc.).
5. **Review findings.** The earlier `recheckAI()` gap is fixed: it clears every
   cached `rate_limit` attempt error and `ui.mock.aiError`.

## Test coverage checklist

- [x] App loads; all views route.
- [x] Full Physics 1P starts with correct title/count/timer.
- [x] Figure loads inside active mock.
- [x] No term highlights in active mock.
- [x] Scheme reveal preserves textarea and undo.
- [x] Self-mark preserves textarea and undo.
- [x] Calculator basic + scientific + keyboard.
- [x] Summary renders after finishing.
- [x] Practice term highlights return.
- [x] Diagnostic starts with 12 questions.
- [x] Custom bank mock builds with selected topic/timer.
- [x] AI paused banner + countdown + self-mark fallback.
- [x] Custom vs full mock header labels.
- [x] Cancel/discard with confirmation returns home and marks abandoned.
- [x] “Check again” clears the cached pause; next AI check re-probes and can 429 again.
- [x] Timer expiry modal (with addInitScript; review route reached).
- [x] Timer pause/resume/+5: paused label and frozen display, resume countdown,
  total 1200 → 1500 and display 19:59 → 24:59.
- [x] Export → mutate → import → reset.
- [x] Live successful AI feedback (precise 3/3; vague 0/3 + wording; wrong-unit
  2/3; blank 0/3 “The answer is blank.”).
- [x] Live AI-generated custom paper (3 Biology questions, unverified chip, 21 marks).
- [x] Settings model click-through: switch to DeepSeek and back, server status
  confirms each switch.
- [x] Stale-limit recovery: injected one-hour cached limit cleared on boot,
  banner hidden, Start enabled, Settings shows the live Muse Ember model.
- [x] Print layout screenshot and print CSS (controls and calculator hidden).
- [x] Mobile/narrow layout (390×844): no overflow; calculator, palette, header
  and modals fit.
- [x] Full playtest suites: sessions, library, settings, interactions, mobile.
- [x] Review mark correction refreshes the header counts and score.
- [x] Launcher reuses an existing 8767 server instead of starting a duplicate.
- [ ] Firefox E2E.
- [ ] Long-run storage pruning and multi-tab concurrency.

## Commands and ports

```bash
# health
curl -s http://127.0.0.1:8767/api/health

# AI status (never prints the password)
curl -s http://127.0.0.1:8767/api/ai-status | python3 -m json.tool

# restart (clears in-memory AI rate cache and usage counters)
pkill -f 'python3 server.py' || true
cd "/home/tawhid/O LEVEL MASTERY" && ./start.sh
```

The app is pinned to **8767** so progress stays in the same origin. The
launcher reuses an OLM server already there; otherwise it tries the next free
port. Use the actual port printed/opened, or check `ss -ltnp`.

### Lessons and strict integrity (16 Dec 2026)

- `tools/e2e/lessons.js` — **29/29**: all twelve lessons walked end-to-end, plus Learn-grid and unit-group counts, guide-page links,
  mid-lesson resume, wrong-check retry, archive rows (125 Physics / 112
  Biology), 390 px layouts with zero horizontal overflow, no console errors.
- `tools/e2e/integrity.js` — **23/23**: strict mock hides pause and +5; answer
  locks after scheme reveal and after a saved mark; hiding the scheme does not
  unlock; forced DOM edit is rejected; time-up locks a fresh question with the
  clock reason; sound setting toggles; no console errors.
- Lesson gate checks: `explain` locked until acknowledged, `manipulate` locked
  until every check is correct, `worked` locked until blanks are correct or the
  solution is shown, `apply` locked until text exists and the scheme is opened,
  `teach` locked below 20 characters.
- Replay resets only the selected lesson; other lesson progress is untouched.
- Guide links: every lesson has a `guidePage`; the test opens each lesson and
  checks the header link contains `#page=<guidePage>`, then rechecks it on the
  completion screen.
- Mark audit: the first mark records `from: null`; a corrected mark appends a
  second history row with `from` equal to the previous mark; the history is
  visible as “Mark history (2)” in the answer panel.

### Mock rebuild and post-mock report (17 Dec 2026)

Node tests (no browser, run from project root):

- `python3 tools/test_parts.py` — **19/19**: 186 parents / 613 parts, parent
  mark sums match, D3 has 3 parts [2,1,1], totals 250/143·598/107·500
  unchanged, no synthetic keys stored.
- `python3 tools/test_ai_parts.py` — **64/64**: `{stem, table, parts[]}`
  schema, table shape validation, mark mismatch rejection, old shape fallback.
- `python3 tools/test_mock_report.py` — **62/62**: `/api/mock-mark` and
  `/api/mock-report` payload cleaning, caps, ref filtering, HTML stripping,
  validator limits, and report prompt rules (no superlatives, complete
  unmarked-topic set, no inferred intent, distinct facts, no re-marking).
- `node tools/test_report.js` — **11/11**: local report builder, including
  0/0 topics excluded from weak topics.

E2E (server on 8767, `NODE_PATH=/tmp/olm-test/node_modules`):

- `node tools/e2e/mock.js` — **43/43**: part expansion, palette count,
  Previous/Next, 3-second page-turn gate, keyboard arrows, telemetry,
  finish → `#review/<id>`, review items/schemes/navigator, summary link;
  redesign guards: result summary precedes report/list with topic rows,
  six-key navigator legend and ≥2 bands, report `<details>` starts collapsed,
  no `i-spark` and no oversized SVG in review/report.
- `node tools/e2e/report.js` — **50/50**: stubbed `/api/mock-mark` +
  `/api/mock-report`; auto-mark only answered unmarked parts, AI report on
  review and summary, local rebuild, regenerate, reload persistence, failure
  notice + local fallback (both mark-fail and full outage), Stop AI marking
  cancels after the in-flight batch and skips the AI report call.
- `node tools/e2e/sessions-playtest.js` — **85/85**; `interactions.js` —
  **17/17**; `lessons.js` — **37/37**; `integrity.js` — **23/23**;
  `ai-generate.js` — **16/16**.

Review design (17 Dec 2026): visually checked at 1440px (review top/mid/item/
report-open and summary top/mid) and 390px (review top/mid) against seeded
full mock `68/110 · 49m 45s · 49 page turns · 27 revisions · 50/50 marked ·
3 flagged`. `#review-summary` renders 4 stats, 8 topic rows, weakest-first
order, indicative grade 7; report is 271px collapsed and 0 oversized SVGs.
Mobile has no horizontal overflow. Screenshots live in `/tmp/opencode/design-
after-*.png` (temporary).

Live end-to-end (real AI, 17 Dec 2026): 5 answered parts of a bank full mock
were marked 1/1, 1/2, 1/3, 2/2, 0/2 (5/10) plausibly against their schemes; the
blank part stayed unmarked; AI report source `ai`, valid refs, complete
unmarked-topic list; marks and report persisted after reload; summary shows
the same report. During an OpenCode outage the same flow kept the local report
and displayed the 502 message in `.report-error`.

Manual check hint: tests need `/tmp/olm-test/node_modules/playwright-core`.
If `/tmp/olm-test` was cleaned, run
`mkdir -p /tmp/olm-test && cd /tmp/olm-test && npm install playwright-core`.
