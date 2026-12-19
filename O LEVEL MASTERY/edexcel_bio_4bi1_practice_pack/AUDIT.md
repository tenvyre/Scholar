# Release audit — 4BI1 Top-Score Practice Pack

**Release:** 2026 edition · 12 December 2026

## Product facts

| Item | Value |
|---|---|
| PDF | `Edexcel_IGCSE_Biology_4BI1_TopScore_Practice_Pack.pdf` |
| Pages | 94 |
| Size | 2,316,396 bytes |
| SHA-256 | `67bc2b980e390b0f2365a87c2f101aa034989d13996638cd1180b412565d9146` |
| Questions / marks | 107 / 500 |
| Mark schemes | 107 |
| Spec points | 176 total: 176 assessed directly, 0 embedded, 0 unaddressed |
| Figures | 6 referenced biology diagrams, all present |
| Core practicals | 14, all covered |
| Worked examples | 15 |

## Structural checks

`verify_pack.py` passes:

- every question has a matching answer and every answer a matching question
- no duplicate IDs
- question and answer mark totals agree for every card
- all 176 spec points are assessed directly; B-only tags appear only on Paper 2B questions
- every `[[FIG:...]]` path resolves to a file
- the PDF builds to the expected 94 pages

Layout was checked by rendering the cover, the six visual questions, the mock openings,
the coverage map (pages 83–89) and the index and tracker (pages 89–94): rows do not split,
the index prints page numbers, figures sit inside their cards, and no page is unintentionally
blank. Long specification wording in the coverage map is shortened at a word boundary with an
ellipsis; the full wording remains in the specification and the companion master guide.

## Originality

Every question was written for this pack from the specification and examiner-report themes.
No question is reproduced from Pearson material.

A mechanical check compared all 107 question stems and bodies against the four 2024–2025
Paper 1B/2B mark schemes using exact 12-word shingles. **Result: 0 of 107 questions share a
12-word sequence with that corpus.** Because mark schemes list accepted answers rather than
full question papers, this is a limited check; originality rests on the writing process, not on
this test alone. Common exam phrasing necessarily overlaps at shorter lengths; that is style,
not copying.

## Evidence base, stated honestly

The pack uses the **4BI1 specification**, **four recent mark schemes (2024–2025)**, **34
examiner reports (2022–2025)** and the sample assessment materials. It is specification-driven:
examiner-report themes shape the wording and traps, but there is no twenty-year frequency
count. The actual question papers for those recent series were not available in the working
corpus. The mark schemes list accepted answers, mark allocations and question numbers; the
examiner reports supply question-level commentary. Both were used for command words and
accepted-answer style, not as a source of question text.

## Honest limitations

- Single-author, not externally moderated or trialled with students.
- The evidence corpus is small: four recent mark schemes and 34 reports, not a census of papers.
- B-only content is specified at a level that different textbooks word differently; the mark
  schemes follow the specification wording.
- Grade boundaries are published overall boundaries; they are indicative and move annually.
- The pack cannot guarantee a grade. Full marks can be tied and award decisions belong to
  Pearson.

## Known errata

None open at release. Report an error with the question ID; corrections are logged here.
