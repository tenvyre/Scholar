#!/usr/bin/env bash
# Launch the O LEVEL MASTERY companion app.
#
# The app is pinned to port 8767 by default because progress is stored in that
# origin's localStorage. If an OLM server is already answering there, reuse it
# instead of starting a second copy with a possibly stale config.
set -euo pipefail
cd "$(dirname "$0")"

if ! command -v python3 >/dev/null 2>&1; then
  echo "python3 is required but was not found on PATH." >&2
  exit 1
fi

PORT="${PORT:-8767}"
PREV=""
for ARG in "$@"; do
  case "$ARG" in
    --port) PREV="--port" ;;
    --port=*) PORT="${ARG#--port=}" ;;
    *) if [ "$PREV" = "--port" ]; then PORT="$ARG"; PREV=""; fi ;;
  esac
done

# Reuse a healthy OLM server instead of starting a duplicate. Exit code 2 means
# the port belongs to some other program, so continue and let server.py pick the
# next free port (unless --no-auto-port was passed).
if python3 - "$PORT" <<'PY'
import json
import sys
import urllib.request

port = sys.argv[1]
try:
    with urllib.request.urlopen(f"http://127.0.0.1:{port}/api/health", timeout=0.8) as response:
        health = json.load(response)
except Exception:
    raise SystemExit(1)
raise SystemExit(0 if health.get("app") == "O LEVEL MASTERY" else 2)
PY
then
  URL="http://127.0.0.1:${PORT}"
  echo
  echo "  O LEVEL MASTERY is already running at ${URL}"
  python3 - "$PORT" <<'PY' || true
import json
import sys
import urllib.request

port = sys.argv[1]
try:
    with urllib.request.urlopen(f"http://127.0.0.1:{port}/api/ai-status", timeout=1.5) as response:
        live = json.load(response).get("ai") or {}
    with open("config.json", encoding="utf-8") as handle:
        configured = (json.load(handle).get("ai") or {})
    print(f"  AI model   {live.get('providerID')}/{live.get('modelID')} · variant {live.get('variant')}")
    if (live.get("providerID"), live.get("modelID"), live.get("variant")) != (
        configured.get("providerID"), configured.get("modelID"), configured.get("variant")
    ):
        print("  WARNING    The running server uses a different model from config.json.")
        print("             Stop that server, then run ./start.sh again to reload the config.")
except Exception as exc:
    print(f"  (could not read AI status: {exc})")
PY
  echo "  Stop       Ctrl+C in the terminal that started it"
  echo
  if [ "${NO_OPEN:-0}" != "1" ]; then
    python3 -c 'import sys, webbrowser; webbrowser.open(sys.argv[1])' "$URL" >/dev/null 2>&1 || true
  fi
  exit 0
fi

ARGS=(--open)
if [ "${NO_OPEN:-0}" = "1" ]; then
  ARGS=()
fi

exec python3 server.py "${ARGS[@]}" "$@"
