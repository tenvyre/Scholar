# Project agent instructions — O LEVEL MASTERY

Read `MEMORY.md` and the files in `memory/` before changing anything. They are
the handoff record for this project; update them when a decision or known issue
changes.

## Short version

- One folder contains the Physics 4PH1 and Biology 4BI1 packs plus one local
  practice/mock app.
- Run with `./start.sh`; the server binds `127.0.0.1` and defaults to port
  8767 so browser progress is kept. If OLM is already running there, the
  launcher reuses it instead of starting a duplicate; otherwise it tries the
  next free port.
- Rebuild data with `python3 tools/build_app_data.py`; do not hand-edit
  `data/app-data.json`.
- Do not rebuild final PDFs unless explicitly asked. They are the source of
  truth.
- AI model is user-selectable via `config.json` / Settings. `config.json` lists
  the active model and `availableModels`; `POST /api/ai-set-model` validates a
  switch and persists it. **No silent substitution** — always show the model
  that actually ran. Never expose `~/.config/opencode/service.json`.
- Keep figures eager-loaded; no `loading="lazy"`.
- Keep glossary `.term` decoration off during active mocks.
- Preserve textarea undo: update `#error-slot`, `#feedback-slot`, `#scheme-slot`
  instead of re-rendering the question card.
- State AI limits honestly; self-marking must always work when the selected
  model is limited.
- Match the existing PDF-derived visual language. No frameworks, no build step.
- Keep `WORK_LOG.md` and `TODO.md` current; take a dated tar.gz backup before
  risky edits.
