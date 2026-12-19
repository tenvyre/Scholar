#!/usr/bin/env python3
"""Offline checks for the AI question generator contract in server.py.

Run with the plain system Python (no venv, no network):

    python3 tools/test_ai_parts.py

The checks call generated_prompt() and validate_generated() directly, so a
failing model or a stopped server cannot affect the result.
"""
from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

import server  # noqa: E402

DIFFICULTY = "Standard · Rank 2–3"
TOPICS = ["Forces and motion", "Waves"]

CHECKS: list[tuple[str, bool, str]] = []


def check(name: str, condition, detail: str = "") -> None:
    CHECKS.append((name, bool(condition), detail))


def two_parts(first: str = "State one observation.") -> list[dict]:
    """A minimal valid two-part set used by the table and mark tests."""
    return [
        {
            "label": "(a)",
            "prompt": first,
            "marks": 1,
            "markScheme": ["one credited observation"],
            "answer": "A model answer.",
        },
        {
            "label": "(b)",
            "prompt": "Explain the observation.",
            "marks": 2,
            "markScheme": ["first credited point", "second credited point"],
            "answer": "A model explanation.",
        },
    ]


def question(parts: list[dict], **extra) -> dict:
    item = {"topic": "Forces and motion", "difficulty": "Standard", "parts": parts}
    item.update(extra)
    return {"questions": [item]}


def validate(reply):
    return server.validate_generated(reply, 12, TOPICS, DIFFICULTY)


def expect_ai_error(reply) -> bool:
    try:
        validate(reply)
    except server.AIError:
        return True
    except Exception:  # noqa: BLE001 - any other exception is a failure
        return False
    return False


# ---------------------------------------------------------------- 1. prompt
def test_prompt() -> None:
    prompt, count = server.generated_prompt({
        "subject": "physics",
        "count": 3,
        "topics": ["Forces and motion"],
        "difficulty": "Standard",
    })
    check("prompt: count is returned unchanged", count == 3, repr(count))
    check("prompt: asks for a parts array", '"parts"' in prompt and "2 to 4 parts" in prompt)
    check("prompt: asks for a stem", '"stem"' in prompt)
    check(
        "prompt: asks for a table object",
        '"table"' in prompt and '"headers"' in prompt and '"rows"' in prompt,
    )
    check("prompt: tables are allowed", "Tables are allowed and encouraged" in prompt)
    check(
        "prompt: old table ban is gone",
        "No diagrams, graphs, tables" not in prompt and "answerable in text" not in prompt,
    )
    check("prompt: diagrams still banned", "Do not include diagrams" in prompt)
    check("prompt: part marks 1 to 5", "from 1 to 5" in prompt)
    check("prompt: total 3 to 10", "3 to 10 marks" in prompt)
    check(
        "prompt: labels in order",
        all(label in prompt for label in ("(a)", "(b)", "(c)", "(d)")),
    )
    check("prompt: markdown tables banned in text", "Never put a markdown table" in prompt)
    check("prompt: British spelling and SI units", "British spelling and SI units" in prompt)
    check("prompt: original questions only", "must be original" in prompt)


# ------------------------------------------------------- 2. valid 3-part reply
def test_valid_three_parts() -> None:
    reply = {
        "questions": [
            {
                "topic": "Forces and motion",
                "difficulty": "Standard",
                "stem": "A student investigates how temperature changes reaction time. Table 1 shows the results.",
                "table": {
                    "caption": "Table 1",
                    "headers": ["Temperature / °C", "Time / s"],
                    "rows": [["10", "600"], ["20", "300"]],
                },
                "parts": [
                    {
                        "label": "a",
                        "prompt": "State the pattern in the results.",
                        "marks": 1,
                        "markScheme": ["time halves as temperature doubles"],
                        "answer": "As temperature doubles, the time halves.",
                    },
                    {
                        "label": "(B)",
                        "prompt": "Calculate the rate at 20 °C.",
                        "marks": 2,
                        "markScheme": ["uses rate = 1 / time", "0.0033 s^-1"],
                        "answer": "1 / 300 = 0.0033 s^-1",
                    },
                    {
                        "label": "(c)",
                        "prompt": "(c) Explain why the time decreases.",
                        "marks": 3,
                        "markScheme": [
                            "particles gain energy",
                            "more frequent collisions",
                            "more successful collisions per second",
                        ],
                        "answer": "Particles gain energy, collide more often and more collisions are successful.",
                    },
                ],
            }
        ]
    }
    out = validate(reply)
    check("valid: one question returned", len(out) == 1, repr(len(out)))
    q = out[0]
    check("valid: id is AI-01", q["id"] == "AI-01", q["id"])
    check("valid: total marks", q["marks"] == 6, repr(q["marks"]))
    check(
        "valid: labels normalised to (a)-(c)",
        [part["label"] for part in q["parts"]] == ["(a)", "(b)", "(c)"],
        repr([part["label"] for part in q["parts"]]),
    )
    check(
        "valid: part marks 1/2/3",
        [part["marks"] for part in q["parts"]] == [1, 2, 3],
        repr([part["marks"] for part in q["parts"]]),
    )
    check(
        "valid: marks add up",
        sum(part["marks"] for part in q["parts"]) == q["marks"],
    )
    check(
        "valid: each part has a scheme and answer",
        all(part["markScheme"] and part["answer"] for part in q["parts"]),
    )
    check(
        "valid: part label stripped from prompt",
        not q["parts"][2]["prompt"].startswith("(c)"),
        q["parts"][2]["prompt"],
    )
    table = q["table"]
    check("valid: table kept", isinstance(table, dict), repr(table))
    if isinstance(table, dict):
        check("valid: table caption", table["caption"] == "Table 1", table.get("caption", ""))
        check(
            "valid: table headers",
            table["headers"] == ["Temperature / °C", "Time / s"],
            repr(table.get("headers")),
        )
        check("valid: table row count", len(table["rows"]) == 2, repr(table.get("rows")))
        check(
            "valid: table cells are strings",
            all(isinstance(cell, str) for row in table["rows"] for cell in row),
        )
    check("valid: stem kept", "Table 1" in q["stem"], q["stem"])
    check(
        "valid: no legacy top-level keys",
        "question" not in q and "markScheme" not in q,
    )
    check(
        "valid: required keys present",
        {"id", "topic", "topicFamily", "difficulty", "marks", "stem", "table", "parts"} <= set(q),
    )


# ------------------------------------------------------------ 3. legacy shape
def test_legacy_shape() -> None:
    reply = {
        "questions": [
            {
                "topic": "Waves",
                "difficulty": "Foundation",
                "marks": 6,
                "question": "Describe how a sound wave travels through a solid.",
                "markScheme": ["point 1", "point 2", "point 3", "point 4", "point 5", "point 6"],
                "answer": "Particles vibrate and pass energy on.",
            }
        ]
    }
    q = validate(reply)[0]
    check("legacy: one question", len(validate(reply)) == 1)
    check("legacy: one part", len(q["parts"]) == 1, repr(len(q["parts"])))
    part = q["parts"][0]
    check("legacy: label is (a)", part["label"] == "(a)", part["label"])
    check(
        "legacy: question becomes the prompt",
        part["prompt"] == "Describe how a sound wave travels through a solid.",
        part["prompt"],
    )
    check("legacy: marks preserved", q["marks"] == 6, repr(q["marks"]))
    check("legacy: scheme preserved", len(part["markScheme"]) == 6, repr(part["markScheme"]))
    check("legacy: answer preserved", part["answer"].startswith("Particles"), part["answer"])
    check("legacy: stem empty", q["stem"] == "", repr(q["stem"]))
    check("legacy: table is None", q["table"] is None, repr(q["table"]))
    check("legacy: topic kept", q["topic"] == "Waves", q["topic"])


# ------------------------------------------------------- 4. bad tables dropped
def test_bad_tables() -> None:
    ragged = question(
        two_parts(),
        stem="Table 1 shows the results.",
        table={
            "caption": "Table 1",
            "headers": ["Temperature / °C", "Time / s"],
            "rows": [["10", "600"], ["20"]],
        },
    )
    q = validate(ragged)[0]
    check("bad table: ragged rows drop the table", q["table"] is None, repr(q["table"]))
    check("bad table: question survives", len(q["parts"]) == 2, repr(len(q["parts"])))

    html = question(
        two_parts(),
        stem="Table 1 shows the results.",
        table={
            "caption": "Table 1",
            "headers": ["Temperature / °C", "Time / s"],
            "rows": [["<b>10</b>", "600"]],
        },
    )
    q = validate(html)[0]
    check("bad table: HTML cell drops the table", q["table"] is None, repr(q["table"]))
    check("bad table: question still survives", len(q["parts"]) == 2)

    dirty_stem = question(
        two_parts(),
        stem="The <b>rate</b> is measured.\n| a | b |\n| 1 | 2 |",
        table={"headers": ["only one header"], "rows": [["1"]]},
    )
    q = validate(dirty_stem)[0]
    check("bad table: one header is rejected", q["table"] is None)
    check("bad table: HTML stripped from stem", "<b>" not in q["stem"], q["stem"])
    check("bad table: pipe rows stripped from stem", "|" not in q["stem"], q["stem"])
    check("bad table: stem text kept", "rate is measured" in q["stem"], q["stem"])


# ------------------------------------------------------------ 5. part marks
def test_part_marks() -> None:
    zero = question([
        {"label": "(a)", "prompt": "Zero-mark part.", "marks": 0,
         "markScheme": ["should be dropped"], "answer": "x"},
        {"label": "(b)", "prompt": "Two-mark part.", "marks": 2,
         "markScheme": ["p1", "p2"], "answer": "x"},
        {"label": "(c)", "prompt": "Three-mark part.", "marks": 3,
         "markScheme": ["p1", "p2", "p3"], "answer": "x"},
    ])
    q = validate(zero)[0]
    check("marks: 0-mark part dropped", len(q["parts"]) == 2, repr(len(q["parts"])))
    check(
        "marks: dropped part prompt gone",
        all("Zero-mark" not in part["prompt"] for part in q["parts"]),
    )
    check("marks: total after dropping", q["marks"] == 5, repr(q["marks"]))
    check(
        "marks: labels renumbered after dropping",
        [part["label"] for part in q["parts"]] == ["(a)", "(b)"],
    )

    high = question([
        {"label": "(a)", "prompt": "Nine-mark part.", "marks": 9,
         "markScheme": ["p1", "p2", "p3", "p4", "p5"], "answer": "x"},
        {"label": "(b)", "prompt": "Two-mark part.", "marks": 2,
         "markScheme": ["p1", "p2"], "answer": "x"},
        {"label": "(c)", "prompt": "One-mark part.", "marks": 1,
         "markScheme": ["p1"], "answer": "x"},
    ])
    q = validate(high)[0]
    check("marks: 9-mark part clamped to 5", q["parts"][0]["marks"] == 5,
          repr(q["parts"][0]["marks"]))
    check("marks: total after clamping", q["marks"] == 8, repr(q["marks"]))

    over = question([
        {"label": "(a)", "prompt": "Four-mark part.", "marks": 4,
         "markScheme": ["p1", "p2", "p3", "p4"], "answer": "x"},
        {"label": "(b)", "prompt": "Four-mark part.", "marks": 4,
         "markScheme": ["p1", "p2", "p3", "p4"], "answer": "x"},
        {"label": "(c)", "prompt": "Four-mark part.", "marks": 4,
         "markScheme": ["p1", "p2", "p3", "p4"], "answer": "x"},
        {"label": "(d)", "prompt": "Four-mark part.", "marks": 4,
         "markScheme": ["p1", "p2", "p3", "p4"], "answer": "x"},
    ])
    q = validate(over)[0]
    check("marks: total never above 10", q["marks"] <= 10, repr(q["marks"]))
    check("marks: still within 2-4 parts", 2 <= len(q["parts"]) <= 4, repr(len(q["parts"])))
    check(
        "marks: reported total equals part sum",
        q["marks"] == sum(part["marks"] for part in q["parts"]),
    )

    tiny = question([
        {"label": "(a)", "prompt": "One-mark part.", "marks": 1,
         "markScheme": ["p1"], "answer": "x"},
        {"label": "(b)", "prompt": "One-mark part.", "marks": 1,
         "markScheme": ["p1"], "answer": "x"},
    ])
    check("marks: total below 3 is rejected", expect_ai_error(tiny))


# ------------------------------------------------------------ 6. part cap
def test_part_cap() -> None:
    parts = [
        {"label": f"({letter})", "prompt": f"Part {letter} prompt.", "marks": 1,
         "markScheme": ["one point"], "answer": "x"}
        for letter in "abcdef"
    ]
    q = validate(question(parts))[0]
    check("cap: more than 4 parts capped at 4", len(q["parts"]) == 4, repr(len(q["parts"])))
    check(
        "cap: labels are exactly (a)-(d)",
        [part["label"] for part in q["parts"]] == ["(a)", "(b)", "(c)", "(d)"],
        repr([part["label"] for part in q["parts"]]),
    )
    check("cap: total follows the kept parts", q["marks"] == 4, repr(q["marks"]))
    check(
        "cap: dropped prompts are absent",
        all(part["prompt"] != "Part f prompt." for part in q["parts"]),
    )


# ------------------------------------------------------------ 7. empty parts
def test_empty_parts() -> None:
    empty_list = {"questions": [{"topic": "Waves", "stem": "Context.", "parts": []}]}
    check("empty: parts=[] raises AIError", expect_ai_error(empty_list))

    blank_prompts = question([
        {"label": "(a)", "prompt": "   ", "marks": 2, "markScheme": ["p1", "p2"], "answer": ""},
        {"label": "(b)", "prompt": "", "marks": 2, "markScheme": ["p1", "p2"], "answer": ""},
    ])
    check("empty: blank prompts raise AIError", expect_ai_error(blank_prompts))

    scheme_only = question([
        {"label": "(a)", "prompt": "", "marks": 2, "markScheme": ["p1"], "answer": "x"},
    ])
    check("empty: prompt without text raises AIError", expect_ai_error(scheme_only))


def main() -> int:
    for test in (
        test_prompt,
        test_valid_three_parts,
        test_legacy_shape,
        test_bad_tables,
        test_part_marks,
        test_part_cap,
        test_empty_parts,
    ):
        test()

    failed = [name for name, ok, _ in CHECKS if not ok]
    for name, ok, detail in CHECKS:
        if ok:
            print(f"PASS  {name}")
        else:
            print(f"FAIL  {name}" + (f"  [{detail}]" if detail else ""))
    print()
    print(f"{len(CHECKS) - len(failed)} passed, {len(failed)} failed, {len(CHECKS)} checks")
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
