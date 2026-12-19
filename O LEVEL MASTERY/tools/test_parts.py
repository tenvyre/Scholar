#!/usr/bin/env python3
"""Check the bank `parts` arrays in data/app-data.json.

Plain python3, no third-party packages:

    python3 tools/test_parts.py

The parts are a derived view of the parent question. This test proves the
derivation kept the published totals intact, that the split matches the
question's own mark total, and that no part prompt repeats the stem or leaks
the mark tag. Exit status is non-zero on any failure.
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data" / "app-data.json"

# Same marker grammar as tools/build_app_data.py: line-start labels only.
PART_LETTERS = "abcdefgh"
PART_MARKER_RE = re.compile(
    rf"^(?:\*\*\(([{PART_LETTERS}])\)\*\*|\(([{PART_LETTERS}])\)|\*\*([{PART_LETTERS}])\*\*|([{PART_LETTERS}])\))[ \t]*",
    re.M,
)
MARK_TAG_RE = re.compile(r"\*\*\(\d+\)\*\*")
PLAIN_MARK_TAIL_RE = re.compile(r"\(\d+\)\s*$")

PART_KEYS = {
    "label",
    "marks",
    "promptMarkdown",
    "promptHtml",
    "promptPlain",
    "answerMarkdown",
    "answerHtml",
    "answerPlain",
    "markPoints",
}
# Fields that only ever belong on a part, never on the parent question.
PART_ONLY_KEYS = {"label", "promptMarkdown", "promptHtml", "promptPlain"}
# Shared stem fields added to a parent only when it also gains parts.
STEM_KEYS = {"stemMarkdown", "stemHtml", "stemPlain"}

results: list[tuple[bool, str]] = []


def check(name: str, condition: bool, detail: str = "") -> None:
    results.append((bool(condition), f"{name}{f' — {detail}' if detail else ''}"))


def norm(value: str) -> str:
    return re.sub(r"\s+", " ", value).strip().lower()


def stem_of(markdown: str) -> str:
    match = PART_MARKER_RE.search(markdown)
    return markdown[:match.start()].strip() if match else markdown.strip()


def main() -> int:
    if not DATA.exists():
        print(f"FAIL  data file missing: {DATA}")
        return 1
    data = json.loads(DATA.read_text(encoding="utf-8"))
    questions = data.get("questions", [])
    by_subject = {
        subject: [q for q in questions if q.get("subject") == subject]
        for subject in ("physics", "biology")
    }
    with_parts = [q for q in questions if "parts" in q]

    # 1. Schema and published totals.
    check("schema is 1", data.get("schema") == 1, f"schema={data.get('schema')}")
    check("question count is 250", len(questions) == 250, f"got {len(questions)}")
    check(
        "product totalQuestions is 250",
        data.get("product", {}).get("totalQuestions") == 250,
        f"got {data.get('product', {}).get('totalQuestions')}",
    )
    check(
        "physics totals are 143 questions / 598 marks",
        len(by_subject["physics"]) == 143
        and sum(q["marks"] for q in by_subject["physics"]) == 598,
        f"{len(by_subject['physics'])} / {sum(q['marks'] for q in by_subject['physics'])}",
    )
    check(
        "biology totals are 107 questions / 500 marks",
        len(by_subject["biology"]) == 107
        and sum(q["marks"] for q in by_subject["biology"]) == 500,
        f"{len(by_subject['biology'])} / {sum(q['marks'] for q in by_subject['biology'])}",
    )
    for subject in ("physics", "biology"):
        subject_obj = data.get("subjects", {}).get(subject, {})
        check(
            f"{subject} subject totals match its questions",
            subject_obj.get("questionCount") == len(by_subject[subject])
            and subject_obj.get("marks") == sum(q["marks"] for q in by_subject[subject]),
            f"{subject_obj.get('questionCount')} / {subject_obj.get('marks')}",
        )
        sections = subject_obj.get("sections", [])
        check(
            f"{subject} section counts and marks still add up",
            sum(s["count"] for s in sections) == len(by_subject[subject])
            and sum(s["marks"] for s in sections) == sum(q["marks"] for q in by_subject[subject]),
            f"{sum(s['count'] for s in sections)} / {sum(s['marks'] for s in sections)}",
        )

    # 2. The known D3 split.
    d3 = next((q for q in by_subject["physics"] if q["id"] == "D3"), None)
    d3_parts = (d3 or {}).get("parts", [])
    check(
        "D3 has 3 parts with marks [2, 1, 1] labelled (a), (b), (c)",
        d3 is not None
        and [p["label"] for p in d3_parts] == ["(a)", "(b)", "(c)"]
        and [p["marks"] for p in d3_parts] == [2, 1, 1],
        f"got {[p['label'] for p in d3_parts]} / {[p['marks'] for p in d3_parts]}",
    )

    # 2b. The shared stem fields exist only with parts and stay clean.
    stem_field_errors = []
    for q in questions:
        has_stem_fields = STEM_KEYS <= set(q)
        if "parts" not in q:
            if has_stem_fields:
                stem_field_errors.append(f"{q['key']} has stem fields without parts")
            continue
        if not has_stem_fields:
            stem_field_errors.append(f"{q['key']} missing stem fields")
            continue
        derived = stem_of(q["questionMarkdown"])
        if norm(q["stemMarkdown"]) != norm(derived):
            stem_field_errors.append(f"{q['key']} stemMarkdown does not match the question body")
        # Figure captions can legitimately use panel letters, e.g.
        # "(a) An animal cell and (b) a plant cell"; those are not part labels.
        stem_prose = re.sub(r"<figcaption>.*?</figcaption>", "", q["stemHtml"], flags=re.S)
        stem_prose = re.sub(r'\balt="[^"]*"', "", stem_prose)
        if "(a)" in stem_prose:
            stem_field_errors.append(f"{q['key']} stemHtml contains (a)")
        stem_text = norm(re.sub(r"<[^>]+>", " ", stem_prose))
        for part in q["parts"]:
            prompt = norm(part["promptPlain"])
            if len(prompt) >= 20 and prompt in stem_text:
                stem_field_errors.append(f"{q['key']} stemHtml contains part {part['label']}")
        if PART_MARKER_RE.search(q["stemMarkdown"]) or MARK_TAG_RE.search(q["stemMarkdown"]):
            stem_field_errors.append(f"{q['key']} stemMarkdown contains a part marker or mark tag")
        if not derived and (q["stemMarkdown"] or q["stemHtml"] or q["stemPlain"]):
            stem_field_errors.append(f"{q['key']} empty stem is not empty")
        if derived and (not q["stemHtml"] or not q["stemPlain"]):
            stem_field_errors.append(f"{q['key']} stem html/plain is empty")
    check(
        "shared stem fields exist only with parts and carry no part text",
        not stem_field_errors,
        f"{len(with_parts)} questions with parts" if not stem_field_errors else "; ".join(stem_field_errors[:5]),
    )
    check(
        "D3 stem mentions the shared context",
        d3 is not None
        and "spring" in d3.get("stemPlain", "").lower()
        and "masses" in d3.get("stemPlain", "").lower(),
        repr(d3.get("stemPlain", "")[:90]) if d3 else "D3 missing",
    )

    # 3. Every part split must reproduce the parent mark total exactly.
    sum_errors = [
        f"{q['key']} ({sum(p['marks'] for p in q['parts'])} != {q['marks']})"
        for q in with_parts
        if sum(p["marks"] for p in q["parts"]) != q["marks"]
    ]
    check(
        "every question with parts sums to its parent marks",
        not sum_errors,
        f"{len(with_parts)} questions checked" if not sum_errors else "; ".join(sum_errors[:5]),
    )

    # 4. Coverage.
    check(
        "at least 150 questions have parts",
        len(with_parts) >= 150,
        f"{len(with_parts)} questions, {sum(len(q['parts']) for q in with_parts)} parts",
    )

    # 5. Part shape: labels sequential, marks valid, no parent-only fields.
    shape_errors = []
    expected_labels = [f"({letter})" for letter in PART_LETTERS]
    for q in with_parts:
        parts = q["parts"]
        if len(parts) < 2:
            shape_errors.append(f"{q['key']} has {len(parts)} part")
            continue
        labels = [p["label"] for p in parts]
        if labels != expected_labels[: len(labels)]:
            shape_errors.append(f"{q['key']} labels {labels}")
        if any(not isinstance(p["marks"], int) or p["marks"] < 1 for p in parts):
            shape_errors.append(f"{q['key']} bad marks")
        for part in parts:
            if set(part) != PART_KEYS:
                shape_errors.append(f"{q['key']} {part.get('label')} keys {sorted(set(part) ^ PART_KEYS)}")
            if not part["promptMarkdown"] or not part["promptHtml"] or not part["answerHtml"]:
                shape_errors.append(f"{q['key']} {part['label']} empty content")
            if not isinstance(part["markPoints"], list):
                shape_errors.append(f"{q['key']} {part['label']} markPoints not a list")
            for point in part["markPoints"]:
                if set(point) != {"text", "html"} or not point["text"]:
                    shape_errors.append(f"{q['key']} {part['label']} bad mark point")
    check("part objects have the documented shape", not shape_errors, "; ".join(shape_errors[:5]))

    # 6. The prompt must not repeat the stem.
    stem_errors = []
    stems_checked = 0
    stems_empty = 0
    for q in with_parts:
        stem = stem_of(q["questionMarkdown"])
        if not stem:
            stems_empty += 1
            continue
        stems_checked += 1
        needle = norm(stem)
        for part in q["parts"]:
            if needle and needle in norm(part["promptPlain"]):
                stem_errors.append(f"{q['key']} {part['label']}")
            elif needle and needle in norm(part["promptMarkdown"]):
                stem_errors.append(f"{q['key']} {part['label']} (markdown)")
    check(
        "no part prompt repeats the stem",
        not stem_errors,
        f"{stems_checked} stems checked, {stems_empty} questions have no stem; {stem_errors[:5]}",
    )

    # 7. The mark tag belongs to the parent header, not the prompt.
    tag_errors = []
    for q in with_parts:
        for part in q["parts"]:
            if MARK_TAG_RE.search(part["promptMarkdown"]) or MARK_TAG_RE.search(part["promptPlain"]):
                tag_errors.append(f"{q['key']} {part['label']}")
            elif PLAIN_MARK_TAIL_RE.search(part["promptPlain"]):
                tag_errors.append(f"{q['key']} {part['label']} (plain tail)")
            elif "**(" in part["promptHtml"]:
                tag_errors.append(f"{q['key']} {part['label']} (raw markdown in html)")
    check("no part prompt carries the trailing mark tag", not tag_errors, "; ".join(tag_errors[:5]))

    # 8. Parts stay virtual: parent questions are not mutated with part fields.
    parent_errors = [
        f"{q['key']} has {sorted(PART_ONLY_KEYS & set(q))}"
        for q in questions
        if PART_ONLY_KEYS & set(q)
    ]
    check(
        "part-only fields are not added to parent questions",
        not parent_errors,
        f"{len(questions)} parents checked" if not parent_errors else "; ".join(parent_errors[:5]),
    )

    # 9. Parent identity fields survive the rewrite.
    identity_errors = []
    orders: dict[str, set] = {}
    for q in questions:
        if q.get("key") != f"{q.get('subject')}:{q.get('id')}":
            identity_errors.append(f"{q.get('key')} key/id mismatch")
        if not isinstance(q.get("hasFigure"), bool):
            identity_errors.append(f"{q.get('key')} hasFigure")
        if not isinstance(q.get("spec"), list) or not isinstance(q.get("topic"), str):
            identity_errors.append(f"{q.get('key')} spec/topic")
        subject_orders = orders.setdefault(q.get("subject"), set())
        if q.get("order") in subject_orders:
            identity_errors.append(f"{q.get('key')} duplicate order {q.get('order')}")
        subject_orders.add(q.get("order"))
    check("parent keys, ids, spec, topic and order are intact", not identity_errors, "; ".join(identity_errors[:5]))

    failed = 0
    for passed, message in results:
        print(f"{'PASS' if passed else 'FAIL'}  {message}")
        if not passed:
            failed += 1
    print()
    print(f"{len(results) - failed}/{len(results)} checks passed")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
