"""Small JSON settings + autosaved document, stored under ~/.config/math-exercise-book."""
import json
import os
from pathlib import Path

DEFAULTS = {
    "width": 1240, "height": 690, "x": None, "y": None, "maximized": False,
    "pin": True, "tab": "logs", "keys_open": True, "format": "gather", "output_height": 130, "usage": {},
}


def config_dir() -> Path:
    base = os.environ.get("MB_CONFIG_DIR") or os.path.join(os.environ.get("XDG_CONFIG_HOME", os.path.expanduser("~/.config")), "math-exercise-book")
    p = Path(base)
    p.mkdir(parents=True, exist_ok=True)
    return p


class Config:
    def __init__(self):
        self.dir = config_dir()
        self.state = dict(DEFAULTS)
        try:
            self.state.update(json.loads((self.dir / "state.json").read_text()))
        except (OSError, ValueError):
            pass

    def get(self, k):
        return self.state.get(k, DEFAULTS.get(k))

    def set(self, k, v):
        self.state[k] = v

    def _write(self, name, data):
        tmp = self.dir / (name + ".tmp")
        tmp.write_text(json.dumps(data, ensure_ascii=False))
        os.replace(tmp, self.dir / name)

    def save(self):
        try:
            self._write("state.json", self.state)
        except OSError:
            pass

    def load_document(self):
        try:
            d = json.loads((self.dir / "document.json").read_text())
            return [str(s) for s in d.get("lines", [])] or [""]
        except (OSError, ValueError):
            return [""]

    def save_document(self, lines):
        try:
            self._write("document.json", {"lines": lines})
        except OSError:
            pass
