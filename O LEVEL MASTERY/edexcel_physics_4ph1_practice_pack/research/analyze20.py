#!/usr/bin/env python3
"""20-year corpus analysis for Edexcel IGCSE Physics.

Reads the plain-text extraction of all 2005-2025 4PH1 / 4PH0 / 4420
question papers, mark schemes and examiner reports. Produces aggregate
statistics only (no past-paper text is reproduced in the report).
"""
from __future__ import annotations

import json, os, re
from collections import Counter, defaultdict

ROOT = os.path.dirname(os.path.abspath(__file__))
TXT = os.path.join(ROOT, "text20")

FAMILIES = {"4ph1": "4PH1 (2017 spec)", "4ph0": "4PH0 (2011 spec)", "4420": "4420 (legacy)"}

# ---------------------------------------------------------------------------
# Command words
# ---------------------------------------------------------------------------
COMMANDS = [
    ("show that", "show that"), ("write down", "write down"),
    ("work out", "work out"), ("give two", "give"), ("give one", "give"),
    ("state two", "state"), ("state one", "state"),
    ("explain why", "explain"), ("explain how", "explain"),
    ("suggest why", "suggest"), ("suggest how", "suggest"),
    ("compare", "compare"), ("describe", "describe"), ("explain", "explain"),
    ("calculate", "calculate"), ("determine", "determine"),
    ("deduce", "deduce"), ("evaluate", "evaluate"), ("justify", "justify"),
    ("outline", "outline"), ("state", "state"), ("give", "give"),
    ("name", "name"), ("define", "define"), ("identify", "identify"),
    ("measure", "measure"), ("draw", "draw"), ("plot", "plot"),
    ("complete", "complete"), ("tick", "tick"), ("circle", "circle"),
    ("label", "label"), ("find", "find"), ("estimate", "estimate"),
    ("discuss", "discuss"), ("comment", "comment"), ("predict", "predict"),
    ("suggest", "suggest"), ("use", "use"),
]
CMD_RE = re.compile(r"\b(" + "|".join(re.escape(k) for k, _ in sorted(COMMANDS, key=lambda x: -len(x[0]))) + r")\b", re.I)
CMD_MAP = dict(COMMANDS)

# ---------------------------------------------------------------------------
# Topic keyword dictionary (weighted). Deliberately broad: it is a keyword
# coder, not a semantic classifier, and the report says so.
# ---------------------------------------------------------------------------
TOPICS = {
    "Forces & motion": {
        "force": 1, "acceleration": 2, "velocity": 2, "momentum": 2, "mass": 1,
        "weight": 1, "friction": 2, "moment": 2, "spring": 2, "hooke": 3,
        "speed": 1, "terminal": 2, "newton": 2, "collision": 2, "impulse": 2,
        "centre of gravity": 3, "parallelogram": 3, "vector": 2, "scalar": 2,
        "stopping distance": 3, "braking": 2, "air bag": 2, "crumple": 2,
        "resultant": 2, "free body": 3, "equilibrium": 1, "lever": 2, "gear": 2,
        "pulley": 2, "pressure": 1, "density": 1,
    },
    "Electricity": {
        "current": 2, "voltage": 2, "potential difference": 3, "resistance": 2,
        "charge": 2, "circuit": 2, "series": 2, "parallel": 2, "ohm": 3,
        "filament": 2, "diode": 2, "thermistor": 3, "ldr": 3, "resistor": 2,
        "fuse": 2, "plug": 2, "earth": 2, "static": 2, "electric field": 3,
        "coulomb": 2, "ampere": 2, "volt": 1, "battery": 1, "power": 1,
        "energy transferred": 1, "charge flow": 2, "electrostatic": 3,
        "live": 2, "neutral": 2, "insulation": 1, "double insulated": 3,
    },
    "Waves": {
        "wave": 2, "frequency": 2, "wavelength": 2, "amplitude": 2,
        "reflection": 2, "refraction": 2, "critical angle": 3, "total internal": 3,
        "lens": 2, "sound": 2, "ultrasound": 2, "seismic": 2, "earthquake": 2,
        "electromagnetic": 2, "infrared": 2, "ultraviolet": 2, "microwave": 2,
        "radio": 1, "x-ray": 2, "gamma": 1, "light": 1, "colour": 1,
        "oscilloscope": 3, "diffraction": 2, "doppler": 2, "optic": 2,
        "fibre": 3, "endoscope": 3, "echo": 2, "pulse": 1,
    },
    "Energy & resources": {
        "energy": 1, "work done": 2, "kinetic": 2, "gravitational potential": 3,
        "elastic potential": 3, "specific heat": 3, "latent": 2, "efficiency": 2,
        "renewable": 2, "fossil": 2, "coal": 1, "oil": 1, "gas": 1, "wind": 1,
        "solar": 1, "hydroelectric": 2, "geothermal": 2, "tidal": 2, "biomass": 2,
        "nuclear": 1, "turbine": 1, "generator": 1, "power station": 2,
        "conservation of energy": 3, "sankey": 2, "joule": 1, "watt": 1,
        "energy resource": 2, "fuel": 1, "pollution": 1, "carbon": 1,
        "electricity generation": 2, "national grid": 2,
    },
    "Solids, liquids & gases": {
        "density": 2, "pressure": 2, "boyle": 3, "charles": 3, "kelvin": 2,
        "absolute zero": 3, "specific latent": 3, "melting": 1, "boiling": 1,
        "evaporation": 2, "particle": 2, "gas law": 3, "ideal gas": 2,
        "conduction": 2, "convection": 2, "radiation": 2, "insulation": 1,
        "thermal": 2, "temperature": 1, "volume": 1, "molecule": 1,
        "brownian": 2, "diffusion": 1, "sublimation": 1, "condensation": 1,
        "manometer": 2, "barometer": 2, "hydraulic": 2, "upthrust": 2,
    },
    "Magnetism & electromagnetism": {
        "magnet": 2, "magnetic field": 3, "electromagnet": 3, "solenoid": 3,
        "motor": 2, "generator": 2, "induction": 2, "transformer": 2,
        "alternating": 2, "direct current": 2, "relay": 2, "loudspeaker": 2,
        "microphone": 2, "fleming": 3, "coil": 1, "iron core": 2,
        "turns ratio": 3, "step-up": 2, "step down": 2, "national grid": 2,
        "cathode ray": 2, "oscilloscope": 1, "electric motor": 2,
    },
    "Radioactivity & particles": {
        "radioactive": 2, "nucleus": 2, "proton": 1, "neutron": 1, "electron": 1,
        "isotope": 2, "alpha": 2, "beta": 2, "gamma": 2, "decay": 2,
        "half-life": 3, "activity": 2, "becquerel": 2, "fission": 2,
        "fusion": 2, "background radiation": 3, "ionis": 2, "penetrat": 2,
        "deflect": 2, "atomic number": 3, "mass number": 3, "chain reaction": 3,
        "moderator": 2, "control rod": 2, "coolant": 1, "waste": 1,
    },
    "Astrophysics": {
        "universe": 2, "galaxy": 2, "star": 1, "solar system": 2, "planet": 1,
        "orbit": 2, "satellite": 2, "redshift": 3, "red shift": 3,
        "hubble": 3, "big bang": 3, "microwave background": 3, "cmb": 3,
        "light year": 3, "parallax": 2, "main sequence": 3, "supernova": 2,
        "white dwarf": 2, "black hole": 2, "nebula": 2, "comet": 1,
        "asteroid": 1, "exoplanet": 2, "spectrum": 1, "doppler": 2,
        "age of the universe": 3, "expansion": 2, "cosmic": 2,
    },
    "Practical & data skills": {
        "practical": 2, "apparatus": 2, "method": 1, "measure": 1,
        "uncertainty": 2, "error": 1, "repeat": 2, "average": 1,
        "accurate": 2, "precision": 2, "reliable": 2, "valid": 2,
        "variable": 2, "control": 1, "graph": 1, "table": 1, "axis": 2,
        "gradient": 2, "intercept": 2, "calibrat": 2, "zero error": 3,
        "resolution": 2, "range": 1, "anomalous": 2, "line of best fit": 3,
        "conclusion": 1, "hypothesis": 1, "risk": 1, "safety": 1,
    },
}
TOPIC_RES = {t: re.compile(r"\b(" + "|".join(re.escape(k) for k in kws) + r")", re.I)
             for t, kws in TOPICS.items()}
TOPIC_WEIGHT = {t: kws for t, kws in TOPICS.items()}

# ---------------------------------------------------------------------------
# Examiner-report issue categories
# ---------------------------------------------------------------------------
ER_CATEGORIES = {
    "Command word / question reading": r"command word|did not (read|address|answer the question)|misread|not answer(ed)? the question|failed to (read|address)|did not follow|ignore(d)? the instruction|rubric",
    "Units & unit conversion": r"\bunit(s)?\b|convert|conversion|\bcm\b|\bmm\b|\bkm\b|\bmA\b|\bkN\b|\bMJ\b|\bkW\b",
    "Rounding & significant figures": r"significant figure|decimal place|round(ed|ing)?\b|standard form",
    "Rearranging & calculation": r"rearrang|substitut|calculation|arithmetic|calculator|equation|formula",
    "Working & method": r"working|show(ing)? (your )?working|method|steps",
    "Graphs & tables": r"graph|axis|axes|plot|gradient|intercept|scale|table",
    "Practical & apparatus": r"practical|apparatus|equipment|measurement|repeat|average|calibrat|zero error",
    "Explanation & mechanism": r"explain|explanation|because|reason|mechanism|link(ed|ing)?|cause",
    "Terminology & definitions": r"term|definition|vocabulary|wording|describe|name",
    "Careless / rushed": r"careless|rushed|not read|did not check|transcri|copying|mis-cop|slip",
    "Context & application": r"context|apply|application|unfamiliar|real[- ]world|situation",
    "Maths & graph skills": r"math|numeracy|proportional|inversely|directly proportional|ratio",
}
ER_RES = {k: re.compile(v, re.I) for k, v in ER_CATEGORIES.items()}

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------
def read(path):
    try:
        return open(path, errors="ignore").read()
    except OSError:
        return ""


def parse_name(fn):
    # 2024__jun24__jun24-4ph1-1p-qp.txt
    m = re.match(r"(\d{4})__([a-z]{3}\d{2})__([a-z]{3}\d{2})-(4420|4ph0|4ph1)-(.+)-(\w+)\.txt$", fn)
    if not m:
        return None
    year, session, _, fam, paper, typ = m.groups()
    return {"year": int(year), "session": session, "family": fam.lower(),
            "paper": paper.lower(), "type": typ.lower(), "file": fn}


def clean(s):
    s = re.sub(r"DO NOT WRITE IN THIS AREA", " ", s)
    s = re.sub(r"DO NOT WRITE IN THIS AREA", " ", s)
    s = re.sub(r"\*P\d+[A-Z]?\d*\*", " ", s)
    s = re.sub(r"Turn over", " ", s)
    s = re.sub(r"\s+", " ", s)
    return s.strip()


def mark_parts(text):
    """Return (marks, window) for each mark allocation found."""
    out = []
    lines = text.splitlines()
    buf = []
    for line in lines:
        s = " ".join(line.split())
        if not s:
            continue
        if "Total for" in s:
            # question boundary resets the running buffer
            buf = []
            continue
        m = re.search(r"\((\d{1,2})\)\s*$", s)
        if m and 1 <= int(m.group(1)) <= 10 and len(s) < 300:
            win = clean(" ".join(buf[-12:]))[-900:]
            out.append((int(m.group(1)), win))
            buf = []
        else:
            buf.append(s)
    return out


def total_from_totals(text):
    vals = [int(x) for x in re.findall(r"Total for Question\s+\d+\s*=\s*(\d+)\s*marks?", text, re.I)]
    return sum(vals), len(vals)


def command_of(window):
    matches = list(CMD_RE.finditer(window))
    if not matches:
        return "other/none"
    # nearest command word to the mark, but prefer an explicit multi-word verb
    last = matches[-1]
    return CMD_MAP.get(last.group(1).lower(), last.group(1).lower())


def topic_of(window):
    scores = {}
    for t, rx in TOPIC_RES.items():
        hits = rx.findall(window.lower())
        if not hits:
            continue
        w = TOPIC_WEIGHT[t]
        score = sum(w.get(h.lower(), 1) for h in hits)
        scores[t] = score
    if not scores:
        return "Other / mixed"
    best = max(scores.values())
    winners = [t for t, s in scores.items() if s == best]
    return winners[0] if len(winners) == 1 else "Other / mixed"


# ---------------------------------------------------------------------------
# Run
# ---------------------------------------------------------------------------
files = [parse_name(f) for f in sorted(os.listdir(TXT)) if f.endswith(".txt")]
files = [f for f in files if f]
stats = {
    "papers": [], "commands": Counter(), "commands_by_family": defaultdict(Counter),
    "marks": Counter(), "marks_by_family": defaultdict(Counter),
    "topics": Counter(), "topics_by_family": defaultdict(Counter),
    "marks_by_topic": Counter(), "marks_by_topic_family": defaultdict(Counter),
    "parts_by_family": Counter(), "coverage": {},
    "commands_by_paper": defaultdict(Counter), "marks_by_topic_paper": defaultdict(Counter),
    "marks_by_paper": defaultdict(Counter), "parts_by_paper": Counter(),
}

for meta in files:
    text = read(os.path.join(TXT, meta["file"]))
    if meta["type"] == "qp":
        parts = mark_parts(text)
        total, nq = total_from_totals(text)
        rec = dict(meta)
        rec["parts"] = len(parts)
        rec["part_marks"] = sum(m for m, _ in parts)
        rec["paper_total"] = total
        rec["questions"] = nq
        rec["word_count"] = len(text.split())
        stats["papers"].append(rec)
        for m, win in parts:
            c = command_of(win)
            t = topic_of(win)
            ptype = meta["paper"] + ("-R" if meta["paper"].endswith("r") else "")
            stats["commands"][c] += 1
            stats["commands_by_family"][meta["family"]][c] += 1
            stats["commands_by_paper"][ptype][c] += 1
            stats["marks"][m] += 1
            stats["marks_by_family"][meta["family"]][m] += 1
            stats["marks_by_paper"][ptype][m] += 1
            stats["topics"][t] += 1
            stats["topics_by_family"][meta["family"]][t] += 1
            stats["marks_by_topic"][t] += m
            stats["marks_by_topic_family"][meta["family"]][t] += m
            stats["marks_by_topic_paper"][ptype][t] += m
            stats["parts_by_family"][meta["family"]] += 1
            stats["parts_by_paper"][ptype] += 1

# coverage by family/type
for meta in files:
    key = (meta["family"], meta["type"])
    stats["coverage"].setdefault(f"{key[0]}-{key[1]}", 0)
    stats["coverage"][f"{key[0]}-{key[1]}"] += 1

# Examiner reports: sentence-level issue coding
er_hits = Counter()
er_examples = defaultdict(list)
er_files = [f for f in files if f["type"] == "er"]
for meta in er_files:
    text = read(os.path.join(TXT, meta["file"]))
    text = re.sub(r"\s+", " ", text)
    sentences = re.split(r"(?<=[.!?])\s+", text)
    for s in sentences:
        if len(s) < 30 or len(s) > 600:
            continue
        low = s.lower()
        if "candidate" not in low and "centre" not in low and "student" not in low:
            continue
        for cat, rx in ER_RES.items():
            if rx.search(s):
                er_hits[cat] += 1
                if len(er_examples[cat]) < 8:
                    q = s.strip()
                    if q not in er_examples[cat]:
                        er_examples[cat].append(q)

# Mark-scheme tolerance grammar
ms_stats = Counter()
for meta in [f for f in files if f["type"] == "ms"]:
    text = read(os.path.join(TXT, meta["file"]))
    low = text.lower()
    for key, rx in {
        "allow": r"\ballow(ed)?\b", "ignore": r"\bignore(d)?\b",
        "reject/do not accept": r"\breject\b|do not accept|not accepted",
        "ecf": r"\becf\b|error carried forward",
        "condone": r"\bcondone\b", "or": r"\bor\b",
        "must": r"\bmust\b", "unit": r"\bunit\b",
        "sig fig": r"significant figure|s\.f\.|sf\b",
        "M1/A1/B1": r"\b[MAB]\d\b", "marks column": r"\b[123]\b",
    }.items():
        ms_stats[key] += len(re.findall(rx, low))

# Normalise counters for JSON
def norm(c):
    return dict(sorted(c.items(), key=lambda kv: (-kv[1], str(kv[0]))))

out = {
    "papers": stats["papers"],
    "commands": norm(stats["commands"]),
    "commands_by_family": {k: norm(v) for k, v in stats["commands_by_family"].items()},
    "marks": {str(k): v for k, v in sorted(stats["marks"].items())},
    "marks_by_family": {k: {str(a): b for a, b in sorted(v.items())} for k, v in stats["marks_by_family"].items()},
    "topics": norm(stats["topics"]),
    "topics_by_family": {k: norm(v) for k, v in stats["topics_by_family"].items()},
    "marks_by_topic": norm(stats["marks_by_topic"]),
    "marks_by_topic_family": {k: norm(v) for k, v in stats["marks_by_topic_family"].items()},
    "parts_by_family": dict(stats["parts_by_family"]),
    "coverage": stats["coverage"],
    "commands_by_paper": {k: norm(v) for k, v in stats["commands_by_paper"].items()},
    "marks_by_topic_paper": {k: norm(v) for k, v in stats["marks_by_topic_paper"].items()},
    "marks_by_paper": {k: {str(a): b for a, b in sorted(v.items())} for k, v in stats["marks_by_paper"].items()},
    "parts_by_paper": dict(stats["parts_by_paper"]),
    "er_hits": norm(er_hits),
    "er_examples": {k: v for k, v in er_examples.items()},
    "ms_stats": dict(ms_stats),
}
json.dump(out, open(os.path.join(ROOT, "analysis20.json"), "w"), indent=1)

# Console summary
print("QP files", len([p for p in stats["papers"]]))
print("Coverage", stats["coverage"])
print("Commands", stats["commands"].most_common(15))
print("Marks", sorted(stats["marks"].items()))
print("Topics", stats["topics"].most_common())
print("ER", er_hits.most_common())
print("MS", ms_stats.most_common(8))
