# Architecture and data model

## File map

```text
O LEVEL MASTERY/
├── start.sh                     # launcher; execs server.py --open
├── server.py                    # static server + /files browser + AI proxy
├── config.json                  # active AI model, available models, limits
├── index.html                   # app shell + inline SVG icon sprite
├── assets/
│   ├── app.css                  # PDF-matched visual language (~62 KB)
│   └── app.js                   # all SPA logic (~211 KB, no build step)
├── data/
│   └── app-data.json            # generated, ~1.02 MB, 250 questions
├── tools/
│   ├── build_app_data.py        # exporter/validator for app-data.json
│   └── e2e/
│       ├── flows.js             # Playwright end-to-end flows
│       ├── ai-live.js           # live AI feedback through the UI
│       ├── ai-generate.js       # live AI-generated paper through the UI
│       └── stale-limit.js       # stale cached-limit recovery test
├── memory/                      # this handoff documentation
├── WORK_LOG.md                  # dated work log
├── TODO.md                      # prioritised remaining work
├── edexcel_physics_4ph1_master/
├── edexcel_physics_4ph1_practice_pack/
├── edexcel_bio_4bi1_master/
└── edexcel_bio_4bi1_practice_pack/
```

`__pycache__/` is generated; ignore. `debug-figure*.html` was removed.

## Build pipeline

```bash
cd "/home/tawhid/O LEVEL MASTERY"
python3 tools/build_app_data.py
node --check assets/app.js
python3 -m py_compile server.py tools/build_app_data.py
```

The exporter:

- parses the pack question banks and mark schemes;
- converts Markdown to HTML, including figure references;
- validates question/mark totals and spec coverage;
- builds glossary and document indexes;
- strips `loading="lazy"` from figure HTML (uses `decoding="async"`);
- writes `data/app-data.json` and prints counts + SHA-256.

Current output: 143 physics + 107 biology = 250 questions; 598 + 500 = 1,098
marks; 184/195 physics direct with 11 embedded; 176/176 biology direct.

**Do not edit `data/app-data.json` by hand.** Change the packs or exporter and
rerun. The final PDFs are the source of truth.

## `app-data.json` top level

```text
schema, generatedAt, product, ai, subjects {physics, biology}, questions[]
```

`product`: name, subtitle, edition, description, totals, fileCount, totalBytes.

`ai`: model metadata baked from `config.json` at build time: provider, provider
ID, model ID, name, variant, context/output, cost, notes. The runtime server
reads the same `config.json`, so a model switch changes `/api/ai-status`
immediately; rerun the exporter when you want the static UI copy to match.

`subjects[subject]`: id, code, name, tagline, questionCount, marks, sections,
topics, specPoints, coverage, glossary, reference, documents, pdf, guidePdf,
projectDir, masterDir, mockPapers. (There is no `docs` or `stats` key; document
metadata lives under `documents`.)

`questions[]` fields:

```text
key, subject, id, section, sectionLabel, rank, marks, paper, topic,
topicFamily, spec, order, suggestedMinutes, questionMarkdown,
questionHtml, questionPlain, answerMarkdown, answerHtml, answerPlain,
markPoints[], hasFigure
```

Figure HTML uses `figure.q-figure > a.fig-link > img` plus `figcaption`, with
URLs under `/files/<pack>/figures/...`.

## Server (`server.py`)

Standard library only; binds `127.0.0.1`; defaults to port **8767** so the
student's localStorage origin is preserved. `start.sh` probes that port first:
if an OLM server answers `/api/health`, it reuses it, prints the live model and
exits instead of starting a duplicate; if the running model differs from
`config.json`, it prints a restart warning. Otherwise `server.py` tries the
next free port and `start.sh` passes `--open` unless `NO_OPEN=1`.

Routes:

| Route | Purpose |
| --- | --- |
| `/` | app shell |
| `/assets/*`, `/data/*` | static app files |
| `/files/` | themed directory browser for every pack file; forces real listing even with `index.html`; blocks dotfiles and `__pycache__`; redirects dirs to trailing slash |
| `/api/health` | liveness JSON |
| `/api/ai-status` | configured state, exact model, cached rate limit, usage counters |
| `/api/ai-models` | current model and every entry in `availableModels` |
| `POST /api/feedback` | mark one typed answer against the printed scheme |
| `POST /api/generate-questions` | write a custom AI paper with mark schemes |
| `POST /api/ai-recheck` | clear the cached 429 only; next AI call re-probes |
| `POST /api/ai-set-model` | validate and activate an available model; persist to `config.json` |

Security / privacy:

- Browser never receives the OpenCode password.
- Password read from `~/.config/opencode/service.json`; Basic auth username
  `opencode`. Never print or commit the file.
- OpenCode service URL discovered via the local CLI/API and cached briefly.
- Server-side only; no external hosting.
- Cache headers: `no-store`; `nosniff`; `no-referrer`.
- Request body limits, text length limits, path traversal guards.
- AI requests limited by a semaphore (2 concurrent).
- 429s are cached in memory with `retryAfterMs`; self-marking remains available.
- AI errors are safe messages; provider detail is truncated/not shown raw in UI.

## Client state (`localStorage` key `olm.v1.state`)

```text
version, profile {name, createdAt},
settings {subject, aiFeedback, aiQuestions},
attempts[], sessions[], activeSessionId,
ai {calls, successes, failures, lastAt, rateUntil, server?}
```

Session fields:

```text
id, subject, mode ('practice'|'diagnostic'|'mock'), title, sectionId,
topics[], questionKeys[], aiQuestions[] (AI-generated only),
source ('bank'|'ai'), difficulty, totalMarks, createdAt, startedAt,
endedAt, status ('active'|'done'|'abandoned'), currentIndex,
timer {totalSec, leftSec, running, endAt, expiredNotified?},
aiEnabled
```

Attempt fields:

```text
id, sessionId, key, subject, answer, awarded, markedMode,
feedback, checked[], pending, revealed, flagged, timeSec,
updatedAt, createdAt, aiError?, markedAt?
```

There is one active session at a time (`withActiveGuard`). Finishing marks the
session `done`; abandoning marks it `abandoned` and keeps saved attempts. The
latest **done** session feeds the summary/progress figures.

## Key implementation notes

### Session DOM and undo

`questionCardHtml()` renders the textarea and three stable result slots:

```text
#error-slot, #feedback-slot, #scheme-slot
```

`refreshQuestionResultSlots()` updates only those slots and the recorded chip /
scheme toggle. Revealing a scheme, saving a self-mark, accepting an AI mark or
flagging must **not** rebuild the textarea — that is what preserves native undo.
Do not replace this with `renderQuestionPanel()` unless you deliberately
re-render and accept losing undo history.

### Figures

`build_app_data.py` and the client normalizer strip `loading="lazy"`. Figures
use `decoding="async"`, CSS `max-height: 380px`, and `max-width: 100%`. Headless
testing showed lazy images blank after panel re-renders; eager loading fixed it.
Do not reintroduce lazy loading.

### Glossary / term highlights

`decorateTerms()` wraps known terms in `.term` spans with hover definitions.
Rule: suppress decoration when `session.mode === 'mock' && session.status ===
'active'`. Practice, review and library still decorate. The scheme body is also
suppressed during active mocks.

### Calculator

- Floating `Calc` FAB + inline “Calculator” button in answer tools.
- Basic / scientific modes; degrees for sin/cos/tan.
- Hand-written tokenizer + recursive-descent parser.
- Supports `+ - * / ^`, parentheses, sqrt, sin/cos/tan, log/ln, π/e, %, ±, 1/x.
- Keyboard input while the panel is open; Enter evaluates; Escape closes.
- Hidden in print CSS.

### AI flow

1. `config.json` defines the active model and `availableModels`. Settings →
   AI lists them; a switch calls `POST /api/ai-set-model`, which validates the
   choice against the list and persists it. The static `data/app-data.json`
   copy is regenerated by `tools/build_app_data.py`.
2. Student presses Check with AI.
3. Client sends subject, topic, spec, marks, question, printed mark scheme and
   the typed answer (only) to `/api/feedback`.
4. Server builds a strict examiner prompt and calls the selected model with its
   providerID, model ID and variant.
5. Response is validated: integer marks 0..max, verdict, summary, strengths,
   missing (max 4), wording, nextStep, confidence.
6. UI shows concise feedback; accepting the AI mark is optional and can be
   overridden by self-marking. The model/variant is shown in the disclaimer.
7. On 429, UI shows “AI paused”, reset countdown and a self-marking link. The
   client stores `state.ai.rateUntil`. “Check again” clears only the cache.

AI-generated papers use `/api/generate-questions`, are labelled **unverified**
and must include mark schemes. Bank mode is the default. Generated questions are
clamped to 3–8 marks, matching the prompt and the preview.

### Timer

`tick()` runs each second, updates `#timer-display`, and calls `expireTimer()`
once when a running timer reaches zero. Expiry opens “Time is up” with Review /
Finish. Pause stores `leftSec` and clears `endAt`; +5 minutes extends `leftSec`
and `endAt`.

### Startup

`start.sh` → `server.py` → opens `http://127.0.0.1:<port>/#home`.
The app loads `/data/app-data.json`, builds indexes and glossary regexes, then
routes from the hash: `#home`, `#practice`, `#mocks`, `#session`, `#review`,
`#summary`, `#progress`, `#library`, `#settings`.

## Test harness

`tools/e2e/flows.js` expects `playwright-core` and Chromium. Install in a
temporary folder and run with `NODE_PATH`:

```bash
mkdir -p /tmp/olm-test && cd /tmp/olm-test
npm init -y && npm install playwright-core
cd "/home/tawhid/O LEVEL MASTERY"
NODE_PATH=/tmp/olm-test/node_modules OLM_BASE=http://127.0.0.1:8767 \
  node tools/e2e/flows.js
NODE_PATH=/tmp/olm-test/node_modules OLM_BASE=http://127.0.0.1:8767 \
  node tools/e2e/ai-live.js
NODE_PATH=/tmp/olm-test/node_modules OLM_BASE=http://127.0.0.1:8767 \
  node tools/e2e/ai-generate.js
NODE_PATH=/tmp/olm-test/node_modules OLM_BASE=http://127.0.0.1:8767 \
  node tools/e2e/stale-limit.js
```

The broader suites are `sessions-playtest.js`, `library-sweep.js`,
`settings-playtest.js`, `interactions.js`, `mobile-playtest.js` and
`ai-variants.js`; see `tools/e2e/README.md` for coverage. `ai-live.js`,
`ai-generate.js` and `ai-variants.js` need a working model; they exit non-zero
if the active model is paused, offline or returns unusable output. Generated
papers can take one to three minutes.

Chromium path:
`~/.cache/ms-playwright/chromium-1254/chrome-linux64/chrome`.
