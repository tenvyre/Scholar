# O LEVEL MASTERY

O LEVEL MASTERY is one folder containing two Edexcel International GCSE
subject packs and one local interactive companion:

- **Physics 4PH1** — master guide and Top-Score practice pack.
- **Biology 4BI1** — master guide and Top-Score practice pack.

The app is a layer over the PDFs, not a replacement. The printed packs and
their Markdown sources remain the source of truth. The app adds ranked
practice, full and custom mocks, complete mark schemes, self-marking, optional
AI feedback, figures, a calculator, interactive lessons, a searchable
past-paper archive and local progress tracking. It serves every pack file
through its own file browser.

## At a glance

| Item | Detail |
| --- | --- |
| Product | O LEVEL MASTERY, 2026 edition |
| Subjects | Edexcel International GCSE Physics 4PH1 and Biology 4BI1 |
| Question bank | 250 questions, 1,098 marks |
| Coverage | Physics 184/195 spec points direct + 11 embedded; Biology 176/176 direct |
| Full mocks | Four: Physics 1P and 2P; Biology 1B and 2B |
| Past-paper corpus | 644 PDFs: Physics 337 (2005–2025), Biology 307 (2007–2025); QP, MS and ER; R papers separate |
| Lessons | 12 interactive lessons grouped by guide unit, each linked to its master-guide page; 3 widgets, eight gated step types |
| Documents | 89 linked pack documents plus the corpus archive |
| Glossary | 916 terms with hover definitions |
| Figures | 16 questions with figures (10 Physics, 6 Biology) |
| AI | Optional; model selectable in Settings (default `openrouter/meta/muse-ember-1.1:free` · `max`) |
| Data | Local browser storage only; export/import JSON; no account or cloud sync |
| Requirements | Python 3 standard library; a modern browser; no Node build step |

## Content inventory

| Subject | Code | Questions | Marks | Specification coverage | Documents | Glossary terms |
| --- | --- | ---: | ---: | --- | ---: | ---: |
| Physics | 4PH1 | 143 | 598 | 184/195 direct + 11 embedded (195/195 total) | 48 | 293 |
| Biology | 4BI1 | 107 | 500 | 176/176 direct | 41 | 623 |
| **Total** | | **250** | **1,098** | complete | **89** | **916** |

“Direct” means a spec point is tagged to at least one question in the bank.
“Embedded” means the exporter treats the remaining Physics points as covered
inside other questions rather than by a dedicated question. The Biology pack
tags every one of its 176 points directly.

### Full mocks

| Subject | Paper | Questions | Marks | Time |
| --- | --- | ---: | ---: | ---: |
| Physics | 1P | 12 | 110 | 120 minutes |
| Physics | 2P | 8 | 70 | 75 minutes |
| Biology | 1B | 12 | 110 | 120 minutes |
| Biology | 2B | 8 | 70 | 75 minutes |

These are original full-length mock papers built from the verified packs, not
Pearson past papers. The app uses the paper timing shown above. Custom mocks
are separate and can use a different length and timer.

## What is in the folder

```text
O LEVEL MASTERY/
├── start.sh                         launcher
├── server.py                        local static server, file browser and AI proxy
├── index.html                       app shell
├── assets/
│   ├── app.css                      visual language
│   ├── app.js                       all app logic; no build step
│   └── lessons.js                   lesson content and interactive widgets
├── data/
│   ├── app-data.json                generated question, document and glossary index
│   └── papers-index.json            corpus index (years, pairs, R variants, text flags)
├── tools/
│   ├── build_app_data.py            exporter and validator
│   ├── fetch_papers.py              Pearson corpus fetcher (ungated only)
│   ├── build_corpus.py              filename index, text extraction, manifest
│   ├── verify_corpus.py             SHA-256 provenance check
│   └── e2e/                         Playwright tests, including lessons and integrity
├── memory/                          project handoff notes
├── edexcel_physics_4ph1_master/
├── edexcel_physics_4ph1_practice_pack/
├── edexcel_bio_4bi1_master/
└── edexcel_bio_4bi1_practice_pack/
```

The `memory/` folder is for maintainers. `MEMORY.md` is the entry point;
`memory/product.md`, `memory/architecture.md`, `memory/decisions.md` and
`memory/testing.md` hold the detailed record.

## Quick start

Requirements:

- Python 3 with the standard library. No `pip install` is needed for the app.
- A modern browser. Chromium and Firefox are the supported browsers; the
  recorded test evidence is Chromium.
- For AI only: a running local OpenCode service and the `opencode` command on
  `PATH`. The core app works without either.

Launch:

```bash
cd "/home/tawhid/O LEVEL MASTERY"
./start.sh
```

The launcher changes to its own folder, binds the server to `127.0.0.1` and
opens the app in the default browser. It prints the actual URL.

| Situation | Behaviour |
| --- | --- |
| Port 8767 free | Uses `http://127.0.0.1:8767` — the origin that holds your progress |
| OLM already running on 8767 | Reuses it, prints the live model, opens the browser and exits without starting a second copy |
| 8767 used by another app | Tries 8768, 8769, … up to 29 ports higher |
| OLM running but with a model different from `config.json` | Reuses it and prints a warning to restart that server before relying on AI |
| No free port in the range | Exits with an error |
| `NO_OPEN=1 ./start.sh` | Starts or reuses the server without opening a browser |
| `PORT=8770 ./start.sh` or `./start.sh --port 8770` | Uses 8770 as the preferred port |
| `./start.sh --no-auto-port` | Fails instead of trying the next port |

Stop the server with **Ctrl+C** in the terminal that launched it. Do not kill a
process by a generic name unless you know it is this server; other Python
services may be running.

Health and status checks:

```bash
# Liveness
curl -s http://127.0.0.1:8767/api/health

# AI configuration, model, cached limit and usage counts
curl -s http://127.0.0.1:8767/api/ai-status

# Every selectable model and the current one
curl -s http://127.0.0.1:8767/api/ai-models
```

The default is deliberately `8767`: your saved progress lives in that origin's
`localStorage`. Do not move ports unless you have exported the record first.

## App guide

| Screen | What it is for |
| --- | --- |
| **Home** | Next recommended action, subject cards, score rings, product totals and quick links. |
| **Practice** (nav: Practise) | Build a set by section, topic, length (5/10/15/all), order and optional exam timer. |
| **Mocks** | Four full papers plus a custom mock builder. |
| **Session** | The live paper: question, answer box, AI check, mark scheme, calculator, flag, palette and timer. |
| **Review** | Every question in the session, with the typed answer, scheme, recorded mark, feedback and flags. |
| **Summary** | Paper score, accuracy on marked questions, topic breakdown, indicative grade, next actions and export. |
| **Progress** | Sessions, topic accuracy, personal coverage, section completion and recent activity. |
| **Library** | Documents, question bank, glossary, reference material and spec coverage. |
| **Settings** | Name, AI toggles, live AI status and usage, privacy, export/import/reset. |

### Practice

Choose a subject with the header switch, then a section (diagnostic, Ranks
1–5, practical, visual, clinics or all non-mock questions), a topic and a
length. “Shuffled” and “Pack order” control the order. “Exam timer” estimates
about 1.1 minutes per mark, with a minimum of five minutes.

The preview shows the actual number of questions, marks and minutes before you
start. Some section/topic combinations have fewer questions than requested;
the preview shows the real pool size.

### Mocks

**Full mocks** use the verified paper blueprint and official-style timing:
1P and 1B are 12 questions / 110 marks / 120 minutes; 2P and 2B are 8 / 70 /
75. They start from the **Full-mock mode** cards.

**Custom mocks** support:

- Source: verified bank (default) or AI-generated.
- Topics: none selected means all; up to eight topics are used.
- Difficulty: mixed, foundation, standard or challenge.
- Count: 3, 5, 8, 10, 12, 15 or 20 questions (AI generation is capped at 12).
- Timer: 20, 30, 40 or a custom 1–300 minutes.

Bank mode is the safe default. AI-generated questions are labelled
**unverified** and must include mark schemes; read both before trusting a mark.
AI generation works when the selected model is ready; a provider limit is shown with a reset time, never hidden.

### Session tools

- Auto-saving answer box with word count. `Ctrl+Enter` or `Cmd+Enter` checks
  with the AI examiner.
- **Check with AI** when the bridge is ready; otherwise the same control offers
  self-marking.
- **Mark scheme & self-mark** reveals the complete printed scheme. Tick credited
  points and/or choose a score, then save the mark. The typed answer is not
  re-rendered, so native undo remains available.
- **Calculator**: floating `Calc` button and an inline **Calculator** button;
  basic and scientific modes; trigonometry in degrees; keyboard input; hidden
  in print.
- **Flag** for review and a question palette for quick navigation.
- **Timer**: pause/resume and `+5` minutes. When time reaches zero, the app
  stops the timer and opens the “Time is up” dialog with Review and Finish.
- **Finish & review** hands the paper in: the session becomes completed and the
  summary is generated.
- **Cancel session** discards the paper: it is marked abandoned, saved answers
  stay in Progress, and it does not count as a completed paper. The action is
  confirmed. “Discard” inside the Finish dialog does the same.

### Review, Summary and Progress

**Review** shows all questions in the session, whether it is still open or
completed. You can reveal a scheme, correct a mark and review any feedback.
Marks can still be corrected after finishing; the summary updates.

**Summary** shows the paper score, accuracy on marked questions, topic bars,
strongest and weakest topics, next actions, and an indicative grade when at
least 60% of the paper’s questions have a recorded mark. Unmarked questions are
excluded from accuracy but still count as unfinished in the paper total. The
grade box is a percentage check against published overall boundaries, not a
prediction.

From Summary you can print, copy a plain-text student summary or download it as
a `.txt` file. The summary contains only the name you chose to enter.

**Progress** shows overall and per-subject accuracy, topic mastery, personal
spec coverage, section completion and recent sessions. Accuracy uses the best
recorded mark for each question, so a retake can show improvement without
erasing the first attempt.

### Library

The Library has five tabs:

- **Documents** — every linked PDF, master-guide chapter, question bank, mark
  scheme, tracker, figure and reference file.
- **Question bank** — search questions, read a question and scheme without
  starting a session, or practise one question.
- **Glossary** — searchable terms and definitions.
- **Reference** — equations, command words, boundaries and practical notes.
- **Coverage** — spec points and the questions that touch them.

The raw file browser at `/files/` lists the whole product folder, excluding
dotfiles and `__pycache__`.

### Settings and local data

Settings is available from the header gear, the AI pill and “AI & privacy”
links. It contains the optional student name, AI feedback and AI question
toggles, live AI status and usage, the privacy statement, and export, import
and reset controls.

## AI examiner

The AI feature is optional. It is not needed to use the packs, mark schemes,
mocks, calculator or progress tracking.

| Item | Value |
| --- | --- |
| Provider | OpenCode service (OpenRouter models are exposed through it) |
| Active reference | `openrouter/meta/muse-ember-1.1:free` |
| Model name | Muse Ember 1.1 (free) |
| Variant | `max` |
| Context | 131,072 tokens |
| Maximum output | 8,192 tokens |
| Provider cost | $0 (free model) |
| Other choices | 8 models in `config.json`; Settings → AI lists them. Two are paid OpenRouter models and are marked as such. |

The model is **not fixed**. Settings → AI shows a radio list of the models in
`config.json`; switching calls `POST /api/ai-set-model`, validates the choice
and persists it. The app never silently substitutes another model or provider:
whatever runs is the model shown in Settings and in the feedback disclaimer.

The old default `opencode/deepseek-v4.1-flash-free` is still selectable. The
live-verified free model is `openrouter/meta/muse-ember-1.1:free`; it marked a
precise answer 3/3, a vague answer 0/3 with a wording correction, and a
wrong-unit calculation 2/3 with a unit correction. A 3-question Biology paper
was also generated and opened through the UI.

### When AI is called

The app checks `/api/ai-status` on load so it can show whether the bridge is
ready. It does **not** send your answer or generate questions until you press
an explicit action:

- **Check with AI** sends the question, its printed mark scheme, your typed
  answer, and the question’s subject/topic/specification/marks context to the
  local server. The server forwards it to the configured OpenCode model.
- **Build an AI paper** sends the subject, requested count, topics and
  difficulty. It does not send your name or progress.

Your name, session history, other answers and progress record are not sent.

### Marking rules

The server builds a strict Edexcel-examiner prompt. It requires:

- whole marks only;
- scientifically equivalent wording accepted;
- vague wording rejected explicitly — for example “the force is used up” in
  Physics, or “proteins deformed” without the active-site idea in Biology;
- no requirements beyond the printed scheme;
- equation, substitution, answer and unit checked for calculations;
- blank answer = 0;
- full marks and clear = one line, “Full marks.”, with no lecture;
- partial answers = at most four specific missing credited points, one wording
  correction where relevant and one next step;
- valid JSON only, with marks in range, a verdict, confidence and the expected
  fields.

The server validates the reply before the browser sees it: marks are clamped
to the question total, the verdict is recomputed, arrays and strings are
length-limited, and invalid confidence defaults to `medium`. The AI mark is
still a second opinion. You can accept it, override it with self-marking, or
ignore it.

### Provider limits and “Check again”

Any selected model can return HTTP 429; free tiers are the most common. When it does:

- The app records a cached pause with the provider’s `retryAfterMs`.
- The header shows **AI paused** and a countdown, and the session shows a
  self-marking fallback.
- No marks are invented. Self-marking, mark schemes and every local feature
  continue to work.
- **Check again** (banner) or **Check the limit again** (Settings) clears the
  cached pause on the server and in the browser, and clears the current
  rate-limit error. The next explicit AI action re-probes the provider.
- It does **not** bypass a real provider limit. If the provider still returns
  429, the pause and countdown return.

A selected model can still be rate-limited. On 14 December 2026 the old default
`opencode/deepseek-v4.1-flash-free` returned 429 around 09:19 UTC. Switching to
`openrouter/meta/muse-ember-1.1:free` in Settings cleared that blocker, and live
marking was then verified: precise 3/3, vague 0/3 with a wording correction, and
a wrong-unit calculation 2/3. The pause/countdown fallback still works if a
selected model is limited; it is not a dead end.

The printed mark scheme always wins. AI feedback can misread a permissive
scheme, miss a unit or award a mark too generously. AI-generated questions are
not part of the verified packs and are unverified by definition.

## Privacy and security

- Progress, answers, marks, settings and AI counters are stored only in this
  browser’s `localStorage` under `olm.v1.state`. There is no account, analytics,
  advertising or cloud sync.
- The app does not upload your progress. An export is a local JSON file you
  control.
- AI requests go only to the local Python server on `127.0.0.1`, which forwards
  them to the local OpenCode service. The browser never talks to the provider
  directly and never receives the provider password.
- The OpenCode password is read from `~/.config/opencode/service.json` (or the
  `OPENCODE_PASSWORD` environment variable) by the server. It is used only in
  the server’s outbound Basic authentication header. It is not written to
  `app-data.json`, `localStorage`, logs or API responses.
- **Never expose, commit or share `~/.config/opencode/service.json`.** It
  contains the service password.
- The server binds `127.0.0.1` by default. There is no app login; the boundary
  is the loopback interface. Do not run it with `--host 0.0.0.0` on a shared or
  untrusted network.
- The file browser serves files inside this product folder only. Dotfiles,
  `__pycache__` and paths outside the folder are blocked.
- Responses use `Cache-Control: no-store`, `X-Content-Type-Options: nosniff` and
  `Referrer-Policy: no-referrer`.
- Request bodies are limited to 1 MB; answer and question text to 8,000
  characters; mark schemes to 10,000 characters. AI requests are limited to two
  concurrent calls.
- Clearing browser site data, using a private window, or changing browser
  profile will remove the local record. Export first if it matters.

## Local data: export, import and reset

Settings → **Your data** provides:

- **Export JSON** — downloads the full local state, including the optional name,
  sessions, attempts, settings and AI counters. The file is created locally.
- **Import JSON** — validates the file, shows a confirmation with the session
  and attempt counts, then replaces the current record. Import cannot be undone
  unless you exported first.
- **Reset progress** — confirms, then deletes sessions, attempts, recorded
  marks, timer state and local AI counters. Your name and preferences stay.
  The packs and exported files are untouched.

The app keeps one active session at a time. Starting another session prompts
you to resume, finish or abandon the open one. Abandoning keeps saved answers
in Progress but does not count as a completed paper.

Storage is finite. The app caps history at 200 sessions and 5,000 attempts and
prunes the oldest completed sessions if the serialised state approaches 4.2 MB.
Export before a long run of mocks if the record matters.

## Requirements and browsers

- **Python 3** with the standard library only. No third-party Python packages.
- A modern browser with `localStorage`, `fetch` and ES2020-era JavaScript.
- Chromium and Firefox are the supported browsers. The recorded end-to-end
  evidence is Chromium; Firefox is not covered by the recorded suite.
- No Node build step and no framework. `assets/app.js` is served directly.
  Node and `playwright-core` are needed only for the optional end-to-end tests
  in `tools/e2e/flows.js`.
- AI is optional and additionally requires a local OpenCode service and the
  `opencode` command. Core practice, mocks, schemes, calculator and progress
  work without it.

## Testing status

This is the honest state as of 15 December 2026. See `AUDIT.md` for the
technical evidence and caveats.

### Verified in the recorded test evidence

- App loads and all views route.
- Physics diagnostic starts with 12 questions.
- Full Physics Paper 1P starts with the correct title, question count and
  timer.
- Figures render inside Physics full mocks and a Biology visual practice set:
  HTTP 200, image complete, non-zero natural size, visible, no console errors.
- Glossary term highlights are absent in an active mock and return in practice.
- Revealing the scheme and self-marking do not replace the textarea; native
  `Ctrl+Z` undo still works.
- Calculator basic (`12*30 = 360`) and scientific (`sin(30) = 0.5`) modes work;
  the panel opens and closes.
- Finishing a session renders the summary with score, accuracy, topic
  breakdown and grade box.
- Custom bank mock builds with the selected topic and timer; the available pool
  can be smaller than the requested count.
- AI paused banner, countdown and self-marking fallback appear correctly when a
  selected model returns 429.
- Live AI marking: precise Biology answer 3/3; vague answer 0/3 with a wording
  correction; Physics calculation with a wrong unit 2/3 with a unit correction;
  blank answer 0/3 with “The answer is blank.”
- Live AI-generated paper: 3 Biology questions, 21 marks, built through the UI
  and labelled “AI-generated · unverified”.
- Settings lists 8 models, marks exactly one as current, and the API switch is
  validated and persisted. `ai-live.js` also clicks another model, confirms the
  server switch, and switches back before marking.
- A cached “limit reached” left in an old tab is cleared after the server is
  ready: the app re-checks status on AI actions, route changes, focus and while
  paused. A regression test injects a one-hour stale limit and verifies the app
  recovers, re-enables Start and shows the live model name.
- Custom mocks are labelled **Custom mock**; full papers are labelled **Full
  mock** in the current build.
- Full playtest (15 Dec 2026): diagnostic; all four full mocks (1P 12/110/120,
  2P 8/70/75, 1B 12/110/120, 2B 8/70/75); practice in both subjects; Biology
  visual figures; custom mock topics/difficulty/25-minute timer; open-session
  guard; reload mid-answer; calculator; progress; summary; review; print.
- Default 8-question AI Physics paper built through the UI in 117 s (8
  questions, 49 marks), answered, finished and reviewed 8/8. A 3-question
  Biology paper with a chosen topic, challenge difficulty and 20-minute timer
  built in 165 s; live feedback returned in 10 s; the answer textarea was kept.
- Library sweep: all five tabs and searches, subject filters and all 104
  document/PDF/figure URLs returned 200.
- Mobile (390×844) and tablet (820×1180): no horizontal overflow, the
  calculator and modals fit, and session/summary screens render.
- Settings: name persistence, AI feedback/questions toggles, live model list,
  corrupt-storage recovery.
- Cancel/discard is implemented with a confirmation and keeps saved answers in
  Progress without counting the paper as completed. All three entry points
  (sidebar, Finish dialog, Review) were verified to return home and mark the
  session abandoned.
- The “Check again” control clears the cached pause so the next AI action can
  re-probe the provider. The re-probe correctly returned 429 again, proving the
  control does not bypass a real limit.
- Timer expiry: the “Time is up” modal appears on the next boot with an expired
  session, and “Mark the paper” opens Review.
- Timer controls: pause shows “Paused” immediately and freezes the display;
  resume counts down; `+5` raises the total from 20:00 to 25:00 and the display
  by five minutes.
- Export → edit a label → import → reset works end to end: the exported file
  carried 3 sessions and 3 attempts, the imported label persisted, and reset
  returned both counters to zero.

### Not verified

- Firefox with the recorded suite. Chromium is the recorded browser.
- Long-run storage pruning, 4.2 MB limits and multi-tab concurrency.
- Paid-model marking; the live-verified model is the free Muse Ember 1.1.

Do not treat unverified items as working. Use self-marking as the authoritative
path; the printed scheme always wins.

## Troubleshooting

| Symptom | What to do |
| --- | --- |
| `Address already in use` or 8767 does not open the app | The launcher reuses an existing OLM server; otherwise it moves to the next free port. Use the URL it prints. Check with `ss -ltnp | grep ':876'`. If needed, stop the other service or choose `./start.sh --port 8770`. |
| “AI paused” with a countdown | The selected model is rate-limited. Use the mark scheme and self-marking, wait for the reset, press **Check again**, or switch to another model in Settings. |
| “Limit reached” but `/api/ai-status` says `rateLimited:false` | Current builds re-check status before AI actions, on route changes/focus and while paused. Reload if an older tab is open; Settings shows the live model. A model switch clears the old model’s cached limit. |
| “AI offline” or “Bridge offline” | The local OpenCode service is not running, `opencode` is not on `PATH`, or the password cannot be read. Start OpenCode, check `curl -s http://127.0.0.1:8767/api/ai-status`, then restart the app. Self-marking still works. |
| AI still paused after the countdown | Press **Check again** in the banner or Settings. This clears the app’s cached pause, not the provider’s real limit. If the provider still returns 429, the pause returns. Restarting the server clears its in-memory cache but does not create quota. |
| Figures do not load | Only 16 questions have figures. Confirm the server is running and open the app through `http://127.0.0.1:<port>`, not `file://`. Open the figure’s `/files/...` URL directly; hard-refresh if the image was cached. |
| “The app must be served, not opened as a file” | Open it through `./start.sh`, not by double-clicking `index.html`. Browsers block the local JSON and AI bridge on `file://`. |
| “The app data could not load” | `data/app-data.json` is missing or unreadable. Run `python3 tools/build_app_data.py`, then restart the server. |
| Progress did not save | `localStorage` may be full, blocked or in a private window. Export what you can, clear old sessions, or use a normal browser profile. |
| Page looks stale after an update | The app sends `no-store`, but a hard refresh still helps. Restart the server if `server.py` changed. |

## Disclaimer

O LEVEL MASTERY is original, single-author practice material. It is **not**
endorsed by Pearson and is not a Pearson product. It does not guarantee a
grade. Grade boundaries move with the cohort, and the indicative grade in the
summary is a study signal based on published overall boundaries, not a
prediction or a qualification decision. The printed packs and mark schemes
remain the source of truth.

## Project documentation

The proposed product rebuild is in [`ROADMAP.md`](ROADMAP.md): strict mock
integrity, structured question parts, telemetry and diagnosis, the post-mock
examiner report, mastery gates, lessons, scheduling, calculator policy and the
remaining subjects. It is a plan; the current app behaviour is described below.

| File | Contents |
| --- | --- |
| `MEMORY.md` | Handoff entry point and current status. |
| `memory/product.md` | Requirements, inventory, option matrix and design rules. |
| `memory/architecture.md` | File map, data schema, server endpoints and key implementation notes. |
| `memory/decisions.md` | Decision log and do-not-change constraints. |
| `memory/testing.md` | Test harness, recorded results and known gaps. |
| `AUDIT.md` | Technical audit: data integrity, security, AI failure modes, UX invariants, evidence and verdict. |
