"""Build data/lessons.json from the master guides + verified question bank.

Run with the biology virtualenv so the Markdown package matches the guides:

    edexcel_bio_4bi1_master/.venv/bin/python tools/build_lessons.py

The builder is deterministic and offline. It parses every Physics (73) and
Biology (95) master-guide section, builds tiered question pools and widgets,
and validates the complete catalog before replacing data/lessons.json.
"""
from __future__ import annotations

import json
import re
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(HERE))

import lesson_parse as lp  # noqa: E402
import lesson_pools as pools  # noqa: E402

DATA_PATH = ROOT / "data" / "app-data.json"
OUT_PATH = ROOT / "data" / "lessons.json"

TOPICS = {
    "physics": {
        1: "Forces & motion",
        2: "Electricity",
        3: "Waves",
        4: "Energy & resources",
        5: "Solids, liquids & gases",
        6: "Magnetism & electromagnetism",
        7: "Radioactivity & particles",
        8: "Astrophysics",
    },
    "biology": {
        1: "Nature & variety",
        2: "Structures & functions",
        3: "Reproduction & inheritance",
        4: "Ecology & environment",
        5: "Biological resources",
    },
}

UNITS = {
    "physics": {
        1: "Unit 1 · Forces and motion",
        2: "Unit 2 · Electricity",
        3: "Unit 3 · Waves",
        4: "Unit 4 · Energy resources and transfers",
        5: "Unit 5 · Solids, liquids and gases",
        6: "Unit 6 · Magnetism and electromagnetism",
        7: "Unit 7 · Radioactivity and particles",
        8: "Unit 8 · Astrophysics",
    },
    "biology": {
        1: "Unit 1 · Nature and variety of living organisms",
        2: "Unit 2 · Structures and functions in living organisms",
        3: "Unit 3 · Reproduction and inheritance",
        4: "Unit 4 · Ecology and the environment",
        5: "Unit 5 · Use of biological resources",
    },
}

ID_PREFIX = {"physics": "phys", "biology": "bio"}

WIDGET_KINDS = {
    "graphLab", "osmosisLab", "sliderLab", "circuitLab", "heatingLab", "gasLab",
    "waveLab", "rayLab", "decayLab", "enzymeLab", "photosynthesisLab",
    "geneticsLab", "forceLab",
}

POOL_MINIMUMS = {
    "hook": 3,
    "check1": 4,
    "check2": 4,
    "manip1": 2,
    "manip2": 2,
    "apply": 3,
    "teach": 2,
    "recap": 2,
}

STEP_SEQUENCE = [
    ("hook", "hook"),
    ("explain", None),
    ("manipulate", "manip1"),
    ("check", "check1"),
    ("manipulate", "manip2"),
    ("check", "check2"),
    ("walkthrough", None),
    ("apply", "apply"),
    ("teach", "teach"),
    ("recap", "recap"),
]


def slugify(text: str) -> str:
    value = re.sub(r"[^a-z0-9]+", "-", str(text or "").lower()).strip("-")
    return value[:48].strip("-") or "section"


def code_token(code: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", str(code or "").lower()).strip("-")


def clip(text: str, limit: int) -> str:
    text = re.sub(r"\s+", " ", str(text or "")).strip()
    if len(text) <= limit:
        return text
    return text[: max(1, limit - 1)].rstrip() + "…"


def build_walkthrough(section: dict) -> dict:
    code = section["sectionCode"]
    hard_blocks = section["lecture"].get("hardBlocks") or []
    hard = hard_blocks[0] if hard_blocks else None
    if hard:
        scheme = [re.sub(r"\s+", " ", str(a or "")).strip() for a in (hard.get("answers") or [])]
        scheme = [s for s in scheme if s]
        prompt = re.sub(r"\s+", " ", str(hard.get("question") or "")).strip()
        if not prompt:
            prompt = f"Answer the guide's hard question for §{code} {section['sectionTitle']}."
        model = str(hard.get("answerPlain") or "").strip() or " ".join(scheme)
        if not scheme and model:
            scheme = lp.answer_points(model)
        return {
            "type": "walkthrough",
            "title": hard.get("title") or f"Guided hard question · §{code}",
            "prompt": prompt,
            "marks": max(1, int(hard.get("marks") or len(scheme) or 1)),
            "scheme": scheme[:8],
            "model": clip(model, 1400),
            "howToThink": [clip(x, 300) for x in (hard.get("howToThink") or []) if str(x or "").strip()][:5],
            "traps": [clip(x, 300) for x in (hard.get("traps") or []) if str(x or "").strip()][:4],
            "ref": f"Master guide §{code} · p. {section['guidePage']}",
        }
    # Fallback if a guide section has no hard question: use the first worked example.
    worked = section["lecture"].get("worked") or []
    if worked:
        item = worked[0]
        steps = [str(s).strip() for s in (item.get("steps") or []) if str(s).strip()]
        prompt = str(item.get("prompt") or "").strip() or f"Worked example for §{code}"
        return {
            "type": "walkthrough",
            "title": f"Guided worked example · §{code}",
            "prompt": clip(prompt, 600),
            "marks": max(1, len(steps)),
            "scheme": [clip(s, 500) for s in steps[:6]],
            "model": clip(item.get("model") or " ".join(steps), 1400),
            "howToThink": [],
            "traps": [],
            "ref": f"Master guide §{code} · p. {section['guidePage']}",
        }
    # Last resort: an examiner-trap correction task from the guide.
    traps = section["lecture"].get("traps") or []
    trap = traps[0] if traps else {}
    return {
        "type": "walkthrough",
        "title": f"Guided exam slip · §{code}",
        "prompt": f"A student writes: “{clip(trap.get('claim', section['sectionTitle']), 180)}” "
                  "Explain why it loses marks and give the correction.",
        "marks": 2,
        "scheme": [
            clip(trap.get("correction") or f"Use the correct definition from §{code}.", 400),
            clip(f"Link the correction to the specification wording for §{code}: {section['sectionTitle']}.", 400),
        ],
        "model": clip(trap.get("correction") or section["lecture"].get("conceptPlain") or section["sectionTitle"], 1400),
        "howToThink": [],
        "traps": [],
        "ref": f"Master guide §{code} · p. {section['guidePage']}",
    }


def build_lesson(subject: str, section: dict, questions: list[dict], g: dict, order: int) -> dict:
    code = section["sectionCode"]
    chapter = int(section["chapter"])
    title = section["sectionTitle"].strip()
    lesson_id = f"{ID_PREFIX[subject]}-{code_token(code)}-{slugify(title)}"
    spec_items = section.get("specItems") or []
    spec = list(section.get("spec") or [])
    spec_codes = list(section.get("specCodes") or [])
    spec_str = ", ".join(spec)
    outcome_text = spec_items[0]["text"] if spec_items and spec_items[0].get("text") else title
    outcome = f"By the end you can {clip(outcome_text, 200)}."
    subtitle = f"Spec {spec_str} · master guide p. {section['guidePage']}"

    pool_set = pools.build_lesson_pools(subject, section, questions, g)
    widgets = pools.build_lesson_widgets(subject, section)
    lecture = section["lecture"]
    hard = lecture.get("hardBlocks") or []
    walkthrough = build_walkthrough(section)

    steps = [
        {"type": "hook", "pool": "hook", "title": "Predict from the guide", "order": 1},
        {
            "type": "explain",
            "title": "Learn from the master guide",
            "html": lecture.get("html") or "",
            "note": f"Master guide §{code} · {section['sectionTitle']} · p. {section['guidePage']}",
            "order": 2,
        },
        {
            "type": "manipulate",
            **widgets["manip1"],
            "title": "Explore the relationship",
            "order": 3,
        },
        {
            "type": "check",
            "pool": "check1",
            "title": "Check your understanding",
            "order": 4,
        },
        {
            "type": "manipulate",
            **widgets["manip2"],
            "title": "Change one variable",
            "order": 5,
        },
        {
            "type": "check",
            "pool": "check2",
            "title": "Apply it to a new case",
            "order": 6,
        },
        {**walkthrough, "order": 7},
        {"type": "apply", "pool": "apply", "title": "Exam practice", "order": 8},
        {"type": "teach", "pool": "teach", "title": "Teach it back", "order": 9},
        {"type": "recap", "pool": "recap", "title": "Recap the three ideas", "order": 10},
    ]

    minutes = max(8, min(15, 7 + round(len(lecture.get("snippets") or []) * 0.6) + (2 if pool_set.get("apply") else 0)))
    figures = section.get("figures") or []
    return {
        "id": lesson_id,
        "subject": subject,
        "order": order,
        "title": title,
        "subtitle": subtitle,
        "outcome": outcome,
        "topic": TOPICS[subject][chapter],
        "practiceTopic": TOPICS[subject][chapter],
        "unit": UNITS[subject][chapter],
        "chapter": chapter,
        "chapterTitle": section.get("chapterTitle") or "",
        "sectionCode": code,
        "sectionTitle": title,
        "sectionRange": section.get("rangeToken") or code,
        "paperTag": section.get("paperTag") or "",
        "guideFile": section["guideFile"],
        "guidePath": section["guidePath"],
        "guidePdf": section.get("guidePdf") or "",
        "guidePage": int(section["guidePage"]),
        "chapterPage": int(section["chapterPage"]),
        "spec": spec,
        "specCodes": spec_codes,
        "specItems": spec_items,
        "minutes": minutes,
        "figures": figures,
        "primaryFigure": section.get("primaryFigure") or (figures[0] if figures else None),
        "keywords": lecture.get("keywords") or [],
        "vocab": lecture.get("vocab") or [],
        "traps": lecture.get("traps") or [],
        "hardBlockCount": len(hard),
        "lecture": {
            "html": lecture.get("html") or "",
            "plain": lecture.get("plain") or "",
            "specHtml": lecture.get("specHtml") or "",
            "snippets": lecture.get("snippets") or [],
            "keywords": lecture.get("keywords") or [],
            "vocab": lecture.get("vocab") or [],
            "traps": lecture.get("traps") or [],
            "tables": lecture.get("tables") or [],
            "worked": lecture.get("worked") or [],
            "walkthrough": lecture.get("walkthrough"),
            "hardBlocks": lecture.get("hardBlocks") or [],
            "conceptPlain": lecture.get("conceptPlain") or "",
        },
        "pools": pool_set,
        "steps": steps,
    }


def validate_lesson(lesson: dict, spec_keys: set[str], errors: list[str]) -> dict:
    lid = lesson.get("id") or "?"
    subj = lesson.get("subject")
    section = lesson.get("sectionCode")
    tag = f"{subj}:{section}"

    def err(msg: str) -> None:
        errors.append(f"{tag} ({lid}): {msg}")

    if lesson.get("topic") != TOPICS[subj].get(lesson.get("chapter")):
        err(f"topic {lesson.get('topic')!r} does not match chapter {lesson.get('chapter')!r}")
    if lesson.get("practiceTopic") != lesson.get("topic"):
        err("practiceTopic differs from topic")
    if not lesson.get("unit"):
        err("missing unit")
    if int(lesson.get("guidePage") or 0) <= 0:
        err("missing guidePage")
    if int(lesson.get("chapterPage") or 0) <= 0:
        err("missing chapterPage")
    if not lesson.get("spec"):
        err("missing normalized spec")
    for code in lesson.get("spec") or []:
        if code not in spec_keys:
            err(f"spec {code!r} not in app-data specPoints")
    figures = lesson.get("figures") or []
    if not figures:
        err("no guide figures")
    for fig in figures:
        src = str(fig.get("src") or "")
        if not src:
            err("figure missing src")
            continue
        if not fig.get("captionHtml") or not fig.get("captionPlain"):
            err(f"figure {src} missing caption")
        local = ROOT / src.lstrip("/")
        if not local.is_file():
            err(f"figure file missing on disk: {src}")
    lecture_html = (lesson.get("lecture") or {}).get("html") or ""
    if "<img" not in lecture_html:
        err("lecture html contains no guide figure")
    if 'loading="lazy"' in lecture_html:
        err("lecture figure uses lazy loading")
    if not (lesson.get("lecture") or {}).get("snippets"):
        err("lecture has no snippets")

    pool_set = lesson.get("pools") or {}
    for name, minimum in POOL_MINIMUMS.items():
        if len(pool_set.get(name) or []) < minimum:
            err(f"pool {name} has {len(pool_set.get(name) or [])} < {minimum}")
    for name in ("hook", "manip1", "check1", "manip2", "check2"):
        concepts = set()
        for q in pool_set.get(name) or []:
            if not q.get("prompt") or not q.get("feedback"):
                err(f"{name}: question missing prompt/feedback")
                continue
            opts = q.get("options") or []
            if len(opts) < 2:
                err(f"{name}: fewer than 2 options")
            if len(set(opts)) != len(opts):
                err(f"{name}: duplicate option text: {opts}")
            correct = q.get("correct")
            if not isinstance(correct, int) or correct < 0 or correct >= len(opts):
                err(f"{name}: invalid correct index")
            reteach = q.get("reteach") or []
            if len(reteach) != len(opts) or not all(str(r or "").strip() for r in reteach):
                err(f"{name}: reteach misaligned with options")
            concept = q.get("concept")
            if concept in concepts:
                err(f"{name}: repeated concept {concept!r} inside one pool")
            concepts.add(concept)
            if name == "check1" and q.get("tier") not in (1, 2):
                err(f"check1 tier {q.get('tier')!r} not in 1/2")
            if name == "check2" and q.get("tier") not in (2, 3):
                err(f"check2 tier {q.get('tier')!r} not in 2/3")
    for name in ("teach", "recap"):
        if not all((item.get("prompt") or item.get("points")) for item in pool_set.get(name) or []):
            err(f"{name}: empty item")
    apply_pool = pool_set.get("apply") or []
    if not any(item.get("kind") == "hard" for item in apply_pool):
        err("apply pool has no guide hard walkthrough item")
    for item in apply_pool:
        if not item.get("scheme"):
            err(f"apply item {item.get('ref')} has no mark scheme")
        if not item.get("keyPoints"):
            err(f"apply item {item.get('ref')} has no keyPoints")
        if not item.get("prompt"):
            err(f"apply item {item.get('ref')} has no prompt")

    steps = lesson.get("steps") or []
    if len(steps) != len(STEP_SEQUENCE):
        err(f"expected {len(STEP_SEQUENCE)} steps, got {len(steps)}")
    else:
        for i, (expected_type, expected_pool) in enumerate(STEP_SEQUENCE):
            step = steps[i]
            if step.get("type") != expected_type:
                err(f"step {i + 1} type {step.get('type')!r} != {expected_type!r}")
            if expected_pool and step.get("pool") != expected_pool:
                err(f"step {i + 1} pool {step.get('pool')!r} != {expected_pool!r}")
            if expected_type == "manipulate":
                if step.get("widget") not in WIDGET_KINDS:
                    err(f"step {i + 1} unknown widget {step.get('widget')!r}")
                if not isinstance(step.get("widgetConfig"), dict):
                    err(f"step {i + 1} missing widgetConfig")
                if not step.get("preset") or not step.get("task"):
                    err(f"step {i + 1} missing preset/task")
                if (step.get("widget"), step.get("preset")) not in pools.TASKS:
                    err(f"step {i + 1} widget/preset {(step.get('widget'), step.get('preset'))!r} has no TASKS entry")
                plan = pools.SUBJECT_PLANS.get(subj, {}).get(section)
                if not plan:
                    err(f"spec {section} has no SUBJECT_PLANS widget plan")
            if expected_type == "walkthrough":
                if not step.get("prompt") or not step.get("scheme"):
                    err("walkthrough missing prompt/scheme")
            if expected_type == "explain" and not step.get("html"):
                err("explain step missing html")

    return {
        "mcq": sum(len(pool_set.get(name) or []) for name in ("hook", "manip1", "check1", "manip2", "check2")),
        "apply": len(apply_pool),
        "figures": len(figures),
        "tables": len((lesson.get("lecture") or {}).get("tables") or []),
        "worked": len((lesson.get("lecture") or {}).get("worked") or []),
        "hard": sum(1 for item in apply_pool if item.get("kind") == "hard"),
    }


def main() -> int:
    started = time.time()
    app_data = json.loads(DATA_PATH.read_text(encoding="utf-8"))
    questions = app_data.get("questions") or []
    errors: list[str] = []
    lessons: dict[str, list[dict]] = {"physics": [], "biology": []}
    stats = {
        "mcq": 0, "apply": 0, "figures": 0, "tables": 0, "worked": 0, "hard": 0,
        "poolSizes": {name: [] for name in POOL_MINIMUMS},
        "widgets": {},
    }

    for subject in ("physics", "biology"):
        spec_keys = set((app_data.get("subjects", {}).get(subject, {}).get("specPoints") or {}).keys())
        loaded = lp.load_subject_sections(subject, app_data)
        sections = loaded["sections"]
        g = pools.build_subject_globals(sections)
        seen_ids: set[str] = set()
        for order, section in enumerate(sections):
            lesson = build_lesson(subject, section, questions, g, order)
            if lesson["id"] in seen_ids:
                errors.append(f"duplicate lesson id {lesson['id']}")
            seen_ids.add(lesson["id"])
            row = validate_lesson(lesson, spec_keys, errors)
            stats["mcq"] += row["mcq"]
            stats["apply"] += row["apply"]
            stats["figures"] += row["figures"]
            stats["tables"] += row["tables"]
            stats["worked"] += row["worked"]
            stats["hard"] += row["hard"]
            for name in POOL_MINIMUMS:
                stats["poolSizes"][name].append(len(lesson["pools"].get(name) or []))
            for step in lesson["steps"]:
                if step.get("type") == "manipulate":
                    key = f"{step['widget']}:{step['preset']}"
                    stats["widgets"][key] = stats["widgets"].get(key, 0) + 1
            lessons[subject].append(lesson)

    expected = {"physics": 73, "biology": 95}
    for subject, count in expected.items():
        if len(lessons[subject]) != count:
            errors.append(f"{subject}: expected {count} lessons, got {len(lessons[subject])}")

    if errors:
        print(f"VALIDATION FAILED — {len(errors)} problem(s):", file=sys.stderr)
        for line in errors[:80]:
            print(f"  - {line}", file=sys.stderr)
        if len(errors) > 80:
            print(f"  … and {len(errors) - 80} more", file=sys.stderr)
        return 1

    generated_at = datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")
    payload = {
        "schema": 2,
        "generatedAt": generated_at,
        "source": "Master guide markdown + verified question bank",
        "counts": {
            "lessons": len(lessons["physics"]) + len(lessons["biology"]),
            "physics": len(lessons["physics"]),
            "biology": len(lessons["biology"]),
            "mcq": stats["mcq"],
            "applyTasks": stats["apply"],
            "figures": stats["figures"],
            "tables": stats["tables"],
            "workedExamples": stats["worked"],
            "hardWalkthroughs": stats["hard"],
            "poolSizes": {
                name: {"min": min(vals), "max": max(vals), "total": sum(vals)}
                for name, vals in stats["poolSizes"].items()
            },
        },
        "lessons": lessons,
    }
    tmp = OUT_PATH.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    tmp.replace(OUT_PATH)
    mb = OUT_PATH.stat().st_size / (1024 * 1024)
    print(f"Wrote {OUT_PATH.relative_to(ROOT)} ({mb:.2f} MB) in {time.time() - started:.1f} s")
    print(f"  lessons: {payload['counts']['lessons']} "
          f"(physics {payload['counts']['physics']}, biology {payload['counts']['biology']})")
    print(f"  MCQs: {stats['mcq']} · apply tasks: {stats['apply']} · figures: {stats['figures']}")
    print(f"  pool minimums: " + ", ".join(
        f"{name} ≥{min(vals)}" for name, vals in stats["poolSizes"].items()))
    print(f"  widgets: {len(stats['widgets'])} distinct widget/preset pairs")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
