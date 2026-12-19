#!/usr/bin/env python3
"""Build the Edexcel IGCSE Biology 4BI1 master guide PDF.

Reads the modular markdown chapters (00_*.md ... 07_*.md), converts the
custom figure/callout/badge syntax, renders a cover, licence page and a
page-numbered table of contents, then writes a print-ready A4 PDF with
WeasyPrint.
"""
from __future__ import annotations

import html
import re
import sys
from pathlib import Path

import markdown
from weasyprint import HTML

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "Edexcel_IGCSE_Biology_4BI1_WorldHighest_MasterGuide.pdf"

CHAPTER_FILES = sorted(ROOT.glob("0[0-9]_*.md"))

# --------------------------------------------------------------------------
# Pre-processing: custom syntax -> HTML
# --------------------------------------------------------------------------

BADGE_RE = re.compile(r"\{([12]B)(?:\s*/\s*([12]B))?\}")


def badge_html(m: re.Match) -> str:
    out = []
    for code in (m.group(1), m.group(2)):
        if code:
            cls = "b1" if code == "1B" else "b2"
            out.append(f'<span class="badge {cls}">{code}</span>')
    return "".join(out)


def slugify(text: str) -> str:
    text = re.sub(r"<[^>]+>", "", text)
    text = re.sub(r"\{[^}]*\}", "", text)
    text = html.unescape(text)
    text = text.lower()
    text = re.sub(r"[^a-z0-9]+", "-", text)
    return text.strip("-") or "section"


def preprocess(text: str) -> tuple[str, list[dict]]:
    """Return (markdown-with-html, toc entries)."""
    text = text.replace("\r\n", "\n")

    # Fenced code blocks must be left alone. Split on them and only transform
    # the prose segments.
    parts = re.split(r"(^```.*?^```\s*$)", text, flags=re.S | re.M)
    headings: list[dict] = []
    used: dict[str, int] = {}

    for i, part in enumerate(parts):
        if part.startswith("```"):
            continue

        # custom figure syntax: [[FIG:path|caption]]
        def inline_md(s: str) -> str:
            s = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", s)
            s = re.sub(r"(?<!\*)\*([^*]+?)\*(?!\*)", r"<em>\1</em>", s)
            return s

        def fig_repl(m: re.Match) -> str:
            path, caption = m.group(1).strip(), m.group(2).strip()
            plain = re.sub(r"\*+", "", caption)
            return (
                f'\n<figure><img src="{html.escape(path, quote=True)}" '
                f'alt="{html.escape(re.sub(r"<[^>]+>", "", plain), quote=True)}">'
                f'<figcaption>{inline_md(caption)}</figcaption></figure>\n'
            )

        part = re.sub(r"\[\[FIG:([^|\]]+)\|([^\]]+)\]\]", fig_repl, part)

        # custom callout blocks
        for tag in ("TRAP", "KEY", "HARD", "VOCAB", "TIP", "SPEC"):
            pattern = re.compile(
                rf"\[\[{tag}\]\](.*?)\[\[/{tag}\]\]", re.S
            )
            part = pattern.sub(
                lambda m, t=tag: (
                    f'\n<div class="callout {t.lower()}" markdown="1">\n\n'
                    f"{m.group(1).strip()}\n\n</div>\n"
                ),
                part,
            )

        # paper badges
        part = BADGE_RE.sub(badge_html, part)

        # give every h1/h2 a stable id and collect it for the contents page
        lines = part.split("\n")
        for j, line in enumerate(lines):
            m = re.match(r"^(#{1,2})\s+(.+?)\s*$", line)
            if not m:
                continue
            level = len(m.group(1))
            raw_title = m.group(2)
            # don't touch headings that already have an explicit id
            if re.search(r"\{#[^}]+\}\s*$", raw_title):
                continue
            plain = re.sub(r"<[^>]+>", "", raw_title)
            plain = html.unescape(plain).strip()
            base = slugify(plain)
            n = used.get(base, 0)
            used[base] = n + 1
            slug = base if n == 0 else f"{base}-{n + 1}"
            lines[j] = f"{m.group(1)} {raw_title} {{#{slug}}}"
            if level <= 2:
                headings.append(
                    {
                        "level": level,
                        "title": plain,
                        "id": slug,
                        "raw": raw_title,
                    }
                )
        part = "\n".join(lines)
        parts[i] = part

    return "".join(parts), headings


# --------------------------------------------------------------------------
# HTML fragments
# --------------------------------------------------------------------------

COVER = """
<section class="cover">
  <div class="cover-top">
    <div class="cover-board">PEARSON EDEXCEL INTERNATIONAL GCSE</div>
    <div class="cover-rule"></div>
  </div>

  <div class="cover-main">
    <div class="cover-kicker">THE WORLD-HIGHEST MASTER GUIDE</div>
    <h1 class="cover-title">BIOLOGY</h1>
    <div class="cover-code">4BI1 &nbsp;·&nbsp; 4WBI1</div>
    <div class="cover-sub">Every specification point. Every paper. Every examiner trap. Built for 180/180.</div>

    <div class="cover-chips">
      <span>1.1–5.20B</span>
      <span>Paper 1B &amp; 2B</span>
      <span>14 core practicals</span>
      <span>2023–2025 examiner reports</span>
    </div>
  </div>

  <figure class="cover-figure">
    <img src="assets/figures/fig_cells.png" alt="Animal and plant cell diagrams">
    <figcaption>Animal and plant cells: the same architecture, two different survival strategies.
    <em>OpenStax Biology 2e, CC BY-NC-SA 4.0.</em></figcaption>
  </figure>

  <div class="cover-bottom">
    <div>
      <strong>Built for the exam, not the textbook.</strong><br>
      Specification · mark-scheme trigger words · examiner-report warnings · hard-paper walkthroughs
    </div>
    <div class="cover-edition">2026<br>EDITION</div>
  </div>
</section>
"""

LICENCE = """
<section class="frontmatter">
  <h1 class="fm-title">About this guide</h1>

  <p class="lead">This is a complete, exam-focused revision system for Pearson Edexcel
  International GCSE Biology (4BI1 and 4WBI1). It covers every numbered specification
  point from <strong>1.1 to 5.20B</strong>, tags each point <strong>Paper 1B</strong> or
  <strong>Paper 2B only</strong>, and turns each topic into the same six-part structure.</p>

  <h2>The six-part topic structure</h2>
  <table class="front-table">
    <thead><tr><th>Part</th><th>What it gives you</th></tr></thead>
    <tbody>
      <tr><td><strong>1 · Spec reference &amp; paper tag</strong></td><td>The exact code, what the specification asks for, and whether it is 1B or 2B-only.</td></tr>
      <tr><td><strong>2 · First-principles concept</strong></td><td>The one idea that makes the topic predictable instead of memorised.</td></tr>
      <tr><td><strong>3 · Sub-category deep dive</strong></td><td>The detail, comparisons, tables and worked examples the mark scheme rewards.</td></tr>
      <tr><td><strong>4 · Mandatory mark-scheme keywords</strong></td><td>The exact words and phrases that trigger marks.</td></tr>
      <tr><td><strong>5 · Examiner report warnings</strong></td><td>The recurring errors examiners report every session — and the fix.</td></tr>
      <tr><td><strong>6 · Hard past-paper walkthrough</strong></td><td>A hard question, the thinking, the full-mark answer and the trap answers.</td></tr>
    </tbody>
  </table>

  <h2>How to use it in the last 24 hours</h2>
  <ol>
    <li><strong>Read Chapter 0 first.</strong> Command words, CORMS, mark-scheme grammar and timing apply to every question.</li>
    <li><strong>Work chapter by chapter, not page by page.</strong> Cover the answer, attempt the walkthrough, then compare.</li>
    <li><strong>Learn the Complex Words box.</strong> Each topic ends with the vocabulary that turns a vague answer into a precise one.</li>
    <li><strong>Use the paper tags to prioritise.</strong> If you sit Paper 1B, the <span class="badge b2">2B</span> topics are extra depth; if you sit Paper 2B, every point is examinable.</li>
  </ol>

  <h2>Sources and method</h2>
  <p>The specification statements, command words, assessment objectives and practical
  requirements are taken from the Pearson Edexcel International GCSE Biology (4BI1)
  specification. The trigger words, trap warnings and mark allocations are drawn from
  published examiner reports for 2023–2025 and mark schemes for 2022–2025. Where a question is
  labelled <em>exam-style</em>, it is an original question written to the same
  specification and command-word standard, not a reproduced Pearson question.</p>

  <h2>Figure licensing and attribution</h2>
  <p>All diagrams are sourced from openly licensed educational resources. The majority
  are from <strong>OpenStax Biology 2e</strong> and <strong>OpenStax Anatomy and
  Physiology 2e</strong>, © OpenStax, licensed under
  <strong>CC BY-NC-SA 4.0</strong>; access for free at
  <span class="url">openstax.org</span>. They are used here for non-commercial study,
  and this derivative guide is shared under the same licence. Wikimedia Commons
  figures are credited in their captions and in the figure credits appendix
  (reflex arc: Ruth Lawson, CC BY 3.0; potometer: Benedikt.Seidl, CC BY-SA 3.0;
  bioreactor: GYassineMrabet, CC BY-SA 3.0; phototropism: MacKhayman, CC BY-SA 3.0;
  germination: Kat1992/Begoon, CC BY-SA 3.0; eutrophication: Zhang mz6ws/El Grafo,
  CC BY-SA 4.0; antibiotic resistance: CC BY-SA 3.0).</p>

  <p class="small"><strong>Disclaimer:</strong> This guide is an independent study aid.
  It is not endorsed by, affiliated with, or approved by Pearson Edexcel. Pearson
  Edexcel accepts no responsibility for its content. Always check the current
  specification and your exam timetable. “Edexcel” is a trademark of Pearson Education
  Limited, used here only to identify the qualification.</p>

  <p class="small"><strong>Print settings:</strong> A4, portrait, 100% scale (do not
  “fit to page”), double-sided if you wish. The layout uses a 17 mm text margin and
  keeps tables, figures and callouts from splitting across pages wherever possible.</p>

  <h2>The last 24 hours: a realistic plan</h2>
  <table class="front-table plan-table">
    <thead><tr><th>When</th><th>What to do</th><th>Why it works</th></tr></thead>
    <tbody>
      <tr><td><strong>Now – 3 h</strong></td><td>Read Chapter 0 and the Complex Words boxes for Chapters 1–2. Say the definitions aloud.</td><td>Command words and vocabulary unlock marks across every topic.</td></tr>
      <tr><td><strong>3 h – 6 h</strong></td><td>Do one hard walkthrough per chapter without looking at the answer. Mark yourself against the keyword list.</td><td>Retrieval practice beats re-reading; it exposes the exact sentence you cannot produce.</td></tr>
      <tr><td><strong>6 h – 8 h</strong></td><td>Cover the 14 core practicals: variables, controls, safety, errors, improvements.</td><td>Practical questions are predictable and worth a disproportionate number of AO3 marks.</td></tr>
      <tr><td><strong>Sleep</strong></td><td>Stop at least 8 hours before the exam. Sleep consolidates recall.</td><td>A tired brain loses more marks than a missed final topic.</td></tr>
      <tr><td><strong>Exam morning</strong></td><td>Skim the one-page CORMS template, the command-word table and the Paper 2B-only list. Do not learn new content.</td><td>Short-term priming, low anxiety, no overload.</td></tr>
    </tbody>
  </table>

  <h2>Exam-day checklist</h2>
  <div class="checklist">
    <div><strong>Equipment:</strong> black pens ×2, pencil, ruler, eraser, scientific calculator (check the model is allowed), clear pencil case, water.</div>
    <div><strong>Timing:</strong> Paper 1B — 2 h for 110 marks ≈ 1.1 min per mark. Paper 2B — 1 h 15 min for 70 marks ≈ 1.07 min per mark. Leave 10 minutes to check.</div>
    <div><strong>Reading:</strong> circle the command word, the number of marks and the context (organism, variable, direction).</div>
    <div><strong>Answering:</strong> one mark per distinct idea; use the keyword list; never contradict a correct point with a wrong one.</div>
    <div><strong>Checking:</strong> units, significant figures, arrows on food chains, “increase/decrease” direction, and whether the question asked for a name or an explanation.</div>
  </div>

  <h2>Quick map of the guide</h2>
  <div class="quickmap">
    <div><span class="qm-num">0</span> Exam mastery, command words &amp; CORMS</div>
    <div><span class="qm-num">1</span> Nature and variety of living organisms</div>
    <div><span class="qm-num">2</span> Structures and functions (the largest chapter)</div>
    <div><span class="qm-num">3</span> Reproduction and inheritance</div>
    <div><span class="qm-num">4</span> Ecology and the environment</div>
    <div><span class="qm-num">5</span> Use of biological resources</div>
    <div><span class="qm-num">A</span> 176-point specification checklist &nbsp;·&nbsp; <span class="qm-num">B</span> Figure credits</div>
    <div><span class="qm-num">C</span> All 14 practicals &nbsp;·&nbsp; <span class="qm-num">D</span> 30 hard questions</div>
  </div>
</section>
"""


def build_toc(headings: list[dict]) -> str:
    rows = []
    for h in headings:
        cls = "toc-chapter" if h["level"] == 1 else "toc-topic"
        # badges already in the heading raw text; show compact badges in the TOC
        badges = BADGE_RE.findall(h["raw"])
        badge_txt = ""
        for a, b in badges:
            for code in (a, b):
                if code:
                    badge_txt += f'<span class="badge {"b1" if code == "1B" else "b2"}">{code}</span>'
        title = html.escape(h["title"])
        rows.append(
            f'<a class="{cls}" href="#{h["id"]}"><span class="toc-text">{title}</span>'
            f"{badge_txt}</a>"
        )
    return (
        '<section class="toc-page">'
        '<div class="toc-head"><div class="toc-kicker">Edexcel IGCSE Biology 4BI1</div>'
        '<h1 class="toc-title">Contents</h1>'
        '<div class="toc-legend"><span class="badge b1">1B</span> examined on Paper 1B and 2B '
        '&nbsp; <span class="badge b2">2B</span> Paper 2B only</div></div>'
        '<nav class="toc">' + "".join(rows) + "</nav></section>"
    )


CSS = r"""
@page {
  size: A4;
  margin: 19mm 17mm 17mm 17mm;
  @top-left {
    content: string(chapter);
    font-family: "DejaVu Sans", sans-serif;
    font-size: 7pt;
    color: #6b7280;
    letter-spacing: .3pt;
    padding-bottom: 2mm;
  }
  @top-right {
    content: "Edexcel IGCSE Biology 4BI1";
    font-family: "DejaVu Sans", sans-serif;
    font-size: 7pt;
    color: #6b7280;
    letter-spacing: .3pt;
    padding-bottom: 2mm;
  }
  @bottom-left {
    content: "OpenStax figures © OpenStax, CC BY-NC-SA 4.0 · Wikimedia Commons figures credited in captions";
    font-family: "DejaVu Sans", sans-serif;
    font-size: 5.8pt;
    color: #9ca3af;
  }
  @bottom-right {
    content: counter(page);
    font-family: "DejaVu Sans", sans-serif;
    font-size: 8pt;
    font-weight: bold;
    color: #0f766e;
  }
}

@page :first {
  margin: 0;
  @top-left { content: none; }
  @top-right { content: none; }
  @bottom-left { content: none; }
  @bottom-right { content: none; }
}

html { font-size: 9.6pt; }
body {
  font-family: "Charter", "Bitstream Charter", "DejaVu Serif", serif;
  line-height: 1.38;
  color: #1f2937;
  hyphens: auto;
}

/* ---------------- cover ---------------- */
.cover {
  page: cover;
  height: 297mm;
  width: 210mm;
  padding: 18mm 18mm 12mm 18mm;
  box-sizing: border-box;
  background: #f7f5ef;
  position: relative;
}
.cover-top { border-top: 2.2mm solid #0f3d3e; padding-top: 4mm; }
.cover-board {
  font-family: "DejaVu Sans", sans-serif;
  font-size: 8.5pt;
  letter-spacing: 2.2pt;
  color: #0f3d3e;
  font-weight: bold;
}
.cover-rule { width: 38mm; height: 1.2mm; background: #c9a227; margin-top: 4mm; }
.cover-main { margin-top: 34mm; }
.cover-kicker {
  font-family: "DejaVu Sans", sans-serif;
  font-size: 9pt;
  letter-spacing: 2.4pt;
  color: #b45309;
  font-weight: bold;
}
.cover-title {
  page-break-before: avoid;
  break-before: avoid;
  font-family: "DejaVu Sans", sans-serif;
  font-size: 62pt;
  line-height: .96;
  letter-spacing: -2pt;
  color: #0f3d3e;
  margin: 5mm 0 3mm 0;
  font-weight: bold;
}
.cover-code {
  font-family: "DejaVu Sans", sans-serif;
  font-size: 17pt;
  letter-spacing: 3pt;
  color: #0f766e;
  font-weight: bold;
}
.cover-sub {
  font-size: 14pt;
  font-style: italic;
  color: #374151;
  margin-top: 6mm;
  max-width: 150mm;
}
.cover-chips { margin-top: 9mm; }
.cover-chips span {
  display: inline-block;
  font-family: "DejaVu Sans", sans-serif;
  font-size: 7.6pt;
  font-weight: bold;
  color: #0f3d3e;
  background: #e7e2d3;
  border: .3mm solid #cfc6ad;
  padding: 2mm 3mm;
  margin: 0 2mm 2mm 0;
  border-radius: 1mm;
}
.cover-figure {
  position: absolute;
  left: 18mm;
  right: 18mm;
  bottom: 30mm;
  margin: 0;
  text-align: center;
}
.cover-figure img {
  width: 100%;
  height: 68mm;
  object-fit: contain;
  background: #ffffff;
  border: .3mm solid #d6cfbd;
  padding: 2mm;
}
.cover-figure figcaption {
  font-family: "DejaVu Sans", sans-serif;
  font-size: 6.8pt;
  color: #6b7280;
  text-align: left;
  margin-top: 2mm;
}
.cover-bottom {
  position: absolute;
  left: 18mm;
  right: 18mm;
  bottom: 11mm;
  border-top: .4mm solid #0f3d3e;
  padding-top: 3mm;
  font-family: "DejaVu Sans", sans-serif;
  font-size: 7.4pt;
  color: #374151;
  display: flex;
  justify-content: space-between;
}
.cover-edition {
  text-align: right;
  font-weight: bold;
  color: #0f3d3e;
  font-size: 9pt;
  letter-spacing: 1pt;
}

/* ---------------- front matter ---------------- */
.frontmatter { page-break-before: always; }
.fm-title {
  page-break-before: avoid;
  break-before: avoid;
  font-family: "DejaVu Sans", sans-serif;
  font-size: 23pt;
  color: #0f3d3e;
  border-bottom: 1.2mm solid #c9a227;
  padding-bottom: 3mm;
  margin: 0 0 8mm 0;
}
.frontmatter h2 {
  font-family: "DejaVu Sans", sans-serif;
  font-size: 12.5pt;
  color: #0f766e;
  margin: 7mm 0 2mm;
  border: none;
  padding: 0;
}
.frontmatter p, .frontmatter li { font-size: 9.4pt; }
.lead { font-size: 10.6pt !important; color: #111827; }
.small { font-size: 8.2pt !important; color: #4b5563; }
.url { font-family: "DejaVu Sans Mono", monospace; font-size: 8.6pt; }
.front-table { font-size: 8.4pt; }
.front-table td:first-child { width: 30%; }
.plan-table td:first-child { width: 18%; }
.plan-table td:nth-child(2) { width: 47%; }
.checklist {
  font-size: 8.5pt;
  background: #f0fdfa;
  border-left: 1.2mm solid #0f766e;
  padding: 2.5mm 3.5mm;
  margin: 2mm 0 4mm;
}
.checklist div { margin-bottom: 1.6mm; }
.checklist div:last-child { margin-bottom: 0; }
.quickmap {
  font-size: 8.4pt;
  line-height: 1.55;
  columns: 2;
  column-gap: 7mm;
  border-top: .3mm solid #d1d5db;
  padding-top: 2.4mm;
  margin-bottom: 2mm;
}
.quickmap div { break-inside: avoid; }
.qm-num {
  display: inline-block;
  min-width: 5mm;
  font-family: "DejaVu Sans", sans-serif;
  font-weight: bold;
  font-size: 7.4pt;
  color: #ffffff;
  background: #0f766e;
  text-align: center;
  border-radius: .8mm;
  padding: .3mm 1mm;
  margin-right: 1.4mm;
}

/* ---------------- contents ---------------- */
.toc-page { page-break-before: always; }
.toc-head { border-bottom: 1.2mm solid #c9a227; padding-bottom: 3mm; margin-bottom: 5mm; }
.toc-kicker {
  font-family: "DejaVu Sans", sans-serif;
  font-size: 7.5pt;
  letter-spacing: 1.8pt;
  color: #b45309;
  font-weight: bold;
}
.toc-title {
  page-break-before: avoid;
  break-before: avoid;
  font-family: "DejaVu Sans", sans-serif;
  font-size: 26pt;
  color: #0f3d3e;
  margin: 1mm 0 2mm;
}
.toc-legend { font-family: "DejaVu Sans", sans-serif; font-size: 7.4pt; color: #6b7280; }
.toc { font-size: 8.3pt; }
.toc a {
  display: block;
  color: #1f2937;
  text-decoration: none;
  padding: 0.18mm 0;
}
.toc a::after {
  content: target-counter(attr(href), page);
  float: right;
  font-family: "DejaVu Sans", sans-serif;
  font-size: 7.6pt;
  color: #0f766e;
  font-weight: bold;
}
.toc a.toc-chapter {
  font-family: "DejaVu Sans", sans-serif;
  font-weight: bold;
  font-size: 9.3pt;
  color: #0f3d3e;
  margin-top: 1.9mm;
  border-top: .3mm solid #d1d5db;
  padding-top: 1mm;
  break-after: avoid;
}
.toc a.toc-chapter::after { color: #0f3d3e; font-size: 8.4pt; }
.toc a.toc-topic { padding-left: 6mm; border-bottom: .2mm dotted #e5e7eb; }
.toc .badge { margin-left: 2mm; }

/* ---------------- headings ---------------- */
h1 {
  font-family: "DejaVu Sans", sans-serif;
  font-size: 23pt;
  line-height: 1.08;
  color: #0f3d3e;
  page-break-before: always;
  break-before: page;
  margin: 0 0 6mm 0;
  padding-bottom: 3mm;
  border-bottom: 1.2mm solid #c9a227;
  string-set: chapter attr(data-title);
}
h2 {
  font-family: "DejaVu Sans", sans-serif;
  font-size: 13.2pt;
  line-height: 1.18;
  color: #0f766e;
  margin: 7mm 0 2.4mm 0;
  padding-left: 3.2mm;
  border-left: 1.4mm solid #c9a227;
  break-after: avoid;
  page-break-after: avoid;
}
h3 {
  font-family: "DejaVu Sans", sans-serif;
  font-size: 10.2pt;
  color: #0f3d3e;
  margin: 4.5mm 0 1.6mm;
  break-after: avoid;
}
h4 {
  font-family: "DejaVu Sans", sans-serif;
  font-size: 9.4pt;
  color: #374151;
  margin: 3.5mm 0 1.2mm;
  break-after: avoid;
}
h2 + p, h3 + p, h4 + p { margin-top: 0; }

p { margin: 0 0 2.2mm; orphans: 2; widows: 2; }
strong { color: #111827; }
em { color: #374151; }
ul, ol { margin: 0 0 2.4mm 0; padding-left: 5.2mm; }
li { margin-bottom: .8mm; }
li > p { margin-bottom: .8mm; }

/* ---------------- badges ---------------- */
.badge {
  display: inline-block;
  font-family: "DejaVu Sans", sans-serif;
  font-size: 6.9pt;
  font-weight: bold;
  line-height: 1;
  padding: 1.1mm 1.6mm;
  border-radius: 1.2mm;
  vertical-align: .35mm;
  margin-left: 1.2mm;
  letter-spacing: .2pt;
}
.b1 { background: #dbeafe; color: #1e40af; border: .2mm solid #93c5fd; }
.b2 { background: #fef3c7; color: #92400e; border: .2mm solid #fcd34d; }

/* ---------------- callouts ---------------- */
.callout {
  border-left: 1.3mm solid #64748b;
  background: #f8fafc;
  padding: 2.8mm 3.6mm;
  margin: 3.2mm 0;
  border-radius: 0 1mm 1mm 0;
  font-size: 8.9pt;
  break-inside: avoid;
}
.callout p:last-child, .callout ul:last-child, .callout ol:last-child,
.callout table:last-child { margin-bottom: 0; }
.callout.trap { border-color: #dc2626; background: #fef2f2; }
.callout.key { border-color: #059669; background: #ecfdf5; }
.callout.hard { border-color: #7c3aed; background: #f5f3ff; break-inside: auto; }
.callout.vocab { border-color: #0891b2; background: #ecfeff; }
.callout.tip { border-color: #d97706; background: #fffbeb; }
.callout.long { break-inside: auto; }
.callout.spec { border-color: #0f766e; background: #f0fdfa; }
.callout-title {
  font-family: "DejaVu Sans", sans-serif;
  font-size: 7.6pt;
  font-weight: bold;
  text-transform: uppercase;
  letter-spacing: .55pt;
  margin: 0 0 1.6mm;
  color: #111827;
}
.callout.trap .callout-title { color: #991b1b; }
.callout.key .callout-title { color: #065f46; }
.callout.hard .callout-title { color: #5b21b6; }
.callout.vocab .callout-title { color: #155e75; }
.callout.tip .callout-title { color: #92400e; }

/* ---------------- chapter intro / spec strip ---------------- */
.chapter-intro {
  background: #f3f0e7;
  border: .3mm solid #ddd5c2;
  border-left: 1.6mm solid #0f3d3e;
  padding: 3.6mm 4.2mm;
  margin: 0 0 5mm;
  font-size: 9.2pt;
  break-inside: avoid;
}
.chapter-intro p:last-child { margin-bottom: 0; }
.spec-strip {
  background: #0f3d3e;
  color: #f9fafb;
  padding: 3mm 4mm;
  margin: 0 0 6mm;
  font-family: "DejaVu Sans", sans-serif;
  font-size: 8.1pt;
  line-height: 1.45;
  border-radius: 1mm;
  break-inside: avoid;
}
.spec-strip strong { color: #fde68a; }
.spec-strip .badge { border: none; }

/* ---------------- tables ---------------- */
table {
  width: 100%;
  border-collapse: collapse;
  margin: 2.6mm 0 4mm;
  font-size: 8.1pt;
  line-height: 1.3;
}
thead { display: table-header-group; }
th {
  background: #0f3d3e;
  color: #ffffff;
  font-family: "DejaVu Sans", sans-serif;
  font-size: 7.6pt;
  font-weight: bold;
  text-align: left;
  padding: 1.7mm 1.8mm;
  vertical-align: bottom;
  border: .2mm solid #0f3d3e;
  hyphens: manual;
}
td {
  padding: 1.5mm 1.8mm;
  vertical-align: top;
  border: .2mm solid #d1d5db;
}
tbody tr:nth-child(even) { background: #f9fafb; }
tbody tr { break-inside: avoid; }
table strong { color: #0f3d3e; }
.callout table { font-size: 7.9pt; margin: 1.6mm 0 1.6mm; }
.callout th { font-size: 7.4pt; padding: 1.4mm; }
.callout td { padding: 1.2mm 1.4mm; }

/* ---------------- figures ---------------- */
figure {
  margin: 3.5mm 0 4.5mm;
  text-align: center;
  break-inside: avoid;
}
figure img {
  max-width: 100%;
  max-height: 92mm;
  width: auto;
  height: auto;
  border: .2mm solid #e5e7eb;
  background: #ffffff;
  padding: 1mm;
}
figcaption {
  font-family: "DejaVu Sans", sans-serif;
  font-size: 7.1pt;
  line-height: 1.35;
  color: #4b5563;
  text-align: left;
  margin-top: 1.6mm;
  padding-left: 2mm;
  border-left: .6mm solid #c9a227;
}
figcaption em { color: #6b7280; }

/* ---------------- misc ---------------- */
.keep { break-inside: avoid; }
hr { border: none; border-top: .3mm solid #d1d5db; margin: 5mm 0; }
blockquote {
  margin: 3mm 0;
  padding: 2mm 4mm;
  border-left: 1mm solid #c9a227;
  background: #fffbeb;
  color: #374151;
}
code {
  font-family: "DejaVu Sans Mono", monospace;
  font-size: 8pt;
  background: #f3f4f6;
  padding: .2mm 1mm;
}
pre {
  font-family: "DejaVu Sans Mono", monospace;
  font-size: 7.6pt;
  background: #f3f4f6;
  padding: 3mm;
  white-space: pre-wrap;
  break-inside: avoid;
}

/* ---------------- lens / psychology blocks ---------------- */
.lens-band {
  background: #0f3d3e;
  color: #f9fafb;
  padding: 4.2mm 4.6mm 4.2mm 5.2mm;
  margin: 5mm 0 4mm;
  border-left: 2mm solid #c9a227;
  border-radius: 0 1mm 1mm 0;
  break-inside: avoid;
}
.lens-kicker {
  font-family: "DejaVu Sans", sans-serif;
  font-size: 7pt;
  letter-spacing: 1.4pt;
  text-transform: uppercase;
  color: #fde68a;
  font-weight: bold;
}
.lens-title {
  font-family: "DejaVu Sans", sans-serif;
  font-size: 14pt;
  font-weight: bold;
  line-height: 1.12;
  margin: 1.2mm 0 1.4mm;
}
.lens-sub { font-size: 8.4pt; color: #d1d5db; line-height: 1.35; }
.lens-band strong { color: #ffffff; }

.psy-grid {
  width: 100%;
  border-collapse: separate;
  border-spacing: 2.6mm 2.6mm;
  margin: 1mm 0 2mm;
  font-size: 8.5pt;
}
.psy-grid td {
  width: 50%;
  vertical-align: top;
  border: none;
  padding: 0;
  background: transparent;
}
.psy-card {
  background: #f8fafc;
  border-top: 1mm solid #0f766e;
  padding: 3mm 3.2mm;
  height: 100%;
  box-sizing: border-box;
}
.psy-card.warn { border-top-color: #dc2626; background: #fef2f2; }
.psy-card.gold { border-top-color: #c9a227; background: #fffbeb; }
.psy-card.blue { border-top-color: #2563eb; background: #eff6ff; }
.psy-card h4 {
  font-family: "DejaVu Sans", sans-serif;
  font-size: 7.6pt;
  text-transform: uppercase;
  letter-spacing: .5pt;
  margin: 0 0 1.4mm;
  color: #0f3d3e;
}
.psy-card p:last-child, .psy-card ul:last-child { margin-bottom: 0; }
.psy-card ul { padding-left: 4.4mm; margin-bottom: 0; }
.psy-card li { margin-bottom: .9mm; }

/* ---------------- mastery ladder ---------------- */
.level-page {
  break-before: page;
  page-break-before: always;
  break-after: page;
  page-break-after: always;
}
.level-band {
  background: #0f3d3e;
  color: #ffffff;
  padding: 5mm 5.5mm;
  border-left: 2.2mm solid #c9a227;
  display: table;
  width: 100%;
  box-sizing: border-box;
}
.level-band-left { display: table-cell; vertical-align: middle; width: 76%; }
.level-band-right { display: table-cell; vertical-align: middle; text-align: right; width: 24%; }
.level-kicker {
  font-family: "DejaVu Sans", sans-serif;
  font-size: 7pt;
  letter-spacing: 1.5pt;
  text-transform: uppercase;
  color: #fde68a;
  font-weight: bold;
}
.level-name {
  font-family: "DejaVu Sans", sans-serif;
  font-size: 19pt;
  font-weight: bold;
  line-height: 1.05;
  margin: 1.2mm 0 1.4mm;
}
.level-identity { font-size: 8.6pt; color: #d1d5db; font-style: italic; line-height: 1.35; }
.level-big {
  font-family: "DejaVu Sans", sans-serif;
  font-size: 38pt;
  font-weight: bold;
  line-height: .9;
  color: #fde68a;
}
.level-band-note {
  font-family: "DejaVu Sans", sans-serif;
  font-size: 6.8pt;
  color: #d1d5db;
  margin-top: 1.5mm;
  letter-spacing: .3pt;
}
.level-track, .mini-track {
  display: table;
  width: 100%;
  table-layout: fixed;
  margin: 3mm 0 3.5mm;
  border-collapse: collapse;
}
.level-track span, .mini-track span {
  display: table-cell;
  font-family: "DejaVu Sans", sans-serif;
  font-size: 6.2pt;
  line-height: 1.2;
  text-align: center;
  padding: 1.4mm .5mm;
  border: .2mm solid #d1d5db;
  color: #6b7280;
  background: #f9fafb;
}
.level-track span.on, .mini-track span.on {
  background: #c9a227;
  color: #0f3d3e;
  font-weight: bold;
  border-color: #c9a227;
}
.level-track span.done, .mini-track span.done {
  background: #d1fae5;
  color: #065f46;
  border-color: #a7f3d0;
}
.mini-track span {
  background: #ecfdf5;
  color: #065f46;
  border-color: #a7f3d0;
  font-size: 7pt;
  padding: 2mm 1mm;
}
.level-grid {
  width: 100%;
  border-collapse: separate;
  border-spacing: 2.4mm 2.4mm;
  margin: 0 0 1mm;
  font-size: 8.3pt;
}
.level-grid td {
  width: 50%;
  vertical-align: top;
  border: none;
  padding: 0;
  background: transparent;
}
.level-card {
  background: #f8fafc;
  border: .2mm solid #e5e7eb;
  border-top: 1mm solid #0f766e;
  padding: 2.6mm 3mm;
  height: 100%;
  box-sizing: border-box;
}
.level-card.cannot { border-top-color: #dc2626; background: #fef2f2; }
.level-card.setter { border-top-color: #7c3aed; background: #f5f3ff; }
.level-card.marker { border-top-color: #d97706; background: #fffbeb; }
.level-card h4 {
  font-family: "DejaVu Sans", sans-serif;
  font-size: 7.2pt;
  text-transform: uppercase;
  letter-spacing: .45pt;
  margin: 0 0 1.2mm;
  color: #0f3d3e;
}
.level-card ul { padding-left: 4.2mm; margin: 0; }
.level-card li { margin-bottom: .8mm; }
.level-flaw {
  background: #fef2f2;
  border-left: 1.4mm solid #dc2626;
  padding: 2.4mm 3mm;
  margin: 1.5mm 0 2.5mm;
  font-size: 8.4pt;
  break-inside: avoid;
}
.level-flaw strong { color: #991b1b; }
.level-drill {
  background: #ecfdf5;
  border-left: 1.4mm solid #059669;
  padding: 2.6mm 3mm;
  margin: 0 0 2.5mm;
  font-size: 8.3pt;
  break-inside: avoid;
}
.level-drill h4, .level-exit h4 {
  font-family: "DejaVu Sans", sans-serif;
  font-size: 7.4pt;
  text-transform: uppercase;
  letter-spacing: .45pt;
  margin: 0 0 1.2mm;
  color: #065f46;
}
.level-drill ol { margin: 0; padding-left: 4.6mm; }
.level-exit {
  background: #eff6ff;
  border-left: 1.4mm solid #2563eb;
  padding: 2.6mm 3mm;
  margin: 0 0 2.5mm;
  font-size: 8.3pt;
  break-inside: avoid;
}
.level-exit h4 { color: #1e40af; }
.level-exit ul { margin: 0; padding-left: 4.6mm; }
.level-quote {
  font-size: 7.8pt;
  color: #4b5563;
  border-top: .2mm solid #d1d5db;
  padding-top: 1.8mm;
  margin-top: 1mm;
}
.level-quote strong { color: #0f3d3e; }

.check-grid {
  columns: 2;
  column-gap: 7mm;
  margin: 1mm 0 2mm;
}
.check-item {
  background: #f8fafc;
  border-left: 1mm solid #0f766e;
  padding: 2mm 2.6mm;
  margin-bottom: 2.2mm;
  font-size: 8.3pt;
  break-inside: avoid;
}
.check-item strong { color: #0f3d3e; }
.page-break { break-before: page; page-break-before: always; }
.level-next {
  display: table;
  width: 100%;
  table-layout: fixed;
  border-collapse: collapse;
  margin: 2.6mm 0 0;
}
.level-next-cell {
  display: table-cell;
  width: 33.33%;
  background: #fffbeb;
  border-top: .8mm solid #c9a227;
  border-left: 2.4mm solid #ffffff;
  padding: 2.2mm 2.8mm;
  font-size: 7.9pt;
  vertical-align: top;
  box-sizing: border-box;
}
.level-next-cell:first-child { border-left: none; }
.level-next-label {
  display: block;
  font-family: "DejaVu Sans", sans-serif;
  font-size: 6.4pt;
  letter-spacing: .5pt;
  text-transform: uppercase;
  color: #92400e;
  font-weight: bold;
  margin-bottom: 1mm;
}
.level-next-cell strong { color: #0f3d3e; }
"""


def main() -> int:
    if not CHAPTER_FILES:
        print("No chapter files found.", file=sys.stderr)
        return 1

    all_md: list[str] = []
    all_headings: list[dict] = []

    for path in CHAPTER_FILES:
        text = path.read_text(encoding="utf-8")
        processed, headings = preprocess(text)
        all_md.append(processed)
        all_headings.extend(headings)
        print(f"  + {path.name}: {len(headings)} headings")

    md_text = "\n\n".join(all_md)

    md = markdown.Markdown(
        extensions=[
            "tables",
            "attr_list",
            "md_in_html",
            "sane_lists",
            "fenced_code",
        ],
        output_format="html5",
    )
    body = md.convert(md_text)

    # Add a plain-text data-title to each h1 for the running header.
    def h1_repl(m: re.Match) -> str:
        attrs, inner = m.group(1), m.group(2)
        plain = html.unescape(re.sub(r"<[^>]+>", "", inner)).strip()
        plain = re.sub(r"\s+", " ", plain)
        return f'<h1{attrs} data-title="{html.escape(plain, quote=True)}">{inner}</h1>'

    body = re.sub(r"<h1([^>]*)>(.*?)</h1>", h1_repl, body, flags=re.S)

    toc = build_toc(all_headings)

    doc = f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Edexcel International GCSE Biology 4BI1 — World-Highest Master Guide</title>
<meta name="author" content="World-Highest Master Guide">
<meta name="description" content="Complete exam-focused study guide for Pearson Edexcel International GCSE Biology 4BI1/4WBI1, specification points 1.1–5.20B.">
<meta name="keywords" content="Edexcel, IGCSE, Biology, 4BI1, 4WBI1, revision, past paper, mark scheme">
<style>{CSS}</style>
</head>
<body>
{COVER}
{LICENCE}
{toc}
{body}
</body>
</html>"""

    tmp_html = ROOT / ".build.html"
    tmp_html.write_text(doc, encoding="utf-8")

    print(f"Rendering {len(doc)/1024:.0f} KiB HTML ...")
    HTML(string=doc, base_url=str(ROOT)).write_pdf(str(OUT))
    print(f"Wrote {OUT} ({OUT.stat().st_size/1024/1024:.1f} MiB)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
