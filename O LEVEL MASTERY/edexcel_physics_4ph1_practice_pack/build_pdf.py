#!/usr/bin/env python3
"""Build the 4PH1 Top-Score Practice Pack PDF.

Content lives in Markdown files with two custom blocks:

    @@Q id=D1 marks=4 paper=Both topic="Forces & motion" spec="1.4, 1.7" rank="Diagnostic"
    question markdown
    @@END

    @@A id=D1 marks=4
    mark-scheme markdown
    @@END

The builder renders question cards with answer space, a page-numbered TOC,
running headers, and a print-ready A4 PDF via WeasyPrint.
"""
from __future__ import annotations

import html
import json
import re
import sys
from pathlib import Path

import markdown
from weasyprint import HTML

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "Edexcel_IGCSE_Physics_4PH1_TopScore_Practice_Pack.pdf"

# (questions file, answers file, part label)
SECTIONS = [
    ("00_front.md", None, "Front matter"),
    ("01_diag_q.md", "01_diag_a.md", "Diagnostic"),
    ("02_rank1_q.md", "02_rank1_a.md", "Rank 1"),
    ("03_rank2_q.md", "03_rank2_a.md", "Rank 2"),
    ("04_rank3_q.md", "04_rank3_a.md", "Rank 3"),
    ("05_rank4_q.md", "05_rank4_a.md", "Rank 4"),
    ("06_rank5_q.md", "06_rank5_a.md", "Rank 5"),
    ("07_mock1p_q.md", "07_mock1p_a.md", "Mock 1P"),
    ("08_mock2p_q.md", "08_mock2p_a.md", "Mock 2P"),
    ("09_practical_q.md", "09_practical_a.md", "Practicals"),
    ("11_visual_q.md", "11_visual_a.md", "Visual skills"),
    ("12_gap_q.md", "12_gap_a.md", "Spec-gap clinic"),
    ("15_clinic_b_q.md", "15_clinic_b_a.md", "Clinic B"),
    ("13_worked.md", None, "Worked solutions"),
    ("14_reference.md", None, "Reference"),
    ("10_tracker.md", None, "Tracker"),
]

META_RE = re.compile(r'(\w+)=(?:"([^"]*)"|(\S+))')
Q_RE = re.compile(r"@@Q\s+([^\n]+)\n(.*?)\n@@END", re.S)
A_RE = re.compile(r"@@A\s+([^\n]+)\n(.*?)\n@@END", re.S)
FIG_RE = re.compile(r"\[\[FIG:([^|\]]+)\|([^\]]+)\]\]")

RANK_CLASS = {
    "diagnostic": "r-diag", "rank 1": "r1", "rank 2": "r2",
    "rank 3": "r3", "rank 4": "r4", "rank 5": "r5",
    "mock 1p": "r-mock", "mock 2p": "r-mock", "practical": "r-prac",
    "visual": "r-visual", "clinic": "r-clinic",
}


def meta_dict(s: str) -> dict:
    out = {}
    for m in META_RE.finditer(s):
        out[m.group(1).lower()] = m.group(2) if m.group(2) is not None else m.group(3)
    return out


def figure_html(m: re.Match) -> str:
    path = html.escape(m.group(1).strip(), quote=True)
    caption = m.group(2).strip()
    return (
        f'\n<figure class="qfig"><img src="{path}" alt="" />'
        f'<figcaption>{md_inline(caption)}</figcaption></figure>\n'
    )


def md_inline(s: str) -> str:
    s = html.escape(s, quote=False)
    s = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", s)
    s = re.sub(r"(?<!\*)\*([^*]+?)\*(?!\*)", r"<em>\1</em>", s)
    return s


def md(text: str) -> str:
    text = FIG_RE.sub(figure_html, text)
    return markdown.markdown(
        text.strip(),
        extensions=["tables", "sane_lists", "md_in_html"],
        output_format="html5",
    )


def slugify(text: str) -> str:
    text = re.sub(r"<[^>]+>", "", text)
    text = html.unescape(text).lower()
    text = re.sub(r"[^a-z0-9]+", "-", text)
    return text.strip("-") or "section"


def answer_height(marks: int) -> int:
    # mm of ruled answer space
    return max(16, min(80, int(marks) * 9.5))


def render_question(meta: dict, body: str) -> str:
    qid = meta.get("id", "?")
    marks = int(meta.get("marks", "1"))
    rank = meta.get("rank", "Rank 1")
    cls = RANK_CLASS.get(rank.lower(), "r1")
    topic = html.escape(meta.get("topic", ""))
    paper = html.escape(meta.get("paper", "Both"))
    spec = html.escape(meta.get("spec", ""))
    minutes = max(1, round(marks * 1.10))
    bits = [
        f'<span class="qrank {cls}">{html.escape(rank)}</span>',
        f'<span class="qtime">≈ {minutes} min</span>',
    ]
    if topic:
        bits.append(f'<span class="qmeta">{topic}</span>')
    bits.append(f'<span class="qmeta">{paper}</span>')
    if spec:
        bits.append(f'<span class="qspec">spec {spec}</span>')
    space = meta.get("space", "").lower()
    if space == "draw":
        spacer = '<div class="drawspace" style="height:58mm"></div>'
    elif space == "graph":
        spacer = '<div class="graphspace" style="height:12mm"></div>'
    else:
        spacer = f'<div class="answerlines" style="height:{answer_height(marks)}mm"></div>'
    return (
        f'<article class="qcard" id="q-{qid}">'
        f'<div class="qhead"><span class="qid">{qid}</span>'
        f'<span class="qmarks">{marks} mark{"s" if marks != 1 else ""}</span>'
        + "".join(bits) +
        f'</div><div class="qbody">{md(body)}</div>'
        f'{spacer}'
        f'</article>'
    )


def render_answer(meta: dict, body: str) -> str:
    qid = meta.get("id", "?")
    marks = int(meta.get("marks", "1"))
    return (
        f'<article class="mscard" id="ms-{qid}">'
        f'<div class="mshead"><span class="msid">{qid}</span>'
        f'<span class="mstitle">Mark scheme</span>'
        f'<span class="msmarks">{marks} mark{"s" if marks != 1 else ""}</span></div>'
        f'<div class="msbody">{md(body)}</div></article>'
    )


def add_heading_ids(text: str, toc: list[dict]) -> str:
    """Add stable ids to # / ## headings and collect them for the TOC."""
    lines = text.split("\n")
    used: dict[str, int] = {}
    out = []
    in_code = False
    for line in lines:
        if line.strip().startswith("```"):
            in_code = not in_code
        m = re.match(r"^(#{1,2})\s+(.+?)\s*$", line) if not in_code else None
        if not m:
            out.append(line)
            continue
        level = len(m.group(1))
        title = m.group(2)
        plain = re.sub(r"<[^>]+>", "", title)
        plain = re.sub(r"\{[^}]*\}", "", plain)
        plain = re.sub(r"[*_`]", "", plain).strip()
        base = slugify(plain)
        n = used.get(base, 0)
        used[base] = n + 1
        slug = base if n == 0 else f"{base}-{n + 1}"
        toc.append({"level": level, "title": plain, "id": slug})
        out.append(f'{"#" * level} <span id="{slug}"></span>{title}')
    return "\n".join(out)


def cover_html() -> str:
    return """
<section class="cover">
  <div class="cover-top">
    <div class="cover-board">PEARSON EDEXCEL INTERNATIONAL GCSE · PHYSICS</div>
    <div class="cover-rule"></div>
  </div>
  <div class="cover-main">
    <div class="cover-kicker">20-YEAR EVIDENCE EDITION</div>
    <h1 class="cover-title">TOP-SCORE<br>PRACTICE<br>PACK</h1>
    <div class="cover-code">4PH1</div>
    <div class="cover-sub">Ranked questions. Two full mocks. Every mark scheme written the way examiners write them.</div>
    <div class="cover-chips">
      <span>143 ORIGINAL QUESTIONS</span><span>5 RANKS</span><span>2 FULL MOCKS</span>
      <span>13 PRACTICALS</span><span>WORKED SOLUTIONS</span><span>SCORE TRACKER</span>
    </div>
  </div>
  <div class="cover-bars" aria-hidden="true">
    <div style="height:22mm"></div><div style="height:38mm"></div><div style="height:55mm"></div>
    <div style="height:72mm"></div><div style="height:92mm"></div>
  </div>
  <div class="cover-bottom">
    <div>Built from 337 papers, mark schemes and examiner reports (2005–2025), including 20 R papers.<br>
    Original exam-style questions — not reproduced Pearson questions.</div>
    <div class="cover-edition">2026<br>EDITION</div>
  </div>
</section>
"""


def build_toc(toc: list[dict]) -> str:
    rows = []
    for h in toc:
        cls = "toc-chapter" if h["level"] == 1 else "toc-topic"
        rows.append(f'<a class="{cls}" href="#{h["id"]}"><span>{html.escape(h["title"])}</span></a>')
    return (
        '<section class="toc-page">'
        '<div class="toc-head"><div class="toc-kicker">Edexcel IGCSE Physics 4PH1</div>'
        '<h1 class="toc-title">Contents</h1>'
        '<div class="toc-legend">Question sections are followed by their mark schemes. '
        'Page numbers update automatically.</div></div>'
        '<nav class="toc">' + "".join(rows) + "</nav></section>"
    )


def spec_points() -> dict:
    path = ROOT / "research" / "spec_points_4ph1.json"
    if not path.exists():
        return {}
    return json.loads(path.read_text())


EMBEDDED_POINTS = {
    "1.1", "1.2", "2.1", "3.1", "4.1", "4.2", "5.1", "5.2",
    "6.1", "7.1", "7.2", "8.1",
}


def coverage_html(questions: list[dict]) -> str:
    points = spec_points()
    if not points:
        return '<p class="small">Coverage data unavailable.</p>'
    by_point: dict[str, list[str]] = {k: [] for k in points}
    for q in questions:
        for token in str(q.get("spec", "")).split(","):
            key = token.strip().rstrip("P")
            if key in by_point:
                by_point[key].append(q["id"])

    def sort_key(k: str):
        a, b = k.split(".")
        return (int(a), int(b))

    rows = []
    for key in sorted(points, key=sort_key):
        info = points[key]
        ids = sorted(set(by_point[key]))
        if ids:
            links = ", ".join(
                f'<a class="covq" href="#q-{html.escape(i)}">{html.escape(i)}</a>'
                for i in ids
            )
        elif key in EMBEDDED_POINTS:
            links = '<span class="covemb">Embedded</span>'
        else:
            links = '<span class="covmiss">Master guide</span>'
        text = html.escape(info["text"])
        if len(text) > 150:
            cut = text[:150].rsplit(" ", 1)[0].rstrip(" ,;:")
            text = cut + " …"
        rows.append(
            f"<tr><td><strong>{key}</strong></td><td>{html.escape(info['paper'])}</td>"
            f"<td>{text}</td><td>{links}</td></tr>"
        )
    return (
        '<table class="covtable"><thead><tr><th>Spec</th><th>Paper</th>'
        "<th>Content</th><th>Questions</th></tr></thead><tbody>"
        + "".join(rows)
        + "</tbody></table>"
    )


def index_html(questions: list[dict]) -> str:
    canonical = {
        "Forces & motion", "Electricity", "Waves", "Energy & resources",
        "Solids, liquids & gases", "Magnetism & electromagnetism",
        "Radioactivity & particles", "Astrophysics", "Practical & data skills",
    }
    groups: dict[str, list[dict]] = {}
    for q in questions:
        topic = q.get("topic", "Other")
        if topic not in canonical:
            topic = "Synoptic (cross-topic)"
        groups.setdefault(topic, []).append(q)
    rows = []
    for topic in sorted(groups):
        items = groups[topic]
        links = " ".join(
            f'<a class="idxq" href="#q-{html.escape(q["id"])}">{html.escape(q["id"])}</a>'
            for q in items
        )
        rows.append(
            f'<tr><td><strong>{html.escape(topic)}</strong></td><td>{links}</td></tr>'
        )
    return (
        '<table class="idxtable"><thead><tr><th>Topic</th><th>Questions and pages</th>'
        "</tr></thead><tbody>" + "".join(rows) + "</tbody></table>"
    )


CSS = r"""
@page {
  size: A4;
  margin: 19mm 17mm 17mm 17mm;
  @top-left {
    content: string(section);
    font-family: "DejaVu Sans", sans-serif; font-size: 7pt; color: #6b7280;
    letter-spacing: .3pt; padding-bottom: 2mm;
  }
  @top-right {
    content: "4PH1 Top-Score Practice Pack";
    font-family: "DejaVu Sans", sans-serif; font-size: 7pt; color: #6b7280;
    letter-spacing: .3pt; padding-bottom: 2mm;
  }
  @bottom-left {
    content: "Original exam-style questions · mark schemes · worked solutions · 2026 edition";
    font-family: "DejaVu Sans", sans-serif; font-size: 5.8pt; color: #9ca3af;
  }
  @bottom-right {
    content: counter(page);
    font-family: "DejaVu Sans", sans-serif; font-size: 8pt; font-weight: bold;
    color: #0f766e;
  }
}
@page :left {
  margin-left: 15mm;
  margin-right: 21mm;
}
@page :right {
  margin-left: 21mm;
  margin-right: 15mm;
}
@page :first {
  margin: 0;
  @top-left { content: none; } @top-right { content: none; }
  @bottom-left { content: none; } @bottom-right { content: none; }
}
html { font-size: 9.5pt; }
body {
  font-family: "Charter", "Bitstream Charter", "DejaVu Serif", serif;
  line-height: 1.36; color: #1f2937; hyphens: auto;
}
/* cover */
.cover {
  page: cover; height: 297mm; width: 210mm; padding: 18mm 18mm 12mm 18mm;
  box-sizing: border-box; background: #f7f5ef; position: relative; overflow: hidden;
}
.cover-top { border-top: 2.2mm solid #0f3d3e; padding-top: 4mm; }
.cover-board {
  font-family: "DejaVu Sans", sans-serif; font-size: 8pt; letter-spacing: 2pt;
  color: #0f3d3e; font-weight: bold;
}
.cover-rule { width: 38mm; height: 1.2mm; background: #c9a227; margin-top: 4mm; }
.cover-main { margin-top: 24mm; position: relative; z-index: 2; }
.cover-kicker {
  font-family: "DejaVu Sans", sans-serif; font-size: 8.5pt; letter-spacing: 2.4pt;
  color: #b45309; font-weight: bold;
}
.cover-title {
  font-family: "DejaVu Sans", sans-serif; font-size: 47pt; line-height: .94;
  letter-spacing: -1.6pt; color: #0f3d3e; margin: 4mm 0 2mm 0; font-weight: bold;
}
.cover-code {
  font-family: "DejaVu Sans", sans-serif; font-size: 18pt; letter-spacing: 3pt;
  color: #0f766e; font-weight: bold;
}
.cover-sub {
  font-size: 12.6pt; font-style: italic; color: #374151; margin-top: 5mm; max-width: 128mm;
}
.cover-chips { margin-top: 7mm; max-width: 150mm; }
.cover-chips span {
  display: inline-block; font-family: "DejaVu Sans", sans-serif; font-size: 6.9pt;
  font-weight: bold; color: #0f3d3e; background: #e7e2d3; border: .3mm solid #cfc6ad;
  padding: 1.7mm 2.6mm; margin: 0 1.6mm 1.6mm 0; border-radius: 1mm;
}
.cover-bars {
  position: absolute; right: 18mm; bottom: 42mm; width: 58mm; height: 96mm;
  display: flex; align-items: flex-end; gap: 3mm; opacity: .85;
}
.cover-bars div { flex: 1; background: #0f766e; border-top: 1.2mm solid #c9a227; }
.cover-bars div:nth-child(2) { background: #147d74; }
.cover-bars div:nth-child(3) { background: #1a8a7e; }
.cover-bars div:nth-child(4) { background: #b45309; }
.cover-bars div:nth-child(5) { background: #9a3412; }
.cover-bottom {
  position: absolute; left: 18mm; right: 18mm; bottom: 11mm;
  border-top: .4mm solid #0f3d3e; padding-top: 3mm;
  font-family: "DejaVu Sans", sans-serif; font-size: 7pt; color: #374151;
  display: flex; justify-content: space-between; gap: 12mm;
}
.cover-edition { text-align: right; font-weight: bold; color: #0f3d3e; font-size: 9pt; letter-spacing: 1pt; }
/* toc */
.toc-page { page-break-before: always; }
.toc-head { border-bottom: 1.2mm solid #c9a227; padding-bottom: 3mm; margin-bottom: 5mm; }
.toc-kicker { font-family: "DejaVu Sans", sans-serif; font-size: 7.5pt; letter-spacing: 1.8pt; color: #b45309; font-weight: bold; }
.toc-title { font-family: "DejaVu Sans", sans-serif; font-size: 26pt; color: #0f3d3e; margin: 1mm 0 2mm; page-break-before: avoid; }
.toc-legend { font-family: "DejaVu Sans", sans-serif; font-size: 7.2pt; color: #6b7280; }
.toc { font-size: 8.4pt; }
.toc a { display: block; color: #1f2937; text-decoration: none; padding: .22mm 0; }
.toc a::after { content: target-counter(attr(href), page); float: right; font-family: "DejaVu Sans", sans-serif; font-size: 7.6pt; color: #0f766e; font-weight: bold; }
.toc a.toc-chapter { font-family: "DejaVu Sans", sans-serif; font-weight: bold; font-size: 9.4pt; color: #0f3d3e; margin-top: 1.8mm; border-top: .3mm solid #d1d5db; padding-top: 1mm; break-after: avoid; }
.toc a.toc-chapter::after { color: #0f3d3e; font-size: 8.4pt; }
.toc a.toc-topic { padding-left: 6mm; border-bottom: .2mm dotted #e5e7eb; }
/* headings */
h1 {
  font-family: "DejaVu Sans", sans-serif; font-size: 22pt; line-height: 1.08;
  color: #0f3d3e; page-break-before: always; break-before: page;
  margin: 0 0 5mm 0; padding-bottom: 2.6mm; border-bottom: 1.2mm solid #c9a227;
  string-set: section content(text);
}
.cover h1 {
  page-break-before: avoid; break-before: avoid; string-set: none;
}
h2 {
  font-family: "DejaVu Sans", sans-serif; font-size: 12.8pt; line-height: 1.18;
  color: #0f766e; margin: 6mm 0 2.2mm 0; padding-left: 3mm;
  border-left: 1.3mm solid #c9a227; break-after: avoid;
}
h3 { font-family: "DejaVu Sans", sans-serif; font-size: 10pt; color: #0f3d3e; margin: 4mm 0 1.4mm; break-after: avoid; }
p, li { font-size: 9.4pt; }
.lead { font-size: 10.5pt; color: #111827; }
.small { font-size: 8.1pt; color: #4b5563; }
table { width: 100%; border-collapse: collapse; margin: 2.4mm 0 4mm; font-size: 8.3pt; page-break-inside: avoid; }
.covtable { page-break-inside: auto; }
.covtable tr { page-break-inside: avoid; }
.covtable th:nth-child(2), .covtable td:nth-child(2) { width: 15mm; }
.idxtable { page-break-inside: auto; }
.idxtable tr { page-break-inside: avoid; }
th { background: #0f3d3e; color: #fff; font-family: "DejaVu Sans", sans-serif; font-size: 7.4pt; text-align: left; padding: 1.6mm 2mm; }
td { border-bottom: .25mm solid #d1d5db; padding: 1.5mm 2mm; vertical-align: top; }
th, td { border-right: .2mm solid #e5e7eb; }
th:last-child, td:last-child { border-right: none; }
tr:nth-child(even) td { background: #f9fafb; }
.callout { padding: 2.4mm 3.2mm; margin: 2.6mm 0 4mm; border-left: 1.2mm solid #0f766e; background: #f0fdfa; font-size: 8.9pt; page-break-inside: avoid; }
.callout.warn { border-left-color: #b45309; background: #fffbeb; }
.callout.hard { border-left-color: #9a3412; background: #fff7ed; }
.callout strong { color: #0f3d3e; }
ul, ol { margin: 1.2mm 0 3mm 0; padding-left: 5mm; }
li { margin-bottom: .8mm; }
/* question cards */
.qcard {
  border: .35mm solid #d1d5db; border-left: 1.3mm solid #0f766e;
  padding: 2.6mm 3.2mm 2mm; margin: 0 0 3.4mm; background: #fff;
  break-inside: avoid; page-break-inside: avoid;
}
.qhead { display: flex; align-items: baseline; gap: 2mm; flex-wrap: wrap; margin-bottom: 1.8mm; }
.qid { font-family: "DejaVu Sans", sans-serif; font-weight: bold; font-size: 9pt; color: #0f3d3e; }
.qmarks { font-family: "DejaVu Sans", sans-serif; font-size: 7.2pt; font-weight: bold; color: #fff; background: #0f766e; padding: .5mm 1.6mm; border-radius: .8mm; }
.qrank { font-family: "DejaVu Sans", sans-serif; font-size: 6.6pt; font-weight: bold; color: #fff; padding: .5mm 1.6mm; border-radius: .8mm; letter-spacing: .2pt; }
.r-diag { background: #334155; } .r1 { background: #0f766e; } .r2 { background: #0369a1; }
.r3 { background: #b45309; } .r4 { background: #9a3412; } .r5 { background: #6b21a8; }
.r-mock { background: #0f3d3e; } .r-prac { background: #475569; }
.r-visual { background: #0369a1; } .r-clinic { background: #7c2d12; }
.qtime { font-family: "DejaVu Sans", sans-serif; font-size: 6.6pt; color: #0369a1; font-weight: bold; }
.qmeta { font-family: "DejaVu Sans", sans-serif; font-size: 6.8pt; color: #4b5563; }
.qspec { font-family: "DejaVu Sans Mono", monospace; font-size: 6.4pt; color: #9ca3af; margin-left: auto; }
.qbody p { margin: 0 0 1.4mm; }
.qbody table { margin: 1.6mm 0 1.6mm; }
.qbody img { max-width: 100%; max-height: 62mm; display: block; margin: 2mm auto; }
.qfig { margin: 2mm 0 2.6mm; break-inside: avoid; page-break-inside: avoid; text-align: center; }
.qfig img { max-width: 100%; max-height: 64mm; display: block; margin: 1mm auto 1mm; }
.qfig figcaption { font-family: "DejaVu Sans", sans-serif; font-size: 6.8pt; color: #6b7280; font-style: italic; }
.drawspace {
  margin-top: 2mm; border: .25mm solid #cbd5e1;
  background-image: linear-gradient(#e5e7eb .25mm, transparent .25mm), linear-gradient(90deg, #e5e7eb .25mm, transparent .25mm);
  background-size: 5mm 5mm; background-color: #fff;
}
.graphspace { margin-top: 2mm; border-bottom: .25mm solid #cbd5e1; }
.qcount {
  font-family: "DejaVu Sans", sans-serif; font-size: 8pt; color: #6b7280;
  margin: 0 0 3mm 0; padding: 1.2mm 0; border-bottom: .3mm dotted #d1d5db;
}
.answerlines {
  margin-top: 2.2mm; background-image: repeating-linear-gradient(to bottom, transparent 0, transparent 7.2mm, #cbd5e1 7.2mm, #cbd5e1 7.45mm);
  border-bottom: .25mm solid #cbd5e1;
}
/* mark schemes */
.mscard { border: .3mm solid #d1d5db; border-left: 1.3mm solid #c9a227; padding: 2.4mm 3.2mm; margin: 0 0 2.8mm; background: #fffdf7; break-inside: avoid; page-break-inside: avoid; }
.mshead { display: flex; align-items: baseline; gap: 2mm; margin-bottom: 1.4mm; border-bottom: .2mm solid #e5e7eb; padding-bottom: 1mm; }
.msid { font-family: "DejaVu Sans", sans-serif; font-weight: bold; font-size: 9pt; color: #7c2d12; }
.mstitle { font-family: "DejaVu Sans", sans-serif; font-size: 7pt; color: #6b7280; text-transform: uppercase; letter-spacing: .6pt; }
.msmarks { margin-left: auto; font-family: "DejaVu Sans", sans-serif; font-size: 7pt; font-weight: bold; color: #7c2d12; }
.msbody { font-size: 8.8pt; }
.msbody p { margin: 0 0 1.2mm; }
.msbody ul { margin: 0 0 1mm; padding-left: 4.5mm; }
.msbody li { margin-bottom: .6mm; }
.msbody table { margin: 1.4mm 0; font-size: 8pt; }
/* misc */
.pagebreak { page-break-before: always; }
.two-col { columns: 2; column-gap: 7mm; }
.two-col > * { break-inside: avoid; }
.checklist { background: #f0fdfa; border-left: 1.2mm solid #0f766e; padding: 2.4mm 3.2mm; margin: 2mm 0 4mm; font-size: 8.8pt; }
.checklist div { margin-bottom: 1.4mm; }
.scoretable td, .scoretable th { text-align: center; }
.scoretable td:first-child, .scoretable th:first-child { text-align: left; }
.big { font-family: "DejaVu Sans", sans-serif; font-size: 14pt; font-weight: bold; color: #0f3d3e; }
.covtable { font-size: 7.2pt; }
.covtable td { padding: 1.1mm 1.6mm; }
.covq { color: #0f766e; text-decoration: none; font-weight: bold; }
.covemb { color: #6b7280; font-style: italic; }
.covmiss { color: #9a3412; font-style: italic; }
.idxtable { font-size: 8pt; }
.idxtable td { padding: 1.6mm 2mm; }
.idxq { display: inline-block; color: #0f3d3e; text-decoration: none; font-weight: bold; margin-right: 2.4mm; }
.idxq::after { content: " p." target-counter(attr(href), page); font-weight: normal; color: #6b7280; font-size: 7pt; }
"""


def main() -> int:
    toc: list[dict] = []
    body_parts: list[str] = [cover_html()]
    total_questions = 0
    total_marks = 0
    question_records: list[dict] = []

    for qfile, afile, label in SECTIONS:
        qpath = ROOT / qfile
        if not qpath.exists():
            print(f"missing {qfile}", file=sys.stderr)
            continue
        text = qpath.read_text()
        questions = Q_RE.findall(text)
        text = Q_RE.sub("", text)
        text = add_heading_ids(text, toc)
        html_part = md(text)
        cards = []
        for meta_s, qbody in questions:
            meta = meta_dict(meta_s)
            cards.append(render_question(meta, qbody))
            question_records.append(meta)
            total_questions += 1
            total_marks += int(meta.get("marks", "1"))
        if cards:
            html_part += f'<div class="qcount">{len(cards)} questions · {sum(int(meta_dict(m).get("marks","1")) for m,_ in questions)} marks</div>'
            html_part += "".join(cards)
        body_parts.append(html_part)

        if afile:
            apath = ROOT / afile
            if apath.exists():
                atext = apath.read_text()
                answers = A_RE.findall(atext)
                atext = A_RE.sub("", atext)
                atext = add_heading_ids(atext, toc)
                ahtml = md(atext)
                acards = [render_answer(meta_dict(m), b) for m, b in answers]
                if acards:
                    ahtml += "".join(acards)
                body_parts.append(ahtml)
            else:
                print(f"missing {afile}", file=sys.stderr)

    # Insert the TOC after the cover and before the first front-matter section.
    full = body_parts[0] + build_toc(toc) + "".join(body_parts[1:])
    full = full.replace("<!--COVERAGE-->", coverage_html(question_records))
    full = full.replace("<!--INDEX-->", index_html(question_records))
    doc = f"""<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<title>Edexcel IGCSE Physics 4PH1 Top-Score Practice Pack</title>
<meta name="author" content="4PH1 Practice Pack">
<style>{CSS}</style></head><body>{full}</body></html>"""
    (ROOT / ".build.html").write_text(doc)
    HTML(string=doc, base_url=str(ROOT)).write_pdf(str(OUT))
    size = OUT.stat().st_size
    print(f"wrote {OUT}")
    print(f"{total_questions} questions, {total_marks} marks, {size:,} bytes")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
