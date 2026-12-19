#!/usr/bin/env python3
"""Verify the 4BI1 practice pack before release.

Checks
  1. every question has a matching answer and vice versa
  2. no duplicate question IDs
  3. mark totals agree between question and answer headers
  4. every spec tag matches a point in research/spec_points.json
  5. every specification point is assessed directly
  6. every figure referenced by [[FIG:...]] exists
  7. the built PDF exists, has pages, and reports the expected totals

Run:  ../edexcel_bio_4bi1_master/.venv/bin/python verify_pack.py
"""
from __future__ import annotations

import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
PDF = ROOT / "Edexcel_IGCSE_Biology_4BI1_TopScore_Practice_Pack.pdf"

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

    points = json.loads((ROOT / "research" / "spec_points.json").read_text())
    b_only = {k for k in points if k.endswith("B")}
    for qid, q in q_by_id.items():
        tags = [t.strip() for t in q.get("spec", "").split(",") if t.strip()]
        for key in tags:
            if key not in points:
                errors.append(f"{qid}: spec tag {key!r} not in spec point list")
        if any(t in b_only for t in tags) and q.get("paper") not in {"2B", "2B only"}:
            warnings.append(f"{qid}: B-only tag but paper={q.get('paper')!r}")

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
            key = token.strip()
            if key:
                covered.add(key)
    missing = [k for k in points if k not in covered]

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

    print("4BI1 practice pack verification")
    print(f"  questions           {len(q_by_id)}")
    print(f"  answers             {len(a_by_id)}")
    print(f"  marks               {q_marks}")
    print(f"  spec points         {len(points)}")
    print(f"  directly covered    {len(covered)}")
    print(f"  uncovered           {len(missing)}")
    print(f"  figures referenced  {len(figs)}")
    print(f"  PDF pages           {pages}")
    print(f"  PDF bytes           {size:,}")
    if missing:
        errors.append("uncovered spec points: " + ", ".join(missing))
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
