#!/usr/bin/env bash
# Math Exercise Book installer. Idempotent, backs up what it replaces, no apt unless you agree.
set -euo pipefail
SRC="$(cd "$(dirname "$0")" && pwd)"
APP="$HOME/.local/share/math-exercise-book"
BIN="$HOME/.local/bin"
BK="$HOME/.local/share/math-exercise-book-backups/$(date +%Y%m%d-%H%M%S)"
say(){ printf '\033[1;34m==>\033[0m %s\n' "$*"; }
die(){ printf '\033[1;31mERROR:\033[0m %s\n' "$*" >&2; exit 1; }

say "Checking dependencies"
command -v python3 >/dev/null || die "python3 is missing."
if ! python3 - <<'PY' 2>/dev/null
import gi
gi.require_version('Gtk','3.0')
try: gi.require_version('WebKit2','4.1')
except ValueError: gi.require_version('WebKit2','4.0')
from gi.repository import Gtk, WebKit2
PY
then
  echo "Missing: GTK3 / WebKitGTK Python bindings (the embedded math-editor view)."
  echo "Needed packages: python3-gi gir1.2-gtk-3.0 gir1.2-webkit2-4.1"
  if [ "${1:-}" = "--yes" ] || { [ -t 0 ] && read -r -p "Install them now with sudo apt? [y/N] " a && [ "$a" = y ]; }; then
    sudo apt-get install -y python3-gi gir1.2-gtk-3.0 gir1.2-webkit2-4.1 || die "apt failed. Try 'sudo apt update' first, then re-run."
  else die "Install them with: sudo apt install python3-gi gir1.2-gtk-3.0 gir1.2-webkit2-4.1"; fi
  python3 -c "import gi; gi.require_version('Gtk','3.0'); gi.require_version('WebKit2','4.1'); from gi.repository import WebKit2" || die "WebKit bindings still not importable."
fi
[ -d "$SRC/app/mathbook" ] && [ -f "$SRC/app/data/library.json" ] || die "Package incomplete (app/ missing)."

say "Backing up previous installation to $BK"
mkdir -p "$BK"
[ -e "$APP" ] && mv "$APP" "$BK/app"
[ -e "$BIN/math-keyboard" ] && cp -a "$BIN/math-keyboard" "$BK/math-keyboard.old"
[ -e "$HOME/.local/share/applications/math-exercise-book.desktop" ] && cp -a "$HOME/.local/share/applications/math-exercise-book.desktop" "$BK/" || true

say "Installing to $APP"
mkdir -p "$APP" "$BIN" "$HOME/.local/share/applications" "$HOME/.local/share/icons/hicolor/scalable/apps"
cp -a "$SRC/app/mathbook" "$SRC/app/web" "$SRC/app/data" "$APP/"
install -m 755 "$SRC/app/bin/math-keyboard" "$BIN/math-keyboard"
install -m 644 "$SRC/app/assets/math-exercise-book.svg" "$HOME/.local/share/icons/hicolor/scalable/apps/math-exercise-book.svg"
sed "s|@BIN@|$BIN|" "$SRC/app/assets/math-exercise-book.desktop" > "$HOME/.local/share/applications/math-exercise-book.desktop"
python3 -m compileall -q "$APP/mathbook" || die "byte-compile failed"
command -v update-desktop-database >/dev/null && update-desktop-database "$HOME/.local/share/applications" 2>/dev/null || true
command -v gtk-update-icon-cache >/dev/null && gtk-update-icon-cache -q "$HOME/.local/share/icons/hicolor" 2>/dev/null || true
say "Done. Launch: math-keyboard   (or the menu entry 'Math Exercise Book')."
echo "Your existing Super+M shortcut keeps working: it already runs ~/.local/bin/math-keyboard."
echo "If Super+M is not set: Settings > Keyboard > Application Shortcuts > add '$BIN/math-keyboard' on Super+M."
[ -d "$BK/app" ] && echo "Old version saved in: $BK"
