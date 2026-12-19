#!/usr/bin/env python3
"""Verify the corpus manifest: re-hash every PDF and compare with manifest.json.

Run after `fetch_papers.py` and `build_corpus.py` to ensure no file was
tampered with or corrupted.  Exits non-zero on any mismatch.

Usage:
    python3 tools/verify_corpus.py [--subject physics] [--subject biology]
"""
from __future__ import annotations

import argparse
import hashlib
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

SUBJECTS = {
    "physics": "edexcel_physics_4ph1_practice_pack",
    "biology": "edexcel_bio_4bi1_practice_pack",
}


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--subject", choices=sorted(SUBJECTS), action="append")
    args = ap.parse_args()

    wanted = args.subject or sorted(SUBJECTS)
    ok = True
    for subject in wanted:
        pack = SUBJECTS[subject]
        manifest_path = ROOT / pack / "research" / "corpus20" / "manifest.json"
        if not manifest_path.exists():
            print(f"{subject}: manifest not found at {manifest_path.relative_to(ROOT)}")
            ok = False
            continue
        manifest = json.loads(manifest_path.read_text())
        docs: dict = manifest.get("documents", {})
        for rel, meta in docs.items():
            path = ROOT / rel
            if not path.exists():
                print(f"  MISSING {rel}")
                ok = False
                continue
            expected = meta.get("sha256")
            actual = sha256(path)
            if expected != actual:
                print(f"  HASH MISMATCH {rel}: expected {expected}, got {actual}")
                ok = False
            else:
                print(f"  OK {rel}")
        print(f"{subject}: {len(docs)} files verified")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
