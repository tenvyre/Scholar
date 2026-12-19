# Release audit — 4PH1 Top-Score Practice Pack

**Release:** 2026 edition · 12 December 2026

## Product facts

| Item | Value |
|---|---|
| PDF | `Edexcel_IGCSE_Physics_4PH1_TopScore_Practice_Pack.pdf` |
| Pages | 124 |
| Size | 1,491,752 bytes |
| SHA-256 | `52266a6e4ff8f75a15616ae60a06addc32b1112e3bf15357f1e5fbac410e1b0c` |
| Questions / marks | 143 / 598 |
| Mark schemes | 143 |
| Spec points | 195 total: 184 assessed directly, 11 embedded, 0 unaddressed |
| Figures | 9 referenced vector SVGs, all present |

## Structural checks

`verify_pack.py` passes:

- every question has a matching answer and every answer a matching question
- no duplicate IDs
- question and answer mark totals agree for every card
- all 195 spec points are either tagged to a question, embedded, or deliberately marked
- every `[[FIG:...]]` path resolves to a file

Layout is checked by rendering sample pages: coverage table flows across pages without
splitting rows, the topic index prints page numbers, figures sit inside their cards, and
no page is unintentionally blank.

## Originality

Every question was written for this pack from the specification, examiner-report themes and
the question *structure* of past papers. No question is reproduced from Pearson material.

A mechanical check compared all 143 question stems and bodies against the 20-year corpus
(`research/text20/`, question papers 2005–2025) using exact 12-word shingles. **Result: 0 of
143 questions share a 12-word sequence with the corpus.** Common exam phrasing necessarily
overlaps at shorter lengths; that is style, not copying. Three near-matches found during the
build were reworded.

## Honest limitations

- Single-author, not externally moderated or trialled with students.
- The corpus is incomplete: some public papers are missing and a few examiner reports are
  corrupt. The evidence base is a large sample, not a census.
- Grade boundaries are published overall boundaries; they are indicative and move annually.
- The pack cannot guarantee a grade. Full marks can be tied and award decisions belong to
  Pearson.

## Known errata

None open at release. Report an error with the question ID; corrections are logged here.
