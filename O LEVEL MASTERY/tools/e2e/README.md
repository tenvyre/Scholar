# Browser tests

These tests use `playwright-core` with a local Chromium and a running OLM
server. Every test creates a fresh browser context, so it starts with empty
`localStorage` and does not touch the student's normal browser profile.

## Setup

```bash
mkdir -p /tmp/olm-test && cd /tmp/olm-test
npm init -y
npm install playwright-core

cd "/home/tawhid/O LEVEL MASTERY"
NO_OPEN=1 ./start.sh   # pinned to 8767 by default
```

Chromium used here:

```text
~/.cache/ms-playwright/chromium-1254/chrome-linux64/chrome
```

Override with `OLM_CHROMIUM=/path/to/chrome` if needed. All tests default to
`http://127.0.0.1:8767`; override with `OLM_BASE`.

## Run

```bash
cd "/home/tawhid/O LEVEL MASTERY"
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
```

`ai-live.js`, `ai-generate.js` and `ai-variants.js` need a working model. They
can take one to three minutes per generated paper and exit non-zero if the
selected model is rate-limited or returns an unusable reply.

## Coverage

| Test | What it covers |
| --- | --- |
| `flows.js` | Home diagnostic, custom bank mock, timer pause/resume/+5, scheme and self-mark undo, timer expiry, export/import/reset |
| `stale-limit.js` | A cached one-hour “limit reached” state is cleared from live server status; Start re-enables and the current model is shown |
| `ai-live.js` | Model switching through Settings, then a real `/api/feedback` marking run through the UI |
| `ai-generate.js` | 3-question Biology AI paper through the UI with the unverified label |
| `ai-variants.js` | AI paper with a chosen topic, challenge difficulty and custom 20-minute timer; live feedback on the generated question; scheme; finish and review |
| `sessions-playtest.js` | Diagnostic, all four full mocks (counts, marks, timers, figures), practice both subjects, Biology visual figures, custom mock options, open-session guard, reload persistence, calculator, progress, summary, review and print |
| `library-sweep.js` | Every route, all five library tabs and searches, subject filters, all 104 document/PDF/figure URLs, `/files/` listing |
| `settings-playtest.js` | Model list and live status, name persistence, AI feedback/questions toggles, corrupt-storage recovery |
| `interactions.js` | Flagging, progress shortcuts, glossary load-more and tooltip, coverage gaps, question modal, single-question practice, review mark correction and header update |
| `mobile-playtest.js` | 390×844 routes and session, calculator and modal bounds, 820 px tablet layout |

## Notes

- The Settings UI is a modal. Scope its buttons to `.modal`; the Progress page
  has its own export button behind the modal.
- Timer expiry cannot be tested by editing `localStorage` directly: the app's
  `beforeunload` save overwrites it. The test injects a patched state via
  `addInitScript` on the next boot.
- Toggle switches have a visually hidden checkbox; click the surrounding
  `label.switch` rather than the input.
- Screenshots are written to `/tmp/olm-*.png` and are disposable.
