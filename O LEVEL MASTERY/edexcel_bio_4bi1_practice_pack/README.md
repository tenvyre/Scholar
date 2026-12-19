# 4BI1 Top-Score Practice Pack

A print-ready, original exam-style practice pack for **Edexcel International GCSE Biology (4BI1)**.

- **107 original questions / 500 marks**
- Diagnostic, five ranked sections, two full mocks (1B and 2B), all 14 core practicals
- Visual-skills section using six labelled biology diagrams
- Full mark schemes, 15 worked examples, formula bank, command words, grade boundaries
- Dynamic specification coverage map: all **176 specification points** assessed directly
- Topic index, score tracker, print gutter, timing chips and answer space
- A4 PDF, 94 pages

## Build

```bash
../edexcel_bio_4bi1_master/.venv/bin/python build_pdf.py
```

The builder reads the numbered Markdown files, renders question cards with `@@Q ... @@END`
and answers with `@@A ... @@END`, and writes
`Edexcel_IGCSE_Biology_4BI1_TopScore_Practice_Pack.pdf`.

## Verify

```bash
../edexcel_bio_4bi1_master/.venv/bin/python verify_pack.py
```

Checks question/answer pairing, duplicate IDs, mark totals, spec tags, figure paths,
direct coverage of all 176 specification points, and the built PDF.

## Files

| Path | Purpose |
|---|---|
| `00_front.md` | Cover notes, section table, evidence base |
| `01`–`06` | Diagnostic and Rank 1–5 question banks |
| `07`–`08` | Full Mock 1B and Mock 2B |
| `09` | Core practicals |
| `10_tracker.md` | Printable score tracker |
| `11` | Visual skills |
| `13_worked.md` | Worked solutions |
| `14_reference.md` | Formula bank, command words, boundaries, coverage, index |
| `build_pdf.py` | PDF builder |
| `verify_pack.py` | Release checks |
| `tracker.csv` | Digital score tracker |
| `figures/` | Resized diagrams used by the visual questions |
| `research/` | Specification points and full specification text |

## Honesty

The pack is original and single-author. It is not endorsed by Pearson and does not guarantee
a grade. Grade boundaries move with the cohort.

The evidence base is deliberately stated in the pack: the 4BI1 specification, four recent
mark schemes (2024–2025), 34 examiner reports (2022–2025) and the sample assessment materials.
It is **not** a twenty-year frequency analysis. See `00_front.md`, `14_reference.md` and `AUDIT.md`.
