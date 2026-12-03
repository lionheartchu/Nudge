# Claude Code task — Nudge Study B testing prototype

## Objective
Implement a **working, research-ready, desktop-first Study B testing route** for experiments **#12 (Nudge vs ChatGPT stated preference)** and **#20 (recognition of financial trade-offs)**. The two experiments share ONE participant session. This is a test prototype, not a production financial product or a slide demo.

**Source of truth:** Read the attached `Nudge_Experiments_2_3_Protocol_for_Claude.md` (derived from Olivia's Nov 19 v2.1 DOCX) in full before coding, especially Sections 3–7 and 9. Do not rewrite participant-facing quiz questions or invent new financial scenarios. Follow the protocol where unambiguous. Flag the three research conflicts below; do not silently resolve them.

## FIRST: inspect the existing app
1. Read `docs/DESIGN_SYSTEM.md`, relevant component/style files, and the existing `src/study-b/` entry, `src/views/Workspace.tsx`, `src/views/Learn.tsx`, `src/styles/web.css`, and other components that currently render the credit-card scenario.
2. Identify existing Nudge design tokens, typography, components, dialog/term-definition behavior, and the existing Study A routes + data-collection behavior. **Reuse these** instead of introducing a parallel visual system.
3. Work incrementally on the current development branch. **No commit, deployment, or production release** without my review. Do not alter Study A behavior or live product onboarding; if shared components need changes, keep their existing defaults unchanged and add explicit Study B variants.

## Intended participant experience — exact high-level flow
`/study-b` → **Welcome, informed study notice & eligibility** → **Baseline Topic A + Topic B (8 single-answer MCQs; no tools)** → **automatically assigned Sequence A1/A2/B1/B2** → **Tool 1 task, up to 6 minutes** → **4-question same-topic post-test (different fictional person/numbers)** → **Tool 2 task, other topic, same time allowance** → **4-question other-topic post-test** → **one neutral Nudge vs ChatGPT preference choice** → **Thank you + reliable research export**.

Four balanced sequences, 5 main participants each:
- **A1:** Nudge / A → A-post → ChatGPT / B → B-post
- **A2:** Nudge / B → B-post → ChatGPT / A → A-post
- **B1:** ChatGPT / A → A-post → Nudge / B → B-post
- **B2:** ChatGPT / B → B-post → Nudge / A → A-post

Every participant takes both topic baselines first; counterbalance the baseline A/B order. Persist each assigned sequence across refresh. Provide separate **pilot/main** run types (5 pilot participants plus a planned 20 main participants); never mix these in the primary analysis. Progress should be legible without showing outcomes or implying that one tool is preferred.

## Screens & interactions
**Study shell:** Keep the familiar Nudge typography, colors, layout rhythm, buttons and terms. A slim study heading, unobtrusive progress indicator, calm white/neutral content, purple emphasis only for interactive controls. Do not turn every section into a rounded card. Avoid tiny type and long defensive paragraphs. Desktop QA at **1440×900 and 1280×800**, with a basic smaller-screen check. Native buttons, labels, keyboard/Tab access, visible focus, sufficient contrast, responsive spacing.

**Welcome:** Explain this uses fictional data, collects anonymous research answers, and never connects real accounts. Minimal eligibility/consent, Begin button, ability to stop. No Study A onboarding.

**Quizzes:** 16 questions, four forms (A-pre, A-post, B-pre, B-post), exact stems/options from protocol. Four single-answer MCQs per form; render one question at a time or in a clean single form with readable spacing, clear 1-of-4 / topic progress and explicit submission. No free-text quiz fields, answers, scores, correctness feedback, hints or tool access during testing. Questions must be saved as stable answer IDs in order. Use different-person post-tests as specified.

**Nudge Topic A:** Reuse existing Alex credit-card decision UI and interaction style. Fixed comparison inputs for this test: $540 checking, $485 card statement, $60 essential phone bill, Pay $485 vs Pay $280; cash before payday −$5 vs $200, unpaid statement $0 vs $205. No account connection, fake sign-in, simulated payment, or Study A preference choices. Show financial outcomes neutrally; let participants inspect both sides, click underlined terms to learn in context, and select the option they'd recommend (no answer graded). Preserve existing meaningful term explanations. Offer **Finish topic**. The current full-product amount editor may remain elsewhere, but do NOT let Study B's assessment data silently vary because users change the fixed task amounts.

**Nudge Topic B:** Build the **new** Sam 401(k) scenario, **only on the study route**, matching the existing Compare and contextual-term visual patterns. $4,000 monthly gross pay; employer matches $1 for $1 up to 3%; compare contribute $0 vs contribute $120. $0 → $0 employer match, $0 new retirement deposits, $120 more gross pay available relative to the other option. $120 → $120 match, $240 total new retirement deposits, $120 less gross pay available before taxes. Show an understandable *immediate pay flexibility vs employer-funded retirement savings* trade-off. Include concise clickable explanations for 401(k), employer match, gross pay, vesting/cash flexibility as relevant. No guarantee of returns, no fake real investment transfer, no universally correct choice.

**ChatGPT condition:** For the assigned topic, display the **same fictional scenario facts** as on Nudge and the exact standardized starter prompt in the protocol. Provide **Copy prompt** and **Open ChatGPT** (new tab) controls, then a neutral recommendation choice and **Finish topic** back in Nudge. Keep tool time and task framing comparable. Participants may ask follow-ups. Do not attempt to scrape or log ChatGPT chat history, claim to observe external chat activity, or collect their account information. Treat the Finish click as self-reported task completion. At the post-test, instruct the participant to close/stop using ChatGPT; standard browser tabs cannot be technically blocked reliably. Do not falsely claim enforcement.

**Post-tests:** Four MCQs about a *different fictional person* using the same financial concept; avoid returning to Nudge/ChatGPT within the app, don't display answer feedback, and don't leak keys through public assets.

**Preference:** Show **Nudge** and **ChatGPT** as two equally styled, initially unselected choices (option order counterbalanced if easy). Exact question concept is in protocol. Store one forced-choice answer. Do NOT use “ChatGPT or another GenAI” as a composite response because participants only tested ChatGPT; flag this copy discrepancy in handoff notes.

**Debrief/export:** Thank participants, explain fictional scenarios, and offer a verifiable export/researcher handoff. All study data are anonymous. No real financial information or credentials collected.

## Minimal data & scoring integrity
Collect exactly the participant-level research fields in protocol Section 7: anonymous participant ID, pilot/main, eligibility, completion, A1/A2/B1/B2 assignment, four quiz answer arrays, tool1/tool2 completion flags, final choice, and if randomized, baseline and preference-display order. Persist partial responses after each stage and retain a stable participant ID + sequence across refresh. Keep pilot and main distinct; avoid overwriting records. Export a usable CSV/JSON, with one row/object per participant, and document how the researcher safely retrieves records. Inspect whether a **verified central collector actually exists**; if not, use reliable browser-local export and clearly label its limitations. Do NOT invent centralized capture. Avoid clickstream, tooltip telemetry, detailed timings, names, actual finance data or ChatGPT transcripts.

**Crucial:** The researcher-only answer key in protocol Section 6 must NOT be shipped to participant-visible JavaScript, public JSON, network responses, or a public repo asset. Prefer scoring server-side where truly protected, or offline from exported answer IDs using a private research script. Test scoring against the documented 16-answer keys. If the current architecture cannot provide protected scoring, prioritize accurate answer export and offline scoring rather than leaking the key.

Analysis/export helper should calculate and clearly label both #20 rates (Nudge-first n≈10 and all-Nudge-exposed n≈20), rather than silently selecting a primary analysis. For #12 compute Nudge choices / valid preference responses; report missing and attrition separately. Do not label results “holds” until the research owner freezes the denominator and reviews genuine participant outcomes.

## RESEARCH DECISIONS TO FLAG before main launch (do not block a local UI preview)
1. **#20 primary denominator:** Card 2.2 currently specifies all 20 Nudge exposures (≥8/20); new protocol recommends Nudge-first only (≥4/10) to limit ChatGPT carryover. Implement ability to calculate BOTH and explicitly mark PRIMARY ANALYSIS UNLOCKED until Olivia/team updates the card and signs off, BEFORE any main participant data are viewed.
2. **#20 construct:** MCQ tests identifying/recognizing a correct trade-off, not independently explaining one. Document this limitation and ask team to align the hypothesis wording/reporting; do not add free-text questions to a protocol explicitly designed for MCQs only.
3. **Topic B changed:** Earlier presentation used $100/$200 with 50% match; Nov 19 protocol uses $0/$120, 100% up to 3%, $4,000 pay. Use the NEW numbers, and note any presentation/study guides that need updating. Final preference comparison should say “ChatGPT,” not “ChatGPT or other GenAI.”

## Acceptance criteria & deliverables
- `/study-b` fully traversable in **all four** sequences; 5-person pilot and 20-person main allocation supported without silent reassignment on refresh.
- Correct exact 16 MCQs, financial scenario math, navigation, and unbiased option presentation.
- Strictly no answer key exposure, early feedback, actual bank credentials, money movement, or real ChatGPT chat capture.
- Refresh preserves active session and submitted answers; partial session export works; new participant ID only on explicit researcher start, not ordinary reload.
- Nudge Topic A, Nudge Topic B and quiz layouts follow `docs/DESIGN_SYSTEM.md`; reuse underlined term definitions; nothing looks like a different app.
- Existing Study A and production routes remain unchanged; rerun their regression tests.
- Verify at 1440×900, 1280×800; save screenshots of welcome, baseline quiz, Topic A and B tasks, ChatGPT launcher, post-test, preference and completion. Add automated checks for 4 sequences, math, privacy, no-answer-leak and export. Do not fabricate pass counts.
- Return a concise summary: modified files, research decisions pending, how to run locally, where exports go, tests run/results, and screenshots.

**Do not commit or deploy.** Stop after producing a locally reviewable Study B route and verification results.
