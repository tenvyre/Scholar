"""Build deterministic question pools, apply tasks and widget presets for lessons.

Only transforms parsed guide content and the verified question bank. No network
access and no randomness: every shuffle and selection uses a stable SHA-1 seed so
rebuilds and browser replays rotate predictably.
"""
from __future__ import annotations

import hashlib
import html
import re
from typing import Any

from lesson_parse import answer_points, clean_ws, md_html, norm_spec, strip_md, spec_sort_key


# ---------------------------------------------------------------------------
# Deterministic helpers
# ---------------------------------------------------------------------------

STOPWORDS = {
    "about", "above", "after", "again", "against", "almost", "along", "also", "although",
    "always", "because", "before", "being", "below", "between", "both", "calculate", "called",
    "cannot", "correct", "could", "describe", "does", "each", "either", "energy", "equation",
    "every", "example", "explain", "following", "from", "give", "gives", "have", "having",
    "here", "into", "just", "less", "like", "made", "make", "many", "marks", "more", "most",
    "much", "must", "near", "need", "only", "other", "over", "part", "same", "should", "show",
    "some", "state", "student", "such", "than", "that", "their", "them", "then", "there",
    "these", "they", "thing", "this", "those", "through", "under", "using", "value", "very",
    "what", "when", "where", "which", "while", "with", "without", "would", "your", "answer",
    "allow", "accept", "ignore", "note", "total", "used", "uses", "using", "unit", "units",
}


def stable_hash(text: str) -> str:
    return hashlib.sha1(str(text).encode("utf-8")).hexdigest()


def seed_int(*parts: Any) -> int:
    return int(stable_hash("|".join(str(p) for p in parts))[:12], 16)


def stable_shuffle(items: list, seed_text: str) -> list:
    indexed = list(enumerate(items))
    indexed.sort(key=lambda pair: hashlib.sha1(
        f"{seed_text}|{pair[0]}|{(pair[1][0] if isinstance(pair[1], (list, tuple)) and pair[1] else pair[1])}".encode("utf-8")
    ).hexdigest())
    return [item for _, item in indexed]


def clip(text: Any, limit: int = 180) -> str:
    value = clean_ws(str(text or ""))
    if len(value) <= limit:
        return value
    cut = value[: max(1, limit - 1)].rstrip()
    return cut + "…"


def esc(value: Any) -> str:
    return html.escape(str(value or ""), quote=True)


def clean_keywords(raw: Any) -> list[str]:
    out: list[str] = []
    seen: set[str] = set()
    seq = raw if isinstance(raw, (list, tuple)) else re.split(r"[,;]", str(raw or ""))
    for item in seq:
        value = clean_ws(strip_md(str(item or ""))).strip("\"'“”‘’ ").strip()
        value = value.strip(" ,;.")
        if len(value) < 2 or len(value) > 90:
            continue
        key = value.lower()
        if key in seen:
            continue
        seen.add(key)
        out.append(value)
    return out


def plain_from_markdown(md: str) -> str:
    """Turn bank markdown/tables into readable plain text without losing table data."""
    lines = []
    for raw in str(md or "").splitlines():
        line = raw.strip()
        if not line:
            continue
        if line.startswith("|") and line.endswith("|"):
            cells = [clean_ws(strip_md(c)) for c in line.strip("|").split("|")]
            if all(re.fullmatch(r":?-{2,}:?", c or "") for c in cells if c) and cells:
                continue
            cells = [c for c in cells if c]
            if cells:
                lines.append(" · ".join(cells))
        else:
            lines.append(clean_ws(strip_md(line)))
    return "\n".join(line for line in lines if line)


# ---------------------------------------------------------------------------
# MCQ construction
# ---------------------------------------------------------------------------

def make_mcq(prompt: str, correct: str, distractors: list[tuple[str, str]], *,
             feedback: str, hint: str = "", concept: str = "", tier: int = 1,
             skill: str = "recall", source: str = "", seed: str = "",
             max_options: int = 4) -> dict | None:
    """Create one deterministic MCQ with aligned per-option reteach strings."""
    prompt = clip(prompt, 420)
    correct = clip(correct, 170)
    if not prompt or not correct:
        return None
    entries: list[tuple[str, str, bool]] = [(correct, clip(feedback, 280), True)]
    seen = {correct}
    for raw_text, raw_reteach in distractors or []:
        text = clip(raw_text, 170)
        if not text:
            continue
        key = text
        if key in seen:
            continue
        seen.add(key)
        entries.append((text, clip(raw_reteach or feedback, 280), False))
        if len(entries) >= max(2, max_options):
            break
    if len(entries) < 2:
        return None
    shuffled = stable_shuffle(entries, seed or f"{prompt}|{correct}")
    options = [item[0] for item in shuffled]
    reteach = [item[1] for item in shuffled]
    correct_index = next(i for i, item in enumerate(shuffled) if item[2])
    reteach[correct_index] = clip(feedback, 280)
    return {
        "prompt": prompt,
        "options": options,
        "correct": correct_index,
        "feedback": clip(feedback, 280),
        "hint": clip(hint, 280),
        "reteach": reteach,
        "concept": concept or prompt[:60].lower(),
        "tier": int(tier),
        "skill": skill,
        "source": source,
    }


def vocab_mcqs(section: dict, g: dict) -> list[dict]:
    vocab = section["lecture"].get("vocab") or []
    out = []
    code = section["sectionCode"]
    for row in vocab:
        word = clean_ws(row.get("word"))
        meaning = clean_ws(row.get("meaning"))
        if len(word) < 2 or len(word) > 70 or len(meaning) < 4:
            continue
        distractors: list[tuple[str, str]] = []
        for other in vocab:
            ow = clean_ws(other.get("word"))
            if ow.lower() == word.lower() or not ow:
                continue
            distractors.append((
                ow,
                f"“{clip(ow, 40)}” means “{clip(other.get('meaning'), 80)}” — that is a different term.",
            ))
        for other in g["vocab"]:
            ow = clean_ws(other.get("word"))
            if len(distractors) >= 3:
                break
            if ow.lower() == word.lower() or any(ow.lower() == d[0].lower() for d in distractors):
                continue
            if len(ow) > 70:
                continue
            distractors.append((
                ow,
                f"“{clip(ow, 40)}” is defined in another section as “{clip(other.get('meaning'), 80)}”; it does not mean “{clip(meaning, 80)}”.",
            ))
        mcq = make_mcq(
            f"Which term means “{clip(meaning, 140)}”? Use the guide's definition for §{code}.",
            word,
            distractors[:3],
            feedback=f"{word} — {clip(meaning, 140)}.",
            hint=f"Read the “{clip(meaning, 80)}” meaning again and match it to the exact guide term.",
            concept=f"vocab:{word.lower()}",
            tier=1,
            skill="recall",
            source="vocab",
            seed=f"{code}|vocab|{word}",
        )
        if mcq:
            out.append(mcq)
    return out


def trap_mcqs(section: dict, g: dict) -> list[dict]:
    traps = section["lecture"].get("traps") or []
    out = []
    code = section["sectionCode"]
    for i, trap in enumerate(traps):
        claim = clean_ws(trap.get("claim"))
        correction = clean_ws(trap.get("correction"))
        if len(claim) < 4 or len(correction) < 4:
            continue
        distractors: list[tuple[str, str]] = []
        for j, other in enumerate(traps):
            if j == i:
                continue
            oc = clean_ws(other.get("correction"))
            ocl = clean_ws(other.get("claim"))
            if oc and oc.lower() != correction.lower():
                distractors.append((oc, f"That is the fix for a different slip (“{clip(ocl, 70)}”), not “{clip(claim, 70)}”."))
        for other in g["traps"]:
            if len(distractors) >= 3:
                break
            oc = clean_ws(other.get("correction"))
            if not oc or oc.lower() == correction.lower() or any(oc.lower() == d[0].lower() for d in distractors):
                continue
            distractors.append((
                oc,
                f"That matches a different guide warning (“{clip(other.get('claim'), 70)}”); it does not answer the slip “{clip(claim, 60)}”.",
            ))
        mcq = make_mcq(
            f"A student writes: “{clip(claim, 130)}” What is the exact correction for §{code}?",
            correction,
            distractors[:3],
            feedback=f"The slip: {clip(claim, 110)} The correction: {clip(correction, 160)}",
            hint="Identify what is wrong with the student's statement, then pick the correction that fixes that exact slip.",
            concept=f"trap:{i}",
            tier=2,
            skill="understand",
            source="trap",
            seed=f"{code}|trap|{claim}",
        )
        if mcq:
            out.append(mcq)
    return out


def table_mcqs(section: dict, g: dict) -> list[dict]:
    tables = section["lecture"].get("tables") or []
    section_cells: list[tuple[str, str, str]] = []
    for other_table in tables:
        oh = [clean_ws(strip_md(h)) for h in (other_table.get("headers") or [])]
        for orow in other_table.get("rows") or []:
            for oci in range(1, min(len(oh), len(orow))):
                cell = clean_ws(strip_md(orow[oci]))
                if cell and len(cell) <= 120:
                    section_cells.append((oh[oci], cell, clean_ws(strip_md(orow[0]))))
    out = []
    code = section["sectionCode"]
    for ti, table in enumerate(tables):
        headers = [clean_ws(strip_md(h)) for h in (table.get("headers") or [])]
        rows = [[clean_ws(strip_md(c)) for c in row] for row in (table.get("rows") or [])]
        if len(headers) < 2 or len(rows) < 2:
            continue
        for ci in range(1, min(len(headers), 3)):
            for ri, row in enumerate(rows[:5]):
                if len(row) <= ci:
                    continue
                key_label = row[0]
                value = row[ci]
                if len(key_label) < 2 or len(value) < 2 or len(value) > 165:
                    continue
                distractors: list[tuple[str, str]] = []
                for rj, other in enumerate(rows):
                    if rj == ri or len(other) <= ci:
                        continue
                    ov = other[ci]
                    if ov and ov.lower() != value.lower():
                        distractors.append((ov, f"“{clip(ov, 80)}” is the “{headers[ci]}” entry for “{clip(other[0], 50)}”, not “{clip(key_label, 50)}”."))
                for cell in g["table_cells"]:
                    if len(distractors) >= 3:
                        break
                    ov = cell["cell"]
                    if not ov or ov.lower() == value.lower() or any(ov.lower() == d[0].lower() for d in distractors):
                        continue
                    if len(ov) > 165:
                        continue
                    distractors.append((
                        ov,
                        f"“{clip(ov, 80)}” comes from another guide table ({cell['header']} column); check §{code}'s own table.",
                    ))
                if len(distractors) < 2:
                    for other_header, ov, other_row0 in section_cells:
                        if len(distractors) >= 3:
                            break
                        if not ov or ov == value or any(ov == d[0] for d in distractors):
                            continue
                        if ov.lower() == value.lower() or len(ov) > 110:
                            continue
                        distractors.append((
                            ov,
                            f"“{clip(ov, 80)}” is the “{clip(other_header, 40)}” entry for “{clip(other_row0, 40)}” in a different table; it is not the “{clip(headers[ci], 40)}” for “{clip(key_label, 50)}”.",
                        ))
                if len(distractors) < 2:
                    for cell in g["table_cells"]:
                        if len(distractors) >= 3:
                            break
                        ov = cell["cell"]
                        if not ov or ov.lower() == value.lower() or any(ov == d[0] for d in distractors):
                            continue
                        if len(ov) > 90:
                            continue
                        distractors.append((
                            ov,
                            f"“{clip(ov, 70)}” is from another guide table; check §{code}'s own table for “{clip(key_label, 50)}”.",
                        ))
                mcq = make_mcq(
                    f"According to the guide table for §{code}, what is recorded under “{clip(headers[ci], 60)}” for “{clip(key_label, 80)}”?",
                    value,
                    distractors[:3],
                    feedback=f"Row “{clip(key_label, 80)}” → {headers[ci]}: {clip(value, 140)}.",
                    hint=f"Find the row beginning “{clip(key_label, 60)}” and read across to the “{clip(headers[ci], 50)}” column.",
                    concept=f"table:{ti}:{ci}:{clip(key_label, 40).lower()}",
                    tier=1 if ci == 1 else 2,
                    skill="recall" if ci == 1 else "understand",
                    source="table",
                    seed=f"{code}|table|{ti}|{ci}|{key_label}",
                )
                if mcq:
                    out.append(mcq)
                break  # one question per row keeps the pool varied
    return out


def keyword_mcqs(section: dict, g: dict) -> list[dict]:
    keywords = clean_keywords(section["lecture"].get("keywords"))
    own = {k.lower() for k in keywords}
    out = []
    code = section["sectionCode"]
    for kw in keywords:
        if len(kw) > 70:
            continue
        distractors: list[tuple[str, str]] = []
        for other in g["keywords"]:
            if len(distractors) >= 3:
                break
            if other.lower() in own or len(distractors) >= 3:
                continue
            if any(other.lower() == d[0].lower() for d in distractors):
                continue
            distractors.append((
                other,
                f"“{clip(other, 60)}” is a keyword in a different guide section; it is not required for §{code}.",
            ))
        mcq = make_mcq(
            f"Which phrase is one of the mandatory mark-scheme keywords for §{code} {clip(section['sectionTitle'], 70)}?",
            kw,
            distractors[:3],
            feedback=f"“{kw}” is listed in this section's mandatory mark-scheme keywords.",
            hint="Check the guide's “Mandatory mark-scheme keywords” box for this section.",
            concept=f"keyword:{kw.lower()}",
            tier=1,
            skill="recall",
            source="keyword",
            seed=f"{code}|keyword|{kw}",
        )
        if mcq:
            out.append(mcq)
    return out


def hard_mcqs(section: dict, g: dict) -> list[dict]:
    blocks = section["lecture"].get("hardBlocks") or []
    out = []
    code = section["sectionCode"]
    for hi, hard in enumerate(blocks):
        answers = hard.get("answers") or []
        traps = hard.get("traps") or []
        title = clip(hard.get("title") or "hard question", 70)
        for ai, answer in enumerate(answers[:5]):
            answer = clean_ws(answer)
            if len(answer) < 8:
                continue
            distractors: list[tuple[str, str]] = []
            for trap in traps:
                trap = clean_ws(trap)
                if trap and trap.lower() != answer.lower():
                    distractors.append((trap, f"Careful — that is a trap the guide warns about in “{title}”: {clip(trap, 110)}"))
            for trap in g["hard_traps"]:
                if len(distractors) >= 3:
                    break
                trap = clean_ws(trap)
                if not trap or trap.lower() == answer.lower() or any(trap.lower() == d[0].lower() for d in distractors):
                    continue
                distractors.append((trap, f"That is a trap from a different worked problem, not a valid step for “{title}”."))
            if len(distractors) < 2:
                continue
            mcq = make_mcq(
                f"In the guide's hard problem “{title}” ({hard.get('marks', 3)} marks), which statement belongs in the full-mark answer?",
                clip(answer, 165),
                [(clip(d, 165), r) for d, r in distractors[:3]],
                feedback=f"Valid mark-scheme point: {clip(answer, 150)}",
                hint="A trap can sound plausible. Choose the statement that matches the guide's worked answer, not a common slip.",
                concept=f"hard:{hi}:answer:{ai}",
                tier=3,
                skill="apply",
                source="hard",
                seed=f"{code}|hard|{hi}|{ai}",
            )
            if mcq:
                out.append(mcq)
    return out


def cloze_mcqs(section: dict, g: dict) -> list[dict]:
    """Complete-the-guide-sentence questions from concept prose (fallback/rotation)."""
    code = section["sectionCode"]
    concept = section["lecture"].get("conceptPlain") or section["lecture"].get("plain") or ""
    keywords = clean_keywords(section["lecture"].get("keywords"))
    vocab_words = [clean_ws(v.get("word")) for v in section["lecture"].get("vocab") or []]
    terms = []
    for term in [*keywords, *vocab_words]:
        if 4 <= len(term) <= 45 and term.lower() not in {t.lower() for t in terms} and term.lower() not in STOPWORDS:
            terms.append(term)
    sentences = re.split(r"(?<=[.!?])\s+", clean_ws(concept))
    out = []
    for term in terms:
        target = re.compile(re.escape(term), re.I)
        sentence = next((s for s in sentences if 50 <= len(s) <= 260 and target.search(s)), None)
        if not sentence:
            continue
        blanked = target.sub("__________", sentence, count=1)
        distractors: list[tuple[str, str]] = []
        for other in [*terms, *[k for k in g["keywords"] if len(k) <= 45]]:
            if len(distractors) >= 3:
                break
            if other.lower() == term.lower() or other.lower() in sentence.lower():
                continue
            if other.lower() not in {d[0].lower() for d in distractors}:
                distractors.append((other, f"“{clip(other, 50)}” does not fit the guide's sentence; the missing idea is “{clip(term, 40)}”."))
        if len(distractors) < 2:
            continue
        mcq = make_mcq(
            f"Complete the guide's sentence for §{code}: “{clip(blanked, 300)}”",
            term,
            distractors[:3],
            feedback=f"The guide's wording: {clip(sentence, 240)}",
            hint="Recall the guide's exact phrase from the explanation, not a loose synonym.",
            concept=f"cloze:{term.lower()}",
            tier=2,
            skill="understand",
            source="cloze",
            seed=f"{code}|cloze|{term}",
        )
        if mcq:
            out.append(mcq)
    return out


def build_subject_globals(sections: list[dict]) -> dict:
    g: dict[str, Any] = {
        "vocab": [], "traps": [], "keywords": [], "table_cells": [], "hard_traps": [],
    }
    seen_v: set[str] = set()
    seen_t: set[tuple[str, str]] = set()
    seen_k: set[str] = set()
    seen_c: set[tuple[str, str]] = set()
    seen_ht: set[str] = set()
    for sec in sections:
        for row in sec["lecture"].get("vocab") or []:
            word = clean_ws(row.get("word"))
            if word and word.lower() not in seen_v:
                seen_v.add(word.lower())
                g["vocab"].append({"word": word, "meaning": clean_ws(row.get("meaning"))})
        for trap in sec["lecture"].get("traps") or []:
            claim, corr = clean_ws(trap.get("claim")), clean_ws(trap.get("correction"))
            if claim and corr and (claim.lower(), corr.lower()) not in seen_t:
                seen_t.add((claim.lower(), corr.lower()))
                g["traps"].append({"claim": claim, "correction": corr})
        for kw in clean_keywords(sec["lecture"].get("keywords")):
            if kw.lower() not in seen_k:
                seen_k.add(kw.lower())
                g["keywords"].append(kw)
        for table in sec["lecture"].get("tables") or []:
            headers = [clean_ws(strip_md(h)) for h in (table.get("headers") or [])]
            for row in table.get("rows") or []:
                for ci in range(1, len(headers)):
                    if ci < len(row):
                        cell = clean_ws(strip_md(row[ci]))
                        key = (headers[ci].lower(), cell.lower())
                        if cell and len(cell) <= 165 and key not in seen_c:
                            seen_c.add(key)
                            g["table_cells"].append({"header": headers[ci], "cell": cell, "row0": clean_ws(strip_md(row[0]))})
        for hard in sec["lecture"].get("hardBlocks") or []:
            for trap in hard.get("traps") or []:
                trap = clean_ws(trap)
                if trap and trap.lower() not in seen_ht:
                    seen_ht.add(trap.lower())
                    g["hard_traps"].append(trap)
    return g


# ---------------------------------------------------------------------------
# Key terms and apply pool
# ---------------------------------------------------------------------------

NUM_UNIT_RE = re.compile(
    r"\d+(?:\.\d+)?(?:\s?[×x]\s?10[⁰¹²³⁴⁵⁶⁷⁸⁹\-+]+)?\s?"
    r"(?:%|°C|°|m/s²|m/s|N/m|N/kg|Nm|cm³|cm²|cm|mm|km|nm|kJ|kW|kV|mA|mV|kΩ|MΩ|Ω|kHz|MHz|Hz|J|N|W|V|A|C|Pa|K|kg|mg|g|mol|dm³|m|s|h|min)(?![A-Za-z])"
)


def extract_terms(point: str, section: dict) -> list[str]:
    """Pull checkable keywords/phrases/numbers out of one marking point."""
    point = clean_ws(point)
    if not point:
        return []
    terms: list[str] = []
    seen: set[str] = set()
    lower_point = point.lower()

    def add(term: str) -> None:
        term = clean_ws(term).strip(" .,;:()[]\"'“”")
        if len(term) < 2 or len(term) > 60:
            return
        key = term.lower()
        if key in seen or key in STOPWORDS:
            return
        if key not in lower_point and not re.search(re.escape(term), point, re.I):
            return
        seen.add(key)
        terms.append(term)

    for match in NUM_UNIT_RE.finditer(point):
        add(match.group(0))
    for kw in clean_keywords(section["lecture"].get("keywords")):
        if len(terms) >= 5:
            break
        add(kw)
    for row in section["lecture"].get("vocab") or []:
        if len(terms) >= 5:
            break
        add(clean_ws(row.get("word")))
    if len(terms) < 3:
        words = re.findall(r"[A-Za-z][A-Za-z'’-]{3,}", point)
        ranked = sorted(
            {w for w in words if w.lower() not in STOPWORDS},
            key=lambda w: (-len(w), lower_point.find(w.lower())),
        )
        for word in ranked:
            if len(terms) >= 4:
                break
            add(word)
    return terms[:5]


def key_points_for(scheme: list[str], section: dict) -> list[dict]:
    out = []
    for point in scheme or []:
        text = clean_ws(point)
        if not text:
            continue
        terms = extract_terms(text, section)
        if not terms:
            tokens = re.findall(r"[A-Za-zΔ][A-Za-z0-9Δ]*|\d+(?:\.\d+)?", text)
            terms = [tok for tok in tokens if len(tok) >= 1 and tok.lower() not in STOPWORDS][:3]
        if not terms:
            terms = [clip(text, 40)]
        out.append({"point": clip(text, 260), "terms": terms})
    return out


def scheme_points(obj: dict, limit: int = 600) -> list[str]:
    raw: list[str] = []
    for mp in obj.get("markPoints") or []:
        text = clean_ws(strip_md(mp.get("text") if isinstance(mp, dict) else mp))
        if text:
            raw.append(text)
    if not raw:
        ans = obj.get("answerPlain") or strip_md(obj.get("answerMarkdown") or "")
        raw = [clean_ws(item) for item in answer_points(ans) if clean_ws(item)]
    if not raw:
        ans = clean_ws(obj.get("answerPlain") or strip_md(obj.get("answerMarkdown") or ""))
        if ans:
            raw = [ans]
    out, seen = [], set()
    for point in raw:
        key = point.lower()
        if key in seen:
            continue
        seen.add(key)
        out.append(clip(point, limit))
    return out[:8]


def bank_apply_items(subject: str, section: dict, questions: list[dict], limit: int = 10) -> list[dict]:
    keys = set(section["spec"])
    matched = []
    for q in questions:
        if q.get("subject") != subject:
            continue
        qspecs = {norm_spec(subject, code) for code in (q.get("spec") or [])}
        shared = keys & qspecs
        if not shared:
            continue
        matched.append((len(shared), int(q.get("order") or 0), q, sorted(shared, key=spec_sort_key)))
    matched.sort(key=lambda row: (-row[0], row[1], str(row[2].get("id") or "")))
    items: list[dict] = []
    for _shared_n, _order, q, shared_specs in matched:
        parent_id = str(q.get("id") or "")
        if q.get("parts"):
            stem_md = q.get("stemMarkdown") or ""
            stem_plain = plain_from_markdown(stem_md) or clean_ws(q.get("stemPlain") or "")
            stem_html = q.get("stemHtml") or (md_html(stem_md) if stem_md else "")
            for part in q.get("parts") or []:
                label = clean_ws(part.get("label"))
                prompt_md = part.get("promptMarkdown") or ""
                prompt_plain = clean_ws(part.get("promptPlain") or strip_md(prompt_md))
                scheme = scheme_points(part)
                model = clean_ws(part.get("answerPlain") or strip_md(part.get("answerMarkdown") or ""))
                if not prompt_plain or not scheme:
                    continue
                prompt = "\n\n".join(x for x in [stem_plain, f"{label} {prompt_plain}".strip()] if x)
                part_html = md_html(f"**{label}** {prompt_md}" if prompt_md else f"**{label}** {prompt_plain}")
                prompt_html = (
                    (f'<div class="apply-stem">{stem_html}</div>' if stem_html else "")
                    + f'<div class="apply-question">{part_html}</div>'
                )
                items.append({
                    "source": "bank",
                    "kind": "bank",
                    "ref": f"{parent_id}{label}",
                    "id": parent_id,
                    "label": label,
                    "prompt": prompt,
                    "promptHtml": prompt_html,
                    "marks": max(1, int(part.get("marks") or len(scheme) or 1)),
                    "scheme": scheme,
                    "model": clip(model, 1400),
                    "keyPoints": key_points_for(scheme, section),
                    "spec": shared_specs,
                    "topic": q.get("topic") or "",
                })
                if len(items) >= limit:
                    return items
        else:
            prompt_md = q.get("questionMarkdown") or ""
            prompt = plain_from_markdown(prompt_md) or clean_ws(q.get("questionPlain") or "")
            prompt_html = q.get("questionHtml") or (md_html(prompt_md) if prompt_md else "")
            scheme = scheme_points(q)
            model = clean_ws(q.get("answerPlain") or strip_md(q.get("answerMarkdown") or ""))
            if not prompt or not scheme:
                continue
            items.append({
                "source": "bank",
                "kind": "bank",
                "ref": parent_id,
                "id": parent_id,
                "label": "",
                "prompt": prompt,
                "promptHtml": prompt_html,
                "marks": max(1, int(q.get("marks") or len(scheme) or 1)),
                "scheme": scheme,
                "model": clip(model, 1400),
                "keyPoints": key_points_for(scheme, section),
                "spec": shared_specs,
                "topic": q.get("topic") or "",
            })
            if len(items) >= limit:
                return items
    return items


def hard_apply_item(section: dict) -> dict | None:
    blocks = section["lecture"].get("hardBlocks") or []
    if not blocks:
        return None
    hard = blocks[0]
    prompt = clean_ws(hard.get("question"))
    if not prompt:
        return None
    scheme = [clean_ws(a) for a in (hard.get("answers") or []) if clean_ws(a)]
    if not scheme and hard.get("answerPlain"):
        scheme = answer_points(hard["answerPlain"])
    if not scheme:
        return None
    scheme = [clip(p, 500) for p in scheme[:8]]
    model = clean_ws(hard.get("answerPlain") or " ".join(scheme))
    prompt_html = f'<div class="apply-question"><p>{hard.get("questionHtml") or esc(prompt)}</p></div>'
    return {
        "source": "guide",
        "kind": "hard",
        "ref": f"Guide §{section['sectionCode']} hard question",
        "label": "",
        "prompt": prompt,
        "promptHtml": prompt_html,
        "marks": max(1, int(hard.get("marks") or len(scheme) or 1)),
        "scheme": scheme,
        "model": clip(model, 1400),
        "keyPoints": key_points_for(scheme, section),
        "traps": [clean_ws(t) for t in (hard.get("traps") or []) if clean_ws(t)][:4],
        "howToThink": [clean_ws(t) for t in (hard.get("howToThink") or []) if clean_ws(t)][:5],
        "spec": list(section["spec"]),
    }


def worked_apply_items(section: dict) -> list[dict]:
    items = []
    code = section["sectionCode"]
    for w in section["lecture"].get("worked") or []:
        prompt = clean_ws(w.get("prompt"))
        steps = [clean_ws(s) for s in (w.get("steps") or []) if clean_ws(s)]
        if not (12 <= len(prompt) <= 300) or "=" in prompt or "Worked example" in prompt:
            continue
        if len(steps) < 2:
            continue
        scheme = [clip(s, 500) for s in steps[:6]]
        model = clean_ws(w.get("model") or " ".join(steps))
        items.append({
            "source": "guide",
            "kind": "worked",
            "ref": f"Guide §{code} worked example",
            "label": "",
            "prompt": f"Worked example — {prompt}",
            "promptHtml": f'<div class="apply-question">{md_html(prompt)}</div>',
            "marks": max(2, min(4, len(steps))),
            "scheme": scheme,
            "model": clip(model, 1400),
            "keyPoints": key_points_for(scheme, section),
            "spec": list(section["spec"]),
        })
        break
    return items


def trap_apply_items(section: dict, limit: int = 3) -> list[dict]:
    code = section["sectionCode"]
    spec_items = section.get("specItems") or []
    rule = clean_ws(spec_items[0]["text"]) if spec_items and spec_items[0].get("text") else ""
    items = []
    for i, trap in enumerate(section["lecture"].get("traps") or []):
        claim = clean_ws(trap.get("claim"))
        correction = clean_ws(trap.get("correction"))
        if len(claim) < 4 or len(correction) < 4:
            continue
        scheme = [clip(correction, 500)]
        if rule:
            scheme.append(clip(f"Link to the rule in §{code}: {rule}", 500))
        else:
            scheme.append(clip(f"Explain the rule in §{code} ({section['sectionTitle']}) that the slip breaks.", 500))
        prompt = f"Correct the exam slip below and explain why it loses marks:\n\n“{claim}”"
        prompt_html = (
            '<div class="apply-question"><p>Correct the exam slip below and explain why it loses marks.</p>'
            f'<blockquote class="apply-slip">“{esc(claim)}”</blockquote></div>'
        )
        items.append({
            "source": "guide",
            "kind": "trap",
            "ref": f"Guide §{code} trap {i + 1}",
            "label": "",
            "prompt": prompt,
            "promptHtml": prompt_html,
            "marks": 2,
            "scheme": scheme,
            "model": clip(correction, 1000),
            "keyPoints": key_points_for(scheme, section),
            "spec": list(section["spec"]),
        })
        if len(items) >= limit:
            break
    return items


def build_apply_pool(subject: str, section: dict, questions: list[dict], limit: int = 12) -> list[dict]:
    pool: list[dict] = []
    seen_prompts: set[str] = set()

    def add(item: dict | None) -> None:
        if not item or len(pool) >= limit:
            return
        key = item["prompt"].strip().lower()
        if key in seen_prompts:
            return
        seen_prompts.add(key)
        pool.append(item)

    bank = bank_apply_items(subject, section, questions, limit=10)
    for item in bank:
        add(item)
    hard = hard_apply_item(section)
    add(hard)
    worked = worked_apply_items(section)
    for item in worked[:1]:
        add(item)
    traps = trap_apply_items(section, limit=4)
    for item in traps:
        if len(pool) >= limit:
            break
        add(item)
    if len(pool) < 3:
        for item in traps:
            add(item)
    return pool


def _rank_key(item: dict, tiers: tuple[int, ...], prefer_sources: list[str], used: set[str], seed: str):
    tier_ok = 0 if item.get("tier") in tiers else 1
    fresh = 0 if item.get("concept") not in used else 1
    try:
        prio = prefer_sources.index(item.get("source"))
    except ValueError:
        prio = len(prefer_sources)
    return (tier_ok, fresh, prio, stable_hash(f"{seed}|{item.get('concept')}|{item.get('prompt', '')[:60]}"))


def _select_mcqs(cands: list[dict], target: int, minimum: int, tiers: tuple[int, ...],
                 prefer_sources: list[str], used: set[str], seed: str,
                 force_tier3: int = 0) -> list[dict]:
    pool: list[dict] = []
    in_pool_concepts: set[str] = set()
    in_pool_prompts: set[str] = set()

    def try_add(item: dict) -> bool:
        if len(pool) >= target:
            return False
        concept = item.get("concept") or item.get("prompt")
        prompt_key = f"{item.get('prompt', '').lower()}|{item.get('options', [''])[item.get('correct', 0)].lower()}"
        if concept in in_pool_concepts or prompt_key in in_pool_prompts:
            return False
        in_pool_concepts.add(concept)
        in_pool_prompts.add(prompt_key)
        pool.append(item)
        return True

    ranked = sorted(cands, key=lambda item: _rank_key(item, tiers, prefer_sources, used, seed))
    if force_tier3:
        for item in ranked:
            if len([p for p in pool if p.get("tier") == 3]) >= force_tier3:
                break
            if item.get("tier") != 3 or item.get("concept") in used:
                continue
            try_add(item)
    for item in ranked:
        if len(pool) >= target:
            break
        if item.get("tier") not in tiers or item.get("concept") in used:
            continue
        try_add(item)
    if len(pool) < minimum:
        for item in ranked:
            if len(pool) >= minimum:
                break
            if item.get("tier") not in tiers:
                continue
            try_add(item)
    if len(pool) < minimum:
        relaxed = sorted(cands, key=lambda item: (
            0 if item.get("concept") not in used else 1,
            stable_hash(f"{seed}|relaxed|{item.get('concept')}"),
        ))
        for item in relaxed:
            if len(pool) >= minimum:
                break
            try_add(item)
    return pool


def _unique(items: list[str], limit: int = 4, max_len: int = 220) -> list[str]:
    out: list[str] = []
    seen: set[str] = set()
    for raw in items:
        text = clip(raw, max_len)
        if len(text) < 6:
            continue
        key = text.lower()
        if key in seen:
            continue
        seen.add(key)
        out.append(text)
        if len(out) >= limit:
            break
    return out


def build_teach_pool(section: dict) -> list[dict]:
    code = section["sectionCode"]
    title = clean_ws(section["sectionTitle"])
    spec_str = ", ".join(section.get("spec") or [])
    kws = clean_keywords(section["lecture"].get("keywords"))
    vocab_words = [clean_ws(v.get("word")) for v in section["lecture"].get("vocab") or []]
    keywords = clean_keywords([*kws, *vocab_words])[:10]
    spec_texts = [clean_ws(item.get("text")) for item in section.get("specItems") or [] if item.get("text")]
    blocks = section["lecture"].get("hardBlocks") or []
    hard = blocks[0] if blocks else None
    hard_answers = [clean_ws(a) for a in (hard.get("answers") or [])] if hard else []
    traps = section["lecture"].get("traps") or []
    corrections = [clean_ws(t.get("correction")) for t in traps if t.get("correction")]

    rubric_a = _unique([*spec_texts[:2], *hard_answers[:1], *corrections[:1], title], limit=4, max_len=200)
    if len(rubric_a) < 2:
        concept = clean_ws(section["lecture"].get("conceptPlain") or "")
        sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+", concept) if len(s.strip()) > 20]
        rubric_a = _unique([*rubric_a, *sentences[:2], f"Uses the mark-scheme terms for §{code}."], limit=4, max_len=200)
    prompt_a = (
        f"Explain {title} (spec {spec_str}) in your own words, as if teaching a friend who missed §{code}. "
        "Give the mechanism and use the exact mark-scheme terms."
    )
    variants = [{"prompt": clip(prompt_a, 480), "rubric": rubric_a, "keywords": keywords}]

    if traps:
        trap = traps[0]
        claim = clean_ws(trap.get("claim"))
        correction = clean_ws(trap.get("correction"))
        prompt_b = (
            f"A classmate says: “{clip(claim, 100)}” Explain why that is wrong and what the correct "
            f"reasoning is for §{code} ({title})."
        )
        rubric_b = _unique([
            f"Corrects the slip: {clip(correction, 170)}",
            *hard_answers[:2],
            *spec_texts[:1],
        ], limit=4, max_len=210)
    elif hard:
        prompt_b = (
            f"Explain the reasoning behind the guide's hard question “{clip(hard.get('question'), 140)}” — "
            "what are the key steps and why?"
        )
        rubric_b = _unique([*hard_answers[:3], *spec_texts[:1]], limit=4, max_len=210)
    else:
        prompt_b = f"Describe the key idea in {title} and give one example of how it is applied."
        rubric_b = list(reversed(rubric_a))
    if len(rubric_b) < 2:
        rubric_b = _unique([*rubric_b, *rubric_a, f"Uses the mark-scheme terms for §{code}."], limit=4, max_len=210)
    variants.append({"prompt": clip(prompt_b, 480), "rubric": rubric_b, "keywords": keywords})
    return variants


def build_recap_pool(section: dict) -> list[dict]:
    code = section["sectionCode"]
    title = clean_ws(section["sectionTitle"])
    spec_str = ", ".join(section.get("spec") or [])
    kws = clean_keywords(section["lecture"].get("keywords"))[:5]
    traps = section["lecture"].get("traps") or []
    blocks = section["lecture"].get("hardBlocks") or []
    hard = blocks[0] if blocks else None
    spec_items = section.get("specItems") or []

    points_a = [f"Spec {spec_str}: {title}."]
    if kws:
        points_a.append(f"Mandatory terms to use: {', '.join(kws)}.")
    if traps:
        t = traps[0]
        points_a.append(f"Exam slip: {clip(t.get('claim'), 96)} → {clip(t.get('correction'), 140)}")
    if len(points_a) < 3:
        points_a.append(f"Guide reference: master guide §{code}, p. {section.get('guidePage', 0)}.")

    points_b = []
    if hard:
        think = (hard.get("howToThink") or hard.get("answers") or [""])[0]
        points_b.append(f"Hard-question move ({clip(hard.get('title'), 60)}): {clip(think, 170)}")
    if spec_items and spec_items[0].get("text"):
        points_b.append(f"Rule to quote: {clip(spec_items[0]['text'], 190)}")
    if len(traps) > 1:
        t = traps[1]
        points_b.append(f"Second trap: {clip(t.get('claim'), 90)} → {clip(t.get('correction'), 130)}")
    if len(points_b) < 2:
        points_b.extend(points_a[:2])
    if len(points_b) < 2:
        points_b.append(f"Explain §{code} {title} without notes, then check the guide.")
    return [{"points": points_a[:4]}, {"points": points_b[:4]}]


def build_lesson_pools(subject: str, section: dict, questions: list[dict], g: dict) -> dict:
    cands: list[dict] = []
    for builder in (
        lambda: vocab_mcqs(section, g),
        lambda: trap_mcqs(section, g),
        lambda: table_mcqs(section, g),
        lambda: keyword_mcqs(section, g),
        lambda: hard_mcqs(section, g),
        lambda: cloze_mcqs(section, g),
    ):
        cands.extend(item for item in builder() if item)
    code = section["sectionCode"]
    used: set[str] = set()

    def pick(target: int, minimum: int, tiers: tuple[int, ...], prefer: list[str], name: str,
             force_tier3: int = 0) -> list[dict]:
        pool = _select_mcqs(cands, target, minimum, tiers, prefer, used, f"{code}:{name}", force_tier3)
        used.update(item.get("concept") for item in pool)
        return pool

    hook = pick(4, 3, (1, 2), ["vocab", "trap", "table"], "hook")
    manip1 = pick(5, 3, (1, 2), ["table", "vocab", "cloze", "keyword", "trap"], "manip1")
    check1 = pick(6, 4, (1, 2), ["trap", "table", "vocab", "cloze", "keyword", "hard"], "check1")
    manip2 = pick(5, 3, (2, 3), ["table", "trap", "cloze", "keyword", "hard"], "manip2")
    check2 = pick(6, 4, (2, 3), ["hard", "trap", "cloze", "table"], "check2", force_tier3=2)

    # Guarantee tier variety where candidates exist.
    def ensure_tier(pool: list[dict], wanted: int, tier: int, seed: str) -> list[dict]:
        if any(item.get("tier") == tier for item in pool):
            return pool
        extra = next((item for item in sorted(cands, key=lambda it: stable_hash(f"{seed}|{it.get('concept')}"))
                      if item.get("tier") == tier and all(item.get("concept") != p.get("concept") for p in pool)), None)
        if extra:
            return [*pool, extra]
        return pool

    check1 = ensure_tier(check1, 6, 2, f"{code}:c1")
    check2 = ensure_tier(check2, 6, 3, f"{code}:c2")

    return {
        "hook": hook,
        "manip1": manip1,
        "check1": check1,
        "manip2": manip2,
        "check2": check2,
        "apply": build_apply_pool(subject, section, questions),
        "teach": build_teach_pool(section),
        "recap": build_recap_pool(section),
    }


# ---------------------------------------------------------------------------
# Widget presets (two deterministic configs per lesson)
# ---------------------------------------------------------------------------

TASKS = {
    ("graphLab", "motion"): "Move time along the graph and compare the gradient and the area.",
    ("graphLab", "hooke"): "Change extension and spring constant; find where proportionality stops.",
    ("osmosisLab", "osmosis"): "Change the outside concentration and watch water cross the membrane.",
    ("sliderLab", "unit-convert"): "Change the value and watch the unit conversion update.",
    ("sliderLab", "density"): "Change mass and volume and watch the density settle.",
    ("sliderLab", "stopping"): "Change the speed and compare thinking and braking distances.",
    ("sliderLab", "weight"): "Change the mass and watch the weight in newtons.",
    ("sliderLab", "charge"): "Change the inputs and watch the charge or energy transferred update.",
    ("sliderLab", "power"): "Change voltage and current and watch the power.",
    ("sliderLab", "ldr"): "Change light intensity and watch the LDR resistance fall.",
    ("sliderLab", "electrostatic"): "Change charge and distance; watch the force change.",
    ("sliderLab", "em-spectrum"): "Move through the EM bands and compare wavelength, uses and hazards.",
    ("sliderLab", "gpe"): "Change mass and height and watch the stored GPE.",
    ("sliderLab", "ke"): "Change mass and speed and watch the kinetic energy.",
    ("sliderLab", "efficiency"): "Change useful and total power and watch efficiency and waste.",
    ("sliderLab", "transformer"): "Change primary p.d. and secondary turns; watch the secondary p.d.",
    ("sliderLab", "motor"): "Change current and flux density and watch the force on the conductor.",
    ("sliderLab", "field"): "Change the inputs and watch the field strength change.",
    ("sliderLab", "induction"): "Change the rate of flux change and turns; watch the induced p.d.",
    ("sliderLab", "redshift"): "Change the observed wavelength and watch red-shift z and speed.",
    ("sliderLab", "hubble"): "Change galaxy distance and watch recession speed (v = H₀d).",
    ("sliderLab", "orbit"): "Change orbital radius and watch orbital speed fall.",
    ("sliderLab", "star"): "Change surface temperature and watch colour and peak wavelength.",
    ("sliderLab", "stellar"): "Change stellar mass and compare lifetime and fate.",
    ("sliderLab", "magnitude"): "Change apparent magnitude and distance; watch absolute magnitude.",
    ("sliderLab", "sa-vol"): "Change the size and watch the surface-area-to-volume ratio fall.",
    ("sliderLab", "magnification"): "Change image and actual size and watch magnification.",
    ("sliderLab", "energy-needs"): "Change body mass and activity and watch daily energy need.",
    ("sliderLab", "exercise"): "Change exercise intensity and time and watch heart rate and energy use.",
    ("sliderLab", "breathing"): "Change breathing rate and depth and watch minute volume.",
    ("sliderLab", "transpiration"): "Change temperature and wind and watch the transpiration rate.",
    ("sliderLab", "heart"): "Change heart rate and stroke volume and watch cardiac output.",
    ("sliderLab", "kidney"): "Change water intake and salt and watch ADH and urine output.",
    ("sliderLab", "homeostasis"): "Change body temperature and watch the corrective responses.",
    ("sliderLab", "auxin"): "Change auxin on the shaded side and watch the shoot bend.",
    ("sliderLab", "reflex"): "Change stimulus intensity and compare reflex response time.",
    ("sliderLab", "focus"): "Change object distance and watch the lens accommodate.",
    ("sliderLab", "blood-glucose"): "Change blood glucose and watch insulin and glucagon respond.",
    ("sliderLab", "menstrual"): "Move through cycle days and compare the hormones and lining.",
    ("sliderLab", "energy-transfer"): "Change trophic level and watch energy left after the 10% rule.",
    ("sliderLab", "quadrat"): "Change quadrat mean and samples; watch the population estimate.",
    ("sliderLab", "population"): "Change birth and death rates and watch population growth.",
    ("sliderLab", "greenhouse"): "Change atmospheric CO₂ and watch warming and sea-level rise.",
    ("sliderLab", "yield"): "Change fertiliser and light and watch crop yield.",
    ("sliderLab", "pest"): "Change pest level and control and watch crop loss.",
    ("sliderLab", "pollution"): "Change pollutant level and watch oxygen and biodiversity.",
    ("sliderLab", "dna"): "Change the mutation count and watch the protein effect.",
    ("sliderLab", "peristalsis"): "Change the contraction wave and watch the bolus move along the gut.",
    ("sliderLab", "immunity"): "Change exposure/vaccination and watch antibodies and memory cells.",
    ("sliderLab", "vessels"): "Change vessel lumen and watch resistance and flow change.",
    ("sliderLab", "pollination"): "Change pollinator visits and watch seed set rise.",
    ("sliderLab", "cloning"): "Change offspring number and confirm genetic uniformity.",
    ("circuitLab", "series"): "Change voltage and resistors; watch current stay the same everywhere.",
    ("circuitLab", "parallel"): "Change voltage and resistors; compare the branch currents and total current.",
    ("circuitLab", "ohm"): "Change voltage and resistance and watch current follow V = IR.",
    ("circuitLab", "iv"): "Sweep the voltage and compare the I–V characteristic with a straight resistor.",
    ("heatingLab", "curve"): "Move time forward and watch temperature plateaus at each state change.",
    ("heatingLab", "shc"): "Change mass and temperature rise and watch energy transferred.",
    ("heatingLab", "cooling"): "Move time forward and watch the cooling curve flatten near room temperature.",
    ("gasLab", "boyle"): "Change volume at constant temperature and watch pressure rise.",
    ("gasLab", "temperature"): "Change absolute temperature and watch pressure or volume change.",
    ("gasLab", "kinetic"): "Change temperature and watch the particles move faster.",
    ("waveLab", "wave"): "Change frequency and amplitude; watch wavelength and the wave shape update.",
    ("waveLab", "doppler"): "Change the source speed and compare frequency ahead and behind.",
    ("waveLab", "em"): "Change bands and compare wavelength, uses and hazards.",
    ("rayLab", "reflection"): "Change the angle of incidence and compare the reflected ray.",
    ("rayLab", "refraction"): "Change the angle and refractive index; watch the ray bend or totally reflect.",
    ("rayLab", "tir"): "Pass the critical angle and watch refraction switch to total internal reflection.",
    ("decayLab", "decay"): "Move time forward and watch the activity halve every half-life.",
    ("decayLab", "penetration"): "Compare alpha, beta and gamma against paper, aluminium and lead.",
    ("decayLab", "nuclide"): "Change the mass number and watch the parent and daughter nuclei update.",
    ("decayLab", "chain"): "Step through generations and watch the number of fissions multiply.",
    ("enzymeLab", "temperature"): "Change temperature and watch rate peak then denature.",
    ("enzymeLab", "ph"): "Change pH and compare the optimum with the denatured extremes.",
    ("enzymeLab", "digestion"): "Move time forward and watch substrate fall as product builds.",
    ("photosynthesisLab", "limiting"): "Change light and CO₂ and identify which factor limits the rate.",
    ("geneticsLab", "punnett"): "Change the cross and watch the offspring genotype and phenotype ratios.",
    ("geneticsLab", "sex"): "Change the sample size and check the 1 : 1 sex ratio.",
    ("geneticsLab", "selection"): "Change selection pressure and watch allele frequency shift.",
    ("forceLab", "newton"): "Change mass and acceleration and watch force follow F = ma.",
    ("forceLab", "vectors"): "Change the two forces and angle; watch the resultant magnitude.",
    ("forceLab", "moment"): "Change force and distance and watch the moment about the pivot.",
    ("forceLab", "momentum"): "Change mass, velocity and stopping time; compare momentum and force.",
}


PHYSICS_PLANS = {
    '1.1': ('sliderLab', ('unit-convert', {'sub': 'speed', 'value': 72}), ('unit-convert', {'sub': 'speed', 'value': 108})),
    '1.11': ('forceLab', ('newton', {'m': 5, 'a': 4}), ('newton', {'m': 2, 'a': 8})),
    '1.13': ('forceLab', ('vectors', {'F1': 30, 'F2': 40, 'angle': 90}), ('vectors', {'F1': 20, 'F2': 35, 'angle': 120})),
    '1.17': ('forceLab', ('newton', {'m': 1200, 'a': 2.5}), ('newton', {'m': 0.5, 'a': 9.8})),
    '1.19': ('sliderLab', ('stopping', {'v': 20}), ('stopping', {'v': 30})),
    '1.22': ('graphLab', ('hooke', {'k': 50, 'limit': 0.3}), ('hooke', {'k': 120, 'limit': 0.25})),
    '1.25P': ('forceLab', ('momentum', {'m': 4, 'v': 5, 't': 0.5}), ('momentum', {'m': 0.15, 'v': 20, 't': 0.5})),
    '1.3': ('graphLab', ('motion', {'graph': 'dt', 'variant': 1}), ('motion', {'graph': 'dt', 'variant': 2})),
    '1.30P': ('forceLab', ('moment', {'F': 20, 'd': 0.5}), ('moment', {'F': 40, 'd': 0.25})),
    '1.6': ('graphLab', ('motion', {'graph': 'vt', 'variant': 1}), ('motion', {'graph': 'vt', 'variant': 2})),
    '2.1': ('sliderLab', ('charge', {'I': 2, 't': 10}), ('charge', {'I': 1.5, 't': 30})),
    '2.10': ('sliderLab', ('ldr', {'light': 200}), ('ldr', {'light': 800})),
    '2.13': ('circuitLab', ('ohm', {'V': 6, 'R': 20}), ('ohm', {'V': 12, 'R': 50})),
    '2.18': ('circuitLab', ('parallel', {'V': 12, 'R1': 10, 'R2': 40}), ('series', {'V': 12, 'R1': 10, 'R2': 40})),
    '2.2': ('sliderLab', ('power', {'V': 230, 'I': 5}), ('power', {'V': 230, 'I': 10})),
    '2.20': ('sliderLab', ('charge', {'mode': 'energy', 'Q': 20, 'V': 12}), ('charge', {'mode': 'energy', 'Q': 60, 'V': 230})),
    '2.22P': ('sliderLab', ('electrostatic', {'q': 5, 'd': 3}), ('electrostatic', {'q': 10, 'd': 2})),
    '2.4': ('sliderLab', ('power', {'V': 12, 'I': 2}), ('power', {'V': 240, 'I': 3})),
    '2.7': ('circuitLab', ('series', {'V': 12, 'R1': 20, 'R2': 30}), ('parallel', {'V': 12, 'R1': 20, 'R2': 30})),
    '3.1': ('waveLab', ('wave', {'f': 2, 'speed': 340}), ('wave', {'f': 10, 'speed': 340})),
    '3.10': ('sliderLab', ('em-spectrum', {'band': 3}), ('em-spectrum', {'band': 6})),
    '3.12': ('waveLab', ('em', {'band': 2}), ('em', {'band': 5})),
    '3.14': ('rayLab', ('reflection', {'angle': 35}), ('refraction', {'angle': 30, 'n': 1.5})),
    '3.17': ('rayLab', ('refraction', {'angle': 30, 'n': 1.33}), ('refraction', {'angle': 45, 'n': 1.5})),
    '3.2': ('waveLab', ('wave', {'f': 2, 'speed': 6}), ('wave', {'f': 6, 'speed': 6})),
    '3.20': ('rayLab', ('tir', {'angle': 50, 'n': 1.33}), ('tir', {'angle': 45, 'n': 1.5})),
    '3.23': ('waveLab', ('wave', {'f': 440, 'fMin': 100, 'fMax': 1000, 'speed': 340}), ('wave', {'f': 660, 'fMin': 100, 'fMax': 1000, 'speed': 340})),
    '3.5': ('waveLab', ('wave', {'f': 4, 'speed': 340}), ('wave', {'f': 8, 'speed': 340})),
    '3.8': ('waveLab', ('doppler', {'sourceSpeed': 80}), ('doppler', {'sourceSpeed': 180})),
    '3.9': ('rayLab', ('reflection', {'angle': 30}), ('refraction', {'angle': 40, 'n': 1.5})),
    '4.1': ('sliderLab', ('unit-convert', {'sub': 'energy', 'value': 1}), ('unit-convert', {'sub': 'energy', 'value': 5})),
    '4.11': ('forceLab', ('newton', {'m': 10, 'a': 3}), ('newton', {'m': 4, 'a': 6})),
    '4.13': ('sliderLab', ('gpe', {'m': 10, 'h': 10}), ('ke', {'m': 1000, 'v': 20})),
    '4.16': ('sliderLab', ('power', {'V': 230, 'I': 4}), ('power', {'V': 12, 'I': 5})),
    '4.18P': ('sliderLab', ('efficiency', {'useful': 600, 'total': 1000}), ('power', {'V': 240, 'I': 10})),
    '4.2': ('sliderLab', ('gpe', {'m': 10, 'h': 5}), ('gpe', {'m': 50, 'h': 2})),
    '4.4': ('sliderLab', ('efficiency', {'useful': 300, 'total': 500}), ('efficiency', {'useful': 120, 'total': 400})),
    '4.6': ('heatingLab', ('cooling', {'time': 10}), ('cooling', {'time': 30})),
    '5.1': ('heatingLab', ('shc', {'m': 1, 'dT': 30}), ('shc', {'m': 2, 'dT': 20})),
    '5.10P': ('gasLab', ('kinetic', {'T': 300}), ('kinetic', {'T': 500})),
    '5.12P': ('heatingLab', ('shc', {'m': 2, 'dT': 40}), ('shc', {'m': 0.5, 'dT': 60})),
    '5.15': ('gasLab', ('kinetic', {'T': 100}), ('kinetic', {'T': 400})),
    '5.17': ('gasLab', ('temperature', {'mode': 'pressure', 'T': 300}), ('temperature', {'mode': 'volume', 'T': 300})),
    '5.20': ('gasLab', ('boyle', {'V': 4}), ('temperature', {'mode': 'pressure', 'T': 400})),
    '5.3': ('sliderLab', ('density', {'m': 270, 'V': 100}), ('density', {'m': 500, 'V': 250})),
    '5.5': ('gasLab', ('boyle', {'V': 4}), ('boyle', {'V': 8})),
    '5.8P': ('heatingLab', ('curve', {'t': 10}), ('curve', {'t': 35})),
    '6.1': ('sliderLab', ('unit-convert', {'sub': 'magnetic', 'value': 1}), ('unit-convert', {'sub': 'magnetic', 'value': 5})),
    '6.11P': ('sliderLab', ('motor', {'I': 4, 'B': 0.5}), ('motor', {'I': 2, 'B': 1.0})),
    '6.15': ('sliderLab', ('induction', {'rate': 5, 'turns': 100}), ('induction', {'rate': 12, 'turns': 400})),
    '6.17P': ('sliderLab', ('transformer', {'Vp': 240, 'Ns': 500, 'Np': 1000}), ('transformer', {'Vp': 240, 'Ns': 2000, 'Np': 1000})),
    '6.2': ('sliderLab', ('field', {'mode': 'magnet', 'd': 4}), ('field', {'mode': 'magnet', 'd': 8})),
    '6.6': ('sliderLab', ('field', {'mode': 'magnet', 'd': 2}), ('field', {'mode': 'magnet', 'd': 6})),
    '6.8': ('sliderLab', ('field', {'mode': 'electromagnet', 'I': 2, 'turns': 200}), ('field', {'mode': 'electromagnet', 'I': 4, 'turns': 500})),
    '7.1': ('sliderLab', ('unit-convert', {'sub': 'radioactivity', 'value': 2}), ('unit-convert', {'sub': 'radioactivity', 'value': 5})),
    '7.11': ('decayLab', ('decay', {'halfLife': 6, 'initial': 100, 't': 6}), ('decay', {'halfLife': 4, 'initial': 80, 't': 4})),
    '7.14': ('decayLab', ('penetration', {'radiation': 1}), ('penetration', {'radiation': 2})),
    '7.17': ('decayLab', ('chain', {'neutrons': 2, 'gen': 3}), ('chain', {'neutrons': 3, 'gen': 3})),
    '7.2': ('decayLab', ('nuclide', {'decay': 'alpha', 'A': 238, 'Z': 92}), ('nuclide', {'decay': 'beta', 'A': 14, 'Z': 6})),
    '7.21': ('decayLab', ('chain', {'neutrons': 2, 'gen': 4}), ('chain', {'neutrons': 1, 'gen': 4})),
    '7.23': ('sliderLab', ('stellar', {'mass': 1}), ('stellar', {'mass': 15})),
    '7.4': ('decayLab', ('penetration', {'radiation': 0}), ('penetration', {'radiation': 2})),
    '7.7': ('decayLab', ('nuclide', {'decay': 'alpha', 'A': 226, 'Z': 88}), ('nuclide', {'decay': 'beta', 'A': 40, 'Z': 19})),
    '7.9': ('decayLab', ('decay', {'halfLife': 4, 'initial': 100, 't': 4}), ('decay', {'halfLife': 8, 'initial': 80, 't': 8})),
    '8.1': ('sliderLab', ('unit-convert', {'sub': 'astronomy', 'value': 1}), ('unit-convert', {'sub': 'astronomy', 'value': 5})),
    '8.11P': ('sliderLab', ('magnitude', {'m': 5, 'd': 100}), ('magnitude', {'m': 9, 'd': 1000})),
    '8.13P': ('sliderLab', ('redshift', {'obs': 500}), ('redshift', {'obs': 520})),
    '8.17P': ('sliderLab', ('hubble', {'d': 200}), ('hubble', {'d': 600})),
    '8.2': ('sliderLab', ('field', {'mode': 'gravity', 'r': 2}), ('field', {'mode': 'gravity', 'r': 5})),
    '8.4': ('sliderLab', ('orbit', {'r': 7}), ('orbit', {'r': 12})),
    '8.6': ('sliderLab', ('orbit', {'r': 8}), ('orbit', {'r': 16})),
    '8.7': ('sliderLab', ('star', {'temp': 4000}), ('star', {'temp': 12000})),
    '8.9': ('sliderLab', ('stellar', {'mass': 1}), ('stellar', {'mass': 12})),
}

BIOLOGY_PLANS = {
    '1.1': ('sliderLab', ('sa-vol', {'size': 2}), ('sa-vol', {'size': 0.5})),
    '1.2': ('sliderLab', ('magnification', {'actual': 20, 'image': 400}), ('magnification', {'actual': 5, 'image': 250})),
    '1.3': ('sliderLab', ('magnification', {'actual': 2, 'image': 1200}), ('magnification', {'actual': 0.5, 'image': 400})),
    '1.4': ('sliderLab', ('immunity', {'exposure': 1, 'vaccinated': False}), ('immunity', {'exposure': 3, 'vaccinated': True})),
    '2.1': ('sliderLab', ('sa-vol', {'size': 1}), ('sa-vol', {'size': 4})),
    '2.10': ('enzymeLab', ('temperature', {'temp': 37}), ('temperature', {'temp': 70})),
    '2.12': ('enzymeLab', ('temperature', {'temp': 25}), ('temperature', {'temp': 55})),
    '2.13': ('enzymeLab', ('ph', {'ph': 7}), ('ph', {'ph': 2})),
    '2.15': ('osmosisLab', ('osmosis', {'outside': 0.2}), ('osmosis', {'outside': 1.5})),
    '2.16': ('osmosisLab', ('osmosis', {'outside': 0.5}), ('osmosis', {'outside': 1.2})),
    '2.17': ('osmosisLab', ('osmosis', {'outside': 0.0}), ('osmosis', {'outside': 1.0})),
    '2.18': ('photosynthesisLab', ('limiting', {'light': 60, 'co2': 80}), ('limiting', {'light': 20, 'co2': 90})),
    '2.2': ('sliderLab', ('magnification', {'actual': 30, 'image': 600}), ('magnification', {'actual': 12, 'image': 360})),
    '2.20': ('photosynthesisLab', ('limiting', {'light': 90, 'co2': 20}), ('limiting', {'light': 30, 'co2': 40})),
    '2.21': ('photosynthesisLab', ('limiting', {'light': 50, 'co2': 50}), ('limiting', {'light': 80, 'co2': 30})),
    '2.22': ('sliderLab', ('transpiration', {'temp': 22, 'wind': 1}), ('transpiration', {'temp': 30, 'wind': 3})),
    '2.23': ('photosynthesisLab', ('limiting', {'light': 40, 'co2': 70}), ('limiting', {'light': 85, 'co2': 25})),
    '2.24': ('sliderLab', ('energy-needs', {'mass': 55, 'activity': 'moderate'}), ('energy-needs', {'mass': 80, 'activity': 'high'})),
    '2.25': ('sliderLab', ('energy-needs', {'mass': 60, 'activity': 'low'}), ('energy-needs', {'mass': 60, 'activity': 'high'})),
    '2.26': ('sliderLab', ('energy-needs', {'mass': 45, 'activity': 'moderate'}), ('energy-needs', {'mass': 70, 'activity': 'moderate'})),
    '2.27': ('sliderLab', ('peristalsis', {'contraction': 2}), ('peristalsis', {'contraction': 6})),
    '2.28': ('sliderLab', ('peristalsis', {'contraction': 1}), ('peristalsis', {'contraction': 5})),
    '2.29': ('enzymeLab', ('digestion', {'time': 3}), ('digestion', {'time': 8})),
    '2.30': ('enzymeLab', ('digestion', {'time': 4}), ('digestion', {'time': 9})),
    '2.33B': ('sliderLab', ('energy-needs', {'mass': 50, 'activity': 'low'}), ('energy-needs', {'mass': 70, 'activity': 'moderate'})),
    '2.34': ('sliderLab', ('exercise', {'intensity': 40, 'time': 5}), ('exercise', {'intensity': 85, 'time': 10})),
    '2.36': ('sliderLab', ('exercise', {'intensity': 30, 'time': 4}), ('exercise', {'intensity': 90, 'time': 8})),
    '2.39': ('sliderLab', ('exercise', {'intensity': 50, 'time': 3}), ('exercise', {'intensity': 70, 'time': 6})),
    '2.40B': ('photosynthesisLab', ('limiting', {'light': 70, 'co2': 40}), ('limiting', {'light': 25, 'co2': 80})),
    '2.45B': ('photosynthesisLab', ('limiting', {'light': 75, 'co2': 30}), ('limiting', {'light': 15, 'co2': 85})),
    '2.46': ('sliderLab', ('breathing', {'rate': 12, 'depth': 500}), ('breathing', {'rate': 24, 'depth': 800})),
    '2.48': ('sliderLab', ('sa-vol', {'size': 1}), ('breathing', {'rate': 16, 'depth': 600})),
    '2.49': ('sliderLab', ('breathing', {'rate': 14, 'depth': 450}), ('breathing', {'rate': 20, 'depth': 380})),
    '2.50': ('sliderLab', ('breathing', {'rate': 10, 'depth': 400}), ('breathing', {'rate': 22, 'depth': 700})),
    '2.51': ('sliderLab', ('sa-vol', {'size': 2}), ('sa-vol', {'size': 6})),
    '2.53': ('sliderLab', ('transpiration', {'temp': 20, 'wind': 1}), ('transpiration', {'temp': 28, 'wind': 3})),
    '2.55B': ('sliderLab', ('transpiration', {'temp': 18, 'wind': 0}), ('transpiration', {'temp': 32, 'wind': 4})),
    '2.59': ('sliderLab', ('vessels', {'lumen': 80}), ('vessels', {'lumen': 30})),
    '2.5B': ('sliderLab', ('cloning', {'offspring': 4}), ('dna', {'mutations': 0})),
    '2.62': ('sliderLab', ('immunity', {'exposure': 1, 'vaccinated': False}), ('immunity', {'exposure': 2, 'vaccinated': True})),
    '2.65': ('sliderLab', ('heart', {'rate': 70, 'stroke': 70}), ('heart', {'rate': 150, 'stroke': 110})),
    '2.67': ('sliderLab', ('heart', {'rate': 75, 'stroke': 70}), ('heart', {'rate': 110, 'stroke': 55})),
    '2.68': ('sliderLab', ('vessels', {'lumen': 90}), ('vessels', {'lumen': 20})),
    '2.6B': ('sliderLab', ('cloning', {'offspring': 2}), ('dna', {'mutations': 1})),
    '2.7': ('sliderLab', ('energy-needs', {'mass': 60, 'activity': 'moderate'}), ('energy-needs', {'mass': 80, 'activity': 'high'})),
    '2.70': ('sliderLab', ('kidney', {'water': 80, 'salt': 40}), ('kidney', {'water': 20, 'salt': 90})),
    '2.72B': ('sliderLab', ('kidney', {'water': 60, 'salt': 50}), ('kidney', {'water': 30, 'salt': 80})),
    '2.75B': ('sliderLab', ('kidney', {'water': 70, 'salt': 30}), ('kidney', {'water': 25, 'salt': 85})),
    '2.80': ('sliderLab', ('homeostasis', {'temp': 39}), ('homeostasis', {'temp': 35})),
    '2.83': ('sliderLab', ('auxin', {'auxin': 60}), ('auxin', {'auxin': 100})),
    '2.86': ('sliderLab', ('reflex', {'stimulus': 30}), ('reflex', {'stimulus': 90})),
    '2.9': ('sliderLab', ('energy-needs', {'mass': 50, 'activity': 'low'}), ('energy-needs', {'mass': 70, 'activity': 'high'})),
    '2.91': ('sliderLab', ('focus', {'distance': 25}), ('focus', {'distance': 100})),
    '2.93': ('sliderLab', ('homeostasis', {'temp': 38}), ('homeostasis', {'temp': 35})),
    '2.94': ('sliderLab', ('blood-glucose', {'glucose': 7.5}), ('blood-glucose', {'glucose': 3.6})),
    '3.1': ('sliderLab', ('cloning', {'offspring': 6}), ('pollination', {'visits': 4})),
    '3.11': ('sliderLab', ('sa-vol', {'size': 2}), ('vessels', {'lumen': 60})),
    '3.13': ('sliderLab', ('menstrual', {'day': 14}), ('blood-glucose', {'glucose': 5.0})),
    '3.14': ('sliderLab', ('dna', {'mutations': 0}), ('dna', {'mutations': 3})),
    '3.16B': ('sliderLab', ('dna', {'mutations': 1}), ('dna', {'mutations': 4})),
    '3.19': ('geneticsLab', ('punnett', {'parent1': 'Bb', 'parent2': 'Bb'}), ('punnett', {'parent1': 'Bb', 'parent2': 'bb'})),
    '3.23': ('geneticsLab', ('punnett', {'parent1': 'Bb', 'parent2': 'Bb'}), ('punnett', {'parent1': 'BB', 'parent2': 'bb'})),
    '3.26': ('geneticsLab', ('sex', {'sample': 40}), ('sex', {'sample': 200})),
    '3.28': ('sliderLab', ('dna', {'mutations': 0}), ('cloning', {'offspring': 4})),
    '3.3': ('sliderLab', ('pollination', {'visits': 2}), ('pollination', {'visits': 8})),
    '3.33': ('geneticsLab', ('selection', {'pressure': 20}), ('selection', {'pressure': 80})),
    '3.35B': ('sliderLab', ('dna', {'mutations': 2}), ('dna', {'mutations': 7})),
    '3.38': ('geneticsLab', ('selection', {'pressure': 30}), ('selection', {'pressure': 90})),
    '3.5': ('sliderLab', ('yield', {'fertiliser': 40, 'light': 50}), ('energy-needs', {'mass': 20, 'activity': 'low'})),
    '3.7': ('sliderLab', ('cloning', {'offspring': 3}), ('cloning', {'offspring': 10})),
    '3.8': ('sliderLab', ('pollination', {'visits': 3}), ('menstrual', {'day': 14})),
    '3.9': ('sliderLab', ('menstrual', {'day': 4}), ('menstrual', {'day': 21})),
    '4.1': ('sliderLab', ('quadrat', {'mean': 6, 'samples': 10}), ('quadrat', {'mean': 11, 'samples': 20})),
    '4.10': ('sliderLab', ('greenhouse', {'co2': 420}), ('greenhouse', {'co2': 550})),
    '4.11B': ('sliderLab', ('yield', {'fertiliser': 30, 'light': 60}), ('yield', {'fertiliser': 80, 'light': 60})),
    '4.12': ('sliderLab', ('pollution', {'pollutant': 20}), ('pollution', {'pollutant': 80})),
    '4.13': ('sliderLab', ('greenhouse', {'co2': 410}), ('greenhouse', {'co2': 600})),
    '4.16': ('sliderLab', ('pollution', {'pollutant': 25}), ('pollution', {'pollutant': 70})),
    '4.17': ('sliderLab', ('pollution', {'pollutant': 40}), ('pollution', {'pollutant': 90})),
    '4.18B': ('sliderLab', ('greenhouse', {'co2': 430}), ('pollution', {'pollutant': 60})),
    '4.3B': ('sliderLab', ('quadrat', {'mean': 4, 'samples': 12}), ('quadrat', {'mean': 9, 'samples': 15})),
    '4.5': ('sliderLab', ('quadrat', {'mean': 5, 'samples': 8}), ('pollution', {'pollutant': 30})),
    '4.6': ('sliderLab', ('energy-transfer', {'level': 1}), ('energy-transfer', {'level': 3})),
    '5.1': ('sliderLab', ('yield', {'fertiliser': 40, 'light': 60}), ('yield', {'fertiliser': 40, 'light': 90})),
    '5.10': ('geneticsLab', ('selection', {'pressure': 25}), ('selection', {'pressure': 85})),
    '5.12': ('sliderLab', ('dna', {'mutations': 1}), ('dna', {'mutations': 0})),
    '5.15': ('sliderLab', ('dna', {'mutations': 2}), ('dna', {'mutations': 5})),
    '5.17B': ('sliderLab', ('cloning', {'offspring': 5}), ('cloning', {'offspring': 20})),
    '5.19B': ('sliderLab', ('cloning', {'offspring': 2}), ('dna', {'mutations': 1})),
    '5.3': ('sliderLab', ('yield', {'fertiliser': 20, 'light': 70}), ('yield', {'fertiliser': 70, 'light': 70})),
    '5.4': ('sliderLab', ('pest', {'pests': 40, 'control': 20}), ('pest', {'pests': 40, 'control': 80})),
    '5.5': ('sliderLab', ('population', {'birth': 6, 'death': 2}), ('population', {'birth': 2, 'death': 6})),
    '5.7': ('sliderLab', ('population', {'birth': 5, 'death': 1}), ('population', {'birth': 1, 'death': 5})),
    '5.8': ('sliderLab', ('yield', {'fertiliser': 50, 'light': 50}), ('population', {'birth': 7, 'death': 2})),
    '5.9B': ('sliderLab', ('population', {'birth': 7, 'death': 3}), ('population', {'birth': 3, 'death': 7})),
}

SUBJECT_PLANS = {
    "physics": PHYSICS_PLANS,
    "biology": BIOLOGY_PLANS,
}

FALLBACK_PLANS = {
    "physics": ("sliderLab", ("unit-convert", {"sub": "speed", "value": 10}), ("sliderLab", ("gpe", {"m": 2, "h": 5}))),
    "biology": ("sliderLab", ("quadrat", {"mean": 5, "samples": 10}), ("sliderLab", ("sa-vol", {"size": 2}))),
}


def widget_plan_for(subject: str, section: dict) -> tuple:
    plans = SUBJECT_PLANS.get(subject, {})
    code = section.get("sectionCode") or ""
    plan = plans.get(code)
    if plan and len(plan) == 3:
        return plan
    return FALLBACK_PLANS[subject]


def build_widget_step(subject: str, section: dict, which: str) -> dict:
    """Return one rendered manipulate-step widget specification (manip1 or manip2)."""
    kind, first, second = widget_plan_for(subject, section)
    preset, config = first if which == "manip1" else second
    task = TASKS.get((kind, preset)) or f"Change each input in the {preset} model and watch the readout update."
    return {
        "widget": kind,
        "preset": preset,
        "widgetConfig": dict(config),
        "task": task,
        "pool": which,
    }


def build_lesson_widgets(subject: str, section: dict) -> dict:
    return {
        "manip1": build_widget_step(subject, section, "manip1"),
        "manip2": build_widget_step(subject, section, "manip2"),
    }




