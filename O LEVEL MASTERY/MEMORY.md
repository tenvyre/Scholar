# O LEVEL MASTERY — agent memory

Last updated: **17 Dec 2026** (Asia/Dhaka). This is the handoff entry point.
Read this first, then the topic files in `memory/`.

## What this product is

One folder, one interactive companion, two Edexcel International GCSE packs:

- **Physics 4PH1** — 143 questions / 598 marks; corpus: 337 PDFs (2005–2025), 112/125 complete QP+MS, 32 R-paper sessions
- **Biology 4BI1** — 107 questions / 500 marks; corpus: **307 PDFs (2007–2025), 101/112 complete QP+MS pairs, 30 R-paper sessions** — fetched and verified
- **Total** — 250 questions / 1,098 marks
- Coverage — Physics 184/195 spec points direct + 11 embedded; Biology 176/176 direct
- Source material — four existing project folders moved inside this folder; final PDFs are the source of truth

The app is a local layer over the PDFs, not a replacement. It serves every pack file, adds practice, full/custom mocks, AI feedback, mark schemes, progress tracking and summaries.

**Current rebuild plan:** `ROADMAP.md` (proposed 15 Dec 2026, revised the same day for interactivity, content pipeline and UI architecture). It covers strict exam integrity, structured question parts, telemetry and diagnosis, the post-mock examiner report, mastery gates, lessons, scheduling, the calculator rebuild and the remaining subjects. §1.5 adds the habit engine: 26 evidence-based study habits, five hard gates, the Today queue, the weekly review and the habit contract. The teaching slice now lands in Phase 4, not Phase 8. **Phase 0 adds the content pipeline** (Pearson Algolia fetch, canonical corpus layout, build-time text extraction, R-paper separation, provenance manifest). **§4.12 adds the UI architecture** (Today/Learn/Practise/Mocks/Progress nav, Paper Archive route, mock page model, lesson player, ES-class calculator). **Shipped 16 Dec 2026:** content pipeline + archive, twelve interactive lessons with three widgets, and the first strict-integrity slice (answer locks, strict-mock clock, timer sounds, mark-override audit).

## Run it

```bash
cd "/home/tawhid/O LEVEL MASTERY"
./start.sh
```

- Binds `127.0.0.1` only and opens a browser.
- Default port **8767**, the origin that holds the student's progress.
- If OLM is already answering on 8767, the launcher reuses it, prints the live model and exits. It does **not** start a second copy with a stale config. If that server's model differs from `config.json`, it prints a restart warning.
- `NO_OPEN=1 ./start.sh` starts or reuses without a browser.
- Stop with Ctrl+C.

Quick health check:

```bash
curl -s http://127.0.0.1:8767/api/health
curl -s http://127.0.0.1:8767/api/ai-status
```

## Current status

| Area | State |
| --- | --- |
| App | Working: home, practice, full mocks, custom bank mocks, review, summary, library, settings, export/import/reset |
| Figures | Fixed — eager loaded; verified in Physics mocks and a Biology visual set |
| Glossary terms | Suppressed during active mocks; shown in practice/review |
| Undo | Preserved when revealing scheme, self-marking, AI feedback or flagging (result slots only) |
| Calculator | Floating Calc button + inline button; basic and scientific; degrees for trig |
| Cancel session | **Fixed** — “Cancel session” in the sidebar or “Discard” in Finish dialog, with confirmation |
| AI recheck | **Fixed** — “Check again” clears the cached 429 so the next AI action re-probes the provider |
| AI feedback | **Live-verified** on 14 Dec 2026 with `openrouter/meta/muse-ember-1.1:free` · variant `max` |
| AI model choice | **New** — Settings lists all configured models; switching is validated and persisted in `config.json`; the live server model is reflected in Settings/Home/Mocks |
| AI-generated papers | **Live-verified** — default 8-question Physics paper (49 marks, 117 s) and 3-question Biology variants, labelled “AI-generated · unverified” |
| Stale AI limit | **Fixed** — an old tab’s cached limit is cleared on AI actions, route changes, focus and while paused; no manual “Check again” needed |
| Custom mocks | Labelled “Custom mock” in the session header (full papers stay “Full mock”) |
| Tests | **FLOWS OK** + `ai-live.js` + `ai-generate.js` + `stale-limit.js` + full playtest suites (sessions, library, settings, interactions, mobile) |
| Mobile / print | **Verified** — 390×844 and 820×1180, no overflow; print hides chrome and calculator |
| Review | **Fixed** — correcting a mark now refreshes the Review header counts and score, not only the question card |
| Mock rebuild | **Shipped 17 Dec 2026** — 186 bank parents with 613 parts expand as virtual `(a)`–`(e)` questions; top/bottom Prev/Next, 3-second page-turn gate, keyboard arrows, per-part marks/answers/schemes; finish lands on `#review/<id>` with time/page turns/revisions and a navigator (`tools/e2e/mock.js` 43/43) |
| Review design | **Shipped 17 Dec 2026** — review leads with `#review-summary` (score, indicative grade, 4 stats, weakest-first topic bars, jumpable weak topics/parts), colour-banded navigator with legend, collapsed examiner report (`<details>`), score-banded item pills; `i-spark` removed and `.chip svg` capped at 11px; no oversized icons |
| Post-mock report | **Shipped 17 Dec 2026** — finish builds a local report immediately, then AI marks answered unmarked parts (`/api/mock-mark`) and writes the examiner report (`/api/mock-report`); `#mock-report` on review and summary; local fallback + visible error notice; prompt forbids false superlatives, sampled unmarked topics and speculation (`tools/e2e/report.js` 50/50, `test_mock_report.py` 62/62, `test_report.js` 11/11) |
| Docs | `MEMORY.md`, `memory/*`, `WORK_LOG.md`, `TODO.md`, `AGENTS.md`, root `README.md` and `AUDIT.md` |

### AI state right now

- The app now supports **model switching**. `config.json` lists the available models and stores the active one.
- **Live-verified model:** `openrouter/meta/muse-ember-1.1:free`, variant `max`. A precise Biology answer scored 3/3, a vague answer 0/3 with a wording correction, a Physics calculation with a wrong unit 2/3 with a unit correction, and a blank answer 0/3 (“The answer is blank.”). The E2E suite also switches to DeepSeek and back before marking.
- The old default `opencode/deepseek-v4.1-flash-free` also remains selectable. On 14 Dec 2026 at 09:19 UTC it returned `429 rate_limit`; that is a provider limitation, not an app bug.
- Settings → AI shows the current model, exact reference, variant, usage and a radio list of available models. A switch is sent to `POST /api/ai-set-model`, validated against the list, and persisted.
- The selected model is always displayed in Settings, the session and the feedback disclaimer. **No silent substitution** — if you change models, the UI says which one ran.
- `config.json` and the rebuilt `data/app-data.json` both currently point to **Muse Ember 1.1 (free)** (SHA-256 `80fd1f7845a29f7d8d4bd517cf6dc1240b0c0bf6c9fec661467084c40df86228`). A stale cached limit in an older tab is re-checked and cleared automatically on AI actions, route changes, focus and while paused.
- Limit copy is model-neutral: it says “selected AI model”, not “OpenCode free tier”, because the list includes paid OpenRouter models.
- `POST /api/ai-recheck` clears a cached 429; the next AI action still tests the provider and can restore the pause.
- Never expose `~/.config/opencode/service.json` or its password.

## Answering “how do I cancel a mock?”

Two different actions:

1. **Hand in / score it:** session → **Finish & review** → **Finish anyway**. The timer stops and the paper is totalled.
2. **Cancel / discard it:** session sidebar → **Cancel session** → confirm **Discard session** (also available as **Discard** inside the Finish dialog). The session is marked abandoned, saved answers stay in Progress, and the app returns home. It does not count as a completed paper.

From the “session in progress” guard, **Abandon & start new** does the same and immediately opens the new set.

## Read next

| File | Contents |
| --- | --- |
| `memory/product.md` | Requirements, content inventory, option matrix, design rules |
| `memory/architecture.md` | File map, data schema, server endpoints, state model, key implementation notes |
| `memory/decisions.md` | Decision log and rationale; do-not-change constraints |
| `memory/testing.md` | Test harness, results, known issues, next steps |

## Rules for the next agent

1. Do not rebuild or “improve” the final PDFs unless the user explicitly asks. The exporter asserts published totals.
2. Rerun `python3 tools/build_app_data.py` after content changes; it rewrites `data/app-data.json`.
3. Keep one active session at a time; answers and timers are local-only.
4. Never silently substitute the AI model/provider. The active model is user-selected and always displayed; if a model is limited, show it honestly and keep self-marking available. Keep the limit copy model-neutral.
5. Preserve native textarea undo: update result slots, do not re-render the whole question card for scheme/self-mark/AI/flag actions.
6. Figures must stay eager-loaded (`decoding="async"`, no `loading="lazy"`).
7. Glossary `.term` decoration must stay off while `session.mode === 'mock' && session.status === 'active'`.
8. Prefer light tooling; this laptop has limited RAM. No build step, no frameworks.
