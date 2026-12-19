"""Parse the Edexcel master-guide markdown + PDF outlines for the lesson builder.

This module is intentionally dependency-light: it needs the Markdown package
available in the biology master virtualenv (Markdown 3.11) and the `mutool`
binary for the PDF outline. It never edits the guides.
"""
from __future__ import annotations

import html
import json
import os
import re
import subprocess
import urllib.parse
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

try:
    import markdown as _markdown
except ImportError as exc:  # pragma: no cover - clear setup message
    raise SystemExit(
        "Markdown is not installed in this Python. Run the builder with:\n"
        "  edexcel_bio_4bi1_master/.venv/bin/python tools/build_lessons.py"
    ) from exc


def md_html(text: str) -> str:
    return _markdown.markdown(text or "", extensions=["tables", "sane_lists"])


def inline_md(text: str) -> str:
    out = md_html(text or "").strip()
    if out.startswith("<p>") and out.endswith("</p>") and out.count("<p>") == 1:
        out = out[3:-4]
    return out


def strip_tags(value: str) -> str:
    return re.sub(r"<[^>]+>", "", value or "")


def strip_md(text: str) -> str:
    value = str(text or "")
    value = re.sub(r"\[\[FIG:[^\]]*\]\]", "", value, flags=re.S)
    value = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", value)
    value = re.sub(r"<[^>]+>", " ", value)
    value = html.unescape(value)
    value = value.replace("**", "").replace("__", "").replace("`", "")
    value = re.sub(r"(?<!\w)[*_](?=\S)|(?<=\S)[*_](?!\w)", "", value)
    value = re.sub(r"\s+", " ", value)
    return value.strip()


def clean_ws(text: str) -> str:
    return re.sub(r"\s+", " ", str(text or "")).strip()


def norm_spec(subject: str, code: str) -> str:
    code = str(code or "").strip()
    if subject == "physics":
        return re.sub(r"P$", "", code)
    return code


def spec_sort_key(code: str):
    nums = [int(part) for part in re.findall(r"\d+", str(code or ""))]
    return tuple(nums) if nums else (9999,)


# ---------------------------------------------------------------------------
# PDF outline
# ---------------------------------------------------------------------------
def parse_outline(subject: str, pdf_path: Path, allowed_chapters: set[int]) -> dict:
    """Return {chapters: {n: {page,title}}, sections: {first_code: page}} from the PDF outline."""
    result = {"chapters": {}, "sections": {}}
    if not pdf_path.is_file():
        return result
    try:
        out = subprocess.run(
            ["mutool", "show", str(pdf_path), "outline"],
            capture_output=True, text=True, check=False, timeout=40,
        ).stdout
    except (OSError, subprocess.TimeoutExpired):
        return result
    current_chapter = None
    for line in out.splitlines():
        m = re.match(r'^([-|]+)(\t+)"([^"]+)"\t#page=(\d+)', line)
        if not m:
            continue
        depth = len(m.group(2))
        label = clean_ws(m.group(3))
        page = int(m.group(4))
        if depth == 1:
            current_chapter = None
            cm = re.match(r"^(\d+)\s*[·—–-]\s*(.+)$", label)
            if not cm:
                cm = re.match(r"^Section\s+(\d+)\s*[—–-]\s*(.+)$", label)
            if cm:
                num = int(cm.group(1))
                title = clean_ws(cm.group(2))
                if num in allowed_chapters:
                    current_chapter = num
                    result["chapters"][num] = {"page": page, "title": title}
            continue
        if depth == 2 and current_chapter in allowed_chapters:
            sm = re.match(r"^(\d+\.\d+[A-Z]?)\b", label)
            if not sm:
                continue
            code = sm.group(1)
            if code.split(".")[0] != str(current_chapter):
                continue
            if code not in result["sections"]:
                result["sections"][code] = page
    return result


# ---------------------------------------------------------------------------
# Small markdown parsers
# ---------------------------------------------------------------------------
def split_table_row(line: str) -> list[str]:
    value = line.strip()
    if value.startswith("|"):
        value = value[1:]
    if value.endswith("|"):
        value = value[:-1]
    cells = []
    buf = ""
    i = 0
    while i < len(value):
        ch = value[i]
        if ch == "\\" and i + 1 < len(value) and value[i + 1] == "|":
            buf += "|"
            i += 2
            continue
        if ch == "|":
            cells.append(buf.strip())
            buf = ""
        else:
            buf += ch
        i += 1
    cells.append(buf.strip())
    return cells


def is_separator_row(cells: list[str]) -> bool:
    return bool(cells) and all(re.match(r"^:?-{2,}:?$", c.replace(" ", "")) for c in cells if c != "")


def parse_tables(raw_text: str) -> list[dict]:
    """Extract GFM pipe tables as plain cell text. Skips separator rows."""
    lines = (raw_text or "").splitlines()
    tables = []
    i = 0
    while i < len(lines):
        if not lines[i].strip().startswith("|"):
            i += 1
            continue
        block = []
        while i < len(lines) and lines[i].strip().startswith("|"):
            block.append(lines[i])
            i += 1
        parsed = [split_table_row(line) for line in block]
        parsed = [row for row in parsed if any(cell.strip() for cell in row)]
        if len(parsed) < 2:
            continue
        # Find the separator row; header is the row immediately before it (or first row).
        sep_idx = next((idx for idx, row in enumerate(parsed) if is_separator_row(row)), None)
        if sep_idx is None:
            headers = parsed[0]
            data_rows = parsed[1:]
        else:
            headers = parsed[sep_idx - 1] if sep_idx > 0 else parsed[0]
            data_rows = parsed[sep_idx + 1:]
        clean_headers = [strip_md(cell) for cell in headers]
        rows = []
        for row in data_rows:
            cells = [strip_md(cell) for cell in row]
            if not any(cells):
                continue
            if len(cells) < len(clean_headers):
                cells += [""] * (len(clean_headers) - len(cells))
            if len(clean_headers) and any(cells):
                rows.append(cells[:max(2, len(clean_headers))])
        if clean_headers and rows:
            tables.append({"headers": clean_headers, "rows": rows})
    return tables


def parse_vocab_table(inner: str) -> list[dict]:
    tables = parse_tables(inner)
    if not tables:
        return []
    table = tables[0]
    rows = []
    seen = set()
    for cells in table["rows"]:
        if len(cells) < 2:
            continue
        word = clean_ws(cells[0])
        meaning = clean_ws(cells[1])
        example = clean_ws(cells[2]) if len(cells) > 2 else ""
        if not word or not meaning:
            continue
        key = word.lower()
        if key in seen:
            continue
        seen.add(key)
        rows.append({"word": word, "meaning": meaning, "example": example})
    return rows


def parse_trap_bullets(inner: str) -> list[dict]:
    traps = []
    for m in re.finditer(r"(?m)^\s*-\s+(.+)$", inner or ""):
        raw = m.group(1).strip()
        bm = re.match(r"^\*\*(.+?)\*\*\s*(.*)$", raw)
        if bm:
            claim = strip_md(bm.group(1))
            correction = strip_md(bm.group(2))
        else:
            plain = strip_md(raw)
            sm = re.match(r'^[“"](.+?)[”"]\s*[—–-]\s*(.+)$', plain)
            if sm:
                claim, correction = clean_ws(sm.group(1)), clean_ws(sm.group(2))
            else:
                parts = re.split(r"\s+[—–-]\s+", plain, maxsplit=1)
                claim = parts[0]
                correction = parts[1] if len(parts) > 1 else plain
        claim = clean_ws(claim).strip('“”"')
        correction = clean_ws(correction)
        if claim and correction:
            traps.append({"claim": claim, "correction": correction})
    return traps


def bullet_lines(inner: str) -> list[str]:
    out = []
    for m in re.finditer(r"(?m)^\s*(?:[-*+]|\d+[.)])\s+(.+)$", inner or ""):
        line = strip_md(m.group(1))
        if line:
            out.append(line)
    return out


def parse_worked_examples(raw_text: str) -> list[dict]:
    """Pull **Worked example:** blocks (prompt + working)."""
    out = []
    pattern = re.compile(
        r"\*\*Worked examples?(?::|\*\*|\.)\*{0,2}\s*(.+?)(?=\n\s*\n?\*\*(?!Worked example)[^*\n]{2,60}(?::\*\*|\.\*\*)|\n###|\n---|\n\[\[FIG|\n<div|\Z)",
        re.S,
    )
    for m in pattern.finditer(raw_text or ""):
        block = m.group(1).strip()
        if not block:
            continue
        # Prompt is the first paragraph/line before any list.
        prompt_lines = []
        rest_lines = []
        in_list = False
        for line in block.splitlines():
            stripped = line.strip()
            if not in_list and re.match(r"^(?:[-*+]|\d+[.)])\s+", stripped):
                in_list = True
            if in_list:
                rest_lines.append(stripped)
            else:
                prompt_lines.append(stripped)
        prompt = strip_md(" ".join(prompt_lines))
        steps = [strip_md(re.sub(r"^\s*(?:[-*+]|\d+[.)])\s+", "", ln)) for ln in rest_lines if ln.strip()]
        steps = [s for s in steps if s]
        if not steps:
            body = strip_md(block)
            steps = [s.strip() for s in re.split(r"(?<=[.!?])\s+", body) if len(s.strip()) > 12][:4]
        if not prompt:
            prompt = strip_md(block)[:240]
        model = " ".join(steps) if steps else strip_md(block)
        out.append({"prompt": prompt, "steps": steps, "model": model, "raw": block})
    return out


def parse_keywords(inner: str) -> list[str]:
    kws = []
    seen = set()
    for raw in bullet_lines(inner):
        # Prefer bold tokens inside a bullet; fall back to the whole line.
        tokens = re.findall(r"\*\*(.+?)\*\*", raw)
        candidates = tokens if tokens else [raw]
        # strip_md has already removed ** in bullet_lines; re-read original line for bold pieces.
    for m in re.finditer(r"(?m)^\s*-\s+(.+)$", inner or ""):
        line = m.group(1).strip()
        tokens = re.findall(r"\*\*(.+?)\*\*", line)
        candidates = [strip_md(t) for t in tokens] if tokens else [strip_md(line)]
        for token in candidates:
            token = clean_ws(token).strip(" ,;.")
            if not token or len(token) < 2:
                continue
            key = token.lower()
            if key in seen:
                continue
            seen.add(key)
            kws.append(token)
    return kws


def answer_points(raw: str) -> list[str]:
    """Turn a full-mark answer into readable marking points (lines, list items, or sentences)."""
    raw = (raw or "").strip()
    if not raw:
        return []
    if re.search(r"(?m)^\s*(?:[-*+]|\d+[.)])\s+", raw):
        points = bullet_lines(raw)
        if points:
            return points
    lines = []
    for line in raw.splitlines():
        cleaned = strip_md(re.sub(r"^\s*(?:[-*+]|\d+[.)])\s+", "", line))
        if cleaned:
            lines.append(cleaned)
    if len(lines) > 1:
        return lines
    plain = strip_md(raw)
    sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+", plain) if len(s.strip()) > 12]
    return sentences or ([plain] if plain else [])


def parse_hard_callout(inner: str) -> dict:
    title_m = re.search(r'<p class="callout-title">(.*?)</p>', inner or "", re.S)
    title = clean_ws(strip_tags(html.unescape(title_m.group(1)))) if title_m else "Hard question walkthrough"
    title = re.sub(r"^Hard Question Walkthrough\s*[—–-]\s*", "", title).strip()
    content = re.sub(r'<p class="callout-title">.*?</p>', "", inner or "", flags=re.S)

    q_m = re.search(r"\*\*Question[^*\n]*:\*\*\s*(.*?)(?=\n\s*\*\*(?:How to think|Full-mark answer|Trap answers)|\Z)", content, re.S)
    question_raw = (q_m.group(1).strip() if q_m else "")
    # Some guide questions have their marks on a following line or in the title; keep prompt clean.
    marks_m = re.search(r"\((\d+)\s*marks?\)", question_raw) or re.search(r"\((\d+)\s*marks?\)", title)
    marks = int(marks_m.group(1)) if marks_m else 3

    how_m = re.search(r"\*\*How to think:\*\*\s*(.*?)(?=\n\s*\*\*(?:Full-mark answer|Trap answers)|\Z)", content, re.S)
    how_to_think = bullet_lines(how_m.group(1)) if how_m else []

    ans_m = re.search(r"\*\*Full-mark answer:\*\*\s*(.*?)(?=\n\s*\*\*Trap answers[^*\n]*:\*\*|\Z)", content, re.S)
    answer_raw = ans_m.group(1).strip() if ans_m else ""
    answer_steps = answer_points(answer_raw)
    answer_plain = " ".join(answer_steps) if answer_steps else strip_md(answer_raw)

    trap_m = re.search(r"\*\*Trap answers[^*\n]*:\*\*\s*(.*)$", content, re.S)
    traps = []
    if trap_m:
        trap_raw = trap_m.group(1)
        for m in re.finditer(r"(?m)^\s*-\s+(.+)$", trap_raw):
            line = strip_md(m.group(1))
            if line:
                traps.append(line)
        if not traps:
            for line in trap_raw.splitlines():
                line = strip_md(line)
                if line and not re.match(r"^[-*+]\s*$", line):
                    traps.append(line)
    return {
        "title": title,
        "question": strip_md(question_raw),
        "questionHtml": inline_md(question_raw),
        "marks": marks,
        "howToThink": how_to_think,
        "answers": answer_steps,
        "answerHtml": md_html(answer_raw),
        "answerPlain": answer_plain,
        "traps": traps,
    }


def parse_callout(kind: str, inner: str) -> dict:
    title_m = re.search(r'<p class="callout-title">(.*?)</p>', inner or "", re.S)
    title = clean_ws(strip_tags(html.unescape(title_m.group(1)))) if title_m else ""
    body = re.sub(r'<p class="callout-title">.*?</p>', "", inner or "", flags=re.S).strip()
    if kind == "hard":
        return {"kind": kind, "title": title, "hard": parse_hard_callout(inner)}
    if kind == "vocab":
        return {"kind": kind, "title": title, "vocab": parse_vocab_table(body)}
    if kind == "trap":
        return {"kind": kind, "title": title or "Why students lose marks here", "traps": parse_trap_bullets(body)}
    tables = parse_tables(body)
    return {"kind": kind, "title": title or "Key idea", "html": md_html(body), "plain": strip_tags(md_html(body)), "tables": tables}


CALLOUT_RE = re.compile(r'<div class="callout ([a-z]+)"[^>]*>(.*?)</div>', re.S)
FIG_RE = re.compile(r"\[\[FIG:([^|\]]+)\|(.*?)\]\]", re.S)


def figure_html(fig: dict, subject_guide_pdf: str) -> str:
    cap = fig.get("captionHtml") or html.escape(fig.get("captionPlain") or "")
    foot_bits = []
    if fig.get("related"):
        src = fig.get("relatedFrom") or {}
        foot_bits.append(
            f'<span class="figure-related-tag">Related guide figure · §{html.escape(str(src.get("code", "")))} p. {int(src.get("page", 0) or 0)}</span>'
        )
    foot_bits.append(
        f'Master guide §{html.escape(str(fig.get("sectionCode", "")))} · p. {int(fig.get("guidePage", 0) or 0)}'
    )
    if subject_guide_pdf and fig.get("guidePage"):
        foot_bits.append(
            f'<a href="{html.escape(subject_guide_pdf)}#page={int(fig["guidePage"])}" target="_blank" rel="noopener">Open guide page</a>'
        )
    cls = "lesson-figure related" if fig.get("related") else "lesson-figure"
    return (
        f'<figure class="{cls}" data-figure-file="{html.escape(fig.get("file", ""))}" '
        f'data-guide-page="{int(fig.get("guidePage", 0) or 0)}">'
        f'<img src="{html.escape(fig.get("src", ""))}" alt="{html.escape(fig.get("alt", ""))}" decoding="async">'
        f'<figcaption>{cap}</figcaption>'
        f'<p class="figure-foot">{" · ".join(foot_bits)}</p>'
        f'</figure>'
    )


def make_figure(marker_path: str, caption_md: str, subject: str, master_dir: str, section_code: str, guide_page: int, guide_pdf: str) -> dict | None:
    rel = marker_path.strip()
    rel = rel.replace("\\", "/")
    file_path = ROOT / master_dir / rel
    if not file_path.is_file():
        return None
    src = "/" + urllib.parse.quote(f"{master_dir}/{rel}")
    caption_plain = strip_md(caption_md)
    # Alt: drop the trailing source sentence and the leading figure label.
    alt = re.split(r"\s*\*?Source\s*:", caption_plain)[0]
    alt = re.sub(r"^Figure\s+[\dA-Za-z.\-–—]+\s*[—–-]\s*", "", alt).strip(" .*")
    if not alt:
        alt = f"Master guide figure for {section_code}"
    return {
        "file": rel,
        "src": src,
        "captionHtml": inline_md(caption_md),
        "captionPlain": caption_plain,
        "alt": alt[:220],
        "related": False,
        "sectionCode": section_code,
        "guidePage": guide_page,
        "guidePdf": guide_pdf,
    }


def render_markdown_with_figures(text: str, figures: list[dict], guide_pdf: str, after_figure_insert: str = "") -> str:
    """Render markdown chunks around figure markers, emitting real <figure> blocks."""
    parts = []
    pos = 0
    index = 0
    for m in FIG_RE.finditer(text or ""):
        chunk = text[pos:m.start()]
        if chunk.strip():
            parts.append(md_html(chunk))
        if index < len(figures):
            parts.append(figure_html(figures[index], guide_pdf))
        index += 1
        pos = m.end()
    tail = (text or "")[pos:]
    if tail.strip():
        parts.append(md_html(tail))
    if after_figure_insert:
        parts.append(after_figure_insert)
    return "".join(parts)


def callout_html(callout: dict) -> str:
    kind = callout.get("kind", "key")
    title = html.escape(callout.get("title") or "Key idea")
    if kind == "key" or kind in ("tip", "other"):
        inner = callout.get("html") or ""
        return f'<div class="lesson-callout callout-{html.escape(kind)}"><p class="callout-title">{title}</p>{inner}</div>'
    return ""


def parse_spec_items(pre_text: str) -> list[dict]:
    items = []
    pat = re.compile(r"\*\*Spec\s+(\d+\.\d+[A-Z]?)\*\*\s*[—–-]\s*(.+?)(?=\n\s*\*\*Spec|\n###|\Z)", re.S)
    for m in pat.finditer(pre_text or ""):
        text = clean_ws(strip_md(m.group(2)))
        if text:
            items.append({"code": m.group(1), "text": text})
    return items


def expand_range_specs(range_token: str) -> list[str]:
    codes = re.findall(r"\d+\.\d+[A-Z]?", range_token or "")
    if not codes:
        return []
    if len(codes) == 1:
        return [codes[0]]
    start, end = codes[0], codes[-1]
    try:
        ch_s, n_s = start.split(".", 1)
        ch_e, n_e_raw = end.split(".", 1)
        suffix = re.sub(r"[\d]+", "", n_e_raw)
        n_e = int(re.sub(r"\D", "", n_e_raw))
        n_s_i = int(re.sub(r"\D", "", n_s))
        if ch_s != ch_e or n_e < n_s_i or n_e - n_s_i > 12:
            return codes
        return [f"{ch_s}.{n}" + (suffix if n == n_e and suffix else "") for n in range(n_s_i, n_e + 1)]
    except (ValueError, IndexError):
        return codes


def parse_section(subject: str, master_dir: str, path: Path, text: str, match: re.Match, outline: dict, guide_pdf: str) -> dict:
    heading = match.group(1).strip()
    clean_heading = re.sub(r"\s*\{[^}]*\}\s*$", "", heading).strip()
    hm = re.match(r"^(\d+\.\d+[A-Z]?(?:\s*[–—-]\s*\d+\.\d+[A-Z]?)*)\s+(.+)$", clean_heading)
    if hm:
        range_token, title = hm.group(1), hm.group(2).strip()
    else:
        cm = re.match(r"^(\d+\.\d+[A-Z]?)\s*(.*)$", clean_heading)
        range_token = cm.group(1) if cm else ""
        title = (cm.group(2) if cm else clean_heading).strip()
    first_code = re.match(r"\d+\.\d+[A-Z]?", range_token).group(0) if range_token else ""
    heading_codes = re.findall(r"\d+\.\d+[A-Z]?", range_token)
    chapter = int(first_code.split(".")[0]) if first_code else 0
    tag_m = re.search(r"\{([^}]*)\}", heading)
    paper_tag = tag_m.group(1).strip() if tag_m else ""

    after_heading = text[match.end():]
    h3s = list(re.finditer(r"(?m)^### (.+)$", after_heading))
    pre_end = h3s[0].start() if h3s else len(after_heading)
    pre_text = after_heading[:pre_end]
    spec_items = parse_spec_items(pre_text)
    spec_codes = [item["code"] for item in spec_items]
    if not spec_codes:
        spec_codes = expand_range_specs(range_token)
    # Keep only spec codes present in the section (some ranges include shared codes).
    spec_codes = [c for c in spec_codes if c]
    spec = []
    for code in spec_codes:
        key = norm_spec(subject, code)
        if key not in spec:
            spec.append(key)

    guide_page = outline["sections"].get(first_code, 0)
    chapter_info = outline["chapters"].get(chapter, {})
    chapter_page = int(chapter_info.get("page", 0) or 0)

    hard_blocks: list[dict] = []
    traps: list[dict] = []
    vocab: list[dict] = []
    keywords: list[str] = []
    figures: list[dict] = []
    tables: list[dict] = []
    worked: list[dict] = []
    snippets: list[dict] = []

    sections_payload = []
    for idx, h in enumerate(h3s):
        start = h.start()
        end = h3s[idx + 1].start() if idx + 1 < len(h3s) else len(after_heading)
        block_text = after_heading[h.end():end]
        block_title = h.group(1).strip()
        kind_guess = "extra"
        if re.match(r"^2\s*·", block_title):
            kind_guess = "concept"
        elif re.match(r"^3\s*·", block_title):
            kind_guess = "deepdive"
        elif re.match(r"^4\s*·", block_title):
            kind_guess = "keywords"
        elif re.match(r"^5\s*·", block_title):
            kind_guess = "warnings"
        elif re.match(r"^6\s*·", block_title):
            kind_guess = "walkthrough"

        # Collect callouts.
        callouts = []
        for cm in CALLOUT_RE.finditer(block_text):
            callouts.append(parse_callout(cm.group(1), cm.group(2)))
        text_wo_callouts = CALLOUT_RE.sub("", block_text)

        # Figures in order in the block.
        block_figs = []
        for fm in FIG_RE.finditer(block_text):
            fig = make_figure(fm.group(1), fm.group(2), subject, master_dir, first_code, guide_page, guide_pdf)
            if fig:
                block_figs.append(fig)
                figures.append(fig)
        # Remove figure markers for markdown rendering (render separately with figures).
        # Tables in block including key callouts; exclude vocab table.
        for kind_c in callouts:
            if kind_c["kind"] == "hard":
                hard_blocks.append(kind_c["hard"])
            elif kind_c["kind"] == "vocab":
                vocab.extend(kind_c.get("vocab") or [])
            elif kind_c["kind"] == "trap":
                traps.extend(kind_c.get("traps") or [])
            else:
                for tbl in kind_c.get("tables") or []:
                    tables.append(tbl)
        for tbl in parse_tables(text_wo_callouts):
            tables.append(tbl)
        worked.extend(parse_worked_examples(text_wo_callouts))

        if kind_guess == "keywords":
            keywords = parse_keywords(block_text)
            # render keyword callout markup from bullet list HTML
            inner_html = md_html(text_wo_callouts)
            html_out = (
                f'<div class="lesson-callout callout-keywords"><p class="callout-title">Mandatory mark-scheme keywords</p>'
                f'{inner_html}</div>'
            )
            snippets.append({"kind": "keywords", "title": "Keywords", "html": html_out, "plain": strip_tags(inner_html)})
        elif kind_guess == "warnings":
            trap_title = next((c.get("title") for c in callouts if c["kind"] == "trap" and c.get("title")), "Why students lose marks here")
            items = "".join(
                f'<li><span class="trap-claim">{html.escape(t["claim"])}</span> '
                f'<span class="trap-fix">{html.escape(t["correction"])}</span></li>'
                for t in traps
            )
            html_out = (
                f'<div class="lesson-callout callout-trap"><p class="callout-title">{html.escape(trap_title)}</p>'
                f'<ul class="trap-list">{items}</ul></div>'
            )
            snippets.append({"kind": "warnings", "title": "Examiner warnings", "html": html_out, "plain": " ".join(f'{t["claim"]} {t["correction"]}' for t in traps)})
        elif kind_guess == "walkthrough":
            # Displayed in the dedicated walkthrough step, not duplicated in the lecture.
            continue
        elif kind_guess == "extra":
            # Keep the extra synthesis block in the lecture.
            extra_html = render_markdown_with_figures(text_wo_callouts, [], guide_pdf)
            title_clean = re.sub(r"^\d+\s*·\s*", "", block_title).strip()
            snippets.append({"kind": "extra", "title": title_clean[:80], "html": extra_html, "plain": strip_tags(extra_html)})
        else:
            title_map = {"concept": "First-principles concept", "deepdive": "Sub-category deep dive"}
            key_callouts_html = "".join(
                f'<div class="lesson-callout callout-{html.escape(c["kind"])}"><p class="callout-title">{html.escape(c.get("title") or "Key idea")}</p>{c.get("html", "")}</div>'
                for c in callouts if c["kind"] not in ("hard", "vocab", "trap")
            )
            md_html_out = render_markdown_with_figures(text_wo_callouts, block_figs, guide_pdf, after_figure_insert=key_callouts_html)
            plain = strip_tags(md_html_out) + " " + " ".join(strip_tags(c.get("html", "")) for c in callouts if c["kind"] not in ("hard", "vocab", "trap"))
            snippets.append({"kind": kind_guess, "title": title_map.get(kind_guess, block_title), "html": md_html_out, "plain": plain})

    if vocab:
        rows_html = "".join(
            f'<tr><td><strong>{html.escape(v["word"])}</strong></td><td>{html.escape(v["meaning"])}</td><td>{html.escape(v["example"])}</td></tr>'
            for v in vocab
        )
        vocab_html = (
            '<div class="lesson-callout callout-vocab"><p class="callout-title">Complex words decoded</p>'
            '<div class="lesson-table-wrap"><table class="vocab-table"><thead><tr><th>Word</th><th>Plain meaning</th><th>Example</th></tr></thead>'
            f'<tbody>{rows_html}</tbody></table></div></div>'
        )
        snippets.append({"kind": "vocab", "title": "Vocabulary", "html": vocab_html, "plain": " ".join(f'{v["word"]}: {v["meaning"]}' for v in vocab)})

    # Build the standout spec box.
    spec_list_html = ""
    if spec_items:
        lis = "".join(
            f'<li><span class="spec-code">{html.escape(it["code"])}</span> <span>{html.escape(it["text"])}</span></li>'
            for it in spec_items
        )
        spec_list_html = f'<ul class="spec-list">{lis}</ul>'
    else:
        spec_list_html = f'<ul class="spec-list"><li><span class="spec-code">{html.escape(", ".join(spec_codes) or first_code)}</span></li></ul>'
    pdf_link = (
        f'<a href="{html.escape(guide_pdf)}#page={guide_page}" target="_blank" rel="noopener">Open guide page {guide_page}</a>'
        if guide_pdf and guide_page else ""
    )
    spec_html = (
        '<div class="lesson-spec-box">'
        '<p class="spec-box-label">Edexcel specification</p>'
        f'{spec_list_html}'
        f'<p class="spec-box-foot">Master guide §{html.escape(first_code)} · p. {guide_page}{" · " + pdf_link if pdf_link else ""}</p>'
        '</div>'
    )

    lecture_html = spec_html + "".join(s["html"] for s in snippets)
    lecture_plain = strip_tags(lecture_html)
    primary_walkthrough = hard_blocks[0] if hard_blocks else None

    # Pick the most useful slice of the concept for teach-back rubrics.
    concept_plain = next((s["plain"] for s in snippets if s["kind"] == "concept"), "") or lecture_plain

    return {
        "subject": subject,
        "guideFile": path.name,
        "guidePath": f"{master_dir}/{path.name}",
        "guidePdf": guide_pdf,
        "masterDir": master_dir,
        "chapter": chapter,
        "chapterPage": chapter_page,
        "chapterTitle": chapter_info.get("title", ""),
        "heading": heading,
        "sectionCode": first_code,
        "rangeToken": range_token,
        "sectionTitle": title,
        "title": title,
        "paperTag": paper_tag,
        "guidePage": guide_page,
        "specCodes": spec_codes,
        "spec": spec,
        "specItems": spec_items,
        "lecture": {
            "html": lecture_html,
            "plain": clean_ws(lecture_plain)[:20000],
            "specHtml": spec_html,
            "snippets": snippets,
            "keywords": keywords,
            "vocab": vocab,
            "traps": traps,
            "tables": tables,
            "worked": worked,
            "walkthrough": primary_walkthrough,
            "hardBlocks": hard_blocks,
            "conceptPlain": clean_ws(concept_plain)[:4000],
        },
        "figures": figures,
    }


def load_subject_sections(subject: str, app_data: dict) -> dict:
    meta = app_data["subjects"][subject]
    master_dir = meta["masterDir"]
    guide_pdf = meta.get("guidePdf", "")
    guide_dir = ROOT / master_dir
    allowed = set(range(1, 9)) if subject == "physics" else set(range(1, 6))
    prefixes = tuple(f"{i:02d}_" for i in range(1, (9 if subject == "physics" else 6)))
    # Find the master guide PDF for the outline; use the app-data PDF URL's basename.
    pdf_name = os.path.basename(urllib.parse.unquote(guide_pdf or ""))
    pdf_path = guide_dir / pdf_name if pdf_name else guide_dir / "missing.pdf"
    outline = parse_outline(subject, pdf_path, allowed)
    sections = []
    order = 0
    for path in sorted(guide_dir.glob("*.md")):
        if not path.name.startswith(prefixes):
            continue
        text = path.read_text(encoding="utf-8", errors="ignore")
        for match in re.finditer(r"(?m)^##\s+([^\n]+)$", text):
            heading = match.group(1).strip()
            if not re.match(r"^\d+\.\d+[A-Z]?(?:[–—-]\d+\.\d+[A-Z]?)*\s+", heading):
                continue
            nxt = re.search(r"(?m)^##\s+\d+\.\d+", text[match.end():])
            end = match.end() + nxt.start() if nxt else len(text)
            full_section = text[match.start():end]
            local_match = re.match(r"^##\s+([^\n]+)", full_section)
            if not local_match:
                continue
            section = parse_section(subject, master_dir, path, full_section, local_match, outline, guide_pdf)
            section["order"] = order
            order += 1
            sections.append(section)
    apply_fallback_figures(sections, guide_pdf)
    return {"sections": sections, "outline": outline, "meta": meta}


def apply_fallback_figures(sections: list[dict], guide_pdf: str) -> None:
    """Give every section at least one genuine figure, labelled as related when borrowed."""
    by_file: dict[str, list[dict]] = {}
    for sec in sections:
        by_file.setdefault(sec["guideFile"], []).append(sec)
    for file_sections in by_file.values():
        file_sections.sort(key=lambda s: s["order"])
        indexed = {s["sectionCode"]: i for i, s in enumerate(file_sections)}
        for i, sec in enumerate(file_sections):
            if sec["figures"]:
                sec["primaryFigure"] = sec["figures"][0]
                continue
            candidates = []
            for j, other in enumerate(file_sections):
                if other is sec or not other["figures"]:
                    continue
                candidates.append((abs(j - i), j, other))
            if not candidates:
                # Fall back to any section in the same subject/chapter, then any section.
                same_chapter = [s for s in sections if s is not sec and s["chapter"] == sec["chapter"] and s["figures"]]
                pool = same_chapter or [s for s in sections if s is not sec and s["figures"]]
                if pool:
                    other = pool[0]
                    candidates = [(99, 99, other)]
            if not candidates:
                sec["primaryFigure"] = None
                continue
            _, _, source = min(candidates, key=lambda item: (item[0], item[1]))
            source_fig = dict(source["figures"][0])
            source_fig["related"] = True
            source_fig["relatedFrom"] = {
                "code": source["sectionCode"],
                "title": source["sectionTitle"],
                "page": source["guidePage"],
            }
            source_fig["sectionCode"] = sec["sectionCode"]
            source_fig["guidePage"] = sec["guidePage"]
            source_fig["guidePdf"] = guide_pdf
            sec["figures"] = [source_fig]
            sec["primaryFigure"] = source_fig
            fallback_html = figure_html(source_fig, guide_pdf)
            # Put the related figure at the end of the concept snippet if present, otherwise prepend.
            concept = next((s for s in sec["lecture"]["snippets"] if s["kind"] == "concept"), None)
            if concept:
                concept["html"] += fallback_html
                concept["plain"] = strip_tags(concept["html"])
            elif sec["lecture"]["snippets"]:
                sec["lecture"]["snippets"][0]["html"] += fallback_html
                sec["lecture"]["snippets"][0]["plain"] = strip_tags(sec["lecture"]["snippets"][0]["html"])
            sec["lecture"]["html"] = sec["lecture"]["specHtml"] + "".join(s["html"] for s in sec["lecture"]["snippets"])
            sec["lecture"]["plain"] = strip_tags(sec["lecture"]["html"])[:20000]
    for sec in sections:
        if "primaryFigure" not in sec:
            sec["primaryFigure"] = sec["figures"][0] if sec["figures"] else None
