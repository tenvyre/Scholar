#!/usr/bin/env python3
"""Build the data file used by the O LEVEL MASTERY companion app.

Run with the existing WeasyPrint venv because it already has the Markdown
package used by both PDF builders:

    'edexcel_bio_4bi1_master/.venv/bin/python' tools/build_app_data.py

The exporter is deliberately read-only. It does not touch the PDFs or the
source Markdown. It validates that every question has a matching mark scheme
and that the published totals still hold before writing data/app-data.json.
"""
from __future__ import annotations

import hashlib
import html
import json
import re
import sys
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import quote

try:
    import markdown
except ImportError:
    sys.exit(
        "Markdown is not installed. Run this exporter with the existing venv:\n"
        "  '/home/tawhid/O LEVEL MASTERY/edexcel_bio_4bi1_master/.venv/bin/python' "
        "tools/build_app_data.py"
    )

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "data" / "app-data.json"

PHYSICS = ROOT / "edexcel_physics_4ph1_practice_pack"
BIOLOGY = ROOT / "edexcel_bio_4bi1_practice_pack"
PHYSICS_MASTER = ROOT / "edexcel_physics_4ph1_master"
BIOLOGY_MASTER = ROOT / "edexcel_bio_4bi1_master"

Q_RE = re.compile(r"@@Q\s+([^\n]+)\n(.*?)\n@@END", re.S)
A_RE = re.compile(r"@@A\s+([^\n]+)\n(.*?)\n@@END", re.S)
META_RE = re.compile(r'(\w+)=(?:"([^"]*)"|(\S+))')
FIG_RE = re.compile(r"\[\[FIG:([^|\]]+)\|([^\]]+)\]\]")

# Part markers are only recognised at the start of a line so that prose such as
# "the graph in (a)" stays inside its part. Lowercase a-h covers the a-e exam
# convention plus the (f)/(g) parts used by the full mock papers.
PART_LETTERS = "abcdefgh"
PART_MARKER_RE = re.compile(
    rf"^(?:\*\*\(([{PART_LETTERS}])\)\*\*|\(([{PART_LETTERS}])\)|\*\*([{PART_LETTERS}])\*\*|([{PART_LETTERS}])\))[ \t]*",
    re.M,
)
PART_MARK_TAG_RE = re.compile(r"\*\*\((\d+)\)\*\*")

# Build counters, reset by main() so the module can be imported safely.
PART_STATS = {
    "parents": 0,
    "parts": 0,
    "stems": 0,
    "empty_stems": 0,
    "skipped_sum": 0,
    "skipped_tag": 0,
    "answer_fallback": 0,
    "skipped": [],
}

SECTIONS = {
    "physics": [
        ("diagnostic", "Diagnostic", "01_diag_q.md", "01_diag_a.md", "Find the gaps first: a short mixed paper across the whole course."),
        ("rank1", "Rank 1", "02_rank1_q.md", "02_rank1_a.md", "Automatic marks: recall, units, definitions and one-step ideas."),
        ("rank2", "Rank 2", "03_rank2_q.md", "03_rank2_a.md", "Standard exam questions: routine calculations and short explanations."),
        ("rank3", "Rank 3", "04_rank3_q.md", "04_rank3_a.md", "Harder questions: multi-step calculations, practicals and comparisons."),
        ("rank4", "Rank 4", "05_rank4_q.md", "05_rank4_a.md", "Grade 8–9 territory: unfamiliar contexts and developed explanations."),
        ("rank5", "Rank 5", "06_rank5_q.md", "06_rank5_a.md", "Synoptic questions: cross-topic, data-heavy and evaluative."),
        ("mock1p", "Mock 1P", "07_mock1p_q.md", "07_mock1p_a.md", "A full Paper 1P mock: 110 marks in 2 hours."),
        ("mock2p", "Mock 2P", "08_mock2p_q.md", "08_mock2p_a.md", "A full Paper 2P mock: 70 marks in 1 hour 15 minutes."),
        ("practical", "Practicals", "09_practical_q.md", "09_practical_a.md", "All 13 core practicals, written as exam questions."),
        ("visual", "Visual skills", "11_visual_q.md", "11_visual_a.md", "Graphs, circuits, rays and fields: the diagram-reading paper."),
        ("clinic_a", "Clinic A", "12_gap_q.md", "12_gap_a.md", "Specification-gap clinic A: the content the first edition missed."),
        ("clinic_b", "Clinic B", "15_clinic_b_q.md", "15_clinic_b_a.md", "Specification-gap clinic B: the remaining specification points."),
    ],
    "biology": [
        ("diagnostic", "Diagnostic", "01_diag_q.md", "01_diag_a.md", "Find the gaps first: a short mixed paper across the whole course."),
        ("rank1", "Rank 1", "02_rank1_q.md", "02_rank1_a.md", "Automatic marks: recall, definitions, named structures and units."),
        ("rank2", "Rank 2", "03_rank2_q.md", "03_rank2_a.md", "Standard exam questions: routine explanations and calculations."),
        ("rank3", "Rank 3", "04_rank3_q.md", "04_rank3_a.md", "Harder questions: multi-step answers, practicals and B-only content."),
        ("rank4", "Rank 4", "05_rank4_q.md", "05_rank4_a.md", "Grade 8–9 territory: unfamiliar contexts and 5-mark chains."),
        ("rank5", "Rank 5", "06_rank5_q.md", "06_rank5_a.md", "Synoptic questions: cross-topic, data-heavy and evaluative."),
        ("mock1b", "Mock 1B", "07_mock1b_q.md", "07_mock1b_a.md", "A full Paper 1B mock: 110 marks in 2 hours."),
        ("mock2b", "Mock 2B", "08_mock2b_q.md", "08_mock2b_a.md", "A full Paper 2B mock: 70 marks in 1 hour 15 minutes."),
        ("practical", "Practicals", "09_practical_q.md", "09_practical_a.md", "All 14 core practicals, written as exam questions."),
        ("visual", "Visual skills", "11_visual_q.md", "11_visual_a.md", "Cells, leaf, heart, nephron, genetics and ecology diagrams."),
    ],
}

MOCK_INFO = {
    "mock1p": {"paper": "1P", "label": "Paper 1P", "minutes": 120},
    "mock2p": {"paper": "2P", "label": "Paper 2P", "minutes": 75},
    "mock1b": {"paper": "1B", "label": "Paper 1B", "minutes": 120},
    "mock2b": {"paper": "2B", "label": "Paper 2B", "minutes": 75},
}

TOPIC_INFO = {
    "physics": {
        "Forces & motion": "Motion graphs, forces, momentum, moments and the core practicals that measure motion.",
        "Electricity": "Charge, current, potential difference, resistance, circuits, mains electricity and electrical power.",
        "Waves": "Wave properties, reflection, refraction, lenses, the electromagnetic spectrum and sound.",
        "Energy & resources": "Energy stores and transfers, efficiency, power, heating and the trade-offs between energy resources.",
        "Solids, liquids & gases": "Density, pressure, particle behaviour, specific heat capacity, latent heat and the gas laws.",
        "Magnetism & electromagnetism": "Magnetic fields, electromagnets, motors, electromagnetic induction and transformers.",
        "Radioactivity & particles": "Atomic structure, ionising radiation, half-life, fission, fusion and the Standard Model.",
        "Astrophysics": "Gravity, orbits, stellar evolution, red-shift, the Big Bang and the cosmic microwave background.",
        "Practical & data skills": "Variables, graphs, units, apparatus and the practical skills assessed across both papers.",
        "Mixed / synoptic": "Questions that deliberately join two topic areas, or test a method that spans the course.",
    },
    "biology": {
        "Nature & variety": "The characteristics of life and the differences between plants, animals, fungi, protoctists, bacteria and viruses.",
        "Structures & functions": "Cells, enzymes, nutrition, respiration, gas exchange, transport, excretion, coordination and homeostasis.",
        "Reproduction & inheritance": "Reproduction, DNA, inheritance, cell division, variation and genetic technology.",
        "Ecology & environment": "Ecosystems, energy flow, nutrient cycles, populations, human impact and conservation.",
        "Biological resources": "Food production, selective breeding, genetic modification, cloning, fermentation and biotechnology.",
        "Practical & data skills": "CORMS, variables, graphs, units, apparatus and the 14 core practicals.",
        "Mixed / synoptic": "Questions that deliberately join two topic areas, or test a method that spans the course.",
    },
}

MAIN_TOPICS = {
    "physics": [
        "Forces & motion", "Electricity", "Waves", "Energy & resources",
        "Solids, liquids & gases", "Magnetism & electromagnetism",
        "Radioactivity & particles", "Astrophysics", "Practical & data skills",
    ],
    "biology": [
        "Nature & variety", "Structures & functions", "Reproduction & inheritance",
        "Ecology & environment", "Biological resources", "Practical & data skills",
    ],
}

MANUAL_GLOSSARY = {
    "physics": {
        "scalar": "A quantity with magnitude only, such as mass, distance or speed.",
        "vector": "A quantity with both magnitude and direction, such as force, velocity or displacement.",
        "resultant force": "The single force that has the same effect as all the forces acting on an object combined.",
        "terminal velocity": "The constant velocity reached when the resistive force on a falling object equals its weight, so the resultant force is zero.",
        "specific heat capacity": "The energy needed to raise the temperature of 1 kg of a substance by 1 °C.",
        "latent heat": "The energy needed to change the state of 1 kg of a substance without changing its temperature.",
        "half-life": "The time taken for the activity of a radioactive source, or the number of undecayed nuclei, to halve.",
        "red-shift": "The increase in wavelength of light from a source moving away from the observer.",
        "critical angle": "The angle of incidence inside a denser medium for which the angle of refraction is 90°.",
        "efficiency": "Useful energy or power output divided by total energy or power input, usually written as a percentage.",
        "density": "Mass per unit volume, measured in kg/m³.",
        "pressure": "Force per unit area, measured in pascals (Pa).",
        "moment": "The turning effect of a force: force multiplied by the perpendicular distance from the pivot.",
        "momentum": "Mass multiplied by velocity, measured in kg m/s.",
        "Hooke's law": "The extension of a spring is directly proportional to the force applied, provided the limit of proportionality is not exceeded.",
        "Ohm's law": "The current through a conductor is directly proportional to the potential difference across it, provided temperature is constant.",
        "electromagnetic induction": "The production of a potential difference in a conductor when it experiences a changing magnetic field.",
        "transformer": "A device that changes the size of an alternating potential difference using two coils on an iron core.",
        "red giant": "A late stage of a star in which the outer layers expand and cool after the hydrogen fuel in the core is used up.",
        "supernova": "The explosive collapse of a massive star at the end of its life, which can leave a neutron star or black hole.",
    },
    "biology": {
        "enzyme": "A biological catalyst — a protein that speeds up a reaction without being used up.",
        "denaturation": "A permanent change in an enzyme's active site caused by high temperature or extreme pH, so the substrate no longer fits.",
        "active site": "The specific region of an enzyme where the substrate binds and the reaction takes place.",
        "substrate": "The molecule that an enzyme acts on.",
        "osmosis": "The movement of water molecules from a region of higher water potential to a region of lower water potential through a partially permeable membrane.",
        "diffusion": "The net movement of particles from a region of higher concentration to a region of lower concentration.",
        "active transport": "The movement of particles against a concentration gradient using energy from respiration.",
        "transpiration": "The loss of water vapour from the leaves of a plant, mainly through the stomata.",
        "allele": "Different versions of the same gene.",
        "gene": "A section of DNA that codes for a particular protein or characteristic.",
        "homozygous": "Having two identical alleles for a particular gene.",
        "heterozygous": "Having two different alleles for a particular gene.",
        "genotype": "The combination of alleles an organism has for a characteristic.",
        "phenotype": "The observable characteristic of an organism, produced by genotype and environment.",
        "mitosis": "Cell division that produces two genetically identical diploid cells, used for growth and repair.",
        "meiosis": "Cell division that produces four genetically different haploid gametes.",
        "natural selection": "The process by which organisms with advantageous inherited characteristics are more likely to survive and reproduce.",
        "ecosystem": "A community of organisms interacting with each other and their physical environment.",
        "quadrat": "A square frame used to sample the organisms in a known area.",
        "trophic level": "A feeding level in a food chain, such as producer, primary consumer or secondary consumer.",
        "homeostasis": "The maintenance of a stable internal environment despite changes outside the body.",
        "negative feedback": "A control mechanism in which a change is detected and a response reverses that change.",
        "correlation": "A relationship between two variables; it does not by itself prove causation.",
        "reliable": "Repeatable and consistent: repeating the measurement gives similar results.",
        "valid": "The experiment tests what it claims to test and controls the relevant variables.",
    },
}

REFERENCE_LIMITS = {
    "physics": [
        "The pack covers the 2005–November 2025 corpus, not the June 2026 papers.",
        "Five examiner-report files in the corpus are missing or corrupt, so the aggregate is a lower bound.",
        "The analysis is frequency-based; Pearson does not publish per-question difficulty statistics.",
        "Questions and mark schemes are original and single-author. They have not been externally moderated.",
        "Grade boundaries are published overall boundaries and move with the cohort.",
    ],
    "biology": [
        "The evidence base is the 4BI1 specification, four 2024–2025 mark schemes, 34 examiner reports and the SAMs — not a twenty-year frequency analysis.",
        "Questions and mark schemes are original and single-author. They have not been externally moderated.",
        "Grade boundaries are published overall boundaries and move with the cohort.",
    ],
}

GRADE_ORDER = ["9", "8", "7", "6", "5", "4", "3", "2", "1", "U"]


def meta_dict(s: str) -> dict:
    out = {}
    for m in META_RE.finditer(s):
        out[m.group(1).lower()] = m.group(2) if m.group(2) is not None else m.group(3)
    return out


def strip_md(value: str) -> str:
    value = re.sub(r"\[\[FIG:[^|\]]*\|([^\]]+)\]\]", r"\1", value)
    value = re.sub(r"!\[[^\]]*\]\([^)]*\)", "", value)
    value = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", value)
    value = value.replace("**", "").replace("__", "")
    value = re.sub(r"(?<!\*)\*([^*]+?)\*(?!\*)", r"\1", value)
    value = value.replace("`", "")
    value = re.sub(r"<[^>]+>", "", value)
    value = html.unescape(value)
    return re.sub(r"\s+", " ", value).strip()


def md_inline(value: str) -> str:
    value = html.escape(value, quote=False)
    value = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", value)
    value = re.sub(r"(?<!\*)\*([^*]+?)\*(?!\*)", r"<em>\1</em>", value)
    value = re.sub(r"`([^`]+)`", r"<code>\1</code>", value)
    return value


def file_url(rel: str) -> str:
    return "/files/" + quote(rel.replace("\\", "/"), safe="/")


def figure_html(match: re.Match, project_name: str) -> str:
    rel = match.group(1).strip()
    caption = match.group(2).strip()
    url = file_url(f"{project_name}/{rel}")
    alt = strip_md(caption)[:180]
    return (
        f'\n<figure class="q-figure"><a class="fig-link" href="{url}" target="_blank" rel="noopener">'
        f'<img src="{url}" alt="{html.escape(alt, quote=True)}" decoding="async"></a>'
        f"<figcaption>{md_inline(caption)}</figcaption></figure>\n"
    )


def render_md(text: str, project_name: str, mark_scheme: bool = False) -> str:
    text = FIG_RE.sub(lambda m: figure_html(m, project_name), text.strip())
    out = markdown.markdown(
        text,
        extensions=["tables", "sane_lists", "md_in_html"],
        output_format="html5",
    )
    if mark_scheme:
        out = re.sub(
            r"\[1\]",
            '<span class="ms-mark" title="1 mark">1</span>',
            out,
        )
    return out


def plain_question(text: str) -> str:
    def repl(m: re.Match) -> str:
        return f"[Figure: {strip_md(m.group(2))}]"
    text = FIG_RE.sub(repl, text)
    return text.strip()


def extract_mark_points(answer_md: str) -> list[dict]:
    text = answer_md.replace("**[1]**", "[1]")
    text = FIG_RE.sub("", text)
    points: list[str] = []
    last = 0
    for m in re.finditer(r"\[1\]", text):
        chunk = text[last:m.start()]
        last = m.end()
        chunk = chunk.strip()
        if not chunk:
            continue
        # Keep the final coherent line group: mark-scheme lines often build
        # across two or three lines, so join rather than dropping the method.
        lines = [ln.strip() for ln in chunk.splitlines() if ln.strip()]
        if not lines:
            continue
        chunk = " ".join(lines)
        chunk = re.sub(r"^(?:[-*]|\d+[.)])\s+", "", chunk)
        chunk = re.sub(r"^\*\*\([a-z]\)\*\*\s*", "", chunk)
        chunk = re.sub(r"^\([a-z]\)\s*", "", chunk)
        chunk = re.sub(r"^(?:Any one|Any two|Any three|Either)\s*(?:of)?:?\s*", "", chunk, flags=re.I)
        chunk = re.sub(r"\s*\.?\s*\*?Allow ecf.*$", "", chunk, flags=re.I)
        chunk = re.sub(r"\s*\.?\s*\*?Allow .*?\.?$", "", chunk)
        chunk = chunk.strip(" ;:.-")
        if len(chunk) < 2:
            continue
        if len(chunk) > 280:
            chunk = chunk[:277].rsplit(" ", 1)[0] + "…"
        points.append(chunk)
    # Some schemes put all the credit in one paragraph. Keep a fallback so the
    # learner can still self-mark with a score selector rather than seeing an
    # empty checklist.
    seen: set[str] = set()
    clean: list[dict] = []
    for point in points:
        key = point.lower()
        if key in seen:
            continue
        seen.add(key)
        clean.append({"text": strip_md(point), "html": md_inline(point)})
    return clean[:12]


def _last_mark_tag(text: str):
    """Return the final match of a **(n)** tag, or None."""
    last = None
    for last in PART_MARK_TAG_RE.finditer(text):
        pass
    return last


def part_marks(text: str) -> int | None:
    """Return the trailing mark tag on a part, or None if it is missing.

    The tag must be the last real content: a figure that closes the question
    may follow it (visual-skills parts often end with the grid they refer to).
    """
    last = _last_mark_tag(text)
    if last is None:
        return None
    tail = FIG_RE.sub("", text[last.end():])
    if tail.strip():
        return None
    return int(last.group(1))


def strip_part_mark(text: str) -> str:
    """Remove the trailing mark tag so the prompt is only the question."""
    last = _last_mark_tag(text)
    if last is None:
        return text.strip()
    out = text[:last.start()] + text[last.end():]
    out = re.sub(r"\n{3,}", "\n\n", out)
    return out.strip()


def split_question_parts(body: str) -> tuple[str, list[dict]]:
    """Split a question body into its stem and labelled parts.

    Returns (stem, parts) where each part is {"label", "marks", "text"}.
    The stem is everything before the first marker and is left untouched.
    """
    markers = list(PART_MARKER_RE.finditer(body))
    if not markers:
        return body.strip(), []
    stem = body[:markers[0].start()].strip()
    parts = []
    for i, marker in enumerate(markers):
        end = markers[i + 1].start() if i + 1 < len(markers) else len(body)
        letter = next(g for g in marker.groups() if g)
        text = body[marker.end():end].strip()
        parts.append({"label": f"({letter})", "marks": part_marks(text), "text": text})
    return stem, parts


def split_answer_parts(abody: str, labels: list[str]) -> dict[str, str] | None:
    """Split an answer body on the same labels as the question.

    Returns None when the answer carries no part labels, so the caller can
    fall back to showing the whole answer against each part.
    """
    markers = list(PART_MARKER_RE.finditer(abody))
    if not markers:
        return None
    found: dict[str, str] = {}
    for i, marker in enumerate(markers):
        end = markers[i + 1].start() if i + 1 < len(markers) else len(abody)
        letter = next(g for g in marker.groups() if g)
        found.setdefault(f"({letter})", abody[marker.end():end].strip())
    if any(label not in found for label in labels):
        return None
    return found


def build_parts(body: str, abody: str, marks: int, project_name: str) -> tuple[list[dict] | None, str, dict]:
    """Build the optional `parts` array for one parent question.

    Returns (parts, reason, stem). `parts` is None when the question should
    stay a single question; `reason` explains why: "single", "missing-tag",
    "mark-sum", or "" on success. `stem` carries the shared stem fields the
    client shows above each part; it is empty for questions with no stem.

    When an answer has no labels, every part gets the whole answer but an
    empty markPoints list: copying the parent's points into each part would
    double-count the same marks.
    """
    stem_md, parts = split_question_parts(body)
    if len(parts) < 2:
        return None, "single", {}
    if any(part["marks"] is None for part in parts):
        return None, "missing-tag", {}
    if sum(part["marks"] for part in parts) != marks:
        return None, "mark-sum", {}
    stem_md = stem_md.strip()
    stem = {
        "stemMarkdown": stem_md,
        "stemHtml": render_md(stem_md, project_name) if stem_md else "",
        "stemPlain": strip_md(stem_md) if stem_md else "",
    }
    labels = [part["label"] for part in parts]
    answer_map = split_answer_parts(abody, labels)
    out = []
    for part in parts:
        prompt_md = strip_part_mark(part["text"])
        if answer_map is None:
            answer_md = abody.strip()
            points: list[dict] = []
        else:
            answer_md = answer_map[part["label"]]
            points = extract_mark_points(answer_md)
        out.append({
            "label": part["label"],
            "marks": part["marks"],
            "promptMarkdown": prompt_md,
            "promptHtml": render_md(prompt_md, project_name),
            "promptPlain": strip_md(prompt_md),
            "answerMarkdown": answer_md,
            "answerHtml": render_md(answer_md, project_name, mark_scheme=True),
            "answerPlain": strip_md(answer_md),
            "markPoints": points,
        })
    return out, ("answer-fallback" if answer_map is None else ""), stem


def topic_family(subject: str, topic: str) -> str:
    if topic in MAIN_TOPICS[subject]:
        return topic
    if subject == "physics":
        if topic.startswith("Radioactivity"):
            return "Radioactivity & particles"
        if topic.startswith("Magnetism"):
            return "Magnetism & electromagnetism"
        if topic.startswith("Energy"):
            return "Energy & resources"
    return "Mixed / synoptic"


def section_docs(subject: str, sec: tuple) -> list[dict]:
    sid, label, qfile, afile, _desc = sec
    proj = PHYSICS if subject == "physics" else BIOLOGY
    docs = []
    if (proj / qfile).exists():
        docs.append({
            "label": f"{label} — questions",
            "path": f"{proj.name}/{qfile}",
            "desc": f"Source question bank for {label.lower()}.",
            "kind": "md",
            "group": "Question banks",
        })
    if afile and (proj / afile).exists():
        docs.append({
            "label": f"{label} — mark scheme",
            "path": f"{proj.name}/{afile}",
            "desc": f"Mark scheme and credited points for {label.lower()}.",
            "kind": "md",
            "group": "Mark schemes",
        })
    return docs


def parse_reference(path: Path) -> dict:
    text = path.read_text()
    lines = text.splitlines()
    headings: list[tuple[int, int, str]] = []
    for i, line in enumerate(lines):
        m = re.match(r"^(#{2,3})\s+(.+?)\s*$", line)
        if m:
            headings.append((i, len(m.group(1)), m.group(2).strip()))

    def section_lines(title_part: str) -> list[str]:
        for idx, (start, level, title) in enumerate(headings):
            if level == 2 and title_part.lower() in title.lower():
                end = len(lines)
                for s2, l2, _ in headings[idx + 1:]:
                    if l2 <= 2:
                        end = s2
                        break
                return lines[start + 1:end]
        return []

    def table_rows(block: list[str]) -> list[list[str]]:
        rows = []
        for line in block:
            if not line.strip().startswith("|"):
                continue
            cells = [c.strip() for c in line.strip().strip("|").split("|")]
            if not cells or all(re.fullmatch(r":?-{2,}:?", c.replace(" ", "")) for c in cells):
                continue
            rows.append([strip_md(c) for c in cells])
        return rows

    equations = []
    eq_block = section_lines("Equation sheet") or section_lines("Formula bank")
    current = "Key equations"
    group_rows: list[list[str]] = []
    for line in eq_block:
        m = re.match(r"^###\s+(.+?)\s*$", line)
        if m:
            if group_rows:
                equations.append({"group": current, "rows": group_rows})
            current = strip_md(m.group(1))
            group_rows = []
        elif line.strip().startswith("|"):
            cells = [c.strip() for c in line.strip().strip("|").split("|")]
            if not cells or all(re.fullmatch(r":?-{2,}:?", c.replace(" ", "")) for c in cells):
                continue
            if strip_md(cells[0]).lower() in ("quantity", "relationship"):
                continue
            group_rows.append([strip_md(c) for c in cells])
    if group_rows:
        equations.append({"group": current, "rows": group_rows})

    command_words = []
    for row in table_rows(section_lines("Command words")):
        if row and row[0].lower() == "command":
            continue
        if len(row) >= 2:
            command_words.append({
                "command": row[0],
                "needs": row[1],
                "zero": row[2] if len(row) > 2 else "",
            })

    boundaries = []
    boundary_rows = table_rows(section_lines("Grade boundaries"))
    grade_header: list[str] = []
    for row in boundary_rows:
        if row and row[0].lower().startswith("series"):
            grade_header = row[1:]
            continue
        if not grade_header or len(row) < 2:
            continue
        if not re.match(r"^(?:June|Nov|Jan)\b", row[0], re.I):
            continue
        grades = {}
        for grade, value in zip(grade_header, row[1:]):
            if re.fullmatch(r"\d+", value):
                grades[grade] = int(value)
        if grades:
            boundaries.append({"series": row[0], "grades": grades})

    practicals = []
    for row in table_rows(section_lines("core practicals")):
        if row and row[0].lower() in ("spec", "practical"):
            continue
        if len(row) >= 3 and re.fullmatch(r"[\d.]+[A-Z]?", row[0]):
            practicals.append({"spec": row[0], "practical": row[1], "paper": row[2]})

    return {
        "equations": equations,
        "commandWords": command_words,
        "boundaries": boundaries,
        "practicals": practicals,
    }


def glossary_for(subject: str, master: Path) -> list[dict]:
    entries: dict[str, dict] = {}
    files = sorted(master.glob("*.md"))
    for path in files:
        text = path.read_text()
        blocks = re.findall(r"Complex Words Decoded.*?</div>", text, re.S)
        for block in blocks:
            rows = []
            for line in block.splitlines():
                line = line.strip()
                if not line.startswith("|"):
                    continue
                cells = [c.strip() for c in line.strip("|").split("|")]
                if not cells or all(re.fullmatch(r":?-{2,}:?", c.replace(" ", "")) for c in cells):
                    continue
                rows.append(cells)
            if not rows:
                continue
            header = [strip_md(c).lower() for c in rows[0]]
            if header and header[0] in ("word", "term"):
                rows = rows[1:]
            for cells in rows:
                if len(cells) < 2:
                    continue
                term = strip_md(cells[0])
                definition = strip_md(cells[1])
                example = strip_md(cells[2]) if len(cells) > 2 else ""
                if not term or not definition:
                    continue
                if term.lower() in ("word", "term", "…", "...") or len(term) > 70:
                    continue
                key = term.lower()
                if key in entries:
                    continue
                auto = (
                    path.name not in ("00_exam_mastery_and_practical_skills.md", "00_exam_mastery_and_corms.md")
                    and (len(term) >= 5 or term.isupper() or " " in term)
                )
                entries[key] = {
                    "term": term,
                    "definition": definition,
                    "example": example,
                    "source": path.name,
                    "auto": auto,
                }
    for term, definition in MANUAL_GLOSSARY.get(subject, {}).items():
        key = term.lower()
        if key not in entries:
            entries[key] = {
                "term": term,
                "definition": definition,
                "example": "",
                "source": "Core definition",
                "auto": len(term) >= 4 or term.isupper(),
            }
        else:
            entries[key]["definition"] = definition
            entries[key]["auto"] = True
    return sorted(entries.values(), key=lambda x: (x["term"].lower(), x["term"]))


def build_subject(subject: str) -> tuple[dict, list[dict], list[dict]]:
    proj = PHYSICS if subject == "physics" else BIOLOGY
    master = PHYSICS_MASTER if subject == "physics" else BIOLOGY_MASTER
    code = "4PH1" if subject == "physics" else "4BI1"
    name = "Physics" if subject == "physics" else "Biology"
    project_name = proj.name

    questions: list[dict] = []
    sections: list[dict] = []
    docs: list[dict] = []
    total_marks = 0
    order = 0
    seen_ids: set[str] = set()

    for sec in SECTIONS[subject]:
        sid, label, qfile, afile, desc = sec
        qpath = proj / qfile
        apath = proj / afile
        if not qpath.exists():
            raise SystemExit(f"Missing question file: {qpath}")
        if not apath.exists():
            raise SystemExit(f"Missing answer file: {apath}")
        qtext = qpath.read_text()
        atext = apath.read_text()
        qblocks = Q_RE.findall(qtext)
        ablocks = A_RE.findall(atext)
        answers = {}
        for meta_s, body in ablocks:
            meta = meta_dict(meta_s)
            answers[meta.get("id", "")] = (meta, body)
        if len(ablocks) != len(qblocks):
            raise SystemExit(f"{apath.name}: {len(qblocks)} questions but {len(ablocks)} answers")
        section_marks = 0
        section_qs = []
        for raw_meta, body in qblocks:
            meta = meta_dict(raw_meta)
            qid = meta.get("id", "")
            if not qid:
                raise SystemExit(f"{qfile}: question with no id")
            if qid in seen_ids:
                raise SystemExit(f"{qfile}: duplicate id {qid}")
            seen_ids.add(qid)
            if qid not in answers:
                raise SystemExit(f"{qfile}: {qid} has no matching mark scheme")
            ameta, abody = answers[qid]
            marks = int(meta.get("marks", "1"))
            amarks = int(ameta.get("marks", str(marks)))
            if marks != amarks:
                raise SystemExit(f"{qid}: question marks {marks} != answer marks {amarks}")
            section_marks += marks
            total_marks += marks
            order += 1
            topic = meta.get("topic", "").strip()
            family = topic_family(subject, topic)
            spec_tokens = [t.strip() for t in meta.get("spec", "").split(",") if t.strip()]
            q = {
                "key": f"{subject}:{qid}",
                "subject": subject,
                "id": qid,
                "section": sid,
                "sectionLabel": label,
                "rank": meta.get("rank", label),
                "marks": marks,
                "paper": meta.get("paper", "Both"),
                "topic": topic,
                "topicFamily": family,
                "spec": spec_tokens,
                "order": order,
                "suggestedMinutes": max(1, round(marks * 1.1)),
                "questionMarkdown": body.strip(),
                "questionHtml": render_md(body, project_name),
                "questionPlain": plain_question(body),
                "answerMarkdown": abody.strip(),
                "answerHtml": render_md(abody, project_name, mark_scheme=True),
                "answerPlain": plain_question(abody),
                "markPoints": extract_mark_points(abody),
                "hasFigure": bool(FIG_RE.search(body)),
            }
            parts, part_reason, stem = build_parts(body, abody, marks, project_name)
            if parts:
                q.update(stem)
                q["parts"] = parts
                PART_STATS["parents"] += 1
                PART_STATS["parts"] += len(parts)
                if stem["stemMarkdown"]:
                    PART_STATS["stems"] += 1
                else:
                    PART_STATS["empty_stems"] += 1
                if part_reason == "answer-fallback":
                    PART_STATS["answer_fallback"] += 1
            elif part_reason == "missing-tag":
                PART_STATS["skipped_tag"] += 1
                PART_STATS["skipped"].append(f"{qid} (part without a mark tag)")
            elif part_reason == "mark-sum":
                PART_STATS["skipped_sum"] += 1
                PART_STATS["skipped"].append(f"{qid} (part marks do not sum to {marks})")
            questions.append(q)
            section_qs.append(qid)

        mock = MOCK_INFO.get(sid)
        sections.append({
            "id": sid,
            "label": label,
            "description": desc,
            "count": len(qblocks),
            "marks": section_marks,
            "questions": section_qs,
            "qDoc": f"{project_name}/{qfile}",
            "aDoc": f"{project_name}/{afile}",
            "mock": mock,
        })
        docs.extend(section_docs(subject, sec))

    if subject == "physics":
        if len(questions) != 143 or total_marks != 598:
            raise SystemExit(f"Physics totals changed: {len(questions)} questions / {total_marks} marks (expected 143 / 598)")
    else:
        if len(questions) != 107 or total_marks != 500:
            raise SystemExit(f"Biology totals changed: {len(questions)} questions / {total_marks} marks (expected 107 / 500)")

    # Spec index and coverage.
    spec_path = (proj / "research" / ("spec_points_4ph1.json" if subject == "physics" else "spec_points.json"))
    spec_raw = json.loads(spec_path.read_text())
    spec_points = {}
    for key, value in spec_raw.items():
        if isinstance(value, dict):
            text = value.get("text", "")
            paper = value.get("paper", "")
        else:
            text = str(value)
            paper = ""
        spec_points[str(key)] = {"key": str(key), "text": text, "paper": paper, "questions": []}
    for q in questions:
        for token in q["spec"]:
            key = token.strip()
            if key not in spec_points and key.endswith("P"):
                maybe = key[:-1]
                if maybe in spec_points:
                    key = maybe
            if key in spec_points:
                spec_points[key]["questions"].append(q["id"])
    direct = sum(1 for p in spec_points.values() if p["questions"])
    total_spec = len(spec_points)
    if subject == "biology" and direct != total_spec:
        missing = [k for k, p in spec_points.items() if not p["questions"]]
        raise SystemExit(f"Biology coverage regressed: {direct}/{total_spec}; missing {missing[:10]}")
    if subject == "physics" and direct < 184:
        raise SystemExit(f"Physics direct coverage regressed: {direct}/{total_spec}")

    # Topic totals.
    topic_map: dict[str, dict] = {}
    for q in questions:
        for topic in {q["topic"], q["topicFamily"]}:
            if not topic:
                continue
            item = topic_map.setdefault(topic, {"name": topic, "count": 0, "marks": 0, "questions": []})
            if q["id"] not in item["questions"]:
                item["count"] += 1
                item["marks"] += q["marks"]
                item["questions"].append(q["id"])
    topics = []
    for name in MAIN_TOPICS[subject] + ["Mixed / synoptic"]:
        item = topic_map.get(name, {"name": name, "count": 0, "marks": 0, "questions": []})
        item["summary"] = TOPIC_INFO[subject].get(name, "")
        topics.append(item)

    # Key documents.
    pdf = proj / ("Edexcel_IGCSE_Physics_4PH1_TopScore_Practice_Pack.pdf" if subject == "physics" else "Edexcel_IGCSE_Biology_4BI1_TopScore_Practice_Pack.pdf")
    guide = master / ("Edexcel_IGCSE_Physics_4PH1_WorldHighest_MasterGuide.pdf" if subject == "physics" else "Edexcel_IGCSE_Biology_4BI1_WorldHighest_MasterGuide.pdf")
    key_docs = [
        ("Complete packs", "Full practice pack PDF", pdf, "Every question, mark scheme, worked solution and reference page, ready to print."),
        ("Complete packs", "Master guide PDF", guide, "The teaching companion: explanations, worked examples, examiner traps and specification coverage."),
        ("Trackers & audit", "Printable score tracker (CSV)", proj / "tracker.csv", "Digital score log matching the printable tracker in the pack."),
        ("Trackers & audit", "Pack README", proj / "README.md", "Build and verification notes for the practice pack."),
        ("Trackers & audit", "Pack audit", proj / "AUDIT.md", "Release checks and honest limitations."),
        ("Guide & reference", "Reference and equation sheet", proj / "14_reference.md", "Equations, command words, grade boundaries, coverage map and topic index."),
        ("Guide & reference", "Worked solutions", proj / "13_worked.md", "Full worked solutions for the calculation-heavy questions."),
        ("Guide & reference", "Read this first", proj / "00_front.md", "How to use the pack, what it contains and the evidence base."),
    ]
    if subject == "biology":
        key_docs.insert(3, ("Trackers & audit", "Core practicals summary", proj / "14_reference.md", "The 14 core practicals, with paper tags."))
    for group, label, path, desc in key_docs:
        if path.exists():
            docs.append({
                "label": label,
                "path": f"{path.parent.name}/{path.name}",
                "desc": desc,
                "kind": path.suffix.lstrip(".").lower(),
                "group": group,
            })

    # Master guide chapters.
    for path in sorted(master.glob("*.md")):
        if path.name == "STYLE.md":
            continue
        text = path.read_text()
        m = re.search(r"^#\s+(.+?)\s*$", text, re.M)
        title = m.group(1) if m else path.stem.replace("_", " ").title()
        docs.append({
            "label": title,
            "path": f"{master.name}/{path.name}",
            "desc": "Master guide chapter source.",
            "kind": "md",
            "group": "Master guide chapters",
        })

    docs.append({
        "label": "All figures",
        "path": f"{proj.name}/figures/",
        "desc": "Every diagram used by the visual-skills questions and the pack.",
        "kind": "dir",
        "group": "Research & figures",
    })
    docs.append({
        "label": "Research corpus",
        "path": f"{proj.name}/research/",
        "desc": "Specification extracts, mark schemes, examiner reports and source material behind the pack.",
        "kind": "dir",
        "group": "Research & figures",
    })
    docs.append({
        "label": "Master guide assets",
        "path": f"{master.name}/assets/",
        "desc": "Figures and source images used by the master guide.",
        "kind": "dir",
        "group": "Research & figures",
    })

    # De-duplicate docs by path while keeping the first human label.
    seen_docs = set()
    clean_docs = []
    for d in docs:
        if d["path"] in seen_docs:
            continue
        seen_docs.add(d["path"])
        p = ROOT / d["path"].rstrip("/")
        d["size"] = p.stat().st_size if p.exists() and p.is_file() else 0
        d["url"] = file_url(d["path"])
        clean_docs.append(d)

    glossary = glossary_for(subject, master)
    reference = parse_reference(proj / "14_reference.md")
    reference["limitations"] = REFERENCE_LIMITS[subject]
    reference["honesty"] = (
        "Original, single-author practice material. Not endorsed by Pearson and not a guarantee of a grade."
    )

    subject_obj = {
        "id": subject,
        "code": code,
        "name": name,
        "tagline": "Ranked practice, full mocks and a master guide." if subject == "physics" else "Specification-driven practice, full mocks and a master guide.",
        "questionCount": len(questions),
        "marks": total_marks,
        "sections": sections,
        "topics": topics,
        "specPoints": spec_points,
        "coverage": {
            "total": total_spec,
            "direct": direct,
            "embedded": total_spec - direct,
            "directIds": [k for k, p in spec_points.items() if p["questions"]],
        },
        "glossary": glossary,
        "reference": reference,
        "documents": clean_docs,
        "pdf": file_url(f"{pdf.parent.name}/{pdf.name}") if pdf.exists() else "",
        "guidePdf": file_url(f"{guide.parent.name}/{guide.name}") if guide.exists() else "",
        "projectDir": proj.name,
        "masterDir": master.name,
        "mockPapers": [
            {
                "id": sid,
                "label": MOCK_INFO[sid]["label"],
                "paper": MOCK_INFO[sid]["paper"],
                "minutes": MOCK_INFO[sid]["minutes"],
                "marks": next(s["marks"] for s in sections if s["id"] == sid),
                "count": next(s["count"] for s in sections if s["id"] == sid),
            }
            for sid in ("mock1p", "mock2p") if subject == "physics"
        ] or [
            {
                "id": sid,
                "label": MOCK_INFO[sid]["label"],
                "paper": MOCK_INFO[sid]["paper"],
                "minutes": MOCK_INFO[sid]["minutes"],
                "marks": next(s["marks"] for s in sections if s["id"] == sid),
                "count": next(s["count"] for s in sections if s["id"] == sid),
            }
            for sid in ("mock1b", "mock2b")
        ],
    }
    return subject_obj, questions, clean_docs


def load_config() -> dict:
    """Load configuration from config.json with sensible defaults."""
    config_file = ROOT / "config.json"
    defaults = {
        "ai": {
            "providerID": "opencode",
            "modelID": "deepseek-v4.1-flash-free",
            "variant": "max",
            "name": "DeepSeek V4.1 Flash Free",
            "context": 200000,
            "output": 32000,
            "cost": 0,
            "verified": "2026-12-13",
            "notes": [
                "The model runs through the local OpenCode service; the browser never receives a key.",
                "The free tier is rate-limited. When the limit is hit, the app shows the reset time and keeps self-marking available.",
                "Answers are sent to the OpenCode provider only when you press Check with AI. The app sends the question, mark scheme and your answer — not your name."
            ],
            "availableModels": []
        }
    }
    if config_file.exists():
        try:
            with config_file.open("r", encoding="utf-8") as f:
                user_config = json.load(f)
            for key, value in user_config.items():
                if key in defaults and isinstance(value, dict):
                    defaults[key].update(value)
                else:
                    defaults[key] = value
        except (json.JSONDecodeError, OSError):
            pass
    return defaults


def build_ai_info() -> dict:
    config = load_config()
    ai = config["ai"]
    return {
        "provider": "OpenCode" if ai["providerID"] == "opencode" else "OpenRouter",
        "providerID": ai["providerID"],
        "modelID": ai["modelID"],
        "model": ai["name"],
        "variant": ai["variant"],
        "context": ai["context"],
        "output": ai["output"],
        "cost": ai["cost"],
        "verified": ai.get("verified", "2026-12-13"),
        "notes": ai.get("notes", []),
    }


def main() -> int:
    if not PHYSICS.exists() or not BIOLOGY.exists():
        raise SystemExit("Run this from inside the O LEVEL MASTERY folder after moving the four Edexcel projects.")

    PART_STATS.update({
        "parents": 0,
        "parts": 0,
        "stems": 0,
        "empty_stems": 0,
        "skipped_sum": 0,
        "skipped_tag": 0,
        "answer_fallback": 0,
        "skipped": [],
    })

    physics, physics_qs, physics_docs = build_subject("physics")
    biology, biology_qs, biology_docs = build_subject("biology")

    all_files = [p for p in ROOT.rglob("*") if p.is_file()]
    total_bytes = sum(p.stat().st_size for p in all_files)

    data = {
        "schema": 1,
        "generatedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "product": {
            "name": "O LEVEL MASTERY",
            "subtitle": "Edexcel International GCSE Physics 4PH1 · Biology 4BI1",
            "edition": "2026",
            "description": "A single training system for the 4PH1 and 4BI1 Top-Score Practice Packs and Master Guides.",
            "totalQuestions": len(physics_qs) + len(biology_qs),
            "totalMarks": physics["marks"] + biology["marks"],
            "fileCount": len(all_files),
            "totalBytes": total_bytes,
        },
        "ai": build_ai_info(),
        "subjects": {"physics": physics, "biology": biology},
        "questions": physics_qs + biology_qs,
    }

    OUT.parent.mkdir(parents=True, exist_ok=True)
    payload = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    OUT.write_text(payload, encoding="utf-8")
    digest = hashlib.sha256(payload.encode("utf-8")).hexdigest()

    print(f"Wrote {OUT}")
    print(f"  schema       {data['schema']}")
    print(f"  questions    {len(physics_qs)} physics + {len(biology_qs)} biology = {data['product']['totalQuestions']}")
    print(f"  marks        {physics['marks']} physics + {biology['marks']} biology = {data['product']['totalMarks']}")
    print(f"  coverage     physics {physics['coverage']['direct']}/{physics['coverage']['total']} direct "
          f"({physics['coverage']['embedded']} embedded); biology {biology['coverage']['direct']}/{biology['coverage']['total']} direct")
    print(f"  glossary     {len(physics['glossary'])} physics + {len(biology['glossary'])} biology")
    print(f"  docs         {len(physics_docs)} physics + {len(biology_docs)} biology")
    print(f"  parts        {PART_STATS['parents']} questions with parts, {PART_STATS['parts']} parts total "
          f"({PART_STATS['skipped_sum']} skipped on mark sum, {PART_STATS['skipped_tag']} on missing tag, "
          f"{PART_STATS['answer_fallback']} answer fallback)")
    print(f"  stems        {PART_STATS['stems']} with text, {PART_STATS['empty_stems']} empty")
    for note in PART_STATS["skipped"]:
        print(f"  parts skip   {note}")
    print(f"  size         {len(payload.encode('utf-8')) / 1024:.1f} KB")
    print(f"  sha256       {digest}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
