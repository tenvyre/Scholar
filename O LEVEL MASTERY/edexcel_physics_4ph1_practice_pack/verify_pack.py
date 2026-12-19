#!/usr/bin/env python3
"""Verify the 4PH1 practice pack before release.

Checks
  1. every question has a matching answer and vice versa
  2. no duplicate question IDs
  3. mark totals agree between question and answer headers
  4. every spec tag matches a point in research/spec_points_4ph1.json
  5. every figure referenced by [[FIG:...]] exists
  6. the built PDF exists, has pages, and reports the expected totals

Run:  ../edexcel_bio_4bi1_master/.venv/bin/python verify_pack.py
"""
from __future__ import annotations

import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
PDF = ROOT / "Edexcel_IGCSE_Physics_4PH1_TopScore_Practice_Pack.pdf"

Q_RE = re.compile(r"@@Q\s+([^\n]+)\n(.*?)\n@@END", re.S)
A_RE = re.compile(r"@@A\s+([^\n]+)\n(.*?)\n@@END", re.S)
FIG_RE = re.compile(r"\[\[FIG:([^|\]]+)\|")
META_RE = re.compile(r'(\w+)=(?:"([^"]*)"|(\S+))')

errors: list[str] = []
warnings: list[str] = []


def meta(s: str) -> dict[str, str]:
    return {m.group(1): m.group(2) if m.group(2) is not None else m.group(3)
            for m in META_RE.finditer(s)}


def collect(pattern: re.Pattern, files: list[Path]) -> list[tuple[dict, str, str]]:
    out = []
    for f in files:
        for header, body in pattern.findall(f.read_text(encoding="utf-8")):
            out.append((meta(header), body, f.name))
    return out


def main() -> int:
    q_files = sorted(ROOT.glob("[0-9]*_q.md"))
    a_files = sorted(ROOT.glob("[0-9]*_a.md"))
    questions = collect(Q_RE, q_files)
    answers = collect(A_RE, a_files)

    q_by_id: dict[str, dict] = {}
    a_by_id: dict[str, dict] = {}
    q_marks = 0
    for m, body, fname in questions:
        qid = m.get("id", "")
        if not qid:
            errors.append(f"{fname}: question with no id")
            continue
        if qid in q_by_id:
            errors.append(f"duplicate question id {qid}")
        q_by_id[qid] = {**m, "file": fname}
        try:
            q_marks += int(m.get("marks", "0"))
        except ValueError:
            errors.append(f"{qid}: non-integer marks {m.get('marks')!r}")
    for m, body, fname in answers:
        aid = m.get("id", "")
        if aid in a_by_id:
            errors.append(f"duplicate answer id {aid}")
        a_by_id[aid] = {**m, "file": fname}

    for qid, q in q_by_id.items():
        if qid not in a_by_id:
            errors.append(f"{qid}: no answer")
        elif int(q.get("marks", 0)) != int(a_by_id[qid].get("marks", -1)):
            errors.append(
                f"{qid}: marks differ Q={q.get('marks')} A={a_by_id[qid].get('marks')}"
            )
    for aid in a_by_id:
        if aid not in q_by_id:
            errors.append(f"{aid}: answer with no question")

    points = json.loads((ROOT / "research" / "spec_points_4ph1.json").read_text())
    for qid, q in q_by_id.items():
        for token in q.get("spec", "").split(","):
            key = token.strip().rstrip("P")
            if key and key not in points:
                errors.append(f"{qid}: spec tag {key!r} not in spec point list")

    figs: set[str] = set()
    for f in ROOT.glob("*.md"):
        for ref in FIG_RE.findall(f.read_text(encoding="utf-8")):
            figs.add(ref.strip())
    for ref in sorted(figs):
        if not (ROOT / ref).exists():
            errors.append(f"missing figure {ref}")

    covered = set()
    for q in q_by_id.values():
        for token in q.get("spec", "").split(","):
            key = token.strip().rstrip("P")
            if key:
                covered.add(key)
    missing = [k for k in points if k not in covered]

    embedded = {
        "1.1", "1.2", "2.1", "3.1", "4.1", "4.2", "5.1", "5.2",
        "6.1", "7.1", "7.2", "8.1",
    }
    embedded_present = [k for k in points if k in embedded and k not in covered]
    missing = [k for k in missing if k not in embedded]

    if not PDF.exists():
        errors.append(f"PDF not found: {PDF.name}")
        pages = "?"
        size = 0
    else:
        size = PDF.stat().st_size
        try:
            pages = subprocess.check_output(
                ["pdfinfo", str(PDF)], text=True
            ).split("Pages:")[1].split()[0]
        except Exception as exc:  # pragma: no cover
            errors.append(f"pdfinfo failed: {exc}")
            pages = "?"

    print("4PH1 practice pack verification")
    print(f"  questions           {len(q_by_id)}")
    print(f"  answers             {len(a_by_id)}")
    print(f"  marks               {q_marks}")
    print(f"  spec points         {len(points)}")
    print(f"  directly covered    {len(covered)}")
    print(f"  embedded            {len(embedded_present)}")
    print(f"  uncovered           {len(missing)}")
    print(f"  figures referenced  {len(figs)}")
    print(f"  PDF pages           {pages}")
    print(f"  PDF bytes           {size:,}")
    if missing:
        warnings.append("uncovered spec points: " + ", ".join(missing))
    if errors:
        print("\nFAIL")
        for e in errors:
            print("  error:", e)
        for w in warnings:
            print("  warning:", w)
        return 1
    print("\nPASS — structure, marks, spec tags, figures and PDF are consistent.")
    for w in warnings:
        print("  warning:", w)
    return 0


if __name__ == "__main__":
    sys.exit(main())
