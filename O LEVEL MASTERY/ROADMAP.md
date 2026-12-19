# O LEVEL MASTERY — product rebuild roadmap

**Status:** in progress. Shipped 16 Dec 2026: Phase 0 corpus (644 PDFs),
the paper archive, the interactive lesson slice, and the first strict-integrity
slice (answer locks, strict-mock clock, timer sounds). Phases 1–11 below remain
the plan; the remaining open work is listed at the end of this file.
**Date:** 15 December 2026 (updated 16 December 2026).
**Scope now:** Physics 4PH1 and Biology 4BI1.
**Scope later:** Chemistry 4CH1, Maths A 4MA1, Maths B 4MB1, Further Pure Maths 4PM1, English Language B 4EB1, Bangla and ICT 4IT1.

---

## 0. Verdict

The current app is a polished **practice-and-mock viewer**. It is not yet a
mastery system, and it cannot honestly claim to prepare a student for 180/180.

The reasons are structural, not cosmetic:

- Answers stay editable after AI feedback, after the mark scheme is revealed,
  and after a mark is recorded.
- The timer keeps running during AI marking and scheme review. It can also be
  paused and extended during a mock, and answers stay editable after time
  expires.
- Questions are single prose blobs. Parts `(a)`, `(b)`, `(c)` are not separate
  answer units in the data model, especially for AI-generated papers.
- Navigation is palette-only. There is no **Next** button and no paper-page
  model.
- The calculator is a fixed overlay with no paper policy, and its “scientific”
  mode is a row of extra buttons, not a scientific calculator.
- The app records only a total `timeSec` per question. It does not record
  per-part time, idle time, typing behaviour, page turns, visibility changes or
  pause reasons.
- There is no lessons route, no mastery model, no study plan, no mock schedule,
  no reminders and no sound.
- The summary is session-scoped. It reports a score and topic bars, but it does
  not diagnose the cause of lost marks or prescribe the next lesson.

This roadmap rebuilds the product around one loop:

> **Diagnose → Learn → Check → Drill → Sit a strict paper → Read the examiner
> report → Schedule the next action → Repeat.**

The exam simulator is the foundation. Lessons and recommendations are only as
good as the evidence they are built on. That is why strictness comes before
lesson content, not after it.

---

## 0.5 What is actually interactive today

The purpose of this project is not to store 250 questions. It is to change what
the student can do next. Interactivity is not animation, hover states or a
dashboard. It is one loop:

> **The student acts → the system responds with specific feedback → the next task
> changes because of that response.**

A screen that can be finished by reading and typing one paragraph is a form, not
a lesson.

By that test, the current app has one real interaction: a textarea, plus
checkboxes to tick a mark scheme. `assets/app.js` contains **zero occurrences of
“lesson”**. It has 59 button actions, and most of them configure a session
instead of teaching anything.

### Non-practical surface inventory

| Surface | Code | What the student actually does | Verdict |
| --- | --- | --- | --- |
| Home | `viewHome()` ≈130 lines | Reads a marketing hero, sees product totals (“250 questions, 1,098 marks, files linked”), clicks one CTA | Brochure. Delete it. |
| Practice setup | `viewPractice()` ≈150 lines | Sets section, topic, length, order, timing, then starts | Config screen. Collapse to one-tap drills; keep “build your own” secondary. |
| Session | `viewSession()` ≈820 lines | Reads one prose blob, types one answer, uses the palette | The only real work, but single-blob and navigation-heavy. |
| Review | `viewReview()` ≈210 lines | Reads schemes, ticks credited points | Useful evidence; keep. |
| Summary | `viewSummary()` ≈175 lines | Reads bars, clicks a weak topic | Report card, not coaching. Becomes part of the examiner report. |
| Mocks | `viewMocks()` ≈385 lines | Configures a paper through six controls | 70% setup UI. Replace with three presets plus advanced. |
| Progress | `viewProgress()` ≈150 lines | Reads tables | Read-only. Keep as evidence, not as a destination for action. |
| Library | `viewLibrary()` ≈135 lines | Browses PDFs and files | A file manager inside a study app. Demote to Reference. |
| Teaching | 0 lines | Nothing | The core of the product does not exist yet. |

Five of the eight screens are configuration, browsing or reporting. A student
can spend an evening in this app and never be asked to think about a physics
idea.

### The interaction ladder

Not all interaction is equal. Lessons climb this ladder; exams sit at the top.

| Level | Interaction | Evidence produced |
| --- | --- | --- |
| 1 | Read | None |
| 2 | Choose (MCQ) | Whether a distractor was chosen |
| 3 | Commit a prediction | Prior belief, confidence |
| 4 | Type a structured answer | Wording, method, units |
| 5 | Manipulate a model and observe | Cause–effect reasoning |
| 6 | Build (circuit, graph, labelled diagram) | Construction skill |
| 7 | Explain or justify | Reasoning quality |
| 8 | Apply under exam conditions | Marks, time, error pattern |

A teaching step at level 1 or 2 is a slide, not a lesson. The minimum for any
lesson step is 3; every lesson must reach 5 or 6 at least once and 8 at the end.

### Rules this rebuild will enforce

1. No screen whose only action is “read more”.
2. A student action at least every 60–90 seconds in a lesson.
3. Feedback within 200 ms for local checks; never wait for AI to learn something.
4. A wrong answer changes the next step, not just the colour of a box.
5. One idea per step, 120 words maximum of explanation.
6. Every widget is keyboard-operable and has a text alternative.
7. A lesson is not complete without one exam-style part at full marks.
8. A drill is not complete without a pass/fail check (for example 8/10).
9. Every interactive element writes an event. If it produces no evidence, it is
   decoration.

### Cut, demote, simplify, keep

| Decision | Surface |
| --- | --- |
| **Delete** | Home marketing hero, product ledger, “files linked”, three promo cards, AI marketing strip. |
| **Delete** | “Open every source file” and the raw file browser from the main loop. |
| **Demote** | Library → **Reference** in the footer and contextual links (glossary, spec, command words, equations, documents). It is not a tab. |
| **Demote** | Coverage map → a filter inside Progress and the plan, not a destination. |
| **Simplify** | Custom mock builder → three presets (20 min, half paper, full paper) with an “Advanced” disclosure. |
| **Simplify** | Practice builder → “Drill this weakness” one-tap first; “build your own” secondary. |
| **Keep** | Strict mocks, timer, mark schemes, mark-point ticks, AI second opinion, export, print, topic evidence. These become the evidence layer, not the product. |

### New information architecture

```
Today     one action, due reviews, today's lesson, next mock
Learn     lessons, diagnostics, retrieval, clinics
Practise  drills, replay, custom sets (secondary)
Mocks     strict papers, schedule, results
Progress  mastery, evidence, reports, coverage
Reference footer: documents, glossary, spec, command words, equations
```

Home stops being a landing page. Nobody lands here twice; they return to a
queue. **Today** is a worklist, not a brochure.

### What this means for the build order

The earlier plan put lessons at Phase 8. That is wrong for this product: it
means weeks of exam administration before the student learns anything. Integrity
and structure still come first because lessons must end in a locked, per-part
exam check. But a **vertical slice of real teaching moves to Phase 4**, not
Phase 8:

- one Physics lesson and one Biology lesson,
- two interactive widgets,
- one adaptive check loop,
- one drill type,
- wired into Progress and a post-session report card stub.

That slice is the test of whether the project is worth continuing. If it is not
good, no amount of report polish will save it.

---

## 1. What “guarantee 180/180” can honestly mean

No software can guarantee an external exam result. Pearson can change the paper,
the grade boundaries and the mark scheme. A student can be ill on the day.
Claiming a guaranteed 180/180 would be dishonest.

What the app **can** guarantee is a set of evidence-based gates. I will call this
the **Full Marks Protocol**.

For Physics, 180/180 is Paper 1P (110) + Paper 2P (70). For Biology it is
1B (110) + 2B (70).

### Full Marks Protocol gates

| Gate | Requirement | Evidence |
| --- | --- | --- |
| G1 Coverage | Every specification point has at least one marked exam-style answer at ≥ 80% | Spec-point map + verified questions |
| G2 Topic mastery | Every topic ≥ 90% across at least 3 questions, including one Rank 4–5 question | Attempt history |
| G3 Paper mastery | 1P ≥ 95% and 2P ≥ 95% under strict conditions, twice each | Strict mock records |
| G4 Aggregate | 1P + 2P (or 1B + 2B) ≥ 171/180 across two consecutive attempts | Aggregate report |
| G5 Timing | Each paper finished with ≥ 10% time left; no question over 1.5× its target time | Telemetry |
| G6 Error budget | ≤ 2 unforced errors per paper (unit, arithmetic, command word) | Error tags |
| G7 Retention | 7-day and 21-day spaced reviews at ≥ 90% | Review sessions |
| G8 Exam simulation | 3 consecutive strict mocks at ≥ 171/180 in the final four weeks | Strict mock records |

When all eight gates are met, the app may say:

> **Full Marks Protocol complete.** You have covered the specification, scored
> at the required level under strict time, and retained it across spaced
> reviews. The external result is still Pearson’s to award.

That is the strongest honest claim. “World highest” is an award, not a score
threshold; the app can target a 180/180 profile but cannot guarantee an award.

**Important:** only verified pack questions count toward G1–G8. AI-generated
questions are practice material and are excluded from mastery gates because
their mark schemes are unverified.

## 1.5 The habit engine: what top scorers do, and how the app forces it

### 1.5.1 What the research can and cannot tell us

There is no published dataset of the habits of “Top in the World” winners.
Cambridge and Pearson awards are based on exam marks in one series; they do not
survey study behaviour. What exists is three weaker kinds of evidence:

1. **Controlled experiments** in cognitive and educational psychology. These can
   show that a technique improves retention or transfer, usually in short
   interventions.
2. **Expert-performance research** on deliberate practice. This explains how
   performers improve, but its effect in education is small: a meta-analysis
   found deliberate practice explained about **4% of the variance in educational
   performance** (Macnamara et al., 2014). Hours are not the mechanism.
3. **Award-winner interviews**, which are anecdotal and survivorship-biased. The
   students who did not win may have used the same methods.

So the design rule is: **force the behaviours with causal evidence, allow the
plausible ones, and never claim they guarantee a grade.**

| Strategy | Verdict | Source |
| --- | --- | --- |
| Practice testing / retrieval | Strong, high utility | Dunlosky et al. 2013; Roediger & Karpicke 2006 |
| Distributed practice | Strong, high utility | Dunlosky et al. 2013 |
| Interleaving | Promising, moderate | Dunlosky et al. 2013; Rohrer & Taylor 2007 |
| Self-explanation | Promising, moderate | Dunlosky et al. 2013; Chi et al. 1989 |
| Elaborative interrogation | Promising, moderate | Dunlosky et al. 2013 |
| Worked examples then fading | Strong for novices | Sweller; Renkl |
| Feedback | Strong but variable | Hattie & Timperley 2007 |
| Rereading | Low utility | Dunlosky et al. 2013 |
| Highlighting | Low utility, can hurt inference | Dunlosky et al. 2013 |
| Summarisation | Low utility without training | Dunlosky et al. 2013 |
| Cramming | Short-term only | Dunlosky et al. 2013 |
| Growth mindset | Small average effect | Sisk et al. 2018 |
| Sleep for consolidation | Strong, but not trainable in-app | Rasch & Born 2013 |

Two findings matter for product design:

- Students **prefer** rereading and highlighting even when retrieval is better
  (Karpicke et al., 2009). Left to themselves, they choose the weaker method.
  The app therefore cannot offer both as equal options; the weak option must be
  absent or clearly subordinate.
- Retrieval and spacing are **desirable difficulties**: they feel harder and
  slower while learning. A student will abandon them unless the app makes them
  the default and shows the delayed payoff.

### 1.5.2 What “force” means

An app cannot force a student to sleep, not cram, or explain a topic to a friend.
It can force **what happens inside the app**:

| Level | Meaning | Example |
| --- | --- | --- |
| **Block** | The next step is impossible until the habit is done | No new mock until the last error log is closed |
| **Schedule** | The habit appears in Today and expires | 7-day retrieval due today |
| **Default** | The habit is the easiest path | Answer-first drills; no reread button |
| **Detect** | The app records whether it happened and reports it | Cram detector |
| **Prompt** | A reminder or nudge | Wind-down at 22:00 |

The design uses all five, but hard blocks only where skipping corrupts the
evidence or the learning sequence. A blocked student who cannot proceed does not
learn; a student nudged towards the right action does.

### 1.5.3 The 26 habits and their forcing mechanisms

#### A. Direction and rhythm

| # | Habit | Why it matters | How the app forces it | Level |
| --- | --- | --- | --- | --- |
| A1 | Set a concrete target and date | Goals direct attention and effort | Full Marks target per paper, exam countdown, target on Today and every mock card | Default |
| A2 | Plan backwards from the exam | Prevents cramming and coverage gaps | Planner computes actions per week from coverage and days left; “behind/ahead” shown; auto-reschedule | Schedule |
| A3 | Study in short, frequent blocks | Distributed practice is high utility | 25-minute focus blocks, daily cap, reminders, cram detector | Default + Detect |
| A4 | One priority at a time | Implementation intentions reduce avoidance | Today shows one “one thing”; at most three actions | Block (cap) |
| A5 | Weekly review | Self-reflection improves regulation | 20-minute Sunday ritual: trend, causes, reviews, next week | Block in strict mode |
| A6 | Keep records | Self-monitoring and calibration | Automatic telemetry; weekly evidence card; no manual hours | Default |
| A7 | Sleep and stop | Consolidation; fatigue ruins exam performance | Stop time, no new block after it, wind-down, optional sleep log compared with next-day accuracy | Schedule + Prompt |

#### B. Understanding

| # | Habit | Why it matters | How the app forces it | Level |
| --- | --- | --- | --- | --- |
| B1 | Pre-test before instruction | Generation and pre-testing improve later learning | Lesson opens with `hook`; no read-first control | Block |
| B2 | Worked example, then faded practice | Cognitive load; novices need examples | `worked` step with blanks; hints fade; three hints triggers another example | Block |
| B3 | Self-explanation | Explaining why improves transfer | One-line “why” after checks; model answer compares causal language | Block |
| B4 | Connect to prior knowledge | Elaborative interrogation | “This is like…” link to an earlier spec point; pick or type | Default |
| B5 | Dual coding and draw from memory | Visual encoding and recall | `LabelLab`; diagram shown, then hidden and reproduced | Default |
| B6 | Teach-back | Generative learning; protégé effect | 60-second explain to a friend, text or voice; rubric; optional AI check | Block per topic |

#### C. Retention

| # | Habit | Why it matters | How the app forces it | Level |
| --- | --- | --- | --- | --- |
| C1 | Closed-book retrieval | Strongest single technique | Answer-first; notes and scheme hidden until an attempt | Block |
| C2 | Spaced review at 1/3/7/21 days | Spacing effect | Scheduler; due queue in Today; Secure requires a 21-day pass | Block |
| C3 | Interleaving | Discriminating problem types | Mixed drills after acquisition; “mixed” default; blocked only in the first lesson | Default |
| C4 | Re-test until correct, with feedback | Retrieval plus feedback | Drill pass criteria; wrong items return in two days, not immediately | Block |
| C5 | Transfer across formats | Prevents formula-matching | Same spec point as MCQ, numeric, explain and graph | Schedule |

#### D. Exam craft

| # | Habit | Why it matters | How the app forces it | Level |
| --- | --- | --- | --- | --- |
| D1 | Strict timed papers | Test practice under real conditions | Strict mock: no pause, page turns, calculator policy, visibility logged | Block |
| D2 | Mark-scheme dissection | Understands where marks come from | Scheme pass: tick exact points, command word, mark allocation | Block |
| D3 | Error log with cause | Metacognition; prevents repeating errors | Every lost mark gets a cause; AI suggests, student confirms | Block |
| D4 | Redo from scratch | Generation, not recognition | Replay with a blank answer and no scheme, then compare | Block |
| D5 | Time-per-mark pacing | Timing is a skill | Per-part target, live pace, overrun report, pace drill above 150% | Default + Schedule |
| D6 | Command word, units, working | Avoids unforced errors | First-line clinics; unit field in scaffold; checklist | Default |

#### E. Support and confidence

| # | Habit | Why it matters | How the app forces it | Level |
| --- | --- | --- | --- | --- |
| E1 | Ask for help when stuck | Avoids learned helplessness | Stuck ladder: hint → worked step → teacher question sheet; escalate after two failures | Schedule |
| E2 | Evidence-based confidence | Calibration; avoids false confidence | Compare with own baseline, not others; evidence streak; no leaderboard | Default |

### 1.5.4 The five hard gates

Only five, because gates lose force when everything is gated.

1. **Report closure.** A new mock cannot start until every lost mark in the last
   report has a cause and one action scheduled. (D2, D3)
2. **Secure means retained.** A topic cannot show Secure without a 21-day
   retrieval pass at ≥80%. (C2)
3. **Mock eligibility.** A full paper requires coverage ≥60% and two passed
   drills on its weakest prerequisites. (A2, C4)
4. **Lesson completion.** ≥80% on checks, one full-mark apply, one
   teach-back or self-explanation. (B3, B6)
5. **Recommendation closure.** An action is not Done without its check and a
   recorded delta. (C4, E2)

Everything else is soft: daily quota, weekly review, stop time, pace drills. In
**strict mode** gates 1–5 are enforced; in **standard mode** they are warnings
with a reason field; in **exam camp** (final 12 weeks) they are enforced plus a
daily quota and a stop time.

### 1.5.5 The habit contract

At onboarding, the student sets:

- target per paper (for example 1P 105/110, 2P 66/70),
- exam dates,
- study window (for example 19:00–21:00),
- stop time (for example 22:30),
- mock day and time (for example Saturday 10:00),
- strictness (standard / strict / exam camp),
- reminder channels.

The contract is visible in Settings and can be changed with a reason. Changing
it is recorded, because “I lowered my target the week before the exam” is
evidence, not a setting.

### 1.5.6 Today queue algorithm

Exactly three slots, in order:

1. **Overdue review** — the oldest due retrieval, 5–10 minutes.
2. **Open loop** — error log or recommendation check from the last session.
3. **The one thing** — lesson or drill for the highest-leverage cause.

If there is no due review or open loop, slot 3 becomes new content, then a
stretch question. The queue never shows more than three actions and never shows
a product statistic.

### 1.5.7 Weekly review ritual

Twenty minutes, same time each week. Four screens:

1. **What moved** — score trend, topics that improved, topics that decayed.
2. **What caused the losses** — cause counts, recurring errors, closed loops.
3. **What you actually did** — retrieval days, reviews kept, teach-backs, strict
   mocks; not hours.
4. **Next week** — one thing, three fixes, mock date, expected minutes.

The output is the next week’s plan. In strict mode, the plan is locked until the
review is complete.

### 1.5.8 Habit metrics

| Metric | Why | Target |
| --- | --- | --- |
| Retrieval days per week | The strongest habit | ≥4 |
| Reviews kept on time | Spacing adherence | ≥80% |
| Error logs closed | Metacognition | 100% before the next mock |
| Redos from scratch | Generation | ≥1 per mock |
| Teach-backs | Explanation | ≥1 per topic |
| Strict mocks | Exam conditioning | 1 per week in exam camp |
| Overruns above 150% | Pacing | ≤1 per paper |
| Unforced errors | Exam craft | ≤2 per paper |
| Cram share | Distribution | <50% of weekly work in one day |
| Stop-time adherence | Recovery | ≥5 nights per week |

No streak of app opens. A streak of retrieval days is allowed because it maps to
a real behaviour; a streak of logins is vanity.

### 1.5.9 Anti-habits the app blocks

| Anti-habit | Block |
| --- | --- |
| Rereading and highlighting as “study” | No passive reader in Learn; notes hidden before attempts |
| Copying the mark scheme | Answer locks on reveal; replay starts blank |
| Checking the answer before trying | No reveal-first control |
| Doing only easy questions | Comfort-zone detector; difficulty mix enforced before a mock |
| Skipping the error log | Hard gate 1 |
| Cramming | Cram detector, stop time and redistributed plan |
| All-nighters | Stop time; next-day performance shown against the sleep log |
| Passive video | No video lessons; every step is an action |
| Guessing without feedback | Guess flag when under three seconds and wrong; the item returns in two days |

### 1.5.10 What cannot be forced

- Sleep. The app can schedule a stop time and show the correlation, not enforce
  bedtime.
- Explaining to a real person. The app can require a teach-back and give a
  rubric; it cannot verify the audience.
- Teacher quality, parental support or a quiet room.
- Exam-day nerves. The app can rehearse the routine and the first five minutes,
  not control the day.
- Motivation. The app can reduce friction and show evidence, not manufacture
  desire.

Pretending otherwise would be the same dishonesty as guaranteeing a grade.

### 1.5.11 What this changes in the build

| Phase | Additions |
| --- | --- |
| 2 | Cause tags, unit field, self-explanation field, sleep and stop-time settings, events for hints and teach-backs |
| 4 | Hook pre-test, worked/faded step, self-explanation, teach-back, retrieval drill, spaced scheduler stub |
| 6 | Scheme pass gate, error-log closure, replay from blank, pace report, command-word clinic |
| 7 | Habit contract, Today queue, weekly review, stop time, cram detector, habit metrics, reminders |
| 8 | Interleaved and transfer sets, teach-back rubric, full prerequisite graph |

Acceptance criteria:

- A student cannot start a second mock while the previous report has an untagged
  lost mark.
- A topic cannot show Secure without a 21-day retrieval pass.
- A lesson cannot complete without one full-mark apply and one teach-back.
- Today never shows more than three actions.
- The weekly review produces next week’s plan, and strict mode locks the plan
  until it is done.
- The report shows at least one habit the student kept and one they skipped,
  with evidence.

### 1.5.12 Sources

- Dunlosky, J., Rawson, K. A., Marsh, E. J., Nathan, M. J., & Willingham, D. T.
  (2013). Improving students’ learning with effective learning techniques.
  *Psychological Science in the Public Interest*, 14(1), 4–58.
  https://doi.org/10.1177/1529100612453266
- Roediger, H. L., & Karpicke, J. D. (2006). Test-enhanced learning.
  *Psychological Science*, 17(3), 249–255.
- Karpicke, J. D., Butler, A. C., & Roediger, H. L. (2009). Metacognitive
  strategies in student learning. *Memory*, 17(4), 471–479.
- Ericsson, K. A., Krampe, R. T., & Tesch-Römer, C. (1993). The role of
  deliberate practice in the acquisition of expert performance.
  *Psychological Review*, 100(3), 363–406.
- Macnamara, B. N., Hambrick, D. Z., & Oswald, F. L. (2014). Deliberate practice
  and performance in music, games, sports, education, and professions.
  *Psychological Science*, 25(8), 1608–1618.
- Rohrer, D., & Taylor, K. (2007). The shuffling of mathematics problems improves
  learning. *Instructional Science*, 35, 481–498.
- Chi, M. T. H., Bassok, M., Lewis, M. W., Reimann, P., & Glaser, R. (1989).
  Self-explanations. *Cognitive Science*, 13(2), 145–182.
- Hattie, J., & Timperley, H. (2007). The power of feedback. *Review of
  Educational Research*, 77(1), 81–112.
- Zimmerman, B. J. (2002). Becoming a self-regulated learner. *Theory Into
  Practice*, 41(2), 64–70.
- Rasch, B., & Born, J. (2013). About sleep’s role in memory. *Physiological
  Reviews*, 93(2), 681–766.
- Sisk, V. F., Burgoyne, A. P., Sun, J., Butler, J. L., & Macnamara, B. N.
  (2018). To what extent and under which circumstances are growth mind-sets
  important to academic achievement? *Psychological Science*, 29(4), 549–571.
- Cambridge International and Pearson Edexcel award pages: awards are based on
  exam results; no public study of winners’ habits exists.

---

## 2. Non-negotiable principles

1. **Exam integrity before AI.** A mock must behave like a mock.
2. **Answers are one-way.** Once an answer is submitted, checked or marked, it
   cannot be edited. A retry creates a new attempt.
3. **Marks can be corrected, answers cannot.** Mark overrides are allowed in
   review, with an audit trail and a reason.
4. **The timer is sacred.** It runs while answering. It pauses for marking and
   feedback. It does not pause for tab switching in a strict mock. It cannot be
   paused or extended in a strict mock. At zero, answers lock.
5. **Structure over prose.** Every question is a set of parts, each with marks,
   a command word, a mark scheme and spec points.
6. **Evidence over vibes.** Every recommendation cites the attempts, timings and
   mark points that produced it.
7. **AI is a second opinion and a content assistant.** It is never the source of
   truth and never silently replaces a mark scheme.
8. **Local-first and private.** No account, no analytics, no cloud. Events stay
   in the browser unless the student exports them.
9. **Content honesty.** “Verified”, “AI-generated” and “planned” are visibly
   different. The app never pretends to have content it does not have.
10. **Calm design.** This is an examiner’s report, not a casino. No confetti
    storms, no manipulative streaks, no fake urgency.

---

## 3. Code and UI audit

This is the specific evidence behind the verdict. Function names and selectors
are stable anchors; line numbers will move.

### 3.1 Critical integrity defects

| # | Defect | Where | Effect | Target |
| --- | --- | --- | --- | --- |
| I1 | Answer stays editable after AI feedback | `questionCardHtml()` always renders the textarea; `checkWithAI()` sets `attempt.awarded` but never locks the input | Student can rewrite an answer after seeing the mark | `attempt.status = submitted`; textarea `readOnly`; no edit path |
| I2 | Answer stays editable after scheme reveal | `schemeHtml()` has no lock; `show-scheme` only toggles `attempt.revealed` | Student can copy the scheme into the answer | Lock the part when the scheme opens |
| I3 | AI mark is recorded automatically, then editable | `checkWithAI()` sets `attempt.awarded = feedback.marksAwarded`; `saveSelfMark()` can overwrite it without audit | No distinction between AI mark, self-mark and correction | Record `markedMode`, `originalMark`, `overrideReason`, `markedAt` |
| I4 | Timer runs during AI marking | `checkWithAI()` calls `showBusy()` and awaits up to 160 s; timer is untouched | A 20-minute mock loses real time while the student waits for feedback | Auto-pause on AI request; resume on close |
| I5 | Timer runs during scheme review | `show-scheme` does not touch `session.timer` | Study time is counted as exam time; feedback is rushed | Auto-pause on scheme open; resume on hide |
| I6 | Pause and +5 are available in mocks | `timerBoxHtml()` renders pause and `+5` for every timed session | Student can stop or extend a mock at will | Disable both in strict mode; practice may pause |
| I7 | Time-up does not lock answers | `expireTimer()` stops the timer and opens a modal, but the textarea remains editable | Student can keep writing after time is up | Lock all parts on expiry; submit state |
| I8 | No submit phase | `finish-open` is available at any time; `finishSession()` marks the session done | No distinction between “answered”, “submitted” and “marked” | Explicit `active → submitted → marking → reviewed` states |

### 3.2 Structure and navigation defects

| # | Defect | Where | Effect | Target |
| --- | --- | --- | --- | --- |
| S1 | AI questions are one prose block | Prompt returns a single `question` string; `normaliseAIQuestions()` creates `questionHtml: <p>${nl2br(...)}</p>` | `(a)` and `(b)` are separated only by `<br>`; no per-part marks or answers | `parts[]` schema; one prompt and answer area per part |
| S2 | Mark points are flat | `markPoints` is a single array for the whole question; `extract_mark_points()` strips `(a)`/`(b)` labels | Self-mark ticks cannot be attributed to a part | `Part.markScheme[]`; part-level marks |
| S3 | No Next button | Navigation is `palette-goto` only; `gotoQuestion()` jumps immediately | Two seconds wasted per question; no exam page rhythm | Next/Back controls; page model |
| S4 | No page model | One question per screen; no grouping by A4 page or mark budget | Cannot simulate turning a paper page | Page builder; 1–3 items per page |
| S5 | AI papers have no figures | Prompt forbids diagrams; renderer has no figure slot | AI mocks are text-only while verified mocks have figures | Figure library / parameterised SVG later; label text-only now |

### 3.3 Calculator defects

| # | Defect | Where | Effect | Target |
| --- | --- | --- | --- | --- |
| C1 | Calculator overlaps the question UI | `.calc-panel` is `position: fixed; right: 22px; bottom: 88px; z-index: 55`; `.answer-tools` sits underneath | Buttons and answer area are covered, especially on 1000 px-tall screens | Docked panel on desktop; bottom sheet with reserved space on mobile |
| C2 | “Scientific” is an add-on row | `.calc-keys .sci` adds 12 buttons; no memory, fractions, `Ans`, `DEG/RAD`, history or keyboard input | Not a usable scientific calculator | Casio ES-class keypad and functions |
| C3 | No paper policy | `calculatorFabHtml()` is rendered in every session | Calculator available in every test, including non-calculator papers | Per-paper/per-question `calculator` policy |
| C4 | Trig is fixed to degrees | `calc-note` says “Trig uses degrees”; no mode switch | Cannot handle radians for Further Maths | `DEG/RAD` indicator and switch |
| C5 | Weak accessibility | `role="dialog"` with no focus trap; keypad is pointer-first | Keyboard and screen-reader users struggle | Focus trap, keyboard input, labels |

### 3.4 Records, diagnosis and reporting defects

| # | Defect | Where | Effect | Target |
| --- | --- | --- | --- | --- |
| R1 | Only total time per question | `attempt.timeSec`; `commitQuestionTime()` adds elapsed seconds on navigation | No per-part timing, idle time or typing behaviour | Event log with per-part metrics |
| R2 | No event history | Nothing records focus, blur, keystrokes, deletions, visibility, page turns, AI waits | Cannot explain *why* a question was slow or wrong | Append-only local event store |
| R3 | Summary is session-only | `viewSummary()` reports score, topic bars and grade box | No all-paper diagnosis, no trend, no prescription | Post-mock examiner report |
| R4 | No error taxonomy | AI feedback has free-text `missing`/`wording`; no categories | Cannot say “unit errors”, “command-word errors”, “calculation slips” | Tagged errors with evidence |
| R5 | Generic summary icon | Copy button uses `i-file` | Looks like a file download, not an analysis | Purpose-built `i-report` icon |
| R6 | No recommendations | “Next actions” are topic buttons | Student still has to decide what to study | Ranked lessons/drills with minutes |
| R7 | No cross-paper aggregate | Session score is paper-local | 1P and 2P are never combined into 180 | Subject aggregate dashboard |
| R8 | No schedule or reminders | None | Student misses mocks and spaced reviews | Plan, calendar, notifications |

### 3.5 Storage and scale defects

| # | Defect | Where | Effect | Target |
| --- | --- | --- | --- | --- |
| D1 | localStorage only | `olm.v1.state`; `MAX_SESSIONS = 200`; 4.2 MB quota | Telemetry and lesson progress will not fit | IndexedDB with localStorage mirror |
| D2 | No migration/export of events | Export/import handles sessions and attempts only | Event history would be lost on export | Versioned export including events |
| D3 | Subject logic is hard-coded | `['physics', 'biology']`, ternary codes, `DATA.subjects` assumptions | Adding Chemistry/Maths requires edits everywhere | Subject registry with metadata |

### 3.6 AI pipeline defects

| # | Defect | Where | Effect | Target |
| --- | --- | --- | --- | --- |
| A1 | AI marking is blocking | `checkWithAI()` shows a busy overlay and waits | Student cannot do anything while waiting | Background queue + progress |
| A2 | No pre-marking | Marks are requested one at a time on demand | No instant report after submission | Enqueue on submit/page lock; cache results |
| A3 | No batch endpoint | One `/api/feedback` per question | Many round trips, rate-limit risk | Batch endpoint with per-item results |
| A4 | Client/server mark caps differ | Server clamps 3–8; client clamps 1–10 | Inconsistent validation | One schema shared by both |
| A5 | Generated schemes are unverified | Label exists, but generated marks can enter session score | Unverified content can inflate/deflate mastery | Exclude AI items from gates; label clearly |

### 3.7 Sound and polish defects

| # | Defect | Where | Effect | Target |
| --- | --- | --- | --- | --- |
| P1 | No sound | None | Timer expiry and page turns are easy to miss | Web Audio cues, muted by default except warnings |
| P2 | No visual timer warning beyond colour | `timer-box.warning` at ≤ 5 min | Easy to miss on a busy screen | 10/5/1-minute visual + audio warnings |
| P3 | No page-turn feedback | `gotoQuestion()` instant | No exam rhythm | 3-second page-turn gate |

---

## 4. Target architecture

### 4.1 Domain model

```json
{
  "Item": {
    "key": "physics::mock1p::M1-01",
    "subject": "physics",
    "paper": "1P",
    "section": "mock1p",
    "topic": "Forces & motion",
    "specPoints": ["1.2", "1.5"],
    "difficulty": "standard",
    "calculator": "scientific",
    "stimulusHtml": "<p>...</p>",
    "parts": [
      {
        "id": "a",
        "label": "a",
        "promptHtml": "<p>State ...</p>",
        "marks": 1,
        "commandWord": "State",
        "answerType": "short",
        "markScheme": [{ "id": "a1", "text": "...", "marks": 1 }],
        "modelAnswer": "..."
      }
    ],
    "totalMarks": 4,
    "verified": true,
    "paperVariant": "standard"
  }
}
```

`paperVariant` is `"standard" | "r"` — R papers are separate items in the bank,
never merged.  Mock selection and stats filter on it.

```json
{
  "Attempt": {
    "sessionId": "s-...",
    "itemKey": "...",
    "partId": "a",
    "answer": "...",
    "status": "draft|submitted|marked|reviewed",
    "awarded": 2,
    "maxMarks": 4,
    "markedMode": "ai|self|override",
    "originalMark": 1,
    "overrideReason": "...",
    "lockedAt": 0,
    "feedback": {},
    "time": {
      "activeSec": 0,
      "idleSec": 0,
      "firstKeystrokeMs": 0,
      "keystrokes": 0,
      "deletions": 0,
      "pastes": 0,
      "revisions": 0
    }
  }
}
```

```json
{
  "Event": {
    "id": "e-...",
    "sessionId": "s-...",
    "itemKey": "...",
    "partId": "a",
    "type": "answer_focus|answer_blur|answer_change|keystroke_bucket|idle_start|idle_end|scheme_open|ai_request|ai_response|mark_set|flag|page_enter|page_leave|submit|visibility_change|timer_warning|timer_expired",
    "at": 0,
    "seq": 0,
    "data": {}
  }
}
```

### 4.2 Session state machine

```
draft
  └─ start → active
       ├─ submit ─────────────→ submitted
       │                           └─ marking → marked → reviewed → archived
       ├─ time_up ─────────────→ submitted (locked)
       └─ discard ─────────────→ archived

practice:
active
  ├─ reveal_scheme / check_ai → paused_for_feedback
  │        └─ close/resume → active (part locked)
  └─ finish → submitted
```

Centralised guards, not scattered `if` checks:

- `canEditAnswer(session, part)`
- `canRevealScheme(session, part)`
- `canCheckAI(session, part)`
- `canPauseTimer(session)`
- `canExtendTimer(session)`
- `canNavigateBack(session)`

**Strict mock rules**

- `canEditAnswer`: only while `phase === 'active'` and the part is not locked.
- `canRevealScheme`: false until `submitted`.
- `canCheckAI`: false until `submitted`.
- `canPauseTimer`: false.
- `canExtendTimer`: false.
- `canNavigateBack`: false after a page is submitted in strict mode.
- On submit: set `lockedAt` on every part, stop timer, enqueue marking.
- On time-up: same as submit, with `reason: 'time_up'`.

**Practice rules**

- Scheme and AI are allowed, but either action locks that part and pauses the
  timer. Closing feedback resumes the timer. A retry starts a new attempt.

### 4.3 Storage

Move from a single localStorage blob to IndexedDB.

Object stores:

| Store | Contents |
| --- | --- |
| `meta` | schema version, profile, settings |
| `sessions` | session records and state machine phase |
| `attempts` | per-part answers, marks, feedback, timing summary |
| `events` | append-only telemetry, batched writes |
| `mastery` | per-spec-point evidence and bands |
| `lessons` | lesson progress and step results |
| `plans` | study plan, mock schedule, reminders |
| `aiCache` | hash → validated AI result |

Keep a small localStorage mirror of `profile` and `settings` so the shell can
boot synchronously. Migrate `olm.v1.state` once, with a backup copy. Export
becomes a versioned JSON archive containing all stores; import validates before
replacing.

**Retention:** raw events for 90 days or 50 sessions, whichever is longer;
aggregates and mastery kept indefinitely. The report only needs aggregates after
that window.

### 4.4 AI pipeline

**Generation v2**

Server prompt returns:

```json
{
  "stimulus": "shared context, or empty",
  "parts": [
    {
      "label": "a",
      "prompt": "State ...",
      "marks": 2,
      "commandWord": "State",
      "markScheme": ["point one", "point two"],
      "answer": "model answer"
    }
  ],
  "topic": "...",
  "specPoint": "...",
  "calculator": "none|basic|scientific"
}
```

Validation rules:

- 2–5 parts, labels `a`, `b`, `c`, … sequential.
- Total marks 3–10; each part 1–5 marks.
- Sum of part marks equals total.
- Each part has at least one scheme point; scheme points sum to part marks where
  possible.
- No `(a)`/`(b)` labels inside a single prompt.
- No figure references unless a figure is supplied.
- If validation fails, retry once with a stricter instruction; if it fails
  again, show an error. Never render a malformed paper.

**Marking v2**

- One batch request per submitted paper (or per page in strict mode).
- Response returns per-part marks, feedback and error tags.
- Server validates that per-part marks sum to the item total and never exceeds
  the part maximum.
- Client queue: concurrency 1–2, exponential backoff, cached by
  `(item, scheme, answer, model)` hash.
- Report shows “Marking 4/8” and fills in as results arrive. If a model is rate
  limited, self-marking remains available and the report states which items are
  unmarked.
- AI marks are labelled; only verified content counts toward mastery gates.

**Pre-marking**

- Strict mock: when a page is submitted (Next), enqueue its items. If the
  student cannot go back, those answers are final and can be marked in the
  background. The last page is enqueued on final submit.
- Standard mock: enqueue everything on final submit.
- Practice: mark on demand; cache the result.

### 4.5 Page model and Next

- A paper is divided into **pages**. A page holds 1–3 items, or a group of parts,
  targeting roughly 18 ± 6 marks. A question’s parts never split across pages.
- Each page has a header: “Page 2 of 5 · 22 marks · 24 minutes suggested”.
- **Next** saves, locks the page in strict mode, runs a 3-second page-turn gate,
  then renders the next page. Timer continues during the gate unless the student
  has enabled “pause on page turn” in accessibility settings.
- **Back** is available in standard mode. In strict mode it is disabled after
  Next, matching a paper you cannot reopen.
- Practice mode has no page gate; Next is immediate.
- The last page’s button becomes **Submit paper**.
- Keyboard: `Alt+→` Next, `Alt+←` Back (standard only). Never bind plain Enter,
  because it conflicts with answer entry.

### 4.6 Calculator

**Layout**

- Desktop ≥ 1100 px: docked right rail. When open, the session grid reserves
  the calculator width; it does not overlay the answer card.
- 820–1100 px: docked below the question card, full width, collapsible.
- < 820 px: bottom sheet, max-height 55vh, with `padding-bottom` on the session
  content so the answer tools are never covered.
- The floating FAB remains as the open/close control, but the panel itself is
  in the layout flow.

**Keypad (Casio ES-class, not a full emulator)**

- 5-column grid.
- `SHIFT` and `ALPHA` state indicators.
- `ON`, `AC`, `DEL`, `Ans`, `M+`, `M−`, `MR`, `MC`.
- `x²`, `x^`, `√`, `∛`, `log`, `ln`, `sin`, `cos`, `tan`, inverse via `SHIFT`.
- `DEG/RAD` indicator, default `DEG`.
- Fraction `a b/c`, `S⇔D`, `%`, `(`, `)`, `,`, `EXP`, `π`, `e`.
- Display: expression line, result line, status row.
- History: last 10 calculations.
- Keyboard input: digits, operators, parentheses, Enter, Backspace, Escape.
- Focus trap and `aria-label` on every key.

**Policy**

- Each paper/section/item carries `calculator: "none" | "basic" | "scientific"`.
- Maths B and Further Pure Maths: scientific allowed.
- Physics, Chemistry, Biology: only items flagged as calculation items; mode
  follows the item.
- English Language B, Bangla, ICT: none by default.
- In a strict mock, a disallowed calculator is hidden, not merely disabled, with
  a short note: “No calculator is allowed on this paper.”
- In lessons and practice, a “learning aid” calculator may be enabled with a
  visible label; it never appears in strict mocks.

### 4.7 Telemetry and diagnosis

**Events recorded**

- Session: start, submit, pause, resume, discard, time-up.
- Page: enter, leave, page-turn start/end.
- Part: enter, leave, focus, blur, first keystroke, keystroke bucket (5 s),
  deletions, paste, idle start/end (25 s without input), answer change count.
- Tools: scheme open/close, AI request/response/error, calculator open/close,
  flag.
- Environment: visibility change, window blur/focus.
- Marks: AI mark, self-mark, override, reason.

**Derived metrics**

- Active time per part and per mark.
- Idle share; longest idle.
- Typing rate and revision count.
- Time to first keystroke (avoidance signal).
- Page-turn time (reported separately, not counted as answer time).
- Rushed items (< 40% of target time) and overruns (> 150%).
- Error tags: knowledge, command word, calculation, unit, significant figures,
  graph, diagram, practical, wording, time, unanswered, careless.

**Diagnosis rules (examples)**

- “You lost 3 of 4 marks on 1P Q4(b). The scheme credits substitution and the
  unit. Your answer shows the equation but no substitution: calculation and
  unit tags, not a knowledge gap.”
- “38% of your time on Q6 went to part (c). You changed the answer 7 times and
  left it blank. Recommend a 10-minute rearranging-equations drill, then retry
  Q6(c).”
- “Your unit errors cluster in electricity: 3 of 4 this paper. Do the units
  lesson before the next mock.”
- “You answered 9 of 12 questions in the first 40 minutes, then spent 18 minutes
  on Q10. The paper was lost to one question, not to the whole topic.”

Every statement must cite the part, mark points, timing or event counts that
produced it. No generic “revise more”.

### 4.8 Mastery engine

- Evidence per spec point, from verified parts only.
- Bands: **Not yet**, **Developing**, **Secure**, **Exam-ready**.
- Confidence based on sample size and recency; show “based on 3 questions”.
- Decay after 21 days without practice; schedule a review.
- Prerequisite graph per subject, e.g. forces → acceleration → Newton’s laws.
- Next-best action chooses between:
  1. due spaced review,
  2. weakest prerequisite,
  3. exam-technique drill,
  4. full mock when gates allow.

### 4.9 Lesson engine and interactive widgets

A lesson is a 5–10 minute sequence of 8–14 steps. Every step has one idea and one
student action.

#### Step types

| Step | Student does | System does | Evidence |
| --- | --- | --- | --- |
| `hook` | Commits to a prediction | Reveals the outcome, records confidence | Prior belief |
| `explain` | Reads ≤120 words and one figure | Nothing; must be followed by an action | None (max one per lesson) |
| `manipulate` | Moves a slider, drags a point, builds a circuit | Updates the model live | Cause–effect reasoning |
| `worked` | Completes the next line of a faded worked example | Reveals one step at a time | Method |
| `check` | Answers MCQ, numeric, unit or short text | Distractor-specific feedback | Misconception |
| `sort` | Classifies cards into categories | Shows which boundary was wrong | Category confusion |
| `label` | Drags labels onto a diagram | Marks each label | Diagram knowledge |
| `plot` | Places points and draws a line on a grid | Checks points, line and gradient | Graph skill |
| `apply` | Answers an exam part with marks and scheme | Marks and tags the cause | Exam performance |
| `recap` | Answers 2–3 retrieval questions from earlier steps | Schedules the next review | Retention |
| `bridge` | Matches the idea to a real-world example | Explains the link | Transfer |

Rules: no two `explain` steps in a row; a `check` after every `explain` or
`manipulate`; `apply` last; `recap` always.

#### Adaptive branching

- Wrong `check` once → `remediate` variant using a different representation
  (diagram instead of text, number instead of words).
- Wrong twice → prerequisite lesson, not the same explanation louder.
- Two consecutive correct checks → skip the redundant practice step.
- `apply` below 80% → schedule a 10-minute drill and a retry the next day.
- Idle > 20 s on a check → offer a hint, not the answer.
- Answer in < 3 s and wrong → record as a guess; never praise speed.
- Completion = ≥80% on checks plus one full-mark `apply`.

#### Widget kit

Vanilla SVG/canvas, no framework. Each widget exposes
`mount(el, config, onChange)` and emits structured events.

| Widget | Subject | Interaction | Evidence |
| --- | --- | --- | --- |
| `GraphLab` | Physics, Maths | Drag points on a v–t or s–t graph; read gradient and area | Slope/area confusion |
| `CircuitLab` | Physics | Place cells, lamps and meters; close the switch | Series/parallel reasoning |
| `ForceLab` | Physics | Drag force arrows, change mass | Resultant and acceleration |
| `CellLab` | Biology | Drag organelles onto a cell | Organelle function |
| `OsmosisLab` | Biology | Set water potential on both sides; observe net movement | Direction of osmosis |
| `EnzymeLab` | Biology | Temperature and pH sliders against rate | Denaturation, optimum |
| `LabelLab` | Both | Generic drag-label diagram | Anatomy and labelling |
| `SortLab` | Both | Classify cards | Category boundaries |
| `EquationLab` | Physics, Maths | Rearrange tiles, substitute, check units | Method vs arithmetic |
| `PlotLab` | Physics, Maths | Plot points and draw a line | Graph marks |

Each widget has three states: **predict → manipulate → check**. A widget that
only animates is not allowed.

#### Content format

JSON with a schema and a preview route. Content authors do not write HTML. A
lesson references verified item keys for `apply`, so lesson marks use the same
scheme as the exam.

### 4.10 Study plan, schedule and reminders

- Inputs: exam dates, available days/hours, current mastery, mock dates.
- Output: weekly plan with lessons, drills, reviews and mocks.
- Today queue: the next 1–3 actions, with minutes.
- Calendar: week/month; drag to reschedule; missed items roll forward without
  shame.
- Mock schedule: date, paper, strict conditions, countdown.
- **Focus sessions:** a 25-minute study block with a queue (lesson → drill →
  retrieval), a visible commitment timer, and a log of what was completed. It is
  a discipline tool, not surveillance: no webcam, no phone detection, no shame
  screen.
- Reminder channels:
  1. In-app notification centre and badge (always).
  2. Browser Notification API while the app is open (permission required).
  3. `.ics` export for Google/Apple Calendar (works when the app is closed).
  4. Optional local desktop notifications via a systemd user timer calling
     `notify-send`; this is the only reliable closed-app channel without a cloud
     service. It stays optional because of the machine’s RAM constraints.
- No email, SMS or cloud push. That would require accounts and a server, and it
  conflicts with the local-first design.

### 4.11 Sound

- Web Audio API, synthesised; no audio files.
- Cues: 10-minute warning (soft), 5-minute (double), 1-minute (urgent), time-up
  (alarm), page turn (paper sweep), submit (confirmation), lesson check
  (optional, default off).
- AudioContext unlocked on the first user gesture; handle suspended state.
- Settings: master volume, mute, test sound, "warnings only" default.
- Every sound has a visual equivalent; respect reduced motion.

### 4.12 UI architecture (the plan)

**Navigation** (decision 8): five top-level routes, no home marketing page.

| Route | Purpose | Primary interaction |
| --- | --- | --- |
| **Today** | The only landing page. Three-slot worklist: overdue review, open loop (error log / recommendation), the one thing (next lesson/drill). No stats, no browse. | Tap to start; swipe/tap to dismiss after done. |
| **Learn** | Lesson player. Step types: `hook` (prediction), `explain`, `manipulate` (widget), `check`, `worked` (faded), `apply` (exam part), `recap`, `bridge`, `self-explanation`, `teach-back`. | Keyboard-first; every step requires an action before Next. |
| **Practise** | Drills and one-tap sessions. Retrieval sets, interleaved sets, transfer sets, command-word clinics, pace drills. No six-control builder. | One tap = one drill. Timer visible. Immediate feedback. |
| **Mocks** | Strict papers only. Three presets (Full 1P, Full 2P, 45-min Section) + Advanced. No pause, no Back in strict, 3-second page gate, calculator policy enforced, sounds, full telemetry. | Next/Submit only. Palette is a status map, not a navigator. |
| **Progress** | Evidence, not dashboards. Mastery bands per spec point, examiner report list, habit metrics, weekly review output. No leaderboards. | Drill-down: topic → evidence → recommendation. |

**Reference** (footer): Paper Library / Archive, glossary, specification, formula sheets. Demoted from main nav.

**Paper Library / Archive route** (new):
- Year / Session / Paper / R-variant filters
- PDF viewer with extracted text overlay (searchable)
- Source badges: `Pearson public` / `SAMs` / `Legacy`
- Completeness chips: `QP ✓ MS ✓ ER ✓` or missing badges
- Import review queue: missing pieces, gaps, R-paper status
- Click-through to Practise (drill this paper) or Mocks (sit this paper)

**Mock UI specifics**:
- Page model: 8–12 questions per A4-style page, calculated from marks budget
- Next button (primary), Submit button (final page only)
- 3-second gate with countdown overlay; inputs disabled; timer continues (configurable)
- Calculator: docked right/bottom on allowed items only; hidden otherwise; ES-class layout
- Timer box: large, top-center; 10/5/1 min audio+visual warnings; time-up locks and submits
- Keyboard shortcuts: `n` Next, `s` Submit, `c` Calculator, `?` Help, `/` Search
- Reduced motion: instant transitions; visual equivalents for all sounds

**Lesson player specifics**:
- Step progress bar (top), current step fills viewport
- `hook`: prediction input (no scheme visible)
- `manipulate`: widget fills most space; answer below
- `check`: immediate right/wrong; model answer shown; self-explanation field appears
- `worked`: faded blanks; hint counter (3 hints → another example, not the answer)
- `apply`: verified exam part from the bank; full scheme after attempt
- `teach-back`: 60s voice/text; rubric checklist; optional AI comparison
- All steps: keyboard accessible; no mouse-only interactions

**Calculator (ES-class)**:
- Fixed layout matching Casio fx-83/991ES PLUS key grid
- Modes: `COMP`, `STAT`, `TABLE`, `EQN` (quadratic only), `VECTOR`
- History scroll; `Ans` key; fraction/decimal toggle (`S⇔D`)
- Only appears on items with `calculator: "scientific"`; otherwise `canOpenCalculator = false`

---

## 5. Feature specifications and acceptance criteria

### 5.1 Strict mock mode

- During `active`: answers editable, no scheme, no AI, no calculator unless
  allowed, no pause, no +5.
- `Submit paper` is the only way out except discard.
- On submit: timer stops, every part locks, marking queue starts.
- Review: answers read-only; scheme and AI feedback visible; mark override
  allowed with a reason.
- Time-up: locks immediately and submits.
- Visibility changes are recorded; the timer keeps running.
- Paste is recorded; it is not blocked (the student may have accessibility
  needs), but the report flags it.
- Acceptance: a Playwright test cannot edit any answer after submit, cannot
  pause/extend, and cannot reveal a scheme before submit.

### 5.2 Practice mode

- Scheme/AI allowed per part.
- Opening either pauses the timer and locks that part.
- Closing feedback resumes the timer.
- “Retry this part” creates a new attempt and archives the old one.
- Acceptance: answer is read-only after feedback; timer pauses/resumes exactly.

### 5.3 Structured parts

- Every item renders a stimulus plus separate part cards.
- Each part has its own prompt, marks, answer area, scheme and feedback.
- Part marks sum to the item total; the UI shows both.
- Calculation parts may use an optional scaffold: equation, substitution,
  answer, unit. The scaffold is on by default for `Calculate` command words and
  can be switched to free text. This is what lets the report distinguish “knew
  the equation but did not substitute” from “did not know the equation”.
- Legacy items that cannot be parsed render as one part but are flagged
  `legacy: true` in the data.
- Acceptance: AI papers always have ≥ 2 parts; no `(a)` label inside a single
  prompt; all 250 verified items parse or are explicitly legacy.

### 5.4 Next and page turn

- A full mock can be completed using Next/Submit only.
- Palette remains as a jump map in standard mode; in strict mode it shows status
  but cannot jump back.
- 3-second page gate with countdown; inputs disabled.
- Timer continues during the gate in strict mode; setting can pause it.
- Acceptance: no horizontal overflow; timer delta matches the gate duration;
  keyboard shortcut works.

### 5.5 Calculator

- No overlap at 1440×1000, 1024×768, 820×1180 and 390×844.
- Functions: the list in §4.6, verified by a calculator test suite.
- Policy: hidden on disallowed papers; visible on allowed ones.
- Acceptance: `12*30=360`, `sin(30)=0.5` in DEG, `sin(π/2)=1` in RAD, fraction
  conversion, memory, history, keyboard input; screenshot diff shows no overlap.

### 5.6 Post-mock examiner report and improvement plan

**The current app does not have a recommendation page.** The summary shows a
score, topic bars and three “Next actions” buttons that simply start practice on
the weakest topics. It does not say why marks were lost, what to do, how long it
should take, or how to know the fix worked.

That is not enough. A recommendation page has to answer five questions:

1. **What happened?** Score, marks lost, time, conditions.
2. **Why did it happen?** Cause-level diagnosis, not topic-level accuracy.
3. **What should I do first?** One highest-leverage action, then two supporting
   actions.
4. **How will I know it worked?** A success criterion and a re-test.
5. **When will I do it?** A date, a duration, and a place in the study plan.

#### 5.6.1 Evidence hierarchy

Recommendations are only as good as the marking evidence. The engine must know
how much to trust each signal:

| Rank | Evidence | What it proves | Limits |
| --- | --- | --- | --- |
| 1 | Part-level scheme ticks | Exactly which credited points were missed | Requires the student to tick points, not just choose a score |
| 2 | Part marks + command word + spec point | Severity and location of the loss | Does not prove the cause |
| 3 | AI feedback with error tags | Likely cause and wording issue | Can be wrong; second opinion |
| 4 | Timing, idle, revisions, paste | Whether the loss was time, avoidance or uncertainty | Context, not cause |
| 5 | Self-mark score only | How many marks were lost | No cause at all |
| 6 | Repeat history | Whether the problem is recurring | Priority signal, not proof |
| 7 | Student self-report (“I guessed”) | Confidence and avoidance | Optional, unverified |

The page must state confidence:

- **High:** “4 unit errors across 3 papers, each with the scheme point missed.”
- **Medium:** “3 marks lost on one calculation question; AI tags calculation.”
- **Low:** “One self-marked question with no scheme ticks. Run the 5-question
  diagnostic before trusting this recommendation.”

If the student only picks a total score and does not tick scheme points, the
report should say so and offer a 60-second “tick the points” pass. Recommendations
without point-level evidence are guesses.

#### 5.6.2 Cause taxonomy

Every lost mark gets one primary cause and optional secondary tags:

| Cause | Evidence pattern | Typical action |
| --- | --- | --- |
| Knowledge gap | Scheme points missed on a concept not seen before; blank or unrelated answer | Lesson + worked examples |
| Recall gap | Correct in practice, blank/wrong in the mock; short time before giving up | Retrieval practice |
| Application gap | Knows the definition but cannot use it in a novel context | Worked example → faded practice |
| Command word | Describes when asked to explain; evaluates without criteria | Command-word clinic |
| Calculation method | Correct equation, no substitution; wrong rearrangement | Equation drill |
| Arithmetic | Correct method, arithmetic slip | Short arithmetic set |
| Unit | Correct value, wrong/missing unit | Unit drill + habit |
| Precision | Wrong significant figures or standard form | Precision clinic |
| Graph/diagram | Missed axis, gradient, area, label or plot point | Graph/diagram drill |
| Practical | Missed apparatus, control variable, safety or method point | Practical lesson |
| Wording | Vague language; AI flags “could apply to any question” | Precise-answer drill |
| Time allocation | Overran one question; later marks lost | Timed section |
| Rushed | < 40% of target time and wrong | Pace drill |
| Avoidance | Flagged/blank with low time and many revisions | Confidence + retrieval |
| Reading | Answer addresses a different command or data point | Question-analysis drill |
| Careless | Correct method, transcription/sign/unit slip | Error-check routine |

The taxonomy is deliberately small enough to act on. “Revise Forces” is not a
cause; “you lost 3 marks because you described the pattern instead of explaining
the mechanism” is.

#### 5.6.3 How the engine chooses the top actions

The engine does not rank by topic accuracy alone. It builds a candidate list and
selects three actions with diversity and time-budget constraints.

For each lost-mark cluster:

- **Marks lost** — severity.
- **Recurrence** — same cause/spec point in the last five sessions.
- **Exam weight** — how often the spec point appears in the papers.
- **Prerequisite impact** — does this block later topics?
- **Fixability** — units and command words are quick; deep knowledge is slower.
- **Effort** — 5–60 minutes.
- **Confidence** — evidence quality from §5.6.1.

Selection rules:

1. If a prerequisite is unmastered, recommend the prerequisite before the
   dependent topic.
2. At most two actions from the same cause.
3. Include one quick win (≤ 15 minutes) when available.
4. Total planned time must fit the student’s available study time for the week.
5. Do not recommend a lesson already completed at ≥ 80%; recommend retrieval or
   a harder application instead.
6. Do not recommend a full mock when coverage is below 60%; recommend coverage
   first.
7. If evidence confidence is low, the first action is a short diagnostic, not a
   lesson.
8. One “one thing” is shown first. The other two support it; they are not a
   backlog.

The page can explain the choice in one sentence:

> “This is first because unit errors cost 6 marks across three papers, take about
> 12 minutes to fix, and also affect the electricity questions you will meet in
> Paper 2.”

#### 5.6.4 Page anatomy

The report is the default destination after submit. Review is a tab inside it,
not a separate destination.

```
PHYSICS 1P · 87/110 · 79% · 23 marks lost · strict conditions · 1h 52m
──────────────────────────────────────────────────────────────────────
THE ONE THING
Unit errors in electricity cost 6 marks. Fix this before the next paper.
[Start 12-min unit drill]  [Schedule tonight]  [Why this?]

MARK LOSS MAP
Knowledge 8 · Calculation 6 · Units 6 · Command word 3
[bar chart with links to the questions]

THREE FIXES THIS WEEK
1. Units in electricity — 12 min — today — success 8/8
2. Rearranging equations — 15 min — tomorrow — success 5/5
3. Replay Q6(c) — 8 min — Thursday — success 3/3

TIME AUDIT
Q6(c) took 4m12s (38% of Q6). You changed it 7 times and left it blank.
You finished with 12 minutes left, so time was not the main cause.

QUESTION AUTOPSY
Q1(a) 2/2 · secure
Q1(b) 1/2 · unit · missed “m/s²”
Q4(c) 0/3 · calculation · equation correct, no substitution
...

WHAT IS ALREADY SECURE
Forces, waves, radioactivity — keep these warm with 10-minute retrieval.

NEXT MOCK
Saturday 10:00 · Paper 2P · target 63/70 · focus: units + Q6(c)

EVIDENCE
[answer replay] [scheme points] [AI feedback] [timing events]
```

Sections, in order:

1. **Verdict** — score, marks lost, grade boundary, time, strict conditions.
2. **The one thing** — single highest-leverage fix, with evidence and action.
3. **Mark loss map** — lost marks by cause; clicking a bar filters the autopsy.
4. **Three fixes this week** — ranked actions with duration, success criterion
   and schedule.
5. **Time audit** — per part, per mark, idle, revisions, rushed/overrun; the
   “where the time went” story.
6. **Question autopsy** — every part: marks, time, cause, one-line verdict,
   evidence link.
7. **What is already secure** — evidence-based strengths and how to maintain.
8. **Next mock plan** — date, paper, target, focus, conditions.
9. **Evidence appendix** — read-only answer replay, scheme points, AI feedback,
   timing events.

#### 5.6.5 Recommendation card

Each card is a contract, not a link:

```json
{
  "id": "rec-...",
  "type": "drill|lesson|retrieval|clinic|timed_section|replay",
  "title": "Units in electricity",
  "why": "6 marks lost across 3 papers; 4 of 5 errors were missing units",
  "durationMin": 12,
  "successCriterion": "8/8 unit conversions with units on every answer",
  "evidence": ["s-...::M2-07::b", "s-...::M1-04::c"],
  "specPoints": ["4.2", "4.5"],
  "due": "2026-12-15",
  "status": "recommended|scheduled|in_progress|done|dismissed",
  "outcome": null
}
```

Actions: **Start**, **Schedule**, **Done**, **Not useful**, **Swap for
something else**. “Not useful” and “Swap” are data, not failure; the engine
learns which formats work for this student.

#### 5.6.6 What good copy looks like

Bad:

> “Revise Forces and motion. Your accuracy is 62%.”

Good:

> “You lost 5 of 8 marks on Q4 because you wrote the equation but did not
> substitute the values. That is a calculation-method gap, not a knowledge gap.
> Do the 12-minute rearrangement drill, then replay Q4(b). Success: 3/3 with the
> substitution line shown.”

Bad:

> “You are weak in electricity.”

Good:

> “Your unit errors cluster in electricity: 3 of 4 this paper, and 2 in the last
> mock. The physics is secure; the habit is not. This is the cheapest 4 marks on
> the paper.”

Bad:

> “Keep practising!”

Good:

> “You finished with 12 minutes left and answered every question. Time is not
> the constraint. The 6 lost marks are units and command words. Two 10-minute
> drills this week should recover them.”

Every claim must name the question, part, mark points or event that supports it.
If the app cannot name the evidence, it should not make the claim.

#### 5.6.7 Follow-up loop

A recommendation is not done when the student clicks it. The loop is:

1. Student starts the action.
2. The action ends with a short check (3–5 questions or one exam part).
3. The check updates mastery and the action outcome.
4. The next report shows the delta: “Unit errors 6 → 1” or “still 5; try a
   different explanation.”
5. If the action did not work, the engine escalates: prerequisite lesson,
   different format, or a note to ask a teacher.

The report should also show **recommendation effectiveness** over time:

- completion rate,
- average improvement per action type,
- which formats this student actually finishes.

That is how the app gets better at recommending, instead of repeating the same
topic button forever.

#### 5.6.8 Build order: drills before lessons

The recommendation page must not wait for the lesson library. In Phase 6 it can
recommend:

- replay a specific question part,
- a 10-minute drill built from the verified question bank by spec point,
- a command-word clinic built from existing questions,
- a timed section,
- a retrieval set from previously secure questions.

Phase 4 builds the first two lessons and plugs them into the same cards; Phase 8
expands the library. This keeps the report useful while lessons are being
written.

#### 5.6.9 Acceptance criteria

- Every lost mark has a cause, a confidence level and an evidence link.
- The page always shows one “one thing”, not a wall of advice.
- Three actions maximum, with duration, success criterion and due date.
- Every action can be started, scheduled, completed or dismissed.
- Completing an action updates mastery and appears in the next report.
- Low-confidence evidence produces a diagnostic, not a lecture.
- Print/PDF is clean and the report works on mobile.
- The copy/download actions remain, with a new `i-report` icon.
- No recommendation says only “revise [topic]”.

#### 5.6.10 Why this is not “bug hunting”

The current defects matter because they corrupt the evidence: editable answers,
a timer that runs during feedback, no per-part marks, no scheme ticks, no
telemetry. Fixing them is necessary but not sufficient. The recommendation
engine is the product: it turns evidence into a cause, a cause into an action,
and an action into a verified improvement. That is the part that makes the app
worth using after a mock.

### 5.7 Lessons

- `#learn` route with subject → topic → lesson.
- Lesson player with progress, step types and adaptive branching.
- End-of-lesson exam part updates mastery.
- “Recommended for you” on Today and in the post-mock report.
- Acceptance: a weak spec point produces a lesson; the lesson cannot be
  completed without at least five student actions and one manipulative; a wrong
  check changes the next step; completing the lesson updates mastery; keyboard
  and touch both work.

### 5.8 Plan and reminders

- `#plan` route with today queue, week calendar, mock schedule, exam countdown.
- Reminder settings and permission flow.
- `.ics` export.
- Optional desktop notifications.
- Acceptance: a scheduled mock appears on the calendar and fires an in-app
  reminder; `.ics` imports into a calendar app.

### 5.9 Sounds

- Warnings at 10/5/1 minutes and time-up.
- Page turn and submit.
- Mute and volume persist.
- Acceptance: sound plays after a gesture; no console errors; visual equivalent.

### 5.10 AI generation and marking

- Generation v2 schema validated server-side.
- No malformed paper ever reaches the session.
- Batch marking with per-part results and cache.
- AI-generated items labelled and excluded from gates.
- Acceptance: 3 consecutive generated papers have ≥ 2 parts each, marks sum,
  and no prose blob; a simulated 429 falls back to self-marking without
  breaking the report.

### 5.11 Drills, replay and retrieval

A drill is the smallest useful unit of practice: 5–10 parts on one spec point or
one cause, 2–5 minutes, immediate marking, one line of feedback, pass/fail.

| Drill | Built from | Pass criterion |
| --- | --- | --- |
| Unit drill | Parts where a unit mark was lost | 8/10 with units |
| Command-word clinic | Parts grouped by command word | 4/5 at full marks |
| Equation drill | Calculation parts with the equation hidden | 5/5 with substitution shown |
| Graph drill | Graph parts plus `GraphLab` | 3/3 marks |
| Precision drill | Significant-figure and standard-form parts | 8/10 |
| Retrieval | Previously secure parts, 7 or 21 days later | 80% |
| Replay | One specific part | Full marks, no scheme |

A drill is not “10 more questions”. It targets one cause, has a pass criterion,
and ends by closing or escalating the recommendation that created it.

---

## 6. Roadmap

Estimates assume one focused developer-agent plus your review. They are
relative, not promises. Content authoring for nine subjects is much larger than
the platform work.

### Phase 0 — Content pipeline and corpus (5–8 days)

The paper corpus is the evidence foundation.  Everything downstream — parts,
marks, lessons, diagnostics, mocks — is only as trustworthy as the source
papers and their mark schemes.

- **Acquisition manifest** — `tools/fetch_papers.py` queries the Pearson Algolia
  index, downloads only public (ungated) QP/MS/ER PDFs, records URL + SHA-256
  in `research/corpus20/manifest.json`.  No third-party mirrors, no guessed
  URLs.
- **Canonical layout** — `corpus20/<year>/<session>/<session>-<code>-<paper>[r]-<kind>.pdf`
  (e.g. `2023/jun23/jun23-4ph1-1pr-qp.pdf`).  R papers keep the `r` suffix and
  are never merged with standard papers.
- **Text extraction at build time** — `tools/build_corpus.py` runs `pdftotext
  -layout` once per PDF into `text20/<year>__<session>__<stem>.txt`.  The
  browser never parses PDFs; the extracted text is the search/index source.
- **Completeness matrix** — `data/papers-index.json` with per-session QP+MS
  pairing, R-paper flags, missing pieces, and year coverage.  This is the
  source of truth for mock selection, paper filters and coverage reporting.
- **Biology corpus — done** — Physics has 337 PDFs (2005–2025, 32 R sessions,
  112/125 complete QP+MS).  Biology has **307 PDFs (2007–2025, 30 R sessions,
  101/112 complete QP+MS)**, all fetched and verified.  Pearson's 2026 papers
  sit behind sign-in (`/secure/`), so they are deliberately excluded; the 2026
  index rows are not part of the corpus.
- **Provenance** — every file in the manifest has `url`, `sha256`, `fetched`,
  `bytes`.  A verification script (`tools/verify_corpus.py`) re-hashes and
  reports tamper or drift.
- **Scope for other subjects** — same pipeline, same manifest schema; only the
  subject facet and destination pack change.

**Exit (met 16 Dec 2026):** `papers-index.json` covers Physics and Biology;
both exceed 90% QP+MS completeness (Physics 112/125 = 90%, Biology 101/112 =
90%); R papers are separate; 641/644 texts extracted (three truncated Physics
R-paper examiner reports fail at source); `verify_corpus.py` re-hashes all 644
files cleanly.

---

### Phase 0.1 — Freeze, baseline, failing tests (2–3 days)

- Approve this roadmap.
- Freeze feature work.
- Add regression tests that encode the current defects (answer lock, timer
  pause, calculator policy, Next, part parsing). They should fail first.
- Inventory part parsing across all 250 questions; list failures.
- Back up the app.

**Exit:** approved plan, red tests, parsing inventory, backup.

### Phase 1 — Exam integrity core (5–7 days)

- Session/attempt state machine and guards.
- Answer locking after submit, AI, scheme and time-up.
- Timer auto-pause for marking/feedback; no pause/+5 in strict mocks.
- Submit flow, read-only review, mark override audit.
- Tests for every transition.
- **Calculator emergency fix:** enforce paper policy (hide when disallowed) and
  dock the panel so it stops covering the answer area. The full ES-class rebuild
  waits for Phase 5.

**Exit:** no edit after marking; timer cannot run during feedback; time-up locks;
the calculator never overlaps the answer tools.

### Phase 2 — Structured parts, storage and event log (10–14 days)

- Item/part schema and parser for verified questions (uses `papers-index.json`
  for the source QP/MS/ER triples).
- Mark-scheme mapping by part; command word and spec point per part.
- Per-part answer UI, calculation scaffold and answer types (short text, numeric
  with unit, equation, choice, table fill, plot).
- AI schema, prompt, validator and renderer (parts, not prose).
- Legacy fallback.
- R-paper support: `paperVariant` field on items; mock filters; stats split by
  variant; R papers never merged with standard.
- IndexedDB adapter, one-time migration, localStorage mirror.
- Event schema and capture: focus/blur, first keystroke, keystroke buckets,
  idle start/end, deletions, paste, visibility, page enters, hint use,
  self-explanation and teach-back.
- Cause tags on parts and lost marks; unit field in the calculation scaffold;
  sleep and stop-time settings.
- Versioned export/import including events.

**Exit:** all verified items parse or are flagged legacy; AI papers always have
separate parts and marks sum; 20 simulated sessions of events fit; migration and
export/import round-trip; per-part timing exists; R-paper items have correct
`paperVariant`.

### Phase 3 — Pages, Next and transition (3–5 days)

- Page builder (marks budget, no split parts).
- Next/Back/Submit; 3-second gate; timer behaviour.
- Strict vs standard mock setting.
- Keyboard shortcuts.

**Exit:** a full mock can be completed with Next only; transition timing is
correct; no layout overflow.

### Phase 4 — Interactive learning vertical slice (10–14 days)

This is the go/no-go phase. Everything before it makes the evidence trustworthy;
this phase proves the product is worth using.

- `#learn` route, lesson player, step schema and progress.
- Step types: `hook`, `explain`, `manipulate`, `check`, `worked`, `apply`,
  `recap`, `bridge`, plus self-explanation and teach-back.
- Two widgets: `GraphLab` (motion graphs) and `OsmosisLab`.
- One Physics lesson (motion graphs) and one Biology lesson (osmosis), with
  real-world examples and an exam-style `apply` part from the verified bank.
- Faded worked example with a hint counter; three hints triggers another
  example, not the answer.
- One drill type end-to-end (retrieval set with pass/fail) and a spaced-review
  scheduler stub (1/3/7/21 days).
- Lesson and drill results write events and update mastery.
- “Recommended for you” card appears on Today and in the session report stub.

**Exit:** a student can open Learn, complete a lesson with at least five
actions, get distractor-specific remediation, finish with an exam part, and see
the result in Progress. A wrong answer changes the next step. No step asks the
student to read more than 120 words before acting. If this slice is not good,
stop and redesign before Phase 5.

### Phase 5 — Calculator rebuild (4–6 days)

- Docked desktop panel (right/bottom) and mobile bottom sheet.
- Casio ES-class keypad matching fx-83/991ES PLUS grid:
  `COMP`, `STAT`, `TABLE`, `EQN` (quadratic only), `VECTOR` modes.
  Memory (A–F, X, Y, M), `Ans`, fraction/decimal (`S⇔D`), sexagesimal, `ENG`.
- History scroll with tap-to-reuse; `SHIFT`/`ALPHA` layers; full keyboard map.
- Policy engine: reads `item.calculator` (`"scientific" | "basic" | "none"`);
  hidden and disabled when `"none"`; basic mode on `"basic"` papers.
- Paper metadata in the item; mock enforces per-part; practice allows on demand.
- Accessibility: ARIA labels, roving tabindex, high-contrast mode, screen-reader
  announcements for mode changes.

**Exit:** no overlap at four viewports (390/768/1024/1440 px); function suite
passes; disallowed papers hide the calculator; keyboard-only operation works;
`S⇔D`, `Ans`, memory, `STAT` regression modes verified.

### Phase 6 — Diagnosis, improvement plan and examiner report (10–14 days)

- Metrics engine: active time per part, idle share, typing rate, revisions,
  first-keystroke delay, page-turn time, rushed and overrun items.
- Rule-based cause diagnosis with confidence levels and error tags.
- Part-level scheme ticks as the primary evidence; score-only self-marking is
  labelled low confidence.
- Recommendation engine: candidate actions, priority rules, diversity and time
  budget.
- Action cards for replay, drill, command-word clinic, timed section, retrieval
  and lesson.
- All-in-one report route: verdict, one thing, mark-loss map, three fixes, time
  audit, question autopsy, strengths, next mock plan, evidence appendix.
- Scheme-pass gate: every lost mark is matched to the credited point that was
  missed.
- Error-log closure gate; replay from blank; command-word clinic.
- Pace report: target vs actual per part, overruns above 150%, rushed items.
- New `i-report` icon and report visual design.
- Print/PDF and mobile.

**Exit:** every lost mark has a cause, confidence and evidence link; the page
shows one “one thing” and at most three actions; actions can be started,
scheduled and completed; completing one updates mastery and appears in the next
report; no recommendation says only “revise [topic]”.

### Phase 7 — Mastery, plan and reminders (7–10 days)

- Spec-point mastery and Full Marks Protocol dashboard.
- Habit contract: target, study window, stop time, mock day, strictness.
- Today queue (maximum three actions) and the weekly review ritual.
- Study plan generator; calendar; mock schedule.
- Cram detector and stop-time guard; optional sleep log compared with next-day
  accuracy.
- Habit metrics: retrieval days, reviews kept, error logs closed, redos,
  teach-backs, strict mocks, overruns, unforced errors.
- Focus sessions with a commitment timer and completion log.
- In-app, browser and `.ics` reminders; optional desktop timer.

**Exit:** gates show evidence; a plan adapts; reminders fire; `.ics` imports.

### Phase 8 — Lesson library and adaptive expansion (15–25 days)

- Six Physics and six Biology lessons in total, with real-world examples.
- Remaining widgets: `CircuitLab`, `ForceLab`, `CellLab`, `EnzymeLab`,
  `LabelLab`, `SortLab`, `EquationLab`, `PlotLab`.
- Full adaptive branching and prerequisite graph.
- Lesson actions plug into the Phase 6 recommendation cards as another action
  type; no separate recommendation system.

**Exit:** a weak spec point produces a lesson recommendation; completing it
updates mastery and the next report shows the delta; keyboard/touch work.

### Phase 9 — Sound and polish (3–5 days)

- Web Audio manager and cues.
- Accessibility, reduced motion, Firefox, mobile.
- Visual regression screenshots.

**Exit:** sounds work and mute; visual equivalents; Firefox suite passes.

### Phase 10 — Additional subjects (content-heavy, ongoing)

- Chemistry 4CH1.
- Maths A 4MA1, Maths B 4MB1, Further Pure Maths 4PM1 (shared content and
  equation support).
- English Language B 4EB1, Bangla (confirm code), ICT 4IT1.
- Per subject: questions, schemes, lessons, glossary, papers, validation.

**Exit:** a subject goes live only when coverage and gates are validated.

### Phase 11 — Full Marks Protocol validation (ongoing)

- Strict mocks, error budget, retention, three consecutive ≥95% papers.
- Report card and “protocol complete” state.
- No guarantee language beyond the gates.

**Scale:** platform work through Phase 7 is roughly 8–11 weeks of focused work
plus your review. Phase 8 adds 3–5 weeks. The remaining subjects are a content
project measured in months.

---

## 7. Testing strategy

| Layer | Tests |
| --- | --- |
| Unit | State machine guards, timer pause/resume, calculator evaluator, part parser, mastery bands, plan scheduler |
| Content | Marks sum, every part has a scheme, labels sequential, spec points valid, no prose blobs |
| E2E (Playwright) | Strict lock, no pause/+5, time-up lock, scheme before/after submit, Next transition, calculator policy and overlap, report, reminders |
| AI | Schema validation, malformed response fallback, 429 fallback, batch marking, cache |
| Storage | localStorage → IndexedDB migration, export/import round-trip, quota/retention |
| Visual | Calculator at four viewports, report, lesson player, mobile |
| Performance | Event batching on a modest laptop; no main-thread jank |

The existing `tools/e2e/` suites stay; they are extended, not replaced.

---

## 8. Risks and trade-offs

| Risk | Why it matters | Mitigation |
| --- | --- | --- |
| IndexedDB migration | Existing progress must not be lost | One-time migration with backup; export before migration; tests |
| AI reliability | Generated papers and marks can be wrong | Strict schema validation; retries; verified-only gates; self-mark fallback |
| Content volume | Nine subjects is months of authoring | Shared lesson format; AI drafts + human review; prioritise by exam date |
| Notification limits | A web app cannot push when closed without a service | In-app + `.ics` + optional local systemd timer; no cloud |
| Strictness vs usability | Too strict can frustrate practice | Separate strict mocks from practice; clear labels; retry creates a new attempt |
| Page-turn delay | 3 s × pages can feel slow | Only in strict mocks; accessibility setting; timer continues |
| Calculator scope | Full Casio emulation is a rabbit hole | ES-class functions only; no graphing; test the exact IGCSE needs |
| Storage growth | Events can grow quickly | Aggregates + retention; raw events pruned |
| Overbuilding lessons | Lessons can consume the whole project | 12 MVP lessons first; measure usage before expanding |

---

## 9. Decisions needed

Defaults are recommendations; say "use defaults" to proceed.

### Content pipeline (new)

11. **Biology corpus fetch:** run `tools/fetch_papers.py --subject biology` now
    (recommended). It downloads ~321 PDFs from Pearson's public index.  Skip
    only if you want to author Biology questions manually.
12. **R-paper handling:** keep R papers as separate `paperVariant: "r"` in the
    bank and stats (recommended).  Do not merge with standard papers.
13. **Text extraction:** `pdftotext -layout` at build time into `text20/`; the
    browser never parses PDFs (recommended).  If you prefer a different
    extractor, say so.
14. **Provenance manifest:** every PDF gets URL + SHA-256 + fetch timestamp in
    `manifest.json` (recommended).  `tools/verify_corpus.py` validates on CI.

### Mock & integrity (unchanged)

1. **Strict mock navigation:** lock each page on Next and disable Back
   (recommended), or allow Back until final submit.
2. **Page-turn timer:** timer continues during the 3-second gate (recommended,
   realistic), or pauses to avoid penalising page turns.
3. **Calculator policy:** Maths B/FP scientific; Physics/Chemistry/Biology only
   on flagged calculation items; English/Bangla/ICT none (recommended). Confirm
   or change per paper.
4. **Reminders:** in-app + browser while open + `.ics` + optional desktop
   systemd timer (recommended). No cloud push.
5. **AI-generated content:** excluded from Full Marks Protocol gates
   (recommended). They remain practice-only and visibly unverified.
6. **Lesson order:** Physics and Biology first, then Chemistry, then Maths A/B/FP
   (recommended), or another order based on your exam timetable.
7. **Storage:** migrate to IndexedDB with a one-time backup (recommended).
8. **Navigation:** Today, Learn, Practise, Mocks, Progress; Reference moves to
   the footer (recommended).
9. **Cut list:** apply §0.5 as written — delete the marketing home, demote the
   library, simplify the mock and practice builders (recommended). If you want to
   keep any item, name it.
10. **Habit strictness:** strict by default for mocks and lesson completion,
    with a reason field to skip; exam camp in the final 12 weeks; standard mode
    available but labelled "not exam conditions" (recommended).

---

## 10. Immediate next sprint (after approval)

**Phase 0 — Content pipeline and corpus**

1. Run `python3 tools/fetch_papers.py --subject biology --jobs 4`.
2. Run `python3 tools/build_corpus.py` (both subjects).
3. Verify `data/papers-index.json`: Physics ≥90% QP+MS completeness (4PH1),
   Biology ≥90% (4BI1), R papers separated, text files exist.
4. Approve decisions 1–14.

**Phase 0.1 — Freeze, baseline, failing tests**

1. Write failing Playwright tests for I1–I8 and C1/C3.
2. Run the part-parser inventory across 250 questions; save the failure list.
3. Take a dated backup.
4. (Decisions already approved above.)

**Phase 1 first commits**

1. Add `session.phase` and `attempt.status`.
2. Add `canEditAnswer`, `canRevealScheme`, `canCheckAI`, `canPauseTimer`,
   `canExtendTimer`, `canNavigateBack`.
3. Lock answers on submit/AI/scheme/time-up.
4. Auto-pause timer for AI/scheme; disable pause/+5 in strict mocks.
5. Add mark-override audit fields.
6. Re-run the full suite and add strictness tests to `tools/e2e/`.

No lesson content or report work starts until Phase 1 is green. A lesson
recommendation built on editable post-mark answers is worse than no
recommendation. The calculator gets only the emergency fix in Phase 1 (policy
plus docking); the ES-class rebuild is Phase 5.

**Phase 4 first commits (the slice)**

1. Move the shell to Today / Learn / Practise / Mocks / Progress; add the Today
   worklist and remove the marketing hero.
2. Add `#learn`, the lesson player and the step schema.
3. Build `GraphLab` and `OsmosisLab` with keyboard paths.
4. Author the motion-graphs and osmosis lessons; wire their `apply` parts to the
   verified bank.
5. Add one retrieval drill with a pass/fail check and the spaced-review stub.
6. Add self-explanation and teach-back steps with a simple rubric.
7. Write the lesson result to mastery and show it on Today and in the report
   stub.
8. Test on a 390 px viewport and with keyboard only.

---

## 11. Subject plan

| Subject | Code | Status | Priority | Corpus (QP+MS+ER) | R-paper sessions | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| Physics | 4PH1 | Live | 1 | 337 PDFs, 2005–2025, 112/125 complete | 32 (2013–2025) | 143 Q / 598 marks; both papers |
| Biology | 4BI1 | Live | 1 | 307 PDFs, 2007–2025, 101/112 complete | 30 (2014–2025) | 107 Q / 500 marks; both papers |
| Chemistry | 4CH1 | Planned | 2 | — | — | Needs equations, practicals, diagrams |
| Maths A | 4MA1 | Planned | 3 | — | — | Shared with Maths B; equation rendering |
| Maths B | 4MB1 | Planned | 3 | — | — | Calculator policy, equation rendering |
| Further Pure Maths | 4PM1 | Planned | 4 | — | — | Scientific calculator, radians, proof |
| English Language B | 4EB1 | Planned | 5 | — | — | Essay feedback, no calculator |
| Bangla | confirm | Planned | 6 | — | — | Confirm specification code first |
| ICT | 4IT1 | Planned | 6 | — | — | Practical/technical content |

"Planned" means visible on the roadmap, not a broken tab with empty content.
Corpus column reflects `data/papers-index.json` after `build_corpus.py`. Physics
and Biology are both fetched and verified; 2026 papers are excluded because
Pearson serves them only from the sign-in `/secure/` tree.

---

## 12. What this roadmap deliberately does not do

- It does not promise a grade.
- It does not use AI as the final examiner.
- It does not add cloud accounts, analytics or push infrastructure.
- It does not rebuild the verified PDFs or change the source packs.
- It does not turn the app into a game with manipulative streaks.
- It does not keep a file browser, product totals or a marketing page in the main
  navigation.
- It does not start with lessons before the evidence layer is trustworthy, and it
  does not defer all teaching to the end either.

The order is deliberate: **integrity → structure → pages → a real teaching
slice → calculator → diagnosis → planning → lesson library → scheduling polish**.
The teaching slice is early because a study app that does not teach is not a
study app.

---

## 13. Shipping status and open work (17 December 2026)

### Shipped

| Area | State | Evidence |
| --- | --- | --- |
| Corpus | Physics 337 PDFs, Biology 307 PDFs, 641/644 texts, SHA-256 manifest | `python3 tools/verify_corpus.py` |
| Paper archive | `#papers`: subject/year/variant/search, QP/MS/ER badges, R chips | `tools/e2e/lessons.js` archive checks |
| Lessons | Twelve lessons grouped by guide unit, each linked to its master-guide page; three widgets, eight gated step types, resume, replay | `tools/e2e/lessons.js` 37/37 |
| Integrity | Answer locks after mark/scheme/time-up/submit, strict-mock clock, timer sounds | `tools/e2e/integrity.js` 23/23 |
| Mark audit | Every mark change stores time, from → to and source; visible per answer and in review | `tools/e2e/integrity.js` audit checks |
| Mock rebuild | 186 bank parents with 613 parts expanded as virtual `(a)`–`(e)` questions; top/bottom Prev/Next, 3-second page-turn gate, keyboard nav, per-part answers/schemes/marks, finish → review | `tools/e2e/mock.js` 43/43, `tools/test_parts.py` 19/19 |
| Review design | `#review-summary` score/grade/stats/topic bars/Fix-first jumps above the list; colour-banded navigator with legend; examiner report collapsed in `<details>`; `i-spark` removed and `.chip svg` sized (no oversized icons) | `tools/e2e/mock.js` redesign guards, 1440px + 390px screenshots |
| Post-mock report | Finish builds a local report at once; AI marks answered unmarked parts (`/api/mock-mark`) and writes the examiner report (`/api/mock-report`); report + error notice persist on `session.report`, shown on review and summary | `tools/e2e/report.js` 50/50, `tools/test_mock_report.py` 62/62, `tools/test_report.js` 11/11 |

### Open, in roadmap order

1. **Phase 0.1** — freeze tag, backup, part-parser inventory of all 112+125
   sessions, and the failing regression baseline.
2. **Phase 1 remainder** — calculator policy + overlap fix.  Mark-override
   audit trail is **done**: `attempt.markHistory` records time, previous mark,
   new mark and source, capped at 20 entries and shown in the answer panel and
   the review list.
3. **Phase 2 remainder** — parts are live as virtual questions; still open:
   persisted part keys/IndexedDB migration, calculation scaffolds, typed
   answers, keystroke/idle/visibility telemetry, R-paper filters/stats split.
4. **Phase 5** — ES-class calculator rebuild: Casio fx-83/991ES PLUS grid,
   COMP/STAT/TABLE/EQN/VECTOR, `S⇔D`, `Ans`, memory, docked panel.
5. **Phase 6 remainder** — post-mock local report, AI batch marking, AI
   examiner report and the 17 Dec review redesign (result summary first,
   banded navigator, collapsed report) are shipped. Still open: error tags,
   evidence links into lessons, planning cards, print/PDF.
6. **Phase 7–8** — planning, mastery gates (eight evidence gates, AI questions
   excluded), lesson library expansion.
7. **Phase 9 remainder** — page-turn and submit sounds, accessibility sweep,
   Firefox pass.
8. **Phase 10–11** — lesson library expansion to every weak topic, then
   Chemistry 4CH1, Maths A 4MA1, Maths B 4MB1, Further Pure 4PM1, English
   Language B 4EB1, Bangla, ICT 4IT1 using the same pipeline.

### Known limitations

- Three Physics R-paper examiner reports are truncated at source; text
  extraction fails for them. Question papers and mark schemes are unaffected.
- 2026 series are excluded by design (sign-in gated).
- Lessons currently cover twelve topics (six per subject); the rest of the
  specification is still served by the question bank and past papers.
