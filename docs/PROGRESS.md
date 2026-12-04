# Nudge progress and handoff

## Homepage motion polish · December 4, 2026 (on `develop`)

- **Source:** `~/Documents/nudge-homepage-motion-polish/HANDOFF_FOR_CLAUDE_CODE.md`, its six core refinements:
  - the hero entrance;
  - the sticky glass nav, with dark inversion over Undertow;
  - the Compare sheen and the quote rule;
  - Context Lens discovery;
  - the Undertow heading reveal;
  - the Growth bar unfold and legend.
- **Not adopted:** the optional extras.
- **Unchanged:** copy, layout, the hero film, the Context Lens's FLIP, the Undertow canvas and `chapter.js`, and the product and studies.
- **Details:** `docs/DESIGN_SYSTEM.md` (top entry) and `design-qa.md`.

## Demo Day polish · December 3, 2026 (on `develop` after Aarushi's PRs #7–#10, awaiting review)

- **Baseline:** `develop` at c567dc1 with Aarushi's unit tests in CI (#7), Plaid Sandbox statement dates (#8 into `main`, #9 into `develop`) and the Overview tour (#10). All kept.
- **Changed:**
  - The tour, refined: a lighter dim, a closer highlight, a card in the definition-note style that never covers its section, steps that show only once the scroll settles, shorter copy, and a last step that leads into Review decision.
  - The Overview welcome note removed (the tour replaces it).
  - The Plaid connection sheet: no staged reading sequence (a progress line only for slow reads), and incompatible accounts show the reason and the relevant accounts first, with the actions in view.
  - The homepage scroll arrow, anchored to the film's bottom edge on the text column.
- **Unchanged:** M1 Compare, the Aperture Ribbon, definitions, decision history, calculations, Plaid's Link and the adapter, and the studies.
- **Details:** `docs/DESIGN_SYSTEM.md` (top entry) and `design-qa.md`.

## Homepage hero film · December 3, 2026 (uncommitted, awaiting review)

- The approved `nudge-hero-vid.mp4` replaces the window-seat film. It is web-encoded without audio, with a matching WebP poster, at a `52% 50%` crop on desktop and `56% 50%` on mobile. The earlier film's files are kept. Details and results are in `design-qa.md`.

## Connection and learning refinement · December 3, 2026 (branch `feat/aperture-refinement`, uncommitted, awaiting review)

- **Source:** `~/Documents/nudge-connection-learning-handoff/HANDOFF_FOR_CLAUDE_CODE.md`. It supersedes phase 3 below.
- **Done:**
  - Nudge's own connection sheet, and the local mock's “Plaid Link runs here” with four scenarios.
  - Anchored definitions in the product, with dotted terms kept only for consequential concepts.
  - The Overview welcome note for both journeys, replacing phase 1's chart tip (removed on December 3 in favour of the tour).
- **Not ours:** item D (dotted terms inside the homepage's embedded preview) belongs to the homepage worktree. `Landing.tsx` and `Homepage.tsx` are untouched.
- **Review fixes (same day):** date validation at the form and model levels; the reading state resolves before Accounts connected; the mock's read latency is configurable (`PLAID_MOCK_LATENCY`). See `design-qa.md`.
- **Compare (Mature M1):** built on December 3 as phase 2, awaiting review. `?compare=classic` opens the original Compare; study sessions always use it. See `design-qa.md`.
- **Details:** `docs/DESIGN_SYSTEM.md` (top entry) and `design-qa.md`.

## Aperture refinement · December 2, 2026 (branch `feat/aperture-refinement` on `feat/plaid-sandbox`, uncommitted)

- **Source:** the approved handoff in `~/Documents/nudge-handoff/` (Mature M1 for Card decision → Compare, Aperture Ribbon for the Overview Cash outlook).
- **Phases:**
  1. Overview Cash outlook. **Done, awaiting review.**
  2. Compare as the Aperture Split, with the Calculation Rail, its first-use tip and the Card decision → Compare transition. **Done, awaiting review** (`CompareSplit.tsx`; the original stays at `?compare=classic`).
  3. Term popovers, and dotted terms kept only for consequential concepts. **Superseded by the December 3 handoff above.**
- **Phase 1:** see `docs/DESIGN_SYSTEM.md` (top entry) and `design-qa.md`. The studies' files are untouched.

## Plaid Sandbox integration · November 29, 2026 (branch `feat/plaid-sandbox`, pull request into `develop`)

- **What it adds:** **Connect your accounts** (Plaid Sandbox, test accounts only) beside the Overview's Accounts heading. It shows only when the server has Sandbox keys, and never in a study.
  - The path: Plaid Link → Accounts connected (balances, and only the dates the comparison needs) → the same Overview, Card decision, Compare, Review, result and My decisions.
  - Ported from PR #2 per `docs/plaid-integration.md`; the branch was not merged.
- **Productization pass:**
  - Plain product language, with test sign-in details on demand.
  - No provenance audit before the product.
  - Short source notes in four kinds: bank, estimated, entered, calculated.
  - Sandbox identified once, in the header.
  - "Checking after payment" for simulated balances, in Alex's demo too.
  - Accounts without a recurring bill can be compared; payday can be entered when payroll can't be read.
- **Unchanged:** the homepage and its CTA; Alex's demo, its dates and figures; `src/data.ts` and the calculations; Study A and Study B (their in-repo journeys show the corrected "Checking after payment" label).
- **Data rules:** the statement and minimum come only from the card statement. Nothing is invented: a missing due date or payday is entered by the user, and a missing statement means the accounts can't be compared.
- **Isolation:** connected decisions live inside the connection (session storage only) and end with Use sample data, a new connection or Reset. "Try next month" is hidden for connected accounts.
- **Open:**
  - Sandbox keys and the `user_nudge` custom user, for a live check.
  - A Vercel project for the Preview (not deployed; no existing project touched).

## Shared development baseline · November 23, 2026 (branch `develop`)

- **What `develop` holds:**
  - the complete demo journey (homepage, demo entry, Overview, card decision, Compare with the cash buffer, explanations, Review, simulated payment, result, My decisions, November revisit);
  - Study A (`/link-test`) with its central collection code;
  - Study B (`/study-b`, the same commit as the review Preview, `review/study-b-rc`);
  - all test suites.
- **Not committed:**
  - the Study B protocol with its answer key;
  - the local handoff and presentation folders;
  - screenshot evidence (kept on disk).
- **Workstreams:**
  - homepage and visual direction (UI/UX);
  - Plaid Sandbox as an optional connection, ported from PR #2 per `docs/plaid-integration.md`.
- **Research:** Study A now runs on a separate Google Apps Script deployment owned by Aarushi. Study B stays on its review Preview.
- **Setup, routes, tests and what not to touch:** `README.md`.

## Homepage refinement · November 22, 2026 (uncommitted, not deployed, awaiting review)

- **Hero:** a split composition; the headline is about 25% smaller (78 px at 1440, 69 px at 1280); one decision panel with the ribbon behind it replaces the three floating cards and the date strip.
- **Sections:**
  - Compare is the large centred showcase;
  - Understand and Return are compact, with no repeated figures and no defensive line;
  - the close is smaller.
- **Small screens:** a simple single column with a "designed for a laptop or desktop" note. The app itself is desktop-only for this phase.
- **Tests:**
  - product: 220 (full demo journey from the homepage);
  - Compare: 88;
  - Study A: 401;
  - Study B: 1033.
- **Evidence:** `output/playwright/homepage/refine/` (before, after and pairs, hero and full page at 1440 and 1280, plus 390 and 360).

## Homepage redesign · November 22, 2026 (uncommitted, not deployed, awaiting review)

- **Built:**
  - a homepage at `/` with an editorial hero: the ribbon carrying the $485 bill, what each payment leaves before payday, and the dates;
  - three story panels (Compare, Understand, Return), a closing call to action and a footer disclosure;
  - "Try the interactive demo" starts the existing demo.
- **Hero choice:** two directions were compared (`output/playwright/homepage/direction-*`). The ribbon direction was chosen; the editorial-type-over-a-product-window direction was dropped.
- **Unchanged:**
  - **Study A:** sessions and the `?variant=` previews keep the existing Connect entry.
  - **The product app:** all 84 journey screens are unchanged except the entry. The tiny differences elsewhere are the blinking text cursor in a focused field.
- **Tests:**
  - product suite: 220 (homepage checks added);
  - Compare: 88;
  - Study A: 401 (its product-homepage checks updated);
  - Study B: 1033 (one `/` route check updated);
  - Study B journey: 132;
  - submission: 46;
  - Study A central: 52;
  - scorer: 7.

## Product journey completion · November 21, 2026 (uncommitted, not deployed, awaiting review)

- **Built:**
  - Review with the trade-off.
  - Resolve with an optional reason (recorded only after a simulated payment).
  - A resolution page: what's still open, then next steps.
  - My decisions: saved on this device; reasons can be edited and records deleted.
  - Try next month: the November check-in and the November decision, using the existing `data.ts` snapshot.
  - Browser Back/Forward and refresh restore.
- **Fixed:**
  - phone overflow (every screen after Connect);
  - Overview hierarchy (the situation leads);
  - the $200 buffer as an example until set;
  - amount and buffer validation beside the field;
  - focus after Connect and on every view;
  - one palette at every width;
  - "Statement left unpaid" everywhere;
  - the contradictory Overview payment row.
- **Unchanged:** Study A (its suite passes untouched; Study A sessions keep no product memory) and Study B (50 screens 0 px apart from per-session receipts).
- **Tests:**
  - new `output/playwright/product/verify.mjs`: 187;
  - Compare: 88 (updated for wording and session storage);
  - Study A: 402;
  - Study B: 1033;
  - Study B journey: 132;
  - submission: 46;
  - Study A central: 52;
  - scorer: 7.
- **Evidence:** `output/playwright/product/before|after|pairs|new/` at 1440, 1280, 390 and 360.

## Study B audit revision · November 21, 2026 (uncommitted, not deployed, awaiting review)

- **Changes:**
  - Keyboard focus is never hidden behind the action bar (scroll padding on the task page).
  - "Up to 6 minutes".
  - Completed progress segments use `--entry-violet-muted` (new token).
  - Narrow chosen cards show a single selection signal.
  - Accurate Stop copy.
  - Sam's situation says the match is fully vested.
- **Unchanged:** branding (kept by decision), timing (no minimum), quizzes, assignment and scoring. Study A and the product untouched (16 captures, 0 px).
- **Evidence:** pairs in `output/playwright/study-b/revision/pairs/`.
- **Tests:**
  - Study B: 1033;
  - four-sequence production journey: 132;
  - submission: 46;
  - scorer: 7;
  - Study A: 402;
  - Compare: 88;
  - Study A central: 52.

## Study B design pass · November 21, 2026 (uncommitted, not deployed, awaiting review)

- **Scope:** one end-to-end UX and visual pass on `/study-b`.
  - Welcome, tool intros, final question and end are centred stage pages with stage labels.
  - The task shows the decision under the title and the facts as figures; the shared scenario no longer explains trade-offs.
  - The Nudge cards are selectable anywhere, with rows linked across cards and a "Your choice" mark.
  - The ChatGPT steps are connected, the timer is a pill, and the action bar names the choice.
- **Unchanged:** quizzes, scoring, data and assignment. Study A and the product are untouched (product captures 0 px).
- **Evidence:** the full flow at 1440, 1280 and 390, with before/after pairs, is in `output/playwright/study-b/journey/`.
- **Tests:**
  - Study B: 1022;
  - submission: 46;
  - scorer: 7;
  - Study A: 402;
  - Compare: 88;
  - Study A central: 52.

## Study B, Milestone 5 revision · November 21, 2026 (uncommitted, not deployed, awaiting review)

- **Remote submission:**
  - Records are submitted automatically on the deployed site (`src/study-b/submit.ts` → `POST /api/study-b`), keeping the furthest-along copy per session.
  - Researchers retrieve them with `scripts/study-b-export.mjs` (token-protected `GET /api/study-b-export`), and the scorer reads that export directly.
  - The JSON download stays as the fallback: no collector, a refused record, or a submission still unfinished after 8 s.
  - Not configured or deployed; the setup steps (the same Upstash and `EXPORT_TOKEN` as Study A) are in `docs/study-b-handoff.md`.
- **Discoverability:**
  - One “<Name>’s situation” section per topic replaces the task, fact sheet and assumptions. It is identical in both conditions.
  - The Nudge comparison's note shows the product's dotted-term sample.
- **Journey fixes:**
  - "Set 1 of 2" / "Set 2 of 2" on the baselines.
  - Open ChatGPT also copies the prompt.
  - Two tabs on the same link stay in sync.
  - The end page says when answers are submitted.
- **Timing:** pilot and QA records carry whole seconds per stage (no clock times). The scorer reports minutes per pilot session. Main participants aren't timed.
- **Shared rules:** `src/study-b/record-core.js` (assignments, canonical JSON, progress, the allowlist) is used by the browser, server and tests.
- **Research decisions added:** central submission vs the brief and protocol, pilot timing vs “no timestamps”, and remote unmoderated sessions (handoff items 7–9).
- **Tests:**
  - Study B `verify.mjs`: 968;
  - Study B `central.mjs`: 46;
  - scorer self-test: 7;
  - Study A: 402;
  - Compare: 88;
  - Study A central: 52;
  - product captures: 0 px.

## Study B, Experiments 2 & 3 · November 19, 2026 (uncommitted, awaiting review)

- **Built:**
  - `/study-b` is a separate, self-guided study: welcome and eligibility, two counterbalanced baselines, Nudge or ChatGPT on topic A or B, post-tests, then a Nudge-or-ChatGPT preference.
  - Assignments are fixed per code: M01–M20 main, P01–P05 pilot, QA1–QA4 QA.
  - Records are browser-local with JSON/CSV export. Scoring runs offline, and the key never ships.
  - The earlier `/study-b` Card-decision preview is retired.
- **Shared code:** `Tip.tsx` exposes `Term`, which `T` uses with unchanged output. `main.tsx` lazy-loads the study on its route. Nothing else in the product or Study A changed.
- **UX refinement (Nov 20):**
  - one question at a time with a sticky scenario;
  - scannable welcome and tool intro;
  - task and situation side by side;
  - clarified financial labels;
  - a Nudge-only difference line;
  - ChatGPT as numbered steps;
  - an explicit download-and-send handoff.

  Experiment content, assignment, timing, data and scoring are unchanged. Pairs are in `output/playwright/study-b/refine/pairs/`.
- **Density pass (Nov 20):** condensed welcome, intro and quiz instructions; assumptions and the full ChatGPT prompt behind disclosures. Pairs are in `output/playwright/study-b/density/pairs/`.
- **Copy cleanup (Nov 20):**
  - the welcome is one description plus consent; eligibility is screened by the researcher;
  - tool intros are the task and Start;
  - the answer-on-your-own rule appears once per assessment stage;
  - repeated grading, score and fictional-data lines are gone.

  Pairs are in `output/playwright/study-b/cleanup/pairs/`.
- **Pending research decisions:** #20 denominator (UNLOCKED), the #20 construct, Topic B's new numbers, the preference wording and its stored values, welcome copy. See `docs/study-b-handoff.md`.
- **Tests:**
  - `study-b/verify.mjs`: 904 assertions;
  - scorer self-test: 7;
  - Study A: 402;
  - Compare: 88;
  - central collection: 52.

## Compare simplification · November 13, 2026 (uncommitted, awaiting review)

- **Compare:**
  - Options are named “Pay $485” and “Pay $280”.
  - Option B's amount is editable in place (the separate amount mode is removed).
  - Row labels are dotted terms.
  - Each card has one quiet note.
  - The summary follows the selection.
- **Explanations:** “Explain option A/B” opens one short dialog (cash, unpaid balance, interest) with optional terms. The nested learning dialog, its calculation box and concept dropdown are removed.
- **Unchanged:** `outcome()` and all numbers, Review, Card decision (0 px), Study A and its instrumentation.
- **Tests:**
  - `compare/verify.mjs`: 88 checks (moved from the retired `/study-b` preview to the product route).
  - `connect-flow/verify.mjs`: 402 checks, the same list as before.
  - `central.mjs`: 52 checks.
- **Evidence:** before/after pairs in `output/playwright/compare-simplify/pairs/`.
- **Polish pass:**
  - A plain amount field with a fixed $; the range shows only while editing or when invalid.
  - One metadata line and a Yes / No phone-bill question.
  - The simulation note moved to the action bar; the summary is one sentence.
  - Pairs are in `compare-simplify/polish/pairs/`. Card decision and the Review dialog are 0 px.
- **Refinement pass:**
  - The explanation dialog uses the Review dialog's layout: a title with the amount, two outcomes and “The trade-off”.
  - The phone-bill choice is Include bill / Exclude bill chips beside the question.
  - Pairs are in `compare-simplify/refine/pairs/`. Card decision and the Review dialog are 0 px.

## Central study collection · November 10, 2026 (branch `feat/central-collection`, awaiting configuration)

- **What's built:** anonymous automatic upload of study events to Upstash (Vercel Functions), a token-protected export, and the local log kept as backup.
- **Tests:** 52 local checks pass.
- **Remaining:** live verification after Upstash and `EXPORT_TOKEN` are set in Vercel.
- **Runner docs:** `docs/runner-instructions.md`.

## Study readiness audit · November 10, 2026 (awaiting review)

- **Data collection:** results are still collected only in the browser used. There is no central collection, and the recommended backend awaits approval.
- **Exports:** add the #18 funnel denominator, the decline step, the stopping point and a test-session flag.
- **Participant links:** a 20-link list (Runner A/B) and QA code 999.
- **Deployment:** prepared for Vercel (Node 22), not done.

## Pre-test readiness · November 10, 2026 (awaiting review)

- **#10:** previews rebalanced.
- **“Before we begin…”:** new copy and a gentle loop.
- **Participant links:** `/link-test?p=NN`, with per-participant sessions, restart and a participant download page.
- **Hosting:** config prepared, not deployed.
- **Remote results:** come back only as downloaded files. See `docs/connect-flow-handoff.md` §6.

## Study onboarding refinement · November 10, 2026 (awaiting review)

- **New screen:** “Before we begin” appears once, after Get started.
- **#19 previews:** a dashboard vs separate account screens.
- **#10 sketches:** mirrored, with no check badges.
- **Unchanged:** events, order and the Connect flow.

## Study journey refinement · November 9, 2026 (awaiting review)

- **Welcome:** gets a “What Nudge works with” panel.
- **#10:** sketches are balanced.
- **Skip:** is quieter on #19 and #10.
- **Fixed:** an old pre-restructure tab session could skip #19; such tabs now start a fresh session.

## Study journey restructure · November 9, 2026 (awaiting review)

- **Sequence:** study sessions now run Welcome → #19 view choice → #10 decision-support choice → #18 account connection → sample accounts → Overview.
- **#19:** now a two-card preference before #18, replacing the post-setup task.
- **#10:** new, with the same layout.
- **Unchanged:** the Connect flow, consent A/B and the primary event.
- **Details:** `docs/connect-flow-handoff.md`, `design-qa.md`.

## Final pre-test polish · November 9, 2026 (awaiting review)

- **Logos:** local institution logos in the picker, on Data Access and in the handoff dialog; the generic icon stays where no accurate mark exists.
- **Copy:** B’s panel is reduced to two points, and Details is shorter in both variants.
- **Handoff dialog:** restructured around the chosen institution.
- **Unchanged:** #18/#19 instrumentation and the CTA.
- **Details:** `design-qa.md`.

## Ready for participant testing · November 9, 2026 (awaiting review)

- **Handoff:** a user-controlled dialog replaces the loader. #18 events are unchanged, and the reveal is logged when it is shown.
- **#19:** now one exploratory task: choose a combined or separate view, then answer one cross-account question. Every study participant reaches it, including those who decline.
- **Export:** per-session summary fields and a *Summary CSV*.
- **Details:** `docs/connect-flow-handoff.md`.

## Connect consent and sample-account spacing · November 8, 2026 (awaiting review)

Data Access has a more relaxed, shared section rhythm. The consent CTA, the fixed card and the A/B copy are unchanged. Sample Accounts has roomier rows, neutral “Required for the card-payment scenario” notes and less repeated “demo” wording. The Intro is untouched.

## Connect flow intro spacing and study copy · November 8, 2026 (awaiting review)

- **Intro:** the card is now sized by its content (about 610 px instead of a fixed 700). The redundant “Connecting is optional” note and divider are removed, and step 3 reads “You’d approve access on your bank’s own site.” Consent keeps its fixed height and identical A/B CTA.
- **Study sessions:**
  - **Wording:** the Connect entry through Data Access uses product wording, with *Explore without connecting* and no demo, sample or prototype labels.
  - **Disclosure:** exploring without connecting immediately discloses fictional sample data, and the header label returns.
  - **Unchanged outside study mode.**
- **Experiment:** events, variants, the reveal, export and the financial flows are unchanged.

## Connect flow consent cleanup · November 8, 2026 (awaiting review)

- **Study sessions:** no prototype labels before the reveal; the header demo label is hidden and the consent note is gone. Labels return from the reveal on.
- **Data Access:** reads “Review access for {Institution}”, with a 26 px title and the name in violet.
- **Details:** expanding it scrolls inside the fixed-height card, never behind the footer.
- **Docs:** the spec is consolidated into one current version, and the handoff separates Implemented, Pending for teammate and Research decision required.

Experiment logic and the Dashboard are unchanged.

## Connect flow final desktop polish · November 8, 2026 (awaiting review)

- **Picker:** no longer shows status text, a partnership disclaimer or prototype wording.
- **Prototype messaging:** the intro drops its prototype line; research consent covers it, and the consent-step note and the reveal remain.
- **Visual:** the intro is slightly wider, with a lavender/apricot illustration stage. Consent gets lavender summary icons, and variant B’s panel a warm apricot wash.

Behavior, events, variants and the handoff boundary are unchanged. `docs/connect-flow-handoff.md` is rewritten as the teammate guide.

## Connect flow desktop refinement · November 8, 2026 (awaiting review)

*Connect your accounts* now opens a centered introduction: why connecting helps, three steps, optional, with demo data offered. It is identical in A and B.

The institution step is a compact single-select picker: search, five popular institutions, no filters, sidebar or account types. Consent uses progressive disclosure: a summary, *why* and planned permissions, with details on request. Variant B adds a short “How access would work” panel.

Every step is one centered card with actions in its footer; the CTA sits in the same place in A and B. Events, export, the reveal boundary and demo setup are preserved. The only new event is `intro_continued`.

Desktop only (1440 / 1280). Results are in `design-qa.md`; details in `docs/connect-flow-handoff.md`.

## Connect flow skeleton · November 8, 2026 (awaiting review)

The Connect entry now offers **Connect your accounts** (new flow) and **Explore with demo data** (the unchanged demo path). The flow runs: institutions (search, filter, multi-select, optional account types) → consent A/B → `MockAuthorizationHandoff`, which reveals immediately that nothing was linked and no credentials were collected → fictional sample accounts → review → the existing Overview.

Study support adds `?experiment=linking[&variant=A|B]`, a pseudonymous per-tab session, a local event log (primary `continue_to_authorization_clicked`, one per session) and a researcher JSON/CSV export at `?researcher=1`. Nothing is transmitted. Experiment #19 has a hook only.

Overview, Card decision, Compare, Review, completion and all financial logic are unchanged (0 px diffs). Results are in `design-qa.md`; the handoff, decisions and teammate TODOs are in `docs/connect-flow-handoff.md`. Not committed, pushed or deployed.

## Desktop quality pass · November 6, 2026

Connect now gives greater prominence to the sources and primary action. The demo explanation is available from the header throughout the internal flow. Continue completes the existing discovery state immediately using local data. Production build passed and the Playwright suite passed 325 assertions with zero runtime errors. Evidence and desktop screenshot pairs are in /Users/lionheart/Desktop/Nudge/output/playwright/quality-2026-11-06/QA.md.

## Brand refinement · November 6, 2026

Added the folded header mark and favicon, small gradient accents, a workflow-specific loading status and a scrollable cash outlook backed by the existing outcome model. Card Decision and Compare expose their reasoning through contextual disclosures. The final production build passed. The browser suite passed 341 checks with zero runtime errors at the two desktop review sizes. Screenshot gallery: /Users/lionheart/Desktop/Nudge/output/playwright/brand-2026-11-06/REVIEW.html.

## Final visual refinement — November 5, 2026 (ready for review)

This pass follows the latest narrowly scoped visual brief. The shared desktop foundation is now oyster white (`--entry-ivory: #FAFAF8`; the existing token name is retained). Supporting neutral surfaces and rules are cleaned to `#F2F2EF` and `#DCDCD7`. Violet, ink, financial semantic colors, typography and the supplied Hero B bytes are preserved. Card Decision retains only the preceding localized lavender wash; no full-page gradient is added.

Loading now shows one meaningful status, “Preparing your financial overview,” one indeterminate progress element and the unchanged scripted-analysis disclosure. It has the same oyster base, Instrument Sans and Nudge header. The original 2.6-second transition is unchanged; no percentage or simulated completion estimate is presented. Reduced-motion users receive a static progress segment.

Overview, Card Decision and desktop Compare reuse the existing Header vocabulary: wordmark, existing destinations, current-page indication and the same actionable demo-data status. Compare identifies its current step and uses the existing Overview / Card decision / Reset handlers. Its previous compact back row remains available at narrow widths. No reducer, route or decision rule changes. Overview header geometry is unchanged; Card Decision header padding is aligned with it. Compare gains the shared header and a small spacing correction to keep its summary and disclosure clear of the footer.

Default Compare learning summaries explain the cash-versus-unpaid-balance trade-off without repeating displayed amounts. Custom exploration still explains the incremental difference from the suggestion. All branch conditions, calculations, validation, selection-versus-inspection behavior, on-demand reasoning and safety disclosures are preserved. Only brief summary copy in `learningSummary` changes; `outcome`, scenario data, `explain`, interest disclaimer and the reducer are byte-identical.

Verification: final TypeScript / Vite build passed; the updated existing Playwright CLI suite passed 335 checks with zero page/console errors. Two existing focus assertions now wait for their requestAnimationFrame focus restoration; application focus behavior was not changed. Twenty rendered text-contrast checks passed, minimum 5.03:1. Actual before/after captures cover Connect, Loading, Card Decision, Compare and Overview at 1440×900 and 1280×800, plus existing custom, learning, review and completion states. Final capture run reported zero browser errors. Connect/Connected headline, Hero, source/action geometry and all measured Overview section/row/header rectangles are identical before and after at both sizes. Default Compare learning ends at y=680.09, above the 1280×800 footer at y=719. Completion remains 676px tall with Done visible.

Evidence: `/Users/lionheart/Desktop/Nudge/output/playwright/final-refinement-2026-11-05/HANDOFF.md` and `REVIEW.html`. No added assets, dependencies, mobile-specific redesign, commit, deployment or baseline promotion. Desktop Chromium was inspected; this is not a new cross-browser or full mobile validation. Stop here for visual review. Earlier entries below describe prior phases and palettes.

## Desktop visual consistency — November 5, 2026 (ready for review)

The current Overview is approved as the structural benchmark. This batch changes visual styles only; Overview layout, sections, hierarchy and row alignment remain exactly as approved. Its 1440×900 and 1280×800 captures match the pre-batch screenshots at zero pixels. Connect and the supplied Hero B implementation remain unchanged.

Card Decision now uses one low-opacity lavender radial wash in a 960px × 260px maximum top region, replacing the broad purple/blue/cyan atmosphere. The rest of the page remains warm ivory. Its content, controls and timeline are untouched. Screenshot changes are confined to the former top atmosphere; below y=360 the before/after images match exactly at both widths.

Desktop Compare, Review, Completion and the returned result now use Overview's Instrument Sans, deep ink, muted text, refined violet and warm rules. Two derived surface tokens (`--entry-panel`, `--entry-selection`) supply warm near-white panels and a faint selected-option tint. The selected option keeps its radio and a single violet border. Contextual learning remains in its existing section with a quiet neutral surface; no new card, paragraph or interaction. The fixed action bar uses solid ivory. Review/result dividers and secondary buttons share the same palette; green and warning colors keep their financial meanings.

Implementation is limited to `tokens.css`, `discovery.css` and desktop rules in `web.css`. All application TS/TSX files, copy, data, calculations, reducer, learning, routing, controls and Hero bytes are hash-identical to before. The existing regression's former no-entry-font-in-Compare assertion is intentionally updated to the newly requested shared typography.

Final build passed. Updated existing Playwright CLI suite: 303 checks, zero page/console errors. Thirteen rendered text-contrast checks pass, minimum 4.996:1. Compare rows remain aligned; default learning ends at y≈672 above the 1280×800 footer at y=719. Completion remains 676px tall with Done visible and no internal scrolling. Both desktop sizes were visually inspected across Decision, Compare, Review/Completion, with before/after evidence.

Evidence: `/Users/lionheart/Desktop/Nudge/output/playwright/surface-2026-11-05/HANDOFF.md`. No mobile-specific redesign, new libraries, generated assets, product changes, commit, deployment or baseline promotion. Stop after this batch for review. Earlier entries below describe the preceding visual scopes.

## Financial Overview hierarchy refinement — November 4, 2026 (ready for review)

The latest refinement brief supersedes the earlier embedded-insight layout below. Overview now has three distinct sections in DOM/reading order: Accounts, Needs attention (Decision to review when the phone bill is excluded), and Upcoming activity. Section gaps are 32px; ordinary rows are compact and separated with fine rules. The attention row is flat, aligned and independent of the dated activity list. Its action is Review decision.

Account amounts, upcoming expenses and the minimum payment share one right edge. Account types remain explicit: current checking balance versus statement obligation. Restrained 20px Phosphor icons identify categories without decorative containers. One new layout token, `--overview-actions-width`, fixes the action/status column; existing palette and type tokens are unchanged.

`PhoneBill` has an optional activity presentation, reusing its existing editing state, answer handler and focus refs. Overview shows Phone bill / Predicted · Needs confirmation / $60 separately, with its source visible. Confirmation collapses to Confirmed + Change; exclusion shows Excluded and a dash instead of an upcoming amount. Other pages retain the original inline presentation. Completed Overview remains read-only and explicitly simulated.

Discovery retains its headline, action, timeline and sources. Its supporting sentence no longer repeats the action or the payday date already in the timeline. Compare retains the two-column subgrid and all three financial values. Only supporting context, option labels and the short learning-summary heading receive smaller desktop type; body explanation remains 14px. Review, Completion and mobile rules are not redesigned.

Verification: final production build passed; existing Playwright CLI regression passed 291 assertions with zero runtime errors. A final 27-check desktop pass covers default, confirmed, excluded and completed Overview at 1440×900 and 1280×800, including no page overflow, visible CTA/disclosure, focus restoration and rendered text contrast (minimum 5.01:1). Financial model, reducer, glossary, learning logic, Workspace markup, Review and Connect/Hero source hashes are unchanged.

Evidence and screenshots: `/Users/lionheart/Desktop/Nudge/output/playwright/overview-refinement-2026-11-04/HANDOFF.md`. No added financial data, library, generated image, real financial action, commit, deploy or baseline promotion. Desktop only; stop here for visual review.

## Financial Overview — November 4, 2026 (ready for design review)

The latest Financial Overview brief explicitly authorizes a new page before the existing Discovery detail. Current flow: Connect → Overview → Discovery → Compare → Review → simulated completion. The historical `dashboard` reducer stage and `Dashboard.tsx` remain the existing Discovery/result screen; the new `overview` stage renders `Overview.tsx`. Compact shared navigation provides Overview / Card decision (Demo result after simulation). Compare's back label now correctly says Back to decision.

Overview uses the existing warm ivory, ink, violet and Instrument Sans vocabulary in a scoped stylesheet. A two-row account table distinguishes checking balance from the credit-card statement obligation. An ordered list shows the four known dates, with the conditional insight embedded under the planned card payment. There is no new transaction history, account, asset, payroll amount, graph, assistant panel or Hero. Shared `PhoneBill` controls confirm or exclude the predicted expense. Definitions remain intentional, on-demand dialogs.

All amounts and dates come from the existing `model.ts`; Overview calls its existing calculator and `paymentFor`. Navigation preserves bill state, selection, custom draft, completed payment and local reminder. Drafts do not mutate account data. After simulation, account values are explicitly demo results and the original completion remains accessible. Reset returns to Connect. Native buttons expose the current navigation location; view changes focus the main heading.

Verified at 1440×900 and 1280×800: the default Overview, its action and safety disclosure fit without page scrolling. Build passed; the updated existing Playwright CLI regression passed 270 assertions with zero page/console errors. Connect and Connected screenshots are pixel-identical to before at both sizes. Existing Discovery content is pixel-identical below the newly added navigation. Financial calculations, learning, shared controls, Connect/Hero, global tokens, Review and Completion source are unchanged. Compare changes only its back-button wording.

This is desktop implementation and browser review, not mobile redesign or cross-browser certification. The new Overview is not validated on phone layouts. No library, image generation, real connection/payment, commit, deployment or baseline promotion. Stop here for design review.

Evidence: `/Users/lionheart/Desktop/Nudge/output/playwright/overview-2026-11-04/HANDOFF.md`. Earlier entries below describe previous phases and do not override this explicitly requested addition.

## Connect final polish candidates — November 3, 2026 (awaiting review)

Desktop-only local refinement: Hero B renders at 88% of its previous size, centered within the unchanged layout slot. Asset bytes, type, headline/CTA/account placement, copy and interactions are unchanged. The account surface is a 50/50 mix of the existing neutral and ivory tokens. No global token values changed.

A is the provisional default: solid warm ivory. B uses one restrained local lavender glow behind the Hero, activated only by `data-connect-background="lavender"` on `.app` in the browser review harness. There is no added product control or route. Both have identical content and geometry. The previous Connect multi-color atmosphere is disabled; Dashboard and Compare retain their existing styles.

Actual 1440×900 captures, recommendation and verification: `/Users/lionheart/Desktop/Nudge/output/playwright/connect-polish-2026-11-03/REVIEW.md`. Stop here for review; these candidates do not authorize further redesign.

## Connect + Dashboard desktop refinement — October 30, 2026 (ready for review)

Implemented the supplied Hero B in the live Nudge-rev checkout. The old arch had not been replaced before this task; it is now removed. Browser-served PNG SHA-256 matches the attachment exactly. Connect has a quieter neutral source surface; Dashboard retains a softer lavender/blue/cyan atmosphere, stronger finding/action hierarchy and more compact account facts. Both pages share warm ivory, refined violet, deep ink and Instrument Sans. No new content or financial behavior.

Actual checks: production build passed; the existing functionality suite passed 222 assertions with no console/page errors; 16 targeted pair checks passed at 1440×900 and 1280×800, including visible actions, complete default content, prediction labels, source fit and no unnecessary page scrolling. Before/after captures exist for both pages at both sizes. Compare/Review/Completion/Return source and financial/learning modules are unchanged. Remaining screenshot differences in the unmodified Compare brief-explanation region are documented as animation-timing differences, not strict zero-pixel equivalence.

No mobile-specific redesign, new library, generated artwork, real financial action, commit, push, deploy or baseline promotion. Stop for review of these two pages. Evidence: `/Users/lionheart/Desktop/Nudge/output/playwright/hero-dashboard-2026-10-30/HANDOFF.md`.

## Connect visual pilot — October 30, 2026 (ready for visual review)

Implemented only Connect in the active `/Users/lionheart/Desktop/Nudge-rev` app. The Concept 1 composition now uses a warm ivory canvas, a light editorial headline, a separated arch and an apricot source plane. Existing text, source rows, term entries, simulated connecting / Continue / Reset actions and all later financial behavior remain.

Verification: production build passed; existing regression plus focused Connect checks passed 218 assertions; a separate visual/state pass passed 18 checks. Actual Instrument Sans glyph rendering was verified through Chrome's font inspection. Connect has no horizontal overflow at 1440, 1280, 1024, 390, 360 and 320 CSS pixels. Both 200%-equivalent reflow cases (720×450 and 640×450) retain content and working definitions; native Chrome menu zoom remains unverified because native UI control timed out. Checked text contrast is at least 5.28:1. Other engines and physical devices were not tested.

Actual desktop before/after captures and full evidence: `/Users/lionheart/Desktop/Nudge/output/playwright/connect-2026-10-30/HANDOFF.md`. Stop at Connect for user review. No shared-token promotion, Compare restyle, baseline replacement, commit, push or deployment.

## Desktop web MVP — Batch 3 (October 29, 2026; ready for review)

Refined the complete existing journey in `/Users/lionheart/Desktop/Nudge-rev`, served at `http://127.0.0.1:4174`. Connect, Discover, Dashboard, Compare, Review, Completion and Return now use shared desktop typography, controls and surface rules. Connect's primary action is in the first viewport; Dashboard separates the future finding from current facts and collapses secondary evidence; Completion is 676px tall instead of 803px and no longer scrolls internally at 1280×800. Batch 2 selection, custom payment, learning and simulation behavior is preserved.

Final `npm run build` passed. Desktop Playwright CLI regression passed **174 assertions**, with zero page/console errors in the fresh-load run. Both 1280×800 and 1440×900 were checked; mobile-specific QA was intentionally excluded by the Batch 3 brief. Eleven major states have fresh before/after screenshots at both desktop sizes.

Evidence and review: `/Users/lionheart/Desktop/Nudge/output/playwright/batch3-2026-10-29/HANDOFF.md`. Only five app UI files changed, plus this project's design/QA/progress records and regression entry point. `src/model.ts`, `src/flow.ts`, learning/definition components and dependency declarations are byte-identical to the pre-batch backup. No new library, image asset, product screen, feature, commit, push, deployment or screenshot baseline promotion. Stop here for review.

## Desktop web MVP — Batch 2 (October 25, 2026; ready for review)

Implemented the user-approved Interactive Learning & User Control brief in the running `/Users/lionheart/Desktop/Nudge-rev` app at `http://127.0.0.1:4174`. The older `/Users/lionheart/Desktop/Nudge` application source is untouched; that folder holds this batch's evidence.

Completed: explicit/collapsible phone-bill confirmation; brief and optional deep learning; inline custom B payment with validation and restore; difference-based learning; selected amount in Review; intentional definition dialogs with nested Escape and focus restoration. Preserved the existing Compare layout, financial formulas, simulated review/result/reminder flow, and brand tokens. Removed ambiguous bill toggles, deep-learning tabs/repeated paragraphs and floating definition popovers.

Actual checks: `npm run build` passed. Playwright CLI regression passed **176** checks at 1440×900, 1280×800, 1024×768, 390×844, 360×780, 374×812 and 320×740. A separate Chrome touch-emulation journey passed **14** checks using tap actions, including definition/learning focus restoration, custom payment, completion and reversible local reminder. Both final runs reported no runtime errors. Details, screenshots and limits are in `design-qa.md`.

Handoff, fresh before/after captures, source backup and patch: `/Users/lionheart/Desktop/Nudge/output/playwright/batch2-2026-10-25/`. This checkout has no Git metadata. No new dependencies, generated images, baseline replacement, commit, push or deployment. Stop at Batch 2 for review; a full redesign and learning personalization remain outside this batch.

## Desktop web MVP — Batch 1 (October 24, 2026)

The live app at `http://127.0.0.1:4174` is this `Nudge-rev` checkout, not the older phone prototype at `../Nudge`. Active calculations and flow are `src/model.ts` and `src/flow.ts`; views use `src/styles/web.css` and shared tokens. Older phone-only progress below is historical for this checkout. This checkout has no Git metadata; no commit or deployment was performed.

Batch 1 separates inspected option, selected payment, original snapshot and completed result. Compare now has two aligned option columns, top-level radio selection, a compact contextual explanation and intentional bounded detail dialogs. Automatic hover explanations and duplicate FAQs/info icons are removed. Completed checking and definitions show $260 after the $280 simulation; original $540 source data is disclosed as history. Dead confirmation controls no longer appear in the completed dashboard. Native dialog focus/Escape handling, footer clearance and mobile reminder/source wrapping were checked.

Validation: `npm run build` passed; Playwright CLI regression passed 97 checks at 1440×900, 1280×800, 1024×768, 390×844, 360×780, 374×812 and 320×740. The primary 1280×800 screenshot includes both choices, both aligned consequences, the short learning summary and the action bar. See `design-qa.md` and `output/playwright/verify.js`.

Evidence and source backup: `/Users/lionheart/Desktop/Nudge/output/playwright/batch1-2026-10-24/`. No screenshot baseline was replaced. This is the historical Batch 1 checkpoint. See the Batch 2 entry above for the current state; personalization and dashboard redesign remain deferred.


Last updated October 22, 2026. Start a new session by reading `AGENTS.md`, `docs/Nudge_App_MVP_Plan.md` (check the version line), `docs/DESIGN_SYSTEM.md` and this file, in that order.

## Where things stand

Everything through `00fb14c` is committed and pushed to https://github.com/lionheartchu/Nudge (private). **The v0.2 revision is in the working tree, awaiting review.** It implements the v0.2 spec (Oct 20 scenario) and replaces the v0 / MVP-round screens. MVP round 3 (the Month 2 work on the retired Oct 15 / 18 / 20 scenario) was never approved; it is archived, uncommitted to `main`, on the local branch `archive/round3-month2`.

| Commit | Change |
| --- | --- |
| `7bac898` | Initial prototype, built with Codex |
| `9fbd4c9` | Phase 1: token and component consolidation, zero visual change |
| `d38ab1b` | Phase 2: contrast, education note zones, copy glossary |
| `88fd814` | Phase 3a: `docs/DESIGN_SYSTEM.md` replaced with the provided v1 |
| `72cf18f` | Phase 3b: design system doc reconciled with the code |
| `da1323c` | This handoff file |
| `f3d03a0` | AGENTS.md updated for the MVP scope (approved) |
| `cf190c4` | MVP round 1: Confirm & save and the rule fixes; new baseline |
| `00fb14c` | MVP round 2 with approval fixes (week strip, fill-only Cash kept, rule copy); new baseline |

## v0.2 revision (uncommitted, awaiting review)

- **Spec:** `docs/Nudge_App_MVP_Plan.md` v0.2. One shared calculation source (`src/data.ts`) with independent October and November snapshots. One demo state (`src/state.ts`) saved to `localStorage`.
- **Visual system (kept, not redesigned):**
  - Kept: the wordmark, purple actions, the header gradient, white surfaces, the Chase mark, the week strip.
  - Changed: supporting text is now neutral gray `#5f6270`; glass tokens apply only to the action bar, bottom navigation, option sheet and Demo tag.
  - Removed: drag handles, and the nested status bar and home indicator on a real phone. The desktop phone frame stays.
  - Type hierarchy documented in `docs/DESIGN_SYSTEM.md` §3.
- **Screens:** Home (Notice S0 + S1, Return S5), Compare (S2), Review (S3), Record (S4), Recheck (S6). Removed: the old Notice, Decide and Confirm screens, `SegmentedControl`, `CashSummary`, `SaveChoice`, `ToggleSwitch`, `ScenarioSwitch`, `EducationNote`, `FinancialAmount`, `StatusBadge`.
- **New shared components:** `SourceTag`, `TextButton`, `Disclosure`, `DefinedTerm`, `AmountField`. `ComparisonCard` takes string rows.
- **Verification:** `verify.js` rewritten for v0.2 (146 checks). `capture.mjs` captures 390 × 844, 360 × 780 and the desktop frame into `output/playwright/v0.2/`.

## What each phase changed

### Phase 1: consolidate with zero visual change

- Tokenized the remaining raw values:
  - header and sheen gradient stops;
  - shadow colors and the phone-edge inset;
  - `--radius-tile`;
  - a tracking scale (`--tracking-snug`, `--tracking-tight`, `--tracking-tighter`; `--tracking-heading` is an alias of `tight`);
  - `--line-none`, `--line-relaxed`, `--status-row-height`;
  - `--icon-action` and `--icon-xlarge`;
  - icon-circle sizes;
  - `--border-divider`, `--focus-outline`, `--focus-offset`.
- Extracted `PhoneFrame`, `IconCircle`, `Eyebrow` and `ListRow` (which replaced `AccountRow`).
- `AmountSlider` value text now calls `paymentSummary()`.
- Removed a duplicate CSS rule and an unused class.
- Verified pixel-identical: 16/16 captures before and after, threshold 0. The 128 `verify.js` assertions passed.

### Phase 2: approved visual fixes

- **Text-safe color tokens:**
  - `--color-text-secondary` `#66629f` (merges the old `--color-text-muted`);
  - `--color-deadline-text` `#bd3f00`;
  - `--color-deadline-text-on-surface` `#ce4500`;
  - `--color-positive-text` `#13795b`.
- Accent colors stay on dots, icons, toggles and fills. Disabled nav icons keep their old color through `--color-icon-muted` `#8985b7`.
- **Lowest measured text contrast is 4.60:1** (Decide header subtitle on the gradient).
- **Education note by zone** in `paymentEducation()`:
  - minimum payment;
  - up to the cash-goal line ("Keeps your $200 cash goal");
  - above it ("Below your $200 cash goal");
  - full statement balance ("Pays the full statement balance").
- The copy glossary is applied everywhere:
  - "$485 · Due Oct 18"
  - "Your payment"
  - "Still owed"
  - "Review after payday"
- The grace-period sentence lives once, as `gracePeriodNote` in `data.ts`.
- `verify.js`: 156 assertions. 2 updated, 28 added for zone copy and boundaries ($35, $36, $340, $341, $484, $485), header subtitle, caption, Plan note and dialog reminder text.
- Evidence: before/after pairs in `output/playwright/phase2/pairs/`.

### Phase 3: design system doc

- `docs/DESIGN_SYSTEM.md` is the provided v1, reconciled with the code:
  - fixed the secondary text value;
  - marked the four extracted components as Current;
  - added `StatusBar`;
  - named every prop and the token behind every value;
  - added the missing color tokens and the reserved list;
  - added "Your payment" and curly apostrophes to the glossary.
- A mechanical check confirms every token the doc names exists in `tokens.css`, and every token in `tokens.css` is named in the doc. The `--space-*` scale is covered as a range.

### MVP round 1 (approved)

- **Four open rule conflicts resolved:**
  - a `.money` utility and `MoneyText` for tabular numerals;
  - a `PrototypeTag` component;
  - a 44px `::before` hit area on the cash-goal pencil;
  - minimum note copy changed to "minimum payment".
- **Month 2 draft** added to `data.ts` as `scenarios.month2`; not wired to screens yet.
- **Confirm & save** (`src/screens/Confirm.tsx`) replaces Plan and `HandoffDialog`:
  - **Before scheduling:** You chose, Cash kept / Still owed, SaveChoice ("Only this time" is the default), Review after payday, and "Schedule payment".
  - **After scheduling:** a simulated scheduled state, the saved choice, and Done, which returns to Notice.
  - "Make it my rule" stores `ruleFor()` (a label and the reason it was set) in App state.
- **Evidence:** `output/playwright/mvp-confirm/pairs/`. `verify.js` has 194 assertions.

### MVP round 2 (approved with three fixes)

- **Notice:**
  - the "Due Oct 18" badge is removed; the timeline carries the date;
  - the Chase mark is inline with "Chase card" (`IconCircle` small);
  - $485 and "Statement balance" align with the content edge;
  - two spacing groups, with no divider above Checking.
- **`ActionBar`:** a sticky bottom bar with surface background, top hairline and safe-area padding, on Decide and Confirm & save.
- **Confirm & save:**
  - **Before scheduling:** no tile, and no reminder row.
  - **After scheduling:** "Pay on Oct 18", one merged note, and the reminder row.
  - One `PrototypeTag` per screen, with one sentence.
- **Cash kept:** mint only while the goal is kept; otherwise the neutral fill plus "Below your $200 cash goal".
- **Saved rules are goal-based:** "Pay the minimum payment", "Pay the full statement balance", or "Keep $X in checking until payday" plus "Changes your $200 goal".
- **Month 2:** November 15. `defaultPayment()` takes the saved rule, otherwise the goal ($360).
- **Full-payment note:** "You’ll keep $55, below your $200 cash goal."
- **Approval fixes:**
  - `WeekStrip` replaces Timeline: Oct 15–21, with Today, Due and Payday markers only.
  - Cash kept switches fill only; Confirm's note says "Below your $200 cash goal." in text.
  - "Make it my rule" reads "Keep $X until payday, every month." plus a goal-change Tag.
- Scenario dates are now stored as day numbers, and the display strings are derived.

### MVP round 3 (uncommitted, awaiting review)

- **Scenarios:** every data function takes the active scenario; components read it from `ScenarioContext` (`src/scenario.ts`). Month 2's last-month figures come from Month 1, so $485, $340 and $145 are not stored twice.
- **Hidden `ScenarioSwitch`:** revealed on the first Tab. `?scenario=month2` opens Month 2. Switching restarts the flow.
- **Home status:** Month 1 reads "Needs a decision" (replacing "Payment to review"), Month 2 reads "Something changed". Month 2 adds "Includes $145 carried from October" and its own week strip.
- **Month 2 Decide:** "Does your plan still fit?" and a `ComparisonCard` (Statement balance $485→$520, Carried over $0→$145, Your payment $340→$360). Its note says where This time starts and that the $145 may have accrued interest.
- `ToggleSwitch` takes a `label`.
- Fixed the dev-only focus-on-load bug.

## Decisions and why

| Decision | Why |
| --- | --- |
| `index.html` theme-color is hardcoded `#f6f4ff` with a comment naming `--color-browser-theme` | Meta tags cannot read CSS variables. A Vite plugin would have needed `@types/node`; the user preferred no new dependency. |
| `IconCircle` size `xsmall` (44px) exists, but the calendar reaches it through a 374px media rule | The size changes by viewport, which a fixed `size` prop cannot express. |
| New components reuse existing `IconCircle` sizes only | Keeps the icon-circle scale closed. |
| Device-chrome and component-internal sizes stay literal in `app.css` | Only values shared across components, or needed by upcoming components, are tokens. |
| Secondary text `#66629f` | The first proposal, `#726eae`, measured 3.85 to 4.20 on the header gradient and the neutral note. |
| Decide caption "Your payment" (was "Pay now") | Glossary: avoid "Pay now". |
| Full-payment title "Pays the full statement balance" | Glossary: "full statement balance" in sentences. |
| Timeline keeps "Oct 18 · Bill due" | The glossary bans "Bill due" in badges only; the doc names the timeline label. |
| Curly apostrophes in UI copy | Matches existing copy; now in the glossary. |
| Handoff dialog is not restyled | It is replaced by a full-screen ConfirmPayment screen in the MVP. |
| ui-ux-pro-max plugin is for checks only | Accessibility, contrast, touch targets, layout critique. Never styles, palettes or fonts. Project rules and the design system doc win. |
| "Only this time" is the default save choice | Choices become rules only by consent. |
| Saved rules are goal-based (`ruleFor()`) | Never a fixed dollar payment; between minimum and full, the rule keeps the cash this payment leaves. |
| Month 2 default payment comes from `defaultPayment()` | From the saved rule if one exists, otherwise checking minus the current goal. |
| Screenshots use software rendering | With GPU rasterization, two captures of the same code differed by 54,026 px of gradient dithering. |
| v0.2: S0 folded into Home’s evidence | The spec allows merging pages; the phone-bill confirmation sits next to the figure it changes. |
| v0.2: supporting text `#5f6270` (neutral) | Requested neutral supporting copy; at least 5.05:1 on every surface. Replaces `#66629f`. |
| v0.2: the comparison is stored only after the user acts | Untouched defaults follow the inputs (goal, phone bill); real choices survive Back. |
| v0.2: no preselected reason; "Just this decision" by default | Don’t infer an unexpressed reason or consent. A lasting preference needs its own confirmation. |
| v0.2: ghost-tap guard (click count 2+, 600ms after navigation) | A double tap on Simulate payment must not also press Save on the next screen. Single taps are never blocked. |
| v0.2: rows from earlier rounds marked superseded | `SaveChoice`, goal-based rules, Confirm & save and the Month 2 ComparisonCard flow belonged to the retired scenario. |

## Visual baseline and screenshots

- **Baseline:** `output/playwright/baseline/` still holds the MVP round 2 captures (retired scenario). The v0.2 captures awaiting approval are in `output/playwright/v0.2/`: 11 states at 390 × 844 and 360 × 780 (top and scrolled bottom) plus desktop Home and Compare.
- **Capture and compare:**
  ```sh
  npm i --no-save playwright pngjs pixelmatch@5   # once; needs Google Chrome installed
  npm run dev                                      # serves http://127.0.0.1:4173/
  node output/playwright/capture.mjs /tmp/nudge-after
  node output/playwright/diff.mjs output/playwright/baseline /tmp/nudge-after /tmp/nudge-diff
  ```
- `capture.mjs` launches Chrome with `--disable-gpu --disable-gpu-rasterization --force-color-profile=srgb --disable-lcd-text` and reduced motion. Keep those flags, or identical code will not produce identical pixels.
- **Refactors** must diff to 0 px. **Intentional visual changes** are reviewed as before/after pairs for every screen at both widths; the pair images in `output/playwright/phase2/pairs/` show the format. After approval, replace `baseline/` with the new captures.
- **Behavior:** `output/playwright/verify.js` (146 checks for v0.2). Run it with the `playwright-cli` commands in `README.md`; it expects the dev server on `127.0.0.1:4173` and clears the demo’s `localStorage` when it finishes.

## Open items

1. **Review the v0.2 revision** (`output/playwright/v0.2/`). On approval, replace `output/playwright/baseline/` with the v0.2 captures, commit, and push if asked.
2. **Not built, or simplified:**
   - S0 is merged into Home's evidence. There is no separate "Use demo accounts" screen, and payday is shown as already confirmed (no control to change it).
   - "My preference going forward" is saved and shown, but it does not yet change next month's starting comparison.
   - The "Not yet" answer about last month's leftover is acknowledged, but it doesn't change November's numbers.
   - Not built (P1 in the spec): a failed simulation and its recovery, and a user-started second entry point.
   - November is the last snapshot. After it, only "Back to October" and "Reset demo" remain.
3. On desktop the option sheet is centered over the browser window, not inside the phone frame.
4. Glass blur does not show in software-rendered screenshots (see `design-qa.md`).
5. Persistence is this browser's `localStorage` only. A private window or blocked storage loses it on refresh, and nothing syncs across devices.
6. The old evidence screenshots in `output/playwright/` (v0 and the MVP rounds) are history and no longer match the app.
7. Untested: Safari, Firefox, physical devices, screen readers, zoom and large text.

## Next step

1. Review the v0.2 flow and screenshots; approve or list fixes.
2. After approval: promote the v0.2 captures to `output/playwright/baseline/`, commit, push if asked.
3. Then the meeting walk-through questions in spec §10. Candidate follow-ups from the spec's P1 list: a failed simulation and its recovery, the no-adjustment-needed recheck branch, and a user-started entry point.
