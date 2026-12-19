#!/usr/bin/env bash
set -euo pipefail
rm -rf "$HOME/.local/share/math-exercise-book"
rm -f "$HOME/.local/bin/math-keyboard" "$HOME/.local/share/applications/math-exercise-book.desktop" "$HOME/.local/share/icons/hicolor/scalable/apps/math-exercise-book.svg"
echo "Removed. Backups (~/.local/share/math-exercise-book-backups) and your notes (~/.config/math-exercise-book) were kept; delete them by hand if you want."
