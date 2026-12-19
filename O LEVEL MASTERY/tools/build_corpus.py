#!/usr/bin/env python3
"""Build the past-paper index used by the app's archive.

The corpus on disk is the source of truth.  This tool does three things:

1. parses every PDF name in `research/corpus20` into a canonical record
   (year, session, specification, paper, R variant, document kind);
2. extracts layout-preserving text next to the PDFs, once, with `pdftotext`
   (the browser never parses PDFs: text extraction is a build step);
3. writes `data/papers-index.json` with the completeness matrix, the R-paper
   split and the question-paper / mark-scheme pairing.

Nothing is downloaded here.  Run it after `tools/fetch_papers.py`, or on its
own against whatever corpus already exists.

Usage:
    python3 tools/build_corpus.py
    python3 tools/build_corpus.py --subject physics --no-extract
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "data" / "papers-index.json"

SUBJECTS = {
    "physics": {
        "pack": "edexcel_physics_4ph1_practice_pack",
        "codes": ("4ph1", "4ph0", "4420"),
        "label": "Physics 4PH1",
        "current": "4ph1",
    },
    "biology": {
        "pack": "edexcel_bio_4bi1_practice_pack",
        "codes": ("4bi1", "4bi0", "4325"),
        "label": "Biology 4BI1",
        "current": "4bi1",
    },
}

NAME_RE = re.compile(
    r"^(?P<session>(?:jan|jun|nov|mar|oct)\d{2})"
    r"-(?P<code>4420|4[a-z]{2}\d|4325)"
    r"-(?P<token>\d?[a-z0-9]{1,3})"
    r"-(?P<kind>qp|ms|er)$",
    re.I,
)


def split_token(token: str) -> tuple[str, str]:
    """`1pr` -> (`1p`, `r`); `1p` -> (`1p`, ``)."""
    token = token.lower()
    if token.endswith("r") and token[:-1].endswith(("p", "b")):
        return token[:-1], "r"
    return token, ""

SERIES = {
    "jan": "January", "jun": "June", "nov": "November",
    "mar": "March", "oct": "October",
}

KINDS = ("qp", "ms", "er")


def parse(path: Path) -> dict | None:
    m = NAME_RE.match(path.stem.lower())
    if not m:
        return None
    session = m.group("session").lower()
    season = session[:3]
    year = 2000 + int(session[3:])
    if year > 2070:  # 20xx always, but keep the guard obvious
        year -= 100
    paper, variant = split_token(m.group("token"))
    return {
        "id": path.stem.lower(),
        "year": year,
        "session": session,
        "series": SERIES.get(season, season),
        "code": m.group("code").lower(),
        "paper": paper,
        "variant": "r" if variant else "standard",
        "kind": m.group("kind").lower(),
        "pdf": str(path.relative_to(ROOT)),
        "text": str(text_path(path).relative_to(ROOT)),
        "hasText": False,
        "pages": 0,
        "bytes": path.stat().st_size,
    }


def text_path(pdf: Path) -> Path:
    """research/text20/<year>__<session>__<name>.txt, matching the physics corpus."""
    corpus = pdf.parent
    while corpus.name != "corpus20":
        corpus = corpus.parent
    year = pdf.parent.parent.name
    session = pdf.parent.name
    return corpus.parent / "text20" / f"{year}__{session}__{pdf.stem}.txt"


def extract_text(pdf: Path) -> bool:
    txt = text_path(pdf)
    if txt.exists() and txt.stat().st_mtime >= pdf.stat().st_mtime and txt.stat().st_size > 0:
        return False
    txt.parent.mkdir(parents=True, exist_ok=True)
    result = subprocess.run(
        ["pdftotext", "-layout", "-enc", "UTF-8", str(pdf), str(txt)],
        capture_output=True, text=True,
    )
    if result.returncode != 0:
        print(f"  text failed: {pdf.name}: {result.stderr.strip()[:120]}")
        return False
    return True


def page_count(pdf: Path) -> int:
    try:
        out = subprocess.run(["pdfinfo", str(pdf)], capture_output=True, text=True, timeout=20)
        for line in out.stdout.splitlines():
            if line.lower().startswith("pages:"):
                return int(line.split(":", 1)[1].strip())
    except Exception:  # noqa: BLE001 - a missing pdfinfo must not stop the build
        pass
    return 0


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def backfill_manifest(pack_dir: Path, papers: list[dict]) -> int:
    """Record hashes for files that predate the fetcher (no source URL)."""
    path = pack_dir / "research" / "corpus20" / "manifest.json"
    manifest = {"schema": 1, "documents": {}}
    if path.exists():
        try:
            manifest = json.loads(path.read_text())
        except json.JSONDecodeError:
            pass
    docs = manifest.setdefault("documents", {})
    added = 0
    for rec in papers:
        rel = rec["pdf"]
        if rel in docs and docs[rel].get("sha256"):
            continue
        pdf = ROOT / rel
        docs[rel] = {
            "url": None,
            "source": "pre-existing corpus",
            "title": "",
            "year": rec["year"],
            "session": rec["session"],
            "code": rec["code"],
            "paper": rec["paper"],
            "variant": rec["variant"],
            "kind": rec["kind"],
            "bytes": pdf.stat().st_size,
            "sha256": sha256(pdf),
        }
        added += 1
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(manifest, indent=1, sort_keys=True))
    return added


def build_subject(key: str, cfg: dict, do_extract: bool) -> dict:
    corpus = ROOT / cfg["pack"] / "research" / "corpus20"
    papers: list[dict] = []
    extracted = 0
    for pdf in sorted(corpus.rglob("*.pdf")):
        rec = parse(pdf)
        if rec is None:
            continue
        if do_extract and extract_text(pdf):
            extracted += 1
        rec["hasText"] = (ROOT / rec["text"]).exists()
        rec["pages"] = page_count(pdf)
        papers.append(rec)

    # Pair question papers with their mark schemes and reports.
    by_slot: dict[tuple, dict] = {}
    for rec in papers:
        slot = (rec["session"], rec["code"], rec["paper"], rec["variant"])
        entry = by_slot.setdefault(slot, {
            "session": rec["session"],
            "year": rec["year"],
            "series": rec["series"],
            "code": rec["code"],
            "paper": rec["paper"],
            "variant": rec["variant"],
            "docs": {},
        })
        entry["docs"][rec["kind"]] = rec["id"]

    sessions = sorted(
        by_slot.values(),
        key=lambda s: (s["year"], s["session"], s["code"], s["paper"], s["variant"]),
    )
    for s in sessions:
        s["complete"] = all(k in s["docs"] for k in ("qp", "ms"))
        s["missing"] = [k for k in KINDS if k not in s["docs"]]

    by_year: dict[str, dict[str, int]] = {}
    for rec in papers:
        bucket = by_year.setdefault(str(rec["year"]), {k: 0 for k in KINDS})
        bucket[rec["kind"]] += 1

    r_sessions = [s for s in sessions if s["variant"] == "r"]
    return {
        "label": cfg["label"],
        "pack": cfg["pack"],
        "currentCode": cfg["current"],
        "codes": list(cfg["codes"]),
        "papers": papers,
        "sessions": sessions,
        "coverage": {
            "documents": len(papers),
            "sessions": len(sessions),
            "completePairs": sum(1 for s in sessions if s["complete"]),
            "rSessions": len(r_sessions),
            "rDocuments": sum(1 for p in papers if p["variant"] == "r"),
            "byYear": dict(sorted(by_year.items())),
            "years": sorted({p["year"] for p in papers}),
            "missingMarkScheme": [
                f"{s['session']} {s['code']} {s['paper']}{'R' if s['variant'] == 'r' else ''}"
                for s in sessions if "ms" not in s["docs"]
            ],
            "missingQuestionPaper": [
                f"{s['session']} {s['code']} {s['paper']}{'R' if s['variant'] == 'r' else ''}"
                for s in sessions if "qp" not in s["docs"]
            ],
        },
        "textExtracted": extracted,
    }


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--subject", choices=sorted(SUBJECTS), action="append")
    ap.add_argument("--no-extract", action="store_true", help="index only, skip pdftotext")
    ap.add_argument("--manifest", action="store_true",
                    help="add SHA-256 entries for files that predate the fetcher")
    args = ap.parse_args()

    wanted = args.subject or sorted(SUBJECTS)
    subjects = {}
    for key in wanted:
        print(f"indexing {key}…")
        subjects[key] = build_subject(key, SUBJECTS[key], not args.no_extract)
        cov = subjects[key]["coverage"]
        print(f"  {cov['documents']} documents across {len(cov['years'])} years, "
              f"{cov['completePairs']}/{cov['sessions']} complete QP+MS pairs, "
              f"{cov['rSessions']} R-paper sessions")
        if args.manifest:
            added = backfill_manifest(ROOT / SUBJECTS[key]["pack"], subjects[key]["papers"])
            if added:
                print(f"  manifest: added {added} pre-existing files")

    payload = {
        "schema": 1,
        "generatedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "note": ("Canonical past-paper index. PDFs live in each pack's "
                 "research/corpus20; text is extracted at build time. "
                 "R papers are kept as a separate variant, never merged."),
        "subjects": subjects,
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(payload, indent=1, sort_keys=False))
    print(f"wrote {OUT.relative_to(ROOT)} ({OUT.stat().st_size // 1024} KB)")

    for key, sub in subjects.items():
        cov = sub["coverage"]
        if cov["missingMarkScheme"]:
            print(f"{key}: missing mark schemes: {', '.join(cov['missingMarkScheme'][:8])}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
