# Physics guide — style and content contract

## Audience and voice

Write for a capable 15–16-year-old aiming for **180/180** in Pearson Edexcel
International GCSE Physics (4PH1, Papers 1P and 2P). The voice is direct,
precise, examiner-aware and never padded. Explain the physics first, then the
exam technique.

## Chapter file structure

Start each chapter with:

```markdown
# N · Chapter title

<div class="chapter-intro" markdown="1">

**Big idea:** two or three sentences that give the unifying physics.

**Exam weight:** how many specification points, typical marks, and which paper.

</div>

<div class="spec-strip" markdown="1">
**Section N checklist:** code — short label · code — short label · ...
**Paper tags:** how many core points and how many P-only points.
**Core practicals in this section:** codes or "none".
</div>
```

Then use the exact entry groups and headings in `research/spec_outline.md`.
Do not invent new groups, renumber them, or omit a spec point.

## Each entry: exactly six parts plus a Complex Words box

Use this exact sequence:

```markdown
## 1.3–1.5 Distance–time graphs and measuring motion {1P}

**Spec 1.3** — plot and explain distance−time graphs

**Spec 1.4** — know and use the relationship between average speed, distance moved and time taken: average speed = distance moved ÷ time taken

**Spec 1.5** — practical: investigate the motion of everyday objects such as toy cars or tennis balls

### 2 · First-principles concept

### 3 · Sub-category deep dive

### 4 · Mandatory mark-scheme keywords

### 5 · Examiner report warnings

### 6 · Hard past-paper walkthrough

<div class="callout vocab" markdown="1">
<p class="callout-title">Complex Words Decoded — 1.3–1.5</p>

| Word | Plain meaning | Example |
|---|---|---|
| ... | ... | ... |

</div>
```

Part 1 is the spec block itself (the `**Spec ...**` lines). Parts 2–6 are the
five `###` sections. The Complex Words box is the sixth element after part 6.

## What each part must contain

**2 · First-principles concept** — the smallest set of physical ideas that makes
the whole group inevitable. Use a diagram-free explanation, a physical analogy,
or a numbered chain. 120–220 words.

**3 · Sub-category deep dive** — the examinable detail: definitions, equations,
units, graphs, worked calculation, common contexts. Include at least one worked
example with substitution and a unit check for any group containing a formula.
Use tables only when they genuinely compare things. 220–380 words.

**4 · Mandatory mark-scheme keywords** — the exact words and phrases a marker
needs. Use bullets. Include the equation in symbols and words where relevant.
Do not write a generic list; make it specific to the entry.

**5 · Examiner report warnings** — 4–7 named misconceptions or lost-mark
patterns. Base these on the principal examiner reports in `research/er/`.
Never invent a quotation or a series-specific statistic. Prefer “Examiner
reports repeatedly note…” over a fake quotation. 140–240 words.

**6 · Hard past-paper walkthrough** — an exam-style question (not a reproduced
Pearson question), the thinking sequence, a full-mark answer, and trap answers
that score zero. Include the mark allocation and command word. 220–350 words.

**Complex Words Decoded** — 5–7 terms from the entry, each with a plain meaning
and a physics example. Keep the table to three columns.

## Length and density

Aim for **650–950 words per entry**, including the spec lines and vocabulary
box. A chapter with 10 entries is therefore about 7,000–9,000 words. Do not
pad. Every paragraph must teach physics or exam technique.

## Physics notation

- Use Unicode: `²`, `³`, `−` (minus), `×`, `÷`, `Δ`, `λ`, `ρ`, `Ω`, `α`, `β`,
  `γ`, `π`, `°C`, `½`.
- Write equations in plain text: `v = fλ`, `v² = u² + 2as`, `p = F/A`.
- Show substitution: `v = 120 m ÷ 20 s = 6.0 m/s`.
- Always carry units through calculations and state the final unit.
- Use `m/s²`, not `m/s/s`; use `N/kg` for gravitational field strength.
- Use `0.50 m`, not `.5 m`; keep significant figures sensible.
- Do not use LaTeX or `$...$`; the PDF renderer does not process it.

## Callouts and figures

Allowed callout wrappers (raw HTML, with a blank line after the opening tag):

```html
<div class="callout key" markdown="1">
<p class="callout-title">Title</p>

Markdown content.

</div>
```

Use `key` for a core rule, `trap` for examiner warnings, `hard` for a
walkthrough, and `vocab` for the vocabulary box. Do not overuse callouts.

Do **not** insert figure references. The editor will add licensed figures
after the chapter is written.

## Accuracy rules

- Every fact must be consistent with the 4PH1 specification (Issue 4) and
  standard International GCSE physics.
- Distinguish **mass** (kg) from **weight** (N), **energy** (J) from **power**
  (W), **charge** (C) from **current** (A), **potential difference** (V) from
  **energy** (J), and **speed** from **velocity**.
- In series: current is the same; voltages add. In parallel: voltage is the
  same; currents add.
- Use **conventional current** (positive to negative) unless the question is
  explicitly about electron flow.
- For transformers, assume 100% efficiency only when the question says so.
- For radioactive decay, conserve mass number and charge.
- Do not claim that a formula “proves” a mechanism; state what it calculates.
- Do not present a grade boundary or award rule as a guarantee.

## Output

Write the complete chapter to the path given in your task. Return a short
report: word count, number of entries, spec codes covered, and any concerns.
