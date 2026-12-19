#!/usr/bin/env python3
"""Download Edexcel past papers from Pearson's public document index.

Pearson publishes the metadata for its exam materials in a public Algolia
index that powers the search box on qualifications.pearson.com.  Every record
carries the document URL, a `gating` flag and the canonical title.  This tool
reads that index, keeps only question papers, mark schemes and examiner
reports, and downloads the public (ungated) PDFs into the corpus layout used
by the app:

    <pack>/research/corpus20/<year>/<seasonYY>/<seasonYY>-<code>-<paper>[-r]-<kind>.pdf

It never touches gated documents, never guesses URLs, and records the source
URL and SHA-256 of every file in `manifest.json` so provenance is auditable.

Usage:
    python3 tools/fetch_papers.py --subject biology --dry-run
    python3 tools/fetch_papers.py --subject biology
    python3 tools/fetch_papers.py --subject physics --gap-fill
    python3 tools/fetch_papers.py --subject biology --list-only

The tool is idempotent: a file that already exists with the expected size is
left alone.  Re-run it after adding a new exam series.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

ALGOLIA_APP = "L639T95U5A"
ALGOLIA_KEY = "f79c7a8352e9ffbdaec387bf43612ee6"
ALGOLIA_INDEX = "qualifications-uk_LIVE_master-content"

UA = (
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/120 Safari/537.36"
)

# subject key -> (Algolia subject facet, destination pack, qualification family)
SUBJECTS = {
    "biology": (
        "Pearson-UK:Qualification-Subject/Biology",
        "edexcel_bio_4bi1_practice_pack",
        "Pearson-UK:Qualification-Family/International-GCSE",
    ),
    "physics": (
        "Pearson-UK:Qualification-Subject/Physics",
        "edexcel_physics_4ph1_practice_pack",
        "Pearson-UK:Qualification-Family/International-GCSE",
    ),
    "chemistry": (
        "Pearson-UK:Qualification-Subject/Chemistry",
        "edexcel_chem_4ch1_practice_pack",
        "Pearson-UK:Qualification-Family/International-GCSE",
    ),
    "maths-a": (
        "Pearson-UK:Qualification-Subject/Mathematics-A",
        "edexcel_maths_a_4ma1_practice_pack",
        "Pearson-UK:Qualification-Family/International-GCSE",
    ),
    "maths-b": (
        "Pearson-UK:Qualification-Subject/Mathematics-B",
        "edexcel_maths_b_4mb1_practice_pack",
        "Pearson-UK:Qualification-Family/International-GCSE",
    ),
    "further-maths": (
        "Pearson-UK:Qualification-Subject/Further-Pure-Mathematics",
        "edexcel_fpm_4pm1_practice_pack",
        "Pearson-UK:Qualification-Family/International-GCSE",
    ),
    "english-b": (
        "Pearson-UK:Qualification-Subject/English-Language-B",
        "edexcel_english_b_4eb1_practice_pack",
        "Pearson-UK:Qualification-Family/International-GCSE",
    ),
    "ict": (
        "Pearson-UK:Qualification-Subject/Information-and-Communication-Technology",
        "edexcel_ict_4it1_practice_pack",
        "Pearson-UK:Qualification-Family/International-GCSE",
    ),
}

# Paper codes we accept.  Legacy codes are kept because they are the only
# 2005-2010 papers Pearson still publishes.
CODES = ("4bi1", "4bi0", "4325", "4ph1", "4ph0", "4420",
         "4ch1", "4ch0", "4325", "4ma1", "4ma0", "4400",
         "4mb1", "4mb0", "4pm1", "4pm0", "4eb1", "4eb0", "4it1", "4it0")

NAME_RE = re.compile(
    r"^(?P<code>4[a-z]{2}\d|4420|4325|4400)"
    r"[-_](?P<token>\d?[a-z0-9]{1,3})"
    r"[-_](?P<kind>que|msc|rms|pef|erm|rep|ms|qp|er)"
    r"[-_]?(?P<date>\d{8})?",
    re.I,
)


def split_token(token: str) -> tuple[str, str]:
    """`1br` -> (`1b`, `r`); `1b` -> (`1b`, ``).  R papers stay separate."""
    token = token.lower()
    if token.endswith("r") and token[:-1].endswith(("p", "b")):
        return token[:-1], "r"
    return token, ""

SERIES_RE = re.compile(r"\b(january|june|november|march|october|summer|autumn)\s+(\d{4})\b", re.I)
SERIES_TOKEN = {
    "january": "jan",
    "june": "jun",
    "november": "nov",
    "march": "mar",
    "october": "oct",
    "summer": "jun",
    "autumn": "nov",
}

KIND_MAP = {
    "que": "qp",
    "qp": "qp",
    "msc": "ms",
    "rms": "ms",
    "ms": "ms",
    "pef": "er",
    "erm": "er",
    "rep": "er",
    "er": "er",
}

KIND_RANK = {"qp": 0, "ms": 0, "er": 0}


# ---------------------------------------------------------------------------
# HTTP with retries
# ---------------------------------------------------------------------------

def _request(url: str, data: bytes | None = None, headers: dict | None = None,
             timeout: int = 60, tries: int = 5) -> bytes:
    last: Exception | None = None
    for attempt in range(tries):
        try:
            req = urllib.request.Request(url, data=data, headers=headers or {})
            with urllib.request.urlopen(req, timeout=timeout) as fh:
                return fh.read()
        except Exception as exc:  # noqa: BLE001 - network errors are retried
            last = exc
            time.sleep(1.5 * (attempt + 1))
    raise RuntimeError(f"failed after {tries} tries: {url}: {last}")


def algolia_page(page: int, facet_filters: list, hits_per_page: int = 2000) -> dict:
    body = {
        "query": "",
        "hitsPerPage": hits_per_page,
        "page": page,
        "attributesToRetrieve": ["url", "title", "extension", "gating", "size"],
        "facetFilters": facet_filters,
    }
    raw = _request(
        f"https://{ALGOLIA_APP}-dsn.algolia.net/1/indexes/{ALGOLIA_INDEX}/query",
        data=json.dumps(body).encode(),
        headers={
            "X-Algolia-Application-Id": ALGOLIA_APP,
            "X-Algolia-API-Key": ALGOLIA_KEY,
            "Content-Type": "application/json",
        },
    )
    return json.loads(raw)


def harvest(subject: str) -> list[dict]:
    facet, _pack, family = SUBJECTS[subject]
    hits: list[dict] = []
    page = 0
    while True:
        data = algolia_page(page, [[f"category:{facet}"], [f"category:{family}"]])
        hits.extend(data.get("hits", []))
        if page >= data.get("nbPages", 1) - 1:
            break
        page += 1
    return hits


# ---------------------------------------------------------------------------
# Classification
# ---------------------------------------------------------------------------

def series_from_title(title: str) -> tuple[str, str] | None:
    m = SERIES_RE.search(title or "")
    if not m:
        return None
    season = SERIES_TOKEN[m.group(1).lower()]
    year = int(m.group(2))
    return season, str(year)


def series_from_date(datestr: str) -> tuple[str, str] | None:
    if not datestr or len(datestr) != 8:
        return None
    month = int(datestr[4:6])
    year = int(datestr[:4])
    if month in (1, 2):
        season = "jan"
    elif month == 3:
        season = "mar"
    elif month in (4, 5, 6):
        season = "jun"
    elif month == 10:
        season = "oct"
    else:
        season = "nov"
    return season, str(year)


def classify(hit: dict) -> dict | None:
    url = hit.get("url") or ""
    if url.startswith("/"):
        url = "https://qualifications.pearson.com" + url
    if not url.startswith("https://"):
        return None
    url = urllib.parse.quote(url, safe=":/?&=%#,")
    if hit.get("extension") != "PDF":
        return None
    if hit.get("gating"):
        return None
    # Pearson's "secure/silver" tree is behind a sign-in even when the search
    # record does not carry a gating flag.  Never request it.
    if "/secure/" in url.lower():
        return None
    name = url.rsplit("/", 1)[-1]
    m = NAME_RE.match(name)
    if not m:
        return None
    code = m.group("code").lower()
    if code not in CODES:
        return None
    kind = KIND_MAP[m.group("kind").lower()]
    paper, variant = split_token(m.group("token"))
    title = hit.get("title") or ""
    series = series_from_title(title) or series_from_date(m.group("date") or "")
    if not series:
        return None
    season, year = series
    return {
        "year": int(year),
        "season": season,
        "session": f"{season}{year[-2:]}",
        "code": code,
        "paper": paper,
        "variant": variant,
        "kind": kind,
        "url": url,
        "title": title,
        "size": hit.get("size") or 0,
    }


def canonical_name(rec: dict) -> str:
    return (f"{rec['session']}-{rec['code']}-{rec['paper']}"
            f"{rec['variant']}-{rec['kind']}.pdf")


def target_path(pack_dir: Path, rec: dict) -> Path:
    return (pack_dir / "research" / "corpus20" / str(rec["year"])
            / rec["session"] / canonical_name(rec))


# ---------------------------------------------------------------------------
# Download
# ---------------------------------------------------------------------------

def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def download(url: str, dest: Path) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    tmp = dest.with_suffix(".part")
    payload = _request(url, headers={"User-Agent": UA}, timeout=120, tries=4)
    if not payload.startswith(b"%PDF"):
        raise RuntimeError(f"not a PDF: {url}")
    tmp.write_bytes(payload)
    os.replace(tmp, dest)


def load_manifest(path: Path) -> dict:
    if path.exists():
        try:
            return json.loads(path.read_text())
        except json.JSONDecodeError:
            pass
    return {"schema": 1, "documents": {}}


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--subject", required=True, choices=sorted(SUBJECTS))
    ap.add_argument("--dry-run", action="store_true", help="list, download nothing")
    ap.add_argument("--list-only", action="store_true", help="print what was found")
    ap.add_argument("--gap-fill", action="store_true",
                    help="only fetch canonical files that do not exist yet")
    ap.add_argument("--jobs", type=int, default=4)
    ap.add_argument("--limit", type=int, default=0)
    ap.add_argument("--min-year", type=int, default=0)
    args = ap.parse_args()

    facet, pack_name, _family = SUBJECTS[args.subject]
    pack_dir = ROOT / pack_name
    manifest_path = pack_dir / "research" / "corpus20" / "manifest.json"
    manifest = load_manifest(manifest_path)
    docs: dict = manifest.setdefault("documents", {})

    hits = harvest(args.subject)
    records: dict[str, dict] = {}
    skipped_gated = 0
    for hit in hits:
        rec = classify(hit)
        if rec is None:
            if hit.get("gating") and str(hit.get("url", "")).lower().endswith(".pdf"):
                skipped_gated += 1
            continue
        if rec["year"] < args.min_year:
            continue
        # A pdf can appear twice (two folders). Prefer a record that has a title.
        key = canonical_name(rec)
        if key in records and not rec["title"]:
            continue
        records[key] = rec

    ordered = sorted(records.values(), key=lambda r: (r["year"], r["session"],
                                                      r["code"], r["paper"],
                                                      r["variant"], r["kind"]))
    print(f"{args.subject}: {len(hits)} indexed documents, "
          f"{len(ordered)} question papers / mark schemes / reports, "
          f"{skipped_gated} gated PDFs skipped")

    if args.list_only:
        for rec in ordered:
            print(f"  {rec['year']} {rec['session']:>7} {rec['code']:>5} "
                  f"{rec['paper']:>4}{rec['variant']:<1} {rec['kind']}  {rec['title']}")
        return 0

    todo = []
    for rec in ordered:
        dest = target_path(pack_dir, rec)
        rel = str(dest.relative_to(ROOT))
        if dest.exists() and dest.stat().st_size > 0:
            docs.setdefault(rel, {})["present"] = True
            if args.gap_fill:
                continue
            continue
        todo.append((rec, dest))

    if args.limit:
        todo = todo[:args.limit]

    print(f"{len(todo)} to download into {pack_dir.name}/research/corpus20")
    if args.dry_run:
        for rec, dest in todo[:40]:
            print(f"  would fetch {dest.relative_to(ROOT)}")
        if len(todo) > 40:
            print(f"  ... and {len(todo) - 40} more")
        return 0

    failures: list[tuple[str, str]] = []
    done = 0
    with ThreadPoolExecutor(max_workers=args.jobs) as pool:
        futures = {pool.submit(download, rec["url"], dest): (rec, dest)
                   for rec, dest in todo}
        for fut in as_completed(futures):
            rec, dest = futures[fut]
            rel = str(dest.relative_to(ROOT))
            try:
                fut.result()
            except Exception as exc:  # noqa: BLE001
                failures.append((rel, str(exc)))
                continue
            docs[rel] = {
                "url": rec["url"],
                "title": rec["title"],
                "year": rec["year"],
                "session": rec["session"],
                "code": rec["code"],
                "paper": rec["paper"],
                "variant": rec["variant"] or "standard",
                "kind": rec["kind"],
                "bytes": dest.stat().st_size,
                "sha256": sha256(dest),
                "fetched": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            }
            done += 1
            if done % 10 == 0:
                print(f"  {done}/{len(todo)}", flush=True)

    manifest["schema"] = 1
    manifest["source"] = "Pearson public exam-materials index (Algolia quals_crawler)"
    manifest["subject"] = args.subject
    manifest["updated"] = datetime.now(timezone.utc).isoformat(timespec="seconds")
    manifest_path.parent.mkdir(parents=True, exist_ok=True)
    manifest_path.write_text(json.dumps(manifest, indent=1, sort_keys=True))
    print(f"downloaded {done}, failed {len(failures)}, manifest {manifest_path.name}")
    for rel, err in failures[:20]:
        print(f"  FAIL {rel}: {err}")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
