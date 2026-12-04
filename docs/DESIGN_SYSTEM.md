# Nudge design system

> **Authority (2026-11-08).** The current product is the **desktop web implementation** (`src/views/`, `src/connect/`, `src/styles/web.css`, `connect.css`, `link.css`, `tokens.css`), described by the dated desktop entries below, newest first. Older phone-oriented sections are **historical** context only: the v1.1 system from “Product principles” on, the phone frame, `ui.tsx`, `data.ts`, `app.css`, the 390 px layouts and mobile QA. Where they conflict with the code or a newer entry, the code and the newer entry win.

## Homepage motion polish · December 4, 2026 (approved handoff, on `develop`)

- **Source:** `~/Documents/nudge-homepage-motion-polish/HANDOFF_FOR_CLAUDE_CODE.md`, its six core refinements. The prototype's markup isn't copied. Copy, layout, type, palette, the hero film, the Context Lens's FLIP, the Undertow canvas and `chapter.js` are unchanged. The optional enhancements aren't adopted.
- **Token:** `--ease-out-expo` (`cubic-bezier(0.16, 1, 0.3, 1)`) in `tokens.css`.
- **Hero** (`homepage-entry.css`):
  - Desktop: each headline line rises inside its own mask (760ms, at 40 / 125 / 210ms).
  - Phones: the first two lines run together, so all three fade in place.
  - The invitation rises at 260ms, and the film settles from a 2.5% left clip.
  - The hero's line rules are now `h1 > span`, so the mask inside each line isn't styled as a line.
- **Chapter headings:** six `[data-reveal]` headings rise into focus as they enter, sharp at rest (`filter: none`):
  - the overview heading and quote;
  - the Undertow heading and lede;
  - the Growth heading and paragraph.

  One `IntersectionObserver` in `Homepage.tsx` adds `is-in`: at 18% visible for headings, 45% for the Growth chart and the Context Lens. The overview quote's violet rule draws down over its own (now transparent) border.
- **Nav** (`Landing.tsx`, `landing.css`):
  - Sticky. Clear over the hero.
  - Ivory glass after 40px of scroll: `rgb(250 250 248 / 86%)`, 14px blur.
  - Dark glass while over `#optical-field`: `rgb(23 32 36 / 74%)`, with a `#f3f1f6` wordmark and link.
  - The hairline is a shadow, so the nav keeps its height.
- **Compare:** `placeComposedSheet()` also sets `--sheen-x` and `--sheen-o`. A soft diagonal highlight (`.v4-aperture::after`) crosses the sheet while it reclines and is off at both ends. Only where the sheet unfolds: at least 761 × 560, with motion.
- **Context Lens:**
  - `$200` beckons once as the chapter enters.
  - On hover, `$200` takes a mint tint, drawn with a matching shadow so its box and the FLIP are unchanged, and the sentence around it steps back to 56%.
  - The +/− symbol turns 180° when the calculation opens.
- **Growth:**
  - The bars unfold from the right (October, then November 140ms later); the figures and the $200 guide follow.
  - The legend items are buttons: a mouse hover shows one part of both bars, a click or tap pins it (`aria-pressed`), with a 44px target.
- **Scroll cue** (December 4): two stacked chevrons (inline SVG, 1.6 stroke, muted ink, violet on hover) replace the arrow.
  - It sits on the text column's left edge, the chevrons hanging 12px below the hero's baseline, with a 44 × 44 target. `.v4-opening` has `z-index: 1` so the next chapter doesn't cover it.
  - The chevrons pulse in turn (`v4-cue`, 1.8s, the second 0.22s later: 25% → 90% → 25% while drifting 3px down).
  - Past 40px of scroll it fades out (240ms), leaves the tab order and pauses; it returns near the top.
  - Anchor links on the homepage (the cue, How it works) glide (`scroll-behavior: smooth` while `.v4-home` is shown, with motion).
  - Hidden at 760px and below; under reduced motion the chevrons rest at 65%.
- **Reduced motion:** every heading, bar and figure is in its final state at once. There is no entrance, sheen, beckon or drawn rule, and the nav changes without easing. Under reduced motion the homepage diffs to 0px against the previous build, except the glass nav once scrolled.

## Overview tour and Demo Day polish · December 3, 2026 (on `develop` after PR #10, awaiting review)

- **Source:** Aarushi's onboarding tour (PR #10: `src/components/Tour.tsx`, `src/styles/tour.css`, the `data-tour` targets in `Overview.tsx`). Its six steps, their order, first-visit start (`nudge_overview_tour_done`; off in study sessions and under automation unless `?tour=1`), Skip, Escape and “Take the tour” are kept. This pass only refines it.
- **Tour card:** in the family of the definition notes: `--entry-panel`, a 1px `--entry-rule` border, `--radius-small`, a light two-layer shadow, a small pointer carrying the hairline, a 15px/600 title and 13.5px body. `CARD` is 352px, so the last step's three buttons stay on one line.
- **Dim and highlight:** the page is dimmed at 10% (`--tour-dim`, ink); the section is cleared with 10px around it (`PAD`), a `--radius-small` corner and a fine white ring.
- **Moving between steps:**
  - The page scrolls so the section and its card are centred together, or puts the section near the top when they don't fit.
  - While it scrolls, the page is evenly dimmed and the card is hidden and `inert`. The step shows once the section has held still for two frames, so the highlight is never drawn at an old position.
  - Once shown, the highlight and card follow the section on every frame it moves (scrolling, resizing, the bill being excluded), without easing. Under reduced motion there's no smooth scroll and no fade.
- **Placement:** below the section, else above it, else at the bottom of the window (only when the section alone fills it). At 1440 × 900 and 1280 × 800 every step sits below or above, never over its section.
- **Copy:** short and action-first (“Start here”, “Check the numbers”, “Click a dotted term”, “Confirm the predicted bill”, “Hover the timeline”, “Compare your payment”). The upcoming step reads “What’s due before payday” when there's no predicted bill to confirm. After a simulated payment, the first and last steps speak about the result.
- **Last step:** “Done” (left) just ends the tour. The primary action leads on: “Review decision”, or “View demo result” / “View result” after a simulation.
- **Welcome note removed:** the tour now is the Overview's first-use guidance, so the welcome note (Account connection and contextual learning, below) is gone, with its `nudge_overview_welcome_dismissed` key. The shared `.onboard-tip` stays for M1's tip.
- **Connection sheet:**
  - Plaid Link shows its own progress, so the staged optical preparation is removed. A read that takes more than 300 ms (`QUIET_MS`) shows the heading “Reading your accounts…”, the bank and one 2px progress line (`.sheet-progress`; still under reduced motion). A quicker read goes straight to Accounts connected. Fetching, normalisation, validation and errors are unchanged.
  - Accounts that can't be compared: the heading, then the reason (the peach callout), then only the accounts the comparison uses (checking and the credit card), then “{n} other accounts aren’t used for this comparison.”, then the actions, all in view at 1440 × 640 without scrolling.
  - Plaid Sandbox's sample statement dates (Aarushi, PR #9): set aside in Sandbox; the sheet asks for the due date (`dueNote`).
- **Homepage scroll arrow:** superseded on December 4 by the scroll cue (Homepage motion polish, above).

## Compare · Aperture Split (Mature M1) · December 3, 2026 (phase 2 of the approved handoff, awaiting review)

- **Source:** `~/Documents/nudge-handoff/m1-compare-final.html`. M1 is the interaction and layout reference; the type scale, spacing, controls and tokens are the original Compare's.
- **Where it is used:**
  - `src/views/CompareSplit.tsx` and `src/styles/compare-split.css` are the product's Compare.
  - The original `Workspace.tsx` is unchanged. It stays in study sessions, and in the product with `?compare=classic` (the address persists as views change) until M1 is approved.
- **Ledger:** one hairline ledger with Option A | a 228px statement split (`--bridge-width`) | Option B.
  - The three columns share rows through subgrid: head, payment, controls, figures and note. Figures line up across the options, and the belt sits level with Option B's slider.
  - The selected option lifts to `--entry-panel`, with a 2.5px `--nudge-signature` top edge and “Selected”. Nothing is preselected.
- **Option B:** three ways to set the amount, all bound to the minimum and the statement (`checkAmount`):
  - the inset amount field;
  - a slider with 44px hit height and a 2px track;
  - preset links, “Keep buffer ($X)” and “Minimum ($Y)”. When no payment keeps the buffer, there's one preset, “Most cash ($min)”.

  Adjusting Option B selects it. The error has its own reserved line, so nothing below shifts.
- **Statement split:** the percentage paid, the 8px belt (`--belt-paid` / `--belt-unpaid`, without easing while typing or dragging), Paid now / Left unpaid, and “+$X more in checking than Option A”.
- **Figures and the calculation rail:**
  - A figure (a button) shows its arithmetic in the rail without changing the selection, for example “$540 checking − $280 payment − $60 phone bill = $200”. The bill drops out of the arithmetic when it's excluded or there isn't one.
  - The label is still a dotted term that explains the concept.
  - Cash tones: shortfall (deadline), at or above the buffer (positive), and below the buffer but above $0 (ink).
- **Removed from the product Compare:** “Explain option” dialogs and the summary strip (the rail and the notes carry them).
- **Kept from the original Compare:**
  - the heading, context line, bill and buffer controls;
  - the action bar copy and the Review → simulation flow;
  - “Same as last time”.
- **First use:** one tip (`nudge_m1_tip_dismissed`). It goes on the first adjustment, figure click or “Got it”.
- **Motion:** Card decision ↔ Compare is a 280ms FLIP, a quarter of the distance, both ways. The Dashboard heading eases back from Option A. There is none under reduced motion.
- **Narrow windows (≤960px):** A, B, then the split, stacked.
- **Polish pass (December 3, approved in principle):**
  - Option B's amount uses Option A's type (44px semibold ink, “$” included) in a hairline frame that hugs the figure. There's no fill; the frame turns violet on focus and the deadline tone on error.
  - The slider fills in violet up to the thumb (`--fill`).
  - The belt is 10px. Its legend reads label over value.
  - “+$X more in checking than Option A” sits directly under the legend, in ink: keeping more cash is a trade-off, not a goal met.
  - The rail sets figures in ink, their names smaller and muted, operators in the soft tone, and the result at 18px.
  - Green appears only where projected cash keeps the buffer.

## Account connection and contextual learning · December 3, 2026 (approved handoff, awaiting review)

- **Source:** `~/Documents/nudge-connection-learning-handoff/` (`connection-onboarding-final.html`, `contextual-learning-final.html`, `HANDOFF_FOR_CLAUDE_CODE.md`). Existing tokens only. Data contracts, `model.ts`, `flow.ts`, the adapter's rules, the studies and Plaid's own Link frame are unchanged.
- **Connection sheet** (`src/plaid/PlaidConnect.tsx`, `src/styles/plaid.css`):
  - `min(540px, 100% − 32px)`, `--entry-panel`, a 1px `--entry-rule` border, `--radius-workspace`, a 2.5px `--nudge-signature` top edge; the backdrop is `--color-scrim` with a 6px blur.
  - The heading comes first; there are no pill labels. The bank is a muted line under the heading, and three quiet step dots sit on the right (connect · Plaid · accounts).
  - Intro: one sentence naming Plaid Sandbox and test sign-ins (the local mock says Plaid isn't contacted), and the “Test sign-in details” disclosure (+/−). Actions: Cancel and “Continue to Plaid →”.
  - Reading: superseded on December 3 (Demo Day polish, top entry): no staged preparation, only a quiet progress line when the read takes more than 300 ms.
  - Accounts connected: the account ledger, then, only when dates are missing, the dates block on `--entry-plane`.
    - It holds a mini-timeline (Today, Card due, Next payday), always in date order. A date not yet entered, or refused, waits on the right as “Add date”. Only the same day gets a note (“Same day · ordered automatically”); there is no “Ordered chronologically” label. `PlaidReading.today` feeds the timeline.
    - Below it are the 44px date fields with their hints. Typed and picked dates get the same check (`checkDay`). Its inline error shows when a field is left holding a date, or on Continue.
    - The rules: past dates are named as passed; a due date of today is before the payment date; payday comes after the payment date, and pay due today counts as already in the balance. Payday may fall before, after or on the due date.
    - A statement due date that has passed, or is today, makes the accounts “can't be compared”, with the reason given.
  - Accounts that can't be compared, and connection errors, use the same sheet with the peach callout (`--entry-peach`, a 3px `--color-deadline-text` left edge).
  - At 420px and below: a 23px heading, and the primary action full width with the quiet one beneath it.
- **Local mock** (`PLAID_MOCK=1`, dev server only): “Plaid Link runs here” offers four quiet cards (6px radius, hairline, no shadow): Due before payday, Payday before due, Old statement, Connection error, plus ← Back. The first two pre-fill their dates through a mock-only `mockDates` field that Plaid never sends. The other fixtures stay for the tests.
- **Definitions in the product** (`src/components/Tip.tsx`, `LearnCtx.anchored`, set by App outside study sessions):
  - A non-blocking note anchored 8px under its term (above it near the bottom of the window, 12–16px inside the edges): `min(328px, 100vw − 24px)`, `--entry-panel`, a hairline border, `--radius-small` and a light shadow, with no scrim.
  - Content: the title and ×, the body with a few figures emphasised, and an optional calculation under a hairline whose result takes its outcome's colour. Tones come from `emphasis()` in `learn.ts`: violet for statement and payment figures, positive for cash kept, deadline for due dates, shortfalls and consequences, ink for neutral emphasis. The definition texts are unchanged.
  - It closes on an outside click, Escape (only the note, even inside Compare or Review), resizing, clicking the term again, or scrolling the term away. A scroll that leaves the term in place, such as scroll anchoring, doesn't close it. Focus moves to the note and returns to the term.
  - Study sessions and Study B keep the definition dialog.
- **Dotted terms:** only consequential concepts stay dotted: statement, minimum, buffer, projected, unpaid, overdraft, interest, APR, grace period, and predicted bills. `Quiet` shows ordinary labels as plain text in the product: checking, due date, payday, after payment, in full, shortfall, and the header's data label. They stay dotted in study sessions.
- **Interaction tiers:** (1) anchored notes for single definitions; (2) in-place inspection for live comparisons (the Aperture Ribbon); (3) blocking dialogs only for the connection, Review/Simulate and destructive actions.
- **Overview welcome note** (removed on December 3 in favour of the tour; see the top entry) (replaced phase 1's chart tip): one line at the top of the Overview, `.onboard-tip.is-welcome`. For connected accounts: “{Bank} connected. …” with a positive dot. For sample data: “Exploring Alex’s sample data. …” with a violet dot. It goes on the first dotted-term click, the first chart hover, or “Got it”, and is remembered per journey (`nudge_overview_welcome_dismissed`). It isn't shown in study sessions.

## Overview Cash outlook · Aperture Ribbon · December 2, 2026 (phase 1 of the approved handoff, awaiting review)

- **Source:** `~/Documents/nudge-handoff/overview-cash-outlook-final.html`, as described in its `HANDOFF_FOR_CLAUDE_CODE.md`.
- **Component:** `src/views/CashOutlook.tsx` replaces only the Cash outlook's balance bars. The heading, banner, Accounts, Upcoming activity (with `PhoneBill`) and the Plaid entry are unchanged.
- **Chart:**
  - The y-axis is strictly linear from min($0, the lowest balance).
  - Days are spaced by the calendar: `dayOffsets()` in `model.ts`, from Alex's month snapshots or the Plaid dates.
  - Balances come from `cashPath()` in `model.ts`.
  - Two step paths: the lower one pays the statement in full; the violet one pays the buffer-keeping amount, or the draft from Compare, or the simulated payment.
  - The band between them is cash kept and left unpaid. Below $0 is tinted, the buffer is a dashed mint line, and $0 is the ink line.
  - When the violet payment equals the statement, there's one path and no band.
- **Readouts:** the top bar names the inspected day (“On Oct 22 · Phone bill”). The right column is always labelled “Before payday · {payday}”.
- **Inspection:**
  - Hovering a chart date or an Upcoming activity row inspects the same day, using `hoveredDay` in `Overview.tsx`.
  - The keyboard steps through dates with the arrow keys, Home, End and Escape on the chart group. Focusing inside a row also inspects it.
- **Including or excluding the bill:**
  - The paths move (380 ms) and the affected nodes ripple.
  - The figures count to their new values (360 ms).
  - The column shows the change inline (“+$60 payment”, “+$60 available cash”) for 2.6 s.
  - All of it is skipped under reduced motion.
- **First-use tip:** replaced on December 3 by the Overview welcome note, itself replaced by the tour (top entry).
- **Tokens added** (`tokens.css`): `--entry-soft` (#6f6b79, darker than the handoff's #8d8a96 so small text keeps 4.5:1 on ivory), `--entry-rule-strong`, and `--ribbon-zero|full|tick|axis|date|off|off-soft`. The shared `.onboard-tip` lives in `product.css`.

## Connect flow · November 8, 2026 (desktop refinement)

The Connect flow (`src/connect/`, `src/styles/link.css`) reuses the Connect shell by carrying `connect--warm`: oyster ivory, ink, violet, Instrument Sans and the 1280 px header. It adds no new palette, fonts or icon sets.

- **One centered card per step (`FlowCard`).** The card is 680 px wide (the intro is 760 px) on the panel fill, with a 1 px `--entry-rule` border and 12 px radius.
  - Back and step progress sit on top: phase label plus numbered steps, current step in violet.
  - Actions sit in the card footer. Every step except the intro has a fixed height, so the footer never moves (the consent CTA matches in A and B); longer content scrolls inside the card body, with bottom padding. The intro card is sized by its content.
  - Data Access uses a 26 px title, with only the institution name in violet semibold, and a 12/20/16/16/12 px section rhythm (title → description → summary, summary rows, permissions, Details). B’s panel uses 12 px vertical padding so B fits the fixed card.
- **Type.** 28 px medium titles, 16 px muted ledes, 13 px uppercase captions (“Popular”).
- **Picker rows.** 56 px rows with a 44 px institution logo circle (white, 1 px `--entry-rule` border; the local brand mark at 26 px, or the 20 px Phosphor category icon when no accurate mark exists) and a native radio. The selected row uses `--entry-selection` with a 2 px violet inset. The search field is a 56 px outlined input.
- **Consent.** A 2 × 2 summary between fine rules, with each icon on a 44 px lavender circle (the `--icon-circle-xsmall` size), and a violet eye icon for the planned-permissions line. Details sit in a native disclosure. Variant B's panel uses an `--entry-peach` (apricot) wash. The title has the institution’s logo circle beside it; the handoff dialog repeats it at 50 px (`--icon-circle-medium`) next to the Nudge mark.
- **Intro illustration.** Decorative CSS/SVG: three account tiles, dashed violet connectors and a Nudge tile with a short `--nudge-signature` bar, on a soft lavender-to-apricot stage. Still under reduced motion. This stage is the only gradient the flow adds.
- **Truthful labels.** Lavender “Sample data” tags and a green “N demo accounts added” status.

The entry keeps its secondary outlined button (1 px violet border on the panel fill, as in Compare). New tokens: `--entry-plane`, `--entry-peach` (the Connect source plane's apricot). Desktop is the target; narrow windows get only a one-column fallback. See `docs/connect-flow-handoff.md`.

## Desktop quality pass · November 6, 2026

Connect uses the original Hero B at 364 × 184px on desktop. The 18px fold is secondary to the wordmark. Header and CTA share a 44px minimum target. The header’s sample-data button explains preset findings and simulated actions on request. Review and the result each show one explicit simulation disclosure. Connect preserves the four interactive source rows. Local discovery completes before paint so Continue goes directly to Overview. The signature gradient stays on selected and insight accents.

## Brand accents and Overview depth · November 6, 2026

Oyster white remains the desktop foundation. The wordmark uses a 22px folded ribbon drawn from Hero B’s violet and apricot. The same artwork serves as the favicon. Use the signature gradient on the indeterminate loading segment and short rules for an insight or selected option. Keep financial values in semantic ink, positive and shortfall colors.

Overview continues below Upcoming activity with Cash outlook. A common dollar scale compares starting, after-payment and projected balances with the cash goal. The scenario caption identifies full payment, a selected draft or a completed simulation. Source and arithmetic open on request. Loading names the demo records being reviewed. Card Decision links to its estimate and Compare explains the inspected option through “Why this matters.”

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

Overview uses the existing warm ivory, ink, violet and Instrument Sans vocabulary in a scoped stylesheet. A two-row account table distinguishes checking balance from the credit-card statement obligation. An ordered list shows the four known dates, with the conditional insight embedded under the planned card payment. There is no new transaction history, account, asset, payroll amount, graph, assistant panel or Hero. Shared `PhoneBill` controls confirm or exclude the predicted expense. Definitions remain intentional and on demand (in the product they are anchored notes since December 3, 2026; see the top entry).

All amounts and dates come from the existing `model.ts`; Overview calls its existing calculator and `paymentFor`. Navigation preserves bill state, selection, custom draft, completed payment and local reminder. Drafts do not mutate account data. After simulation, account values are explicitly demo results and the original completion remains accessible. Reset returns to Connect. Native buttons expose the current navigation location; view changes focus the main heading.

Verified at 1440×900 and 1280×800: the default Overview, its action and safety disclosure fit without page scrolling. Build passed; the updated existing Playwright CLI regression passed 270 assertions with zero page/console errors. Connect and Connected screenshots are pixel-identical to before at both sizes. Existing Discovery content is pixel-identical below the newly added navigation. Financial calculations, learning, shared controls, Connect/Hero, global tokens, Review and Completion source are unchanged. Compare changes only its back-button wording.

This is desktop implementation and browser review, not mobile redesign or cross-browser certification. The new Overview is not validated on phone layouts. No library, image generation, real connection/payment, commit, deployment or baseline promotion. Stop here for design review.

Evidence: `/Users/lionheart/Desktop/Nudge/output/playwright/overview-2026-11-04/HANDOFF.md`. Earlier entries below describe previous phases and do not override this explicitly requested addition.

## Connect final polish candidates — November 3, 2026 (awaiting review)

Desktop-only local refinement: Hero B renders at 88% of its previous size, centered within the unchanged layout slot. Asset bytes, type, headline/CTA/account placement, copy and interactions are unchanged. The account surface is a 50/50 mix of the existing neutral and ivory tokens. No global token values changed.

A is the provisional default: solid warm ivory. B uses one restrained local lavender glow behind the Hero, activated only by `data-connect-background="lavender"` on `.app` in the browser review harness. There is no added product control or route. Both have identical content and geometry. The previous Connect multi-color atmosphere is disabled; Dashboard and Compare retain their existing styles.

Actual 1440×900 captures, recommendation and verification: `/Users/lionheart/Desktop/Nudge/output/playwright/connect-polish-2026-11-03/REVIEW.md`. Stop here for review; these candidates do not authorize further redesign.

## Connect + Dashboard desktop refinement — October 30, 2026 (current review)

The latest user brief supersedes the earlier Connect arch pilot below. Connect now renders the supplied Hero B PNG directly, with its original alpha channel and unmodified bytes; the old two-path SVG is removed. A desktop image frame balances its transparent margins with the headline. The source region uses a solid warm neutral surface and fine dividers, with violet connection-status checks. No image regeneration, recoloring or additional illustrations.

At desktop widths only, Connect and the pre-payment Dashboard share the `--entry-*` palette in `tokens.css`, Instrument Sans, existing wordmark, ivory base and refined violet actions. `discovery.css` supplies one lavender/blue/cyan atmosphere fading through a mask into ivory; Connect uses lower opacity. Dashboard leads with a 44–48px, weight-450 financial finding, then its action and timeline. Account facts are compact paired columns; the predicted phone bill and its confirmation controls retain their exact content and distinct position.

Scope is deliberately conditional: entry styles stop when the Compare workspace is open, and the completed-payment Dashboard retains its prior treatment. Compare, Review, Completion, Return, analysis, financial state and learning behavior are not redesigned. Existing narrow-screen rules are unchanged. Review sizes are 1440×900 and 1280×800. This is a two-screen review, not permission for a site-wide rollout.

Evidence: `/Users/lionheart/Desktop/Nudge/output/playwright/hero-dashboard-2026-10-30/HANDOFF.md`. The previous Connect arch description below is historical.

## Connect visual pilot — October 30, 2026 (awaiting visual review)

The user's Concept 1 brief authorizes a Connect-only exception to Batch 3 styling. This is an implemented pilot, not a promoted shared design system. Warm ivory / ink / violet / apricot values and Instrument Sans are scoped in `src/styles/connect.css` to the welcome, connecting and connected states and their definition dialog. Existing spacing and type tokens are reused; `src/styles/tokens.css` remains unchanged. The analysis screen and all later screens retain Batch 3 styling.

The headline uses weight 450 and deliberate line grouping. A decorative SVG arch is split into two non-radial parts with a gap and a vertical offset; it represents room to act, not amounts or proportions. The source list occupies one quiet warm plane with fine dividers. All four sources, exact disclosure, terms and connection timing are retained. No image generation or reference-image embedding.

Self-hosted font: official Instrument Sans variable upright, pinned to `7fa22308a3d0c94ee2b3cd537a1196b65db34a3e`, with OFL and source note in `public/fonts/`. The wordmark retains its existing font. Review actual 1440×900 and 1280×900 screenshots before extending any of these choices to Compare or the shared system. Evidence: `/Users/lionheart/Desktop/Nudge/output/playwright/connect-2026-10-30/HANDOFF.md`.

## Desktop web MVP — Batch 3 (October 29, 2026)

Current authority for the desktop demonstration: the approved Full-Journey Desktop UI/UX Refinement brief. Preserve Batch 2 behavior and brand colors; the earlier phone layouts and mobile QA requirements below are historical for this batch. Review sizes are 1280×800 and 1440×900.

Shared rules:
- Align shell and Compare to the existing `--workspace-width: 1120px`, with 32px inner insets. The retained header gradient ends at the existing 180px header height; large panels no longer sit in a 400px decorative wash.
- Add `--font-page: 32px`, `--dialog-review-width: 640px`, and `--desktop-control-height: 48px`. Reuse existing 4px spacing steps, 10px control radius, 12px comparison/dialog radius, 16px body/control text, and tabular numerals. Existing palette and font-family tokens are unchanged.
- Primary buttons use solid existing blue-violet, darker on hover, with no lift or shadow. Secondary controls use the existing outlined/quiet treatments. Focus, selected radio/input, warning and reduced-motion states remain explicit.
- Separate groups with whitespace and thin neutral rules. Sources are small plain text, not pills. Disclosure and dialog styles share the existing native controls. Color marks actions and financial states rather than decorating whole cards.

Stage-specific composition:
- Connect pairs a concise introduction/action/disclosure with an unboxed source list. The connected state uses the same grid. All four source types, term definitions, status announcements and no-bank/no-password disclosure remain.
- Discover remains the existing brief scripted analysis state, with one progress bar and three plain lines. No extra step or AI animation.
- Dashboard leads with the projected financial issue. Current checking/statement and editable phone-bill assumption remain visible. Sources & calculation progressively discloses the usual-payment inference, minimum, payroll source and equation. The existing timeline is retained without a card.
- Compare retains its two aligned columns, custom B amount, summary and optional learning dialog. Changes are shared control styling, slightly stronger consequence values and a compact 12px group gap.
- Review/Completion share a leading payment amount, compact From/To row, aligned outcome columns, concise qualified interest note and bottom actions. Completion keeps the optional local reminder; Done fits at both target desktop sizes. A zero-unpaid result invites checking cash rather than reviewing $0 unpaid.
- Return shows completed results and the optional reminder; historical source data remains behind Original demo snapshot. Reset remains in the header, removing the duplicate body action.

The calculation/state/learning modules were not changed. See `design-qa.md` for final results and screenshot links. Stop after this batch; no baseline promotion or deployment.

## Homepage · November 22, 2026 (awaiting review)

`/` (outside Study A sessions and `?variant=` previews) is a homepage: `src/views/Landing.tsx` and `src/styles/landing.css`. The demo starts from it; the existing Connect entry is unchanged for Study A and its previews, and the source list now appears only during the demo's setup step.

- **Hero (refined Nov 22).**
  - **Layout:** a split product-site composition at 1280–1440. On the left, the proposition in three lines ("Understand / your money / while you decide"), Instrument Sans 450, up to 78 px (about 25% smaller than the first pass), then the lede, the "Try the interactive demo" and "See how it works" actions, and the sample-data line.
  - **The visual:** one glass decision panel on the right — the $485 bill due Oct 23, cash left before payday for each payment (−$5 / $200, with bars), and "After the $60 phone bill on Oct 22". The ribbon (WebP) sits behind the panel as its frame.
  - **Motion:** the panel and the ribbon each arrive once.
  - **Below 960 px:** a single column, plus a short note that the interactive demo is designed for a laptop or desktop.
- **Story.**
  - **Compare** ("One decision, different outcomes") is the showcase: a centred heading with one sentence above a 1000 px Compare window, which carries the date strip.
  - **Understand** (lavender wash) and **Return** (mint wash) are compact two-column panels, each with one sentence and one product fragment. The copy doesn't repeat figures shown in the fragments.
- **Close and footer.** A centred close ("See what your next payment leaves you.") with the same primary action. The footer carries the one prototype disclosure.
- **Shadows and glass.** Shadows are purple-tinted at 12% or less; glass is used only on floating cards. Every figure comes from `model.ts` (`outcome`, `scenarios`). Under reduced motion everything is visible and nothing moves.

## Product journey completion · November 21, 2026 (awaiting review)

The product route (`/`) now runs Connect → Overview → Card decision → Compare → Review → Resolve → My decisions → November check-in → the November decision. Study A and Study B are unchanged.
- `src/styles/product.css` is loaded only by the product app.
- Numbers come from `src/data.ts` month snapshots through `model.ts` (`Scenario`, `scenarios.oct` / `.nov`).

- **One surface at every width.** The entry palette and Instrument Sans now apply to Overview, Card decision, Compare, My decisions and the check-in at every width, so phones no longer switch to the older violet and system font mid-flow.
- **Header.**
  - Navigation: Overview · Card decision (Demo result after a simulation) · My decisions, with a lavender count pill.
  - A neutral month pill (October / November) and the sample-data tag.
  - On phones, the navigation takes its own row; Reset shows only its icon and keeps its name.
- **Overview.** The situation leads: a "Needs attention" kicker and a 22 px sentence, carrying the signature rule, sit above Accounts, Upcoming activity and Cash outlook. On phones, account and activity rows become two-line rows with amounts on the right.
- **Cash buffer.**
  - **Example until set:** the $200 is shown as "a $200 buffer" with an *Example* tag until the person changes it (inline editor, validated on Save, error beside the field) or answers "Enough" in the check-in. After that it is "your $200 buffer", tagged *Set by you*.
  - **No "suggested":** the word "suggested" is never used, so no option reads as recommended.
- **Compare.**
  - Each projected value carries a caption against the buffer.
  - In November, Option B is tagged *Same as last time* (a comparison, not a default answer).
  - Amount errors sit directly under the field with `aria-describedby`; screen readers hear them after a 700 ms pause.
  - Fields have a 3:1 border (`--entry-field-border`) and the standard 3 px focus ring.
  - The blocked message keeps its exact text and adds the way out beside it ("Option B keeps cash above $0.").
- **Review → Resolve.** One dialog.
  - **Review:** the amount, from/to, the two consequences with buffer and carry-over captions, and "The trade-off" line.
  - **After "Simulate payment":** the record step — optional reason chips (the three MVP tags, none preselected), an optional sentence and "Applies to this decision only" — then the reminder and Done.
- **Result (Card decision).** "Demo payment of $X completed", then:
  - the three outcomes;
  - a warm "Still open" note when part of the statement is unpaid (apricot plane, shortfall-colour rule);
  - the reminder and the saved reason;
  - Try next month (primary) and My decisions.
- **My decisions.** Records divided by fine rules, each with the signature rule. Each shows the month eyebrow, a "Simulated payment" status, the title ("Paid $280 of the $485 statement"), three outcomes, the reason (editable inline) and the check-in follow-up. Delete asks for inline confirmation. Records persist in localStorage (`nudge-decisions-v1`), never in Study A sessions.
- **November check-in.**
  - Four optional chip questions, nothing preselected: last month's unpaid part, how the buffer felt, the phone bill, and an optional prediction revealed on a lavender plane with the arithmetic.
  - "What changed" shows October and November side by side, with changed values in semibold.
  - The October reason, then "Continue to November".
- **Navigation.** Each view is a browser-history entry (Back/Forward move between views), and sessionStorage restores the current view after a refresh. Neither applies in Study A sessions. Each view focuses its h1; Continue takes focus when the demo accounts finish connecting.

## Study B route · November 19, 2026 (awaiting review)

`/study-b` (`src/study-b/`, `src/styles/study-b.css`, loaded only on that route) uses the desktop Compare palette and Instrument Sans at every width. It adds no colors, fonts or icon sets.

- **Shell.** A slim header holds "Research study", six neutral progress segments ("Part 2 of 6 · Decision 1") and a quiet Stop. No Nudge wordmark appears outside the Nudge task and its intro.
- **Spacing and pages (Nov 21 design pass).**
  - Stage pages (welcome, tool intros, final question, end) are one centred 600 px column, 32 px below the header. Each has an eyebrow, a 32 px title (28 px for the long preference question) and 24 px between blocks.
  - Quizzes and tasks use the 1120 px workspace.
- **Welcome.** "About 30–35 minutes", the title and one lede. A three-step outline uses lavender step marks joined by a fine rule. Consent sits below a fine rule, then Begin the study with the study code opposite.
- **Tool intros.**
  - The tool's mark: Nudge's fold, or a generic chat icon for ChatGPT, in the same 44 px lavender circle (the xsmall icon-circle size).
  - "Decision n of 2", then "Explore with <tool>" and the instruction.
  - The decision preview on the neutral plane (the quiz scenario panel's style).
  - Three icon lines: up to 6 minutes, where the tool opens, and the four questions that follow.
  - "Start with <tool>".
- **Quizzes.**
  - One question at a time.
  - The form's scenario sits on a sticky neutral panel to the left on desktop (340 px), above the question when narrow.
  - "Question n of 4" appears with four small segments: current violet, answered `--entry-violet-muted`, upcoming rule grey (the header's six parts use the same three). The stem is the radio group's legend.
  - Answers are full-width native radio rows, 44 px minimum. Each letter sits in a 24 px neutral circle that turns violet, with the row, when chosen.
  - Previous, then Next or Submit, sit on a fine rule.
  - The eyebrow reads "Set 1 of 2" / "Set 2 of 2" before the tools and "After exploring" after each.
- **Section labels.** The 13 px uppercase eyebrow is used as a small heading ("Alex’s situation", "Decision 1 of 2"). Numbered plans use violet or lavender step marks.
- **Tasks.**
  - The title, with the decision under it in 18 px ink. On the right: the tool (with its mark) and the timer as a neutral pill ("5:42 left"; lavender at time up). The page keeps `--workspace-footer-clearance` as bottom scroll padding, so a focused control never sits under the fixed action bar.
  - **"<Name>’s situation"** between fine rules: one sentence on who it is and the conditions, then the facts as figures in one row (26 px tabular value, small label, caption note), with fine vertical rules between them; two by two when narrow. It holds facts and the decision only; the trade-offs are left to the tools.
  - **Nudge** (under "Compare the two options") uses the product's option cards (`.option`, `.rows`, dotted terms) and "Explain option n ›" dialogs (Review-dialog layout: two outcomes plus "The trade-off").
    - The note under the heading carries the product's dotted-term sample (`.tm.tm-sample`, as on Connect).
    - A click anywhere on a card chooses it. Hover darkens the border; the chosen card keeps the product's selected state and adds a violet "✓ Your choice". Narrow cards show only the selected border and signature rule.
    - Pointing at or focusing a row washes the same row on both cards in neutral.
    - "The difference" band leads with an arrows icon, and its amounts are semibold. The fixed action bar names the choice ("Your choice: Option 2 · Pay $280").
  - **ChatGPT** shows four numbered steps: 28 px violet step marks joined by a fine rule, filled with a check when done. The prompt sits on a panel with a violet left rule as a two-line preview, followed by Copy prompt (secondary), View full prompt (quiet), Open ChatGPT (primary) and equal recommendation cards.
- **End pages.**
  - **Submitted** (deployed site): a 44 px lavender circle with a violet check, "Your answers have been submitted." (18 px semibold) over "You can close this tab.", then the code and receipt, then a quiet "Download a copy". While submitting, the circle shows a spinning `CircleNotch` (static under reduced motion).
  - **Otherwise:** the numbered handoff. Download the record (the page confirms the saved file name), then send it to the researcher. The study code and receipt are shown.
- **Choices.** The recommendation and the final preference are two equal, left-aligned native-radio cards: 72/88 px tall, unselected at the start, violet on selection with "✓ Your choice".

## Compare simplification addendum (November 13, 2026; awaiting review)

Supersedes the Compare and learning bullets of the Batch 2 addendum below. Layout, palette, typography, `outcome()` and every number are unchanged; the Study B route reuses the same card, explanation and term components.

- Order of use: select an option → its consequences and the summary update → optionally explain it → optionally edit Option B's amount → review.
- Options are named by their amounts: “Pay $485” and “Pay $280”, under the small “Option A/B” label. No option is called suggested, best or in full.
- Option B's amount is edited in place: a fixed “$” and a quiet bordered field holding only the number, in Option A's amount type, with a subtle violet focus ring. The $35–$485 range appears only while editing or when the amount is invalid. It starts at the $200-buffer amount and follows the phone-bill assumption until the user types. Validation is unchanged; an invalid amount shows its error and “—” values. There is no separate custom-amount mode.
- Row labels are dotted terms (projected cash, unpaid balance) that open the shared definition dialog with that option's numbers.
- Compare's head is one metadata line (“Chase credit card · $485 due Oct 23 · Payday Oct 25”) and the phone-bill choice: “Include the $60 phone bill due Oct 22?” beside two native-radio chips, Include bill / Exclude bill (`PhoneBill` `compact`). The chips reuse the design system's `.chip` pattern: the selected chip is violet on lavender. A predicted bill shows as included until answered. Card decision and Overview keep their fuller wording.
- A card note appears only for an unpaid balance (possible interest). The below-zero rule shows only in the action bar once that option is selected, so both options stay equally explorable.
- The summary under the cards is one sentence that follows the selection. Before a selection it states the trade-off; it never repeats the card's amounts or interest note.
- “Explain option A/B” opens one dialog in the Review dialog's system:
  - its width and spacing;
  - a title with the amount (“Option A: Pay $485”);
  - the two `.outcomes`, with semantic colors and a caption naming the bill assumption or due date;
  - “The trade-off” in one or two sentences with dotted terms.

  It follows an edited Option B amount, and opening it never selects a payment. The calculation box, “Why this matters” and the Explore a financial term select are removed.

## Desktop web MVP — Batch 2 addendum (October 25, 2026)

Current scope: the approved Interactive Learning & User Control batch, extending Batch 1 without replacing its two-column Compare layout, palette, typography, or financial formulas. The active source map in the Batch 1 entry below still applies; `src/model.ts` is the calculation source for this desktop checkout. Older phone-only architecture below is historical.

- `PhoneBill` is shared by discovery and Compare. Before confirmation it asks whether the $60 bill is expected on Oct 22, labels the prediction source and current inclusion, then offers Yes / Not this month. Answering collapses to a status and Change. All consequences recalculate immediately.
- Compare still has exactly two columns. Try a different amount replaces B's amount with a labeled whole-dollar field ($35–$485); no third card, slider or preset collection. Use suggested $X restores B and follows the current phone-bill assumption. Invalid input shows errors and no stale consequences. A valid selected A remains usable while B's unselected draft is invalid.
- Inspecting A/B or editing a custom amount updates the brief explanation independently of payment selection. The brief has one heading, one or two sentences and Understand why. Custom learning describes the difference from the current suggested payment. Review $X names the selected amount. Negative projected cash cannot be simulated.
- Detailed learning reuses the existing native dialog: one question, one calculation, one short paragraph. The former tabs and repeated paragraphs are removed. Explore a financial term is collapsed by default; its single select replaces the question/calculation with the requested concept. No automatic opening on input or hover.
- Financial definitions reuse the same intentional dialog pattern instead of floating popovers (superseded in the product on December 3, 2026 by anchored notes; study sessions keep the dialog). Focus returns to the trigger; Escape closes only the top dialog. Tab trapping excludes controls inside collapsed details. Numeric fields, choices and new actions keep 44px minimum targets and visible focus.
- The brief change highlight uses the existing lavender token and respects reduced motion. Shared white/navy/blue-violet, mint and warm warning tokens remain unchanged. Mobile Compare scrolls while its action bar remains reachable; its final content clears the footer.

See `design-qa.md` for actual verification and limitations. This batch adds no personalization, decision memory, new scenario, integration or real financial action. It is ready for user review; no screenshot baseline was promoted.

## Desktop web MVP — Batch 1 addendum (October 24, 2026)

This checkout is the existing desktop web MVP served at port 4174. Its active entry is `src/main.tsx` → `src/App.tsx` → `src/views/`, with calculations in `src/model.ts`, flow in `src/flow.ts`, definitions in `src/learn.ts`, and layout in `src/styles/web.css`. The older phone architecture described below is historical context for this checkout; it does not prescribe the current screen layout. The shared palette and semantic tokens still apply.

Approved Batch 1 preserves the Connect → Discover → Compare → Review → simulated result flow and all existing October assumptions. Compare uses two aligned option columns, visible native radio selection, two consequence rows, and one implication. A concise learning summary reflects the inspected option independently of the selected payment. Deeper explanations open intentionally in a bounded dialog. Definitions open on click, Enter or tap, never automatically on hover. Completed checking values use the payment result; original source values live in a clearly labeled disclosure without confirmation controls. No custom amount, third option, new page or personalization was added in Batch 1; the Batch 2 addendum above describes the current custom-amount behavior.


**Status:** v1.1, living document, aligned with the v0.2 product spec (`docs/Nudge_App_MVP_Plan.md`, 2026-10-22).
**Source of truth:** `src/styles/tokens.css`, `src/components/ui.tsx` and `src/data.ts`. When this document and the code disagree, fix one of them in the same change. The original `assets/Three-Screen Mockup.png` is the historical reference for v0 visuals only; `assets/Pocket scenes for everyday money choices.png` is not used in the app.

## 1. Product principles

Nudge spots the money conflict hiding behind a balance, lets the user compare options in their own numbers, and remembers why they chose, so the next decision is easier.

- **Nudge does the routine work.** It gathers balances, dates and recurring bills, and does the arithmetic.
- **Inferences are labeled and confirmed.** Anything Nudge guesses from sample history is marked *Inferred* until the user confirms or removes it. Every number updates when they do.
- **The user makes the judgment calls.** Options sit side by side with their consequences. No option is called best; an amount that meets the goal is only tagged “At your goal”.
- **Memory is explicit.** Nudge saves only completed simulations, and only the reasons the user picks or writes. Saving a decision, updating a lasting preference and allowing automatic payment are three different things; this prototype never does the third.
- **Rechecks recalculate.** Next time, Nudge reuses the confirmed context and reason, then recomputes with the new numbers. It never copies last time’s amount.

## 2. Color

One meaning per color. Color never carries a financial consequence alone; every state also has a text label.

| Role | Token | Value | Use |
| --- | --- | --- | --- |
| Brand action | `--color-primary` | `#4b2bf7` | Text buttons, definitions’ info icon, selected states, Pay marker |
| Brand action gradient | `--gradient-primary` | `--color-primary-start` `#512bfa` to `--color-primary-end` `#4831f2` | Primary button and answer buttons that commit |
| Brand action, dark | `--color-primary-dark` | `#3513aa` | Active navigation item, selected reason chip, text selection |
| Ink | `--color-text` | `#0c0b2d` | Headlines, amounts, body copy |
| Supporting text | `--color-text-secondary` | `#5f6270` | Neutral gray for captions, sources, notes, labels. At least 5:1 on every surface, including the header gradient |
| Learn / selected | `--color-lavender` | `#efeefd` | Definitions, the reused-reason note, the selected comparison column and chips |
| Goal kept | `--color-mint` / `--color-mint-text` | `#e3f5ef` / `#064b3d` | “At your goal” tag; Home focal card when paying in full fits the goal |
| Goal (accent / text) | `--color-positive` / `--color-positive-text` | `#168b68` / `#13795b` | Payday dot, success icon / confirmed-source and goal text. Accent is not for text |
| Shortfall / deadline | `--color-deadline` / `--color-deadline-surface` | `#e84e00` / `#ffead4` | Due dot / overdraft-risk focal card |
| Shortfall text | `--color-deadline-text` / `--color-deadline-text-on-surface` | `#bd3f00` / `#ce4500` | “Not enough before payday”, “overdraft risk”, field errors / week strip “Due” |
| Neutral fill | `--color-surface-neutral` | `#f4f4f7` | Comparison cells, below-goal focal card, answered steps, notes |
| Divider / track | `--color-border` / `--color-track` | `#f0f0f5` / `#ddddeb` | Hairlines; outlines of option cards, chips and answer buttons |
| Icons | `--color-icon-dark` / `--color-icon-muted` | `#2b2b38` / `#8b8e99` | Phone-bill dot / inactive nav icons, inferred-source dashed outline, field borders (3.2:1) |
| Surfaces | `--color-surface` / `--color-surface-warm` | `#ffffff` / `#fefdfd` | Cards / phone screen and sheets |
| Glass | `--color-glass` / `--color-glass-strong` / `--color-glass-edge`, `--glass-filter` | `rgb(254 253 253 / 80%)` / `/ 92%` / `rgb(12 11 45 / 8%)`, `saturate(1.6) blur(18px)` | Floating and navigation surfaces only: action bar, bottom navigation, option sheet, the Demo tag. Solid `--color-surface-warm` where `backdrop-filter` is unsupported |
| Scrim | `--color-scrim` | `rgb(12 11 45 / 22%)` | Option sheet backdrop |
| Header | `--gradient-header` | `--color-header-start` `#f9f6ff`, `--color-header-mid` `#ebe8ff`, `--color-header-end` `#d6f2ef` | Restrained header gradient behind every screen’s top |
| Header sheen | `--gradient-header-sheen` | `--color-sheen-start` `#f6f2ff`, `--color-sheen-mid` `#eeedff`, `--color-sheen-end` `#f0fcf8` | Curved overlay on Home only |
| Chase mark | `--color-chase` | `#0088cf` | The locally bundled Chase mark on the statement evidence row and Review |
| Shadow colors | `--color-shadow-soft` / `--color-shadow-thumb` / `--color-shadow-phone` | `rgb(12 11 45 / 9%)` / `rgb(12 11 45 / 18%)` / `rgb(0 0 0 / 34%)` | Used only inside the shadow tokens |
| Browser theme | `--color-browser-theme` | `#f6f4ff` | Not used in CSS. Mirrored by hand in the `theme-color` meta tag in `index.html` |

Presentation-only tokens (`--color-chrome`, `--color-chrome-edge`, `--color-stage`, `--color-stage-light`, `--shadow-phone-edge`) style the desktop phone frame and stage. They are not part of the product UI. `--color-handle` is reserved: drag handles were removed because they did nothing.

**Rules**
- Text uses text-safe tokens only, at 4.5:1 or higher. Measured lows: deadline text on its surface 4.64, deadline on-surface 4.62, positive text on lavender 4.68.
- No red for financial states. Orange means “time-sensitive or short”, not “wrong”.
- Purple marks what the user can act on and what they selected. Mint marks the goal being kept. Lavender marks learning content.

## 3. Typography

System font stack (`--font-family`): `-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Segoe UI', sans-serif`. No remote fonts. Weights: `--weight-regular` 400, `--weight-medium` 500, `--weight-semibold` 600.

| Level | Tokens | Size / weight | Used for |
| --- | --- | --- | --- |
| Display | `--font-statement`, `--line-tight`, `--tracking-amount` | 52px / 600 (46px at 374px or less) | Home focal figure (“$5 short”), Review amount |
| Brand | `--font-brand`, `--line-none` | 30px / 600 | The lowercase “nudge” wordmark |
| Screen title, Home | `--font-section`, `--line-heading` | 29px / 600 (26px at 374px or less) | Home headline |
| Screen title, flow | `--font-summary`, `--line-heading` | 26px / 600 (23px at 374px or less) | Compare, Record and Recheck titles; option amounts in Compare |
| Value | `--font-subheading` | 22px / 600 | Projected cash in Compare |
| Header title | `--font-title`, `--weight-medium` | 20px / 500 | Flow screen header |
| Primary action | `--font-action` | 19px / 400 | Primary button |
| Section heading | `--font-label` | 18px / 600 | “What this is based on”, “What you trade”, “My decisions”; secondary values |
| Body | `--font-body`, `--line-body` | 16px / 400 | Sentences, evidence labels |
| Supporting | `--font-small` | 14px / 400–600 | Captions, sources, notes, buttons inside cards |
| Eyebrow | `--font-eyebrow`, `--tracking-label` | 13px / 600, uppercase | “IF YOU PAY IN FULL”, field labels in records |
| Micro | `--font-caption` | 12px / 600 | Tags, source tags, navigation labels, week-strip markers |

**Rules**
- All money uses tabular numerals through one shared utility: the `.money` class, applied by `MoneyText` to every dollar amount in a string. `AppHeader`, `ListRow`, `Tag`, `DefinedTerm`, `ComparisonCard` and the buttons pass text through it. `verify.js` checks every visible amount.
- Negative amounts use a true minus sign (`signedMoney`): “−$5”.
- Headings use `--tracking-heading` (alias of `--tracking-tight`, -0.025em). Reserved type tokens: `--font-headline`, `--font-amount`, `--line-notice`, `--line-relaxed`, `--tracking-snug`, `--tracking-tighter`, `--weight-bold`.

## 4. Spacing, radius, elevation

- **Spacing:** 4px base, `--space-1` to `--space-20` (the number × 4px). Reserved: `--space-7`, `--space-10`, `--space-16`, `--space-18`, `--space-20`.
- **Semantic spacing:** `--card-padding` 18px (14px at 374px or less), `--content-inset` 26px (20px at 374px or less). Reserved: `--flow-padding`, `--slider-inset`.
- **Radius:** `--radius-small` 10, `--radius-card` 16, `--radius-note` 18 (focal card), `--radius-tile` 22, `--radius-sheet` 32 (sheets and the option sheet), `--radius-pill` 999. `--phone-radius` 65 and `--screen-radius` 54 are presentation only.
- **Elevation:** cards use tonal surfaces, not shadows. `--shadow-soft` (avatar), `--shadow-thumb` (slider thumb), `--shadow-phone` (phone frame, option sheet).
- **Glass:** only the action bar, bottom navigation, option sheet and Demo tag use the glass tokens. Content scrolls beneath them.
- **Lines:** `--border-divider` for hairlines; focus uses `--focus-outline` (3px primary) and `--focus-offset` (4px).
- **Icon sizes:** `--icon-small` 20 (radios and checkboxes), `--icon-action` 25, `--icon-medium` 26 (back arrow), `--icon-large` 30 (navigation), `--icon-xlarge` 45 (success tile icon).
- **Icon circle sizes:** `--icon-circle-xsmall` 44, `--icon-circle-small` 46 (avatar), `--icon-circle-medium` 50, `--icon-circle-large` 62, tile `--icon-tile-width` × `--icon-tile-height` 86 × 82 (success), ring `--icon-circle-ring` 4. New components reuse these sizes; do not add new ones. The Chase mark is shrunk in place inside rows (component-internal sizes).
- **Touch targets:** primary actions at least 56px (`--control-height`); every other control at least 44px (`--touch-target`), including text buttons, chips, answer buttons and definition toggles.
- Device-chrome and component-internal sizes stay as literals in `app.css`; anything shared across components belongs in `tokens.css`.

## 5. Layout and presentation

- **Desktop:** one phone frame (`--phone-width` 390 × `--phone-height` 890, bezel `--phone-bezel`) scaled to fit a charcoal stage, with illustrative status bar and home indicator.
- **A real phone (480px wide or less, or short landscape):** the app fills the screen. The nested status bar and home indicator are hidden; the header respects the top safe area, and the bars respect the bottom safe area.
- **Scrolling is normal.** Content is not forced above the fold. The primary action of every flow screen sits in the sticky glass `ActionBar`; Home keeps its one primary action in the content and the glass bottom navigation at the bottom.
- `scroll-padding-bottom` on the scroll area keeps keyboard focus clear of the sticky bars.
- No drag handles or other controls that do nothing.
- Fixed heights: `--status-height` 54, `--status-row-height` 26, `--header-height` 62, `--home-height` 28, `--nav-height` 70; the header gradient covers `--header-gradient-height` 300.
- Screen transitions are a 180ms fade (`--duration-screen`); control transitions are 140ms (`--duration-control`), easing `--ease-out`. Both are removed under `prefers-reduced-motion`.

## 6. Components

All shared components live in `src/components/ui.tsx`. Screen-specific pieces live with their screen.

| Component | Purpose and props |
| --- | --- |
| PhoneFrame | Desktop presentation frame with `StatusBar` and home indicator; `screenRef` exposes the scroll container |
| StatusBar | Illustrative 9:41 status bar; hidden on a real phone |
| AppHeader | `variant`: `home` (wordmark, “Demo · sample data” tag, disabled avatar) or `flow` (back button with `backLabel`, `title`, optional `subtitle`) |
| BottomNavigation | Home active; Accounts and Profile disabled. Glass, sticky at the bottom |
| PrimaryButton | Gradient action; `icon`: `arrow` or `none`. Disabled state uses the track fill |
| SecondaryButton | Quiet action; transparent inside the ActionBar |
| TextButton | Inline action (Edit, Change, Undo, Mark done) with a 44px hit area |
| ActionBar | Sticky glass bar for each flow screen’s primary action; optional `note` above the buttons |
| RoundedCard | `variant`: `sheet`, `mint`, `lavender`, `neutral`, `surface` |
| Tag | Small pill; `tone`: `neutral`, `goal` (“At your goal”), `alert` |
| PrototypeTag | A “Simulated” Tag. One per screen, followed by one sentence that covers every simulated action on that screen |
| SourceTag | Where a figure comes from; `kind`: `fact` (demo account or statement), `inferred` (dashed outline, needs confirmation), `confirmed` (by the user), `setting` (user preference) |
| MoneyText | Wraps each dollar amount in a string in `.money` (tabular numerals) |
| IconCircle | `size`: `xsmall`, `small`, `medium`, `large`, `tile`; `tone`: `surface`, `neutral`, `outline`; `as`: `div` or `button`. Used for the avatar, the Chase mark and the success tile |
| Eyebrow | Uppercase label |
| ListRow | `label`, optional `detail`, leading `icon`, `trailing` (amount, text or element) |
| WeekStrip | `week` from `weekFor(month, inputs)`. Seven days from the snapshot; markers under Today (neutral), Pay (primary), Phone (ink, hidden when the bill is removed), Due (deadline), Payday (positive). Not interactive; `role="img"` with a summary |
| Disclosure | One tap-to-open section with `aria-expanded`; used for “How this is calculated” and the two Compare explainers |
| DefinedTerm | A term whose definition opens on tap under the label. Never hover-only |
| AmountField | Whole-dollar input with a visible label, hint and inline error (`aria-invalid`, `aria-describedby`) |
| AmountSlider | Secondary amount control inside the option sheet; never replaces the side-by-side comparison |
| ComparisonCard | `rows` of strings, `caption`, optional `note`. A table of Last time vs This time conditions in the recheck |

Screen pieces: Home (`Discovery`, `Evidence` with the inferred-bill confirmation and the one goal editor, `ReturnSummary`, `DecisionCard`, `DemoControls`), Compare (the two-column comparison and `OptionSheet`, a native modal `<dialog>`), Recheck (`Step`, `FeelingStep`, `ReuseStep`, `PredictionReveal`).

## 7. Patterns

1. **Notice (S0 + S1, Home):** one conditional discovery is the focal point: “IF YOU PAY IN FULL / $5 short / Projected before payday · Oct 25”, labeled as not the current balance. One primary action, “Compare my options”. Compact evidence below, with source tags, the inline phone-bill confirmation (“Still coming this month?”), the one editable goal and one “How this is calculated” entry. Removing the phone bill turns the alert into the below-goal state ($55 left).
2. **Compare (S2):** two columns with aligned rows, one payment date shared above both. Default: your usual full payment against the amount that meets your goal ($485 vs $280). An option that would overdraw is comparable but shows “Not enough before payday” instead of a choice. Selecting is separate from “At your goal”. Change swaps in another option or a typed amount. Choices survive Back.
3. **Review (S3) → Simulate → Record (S4):** Review lists amount, accounts, date and consequences, with “Simulate payment” and “Back to compare”. Back or cancel records nothing; a double tap records once. The result screen shows the demo balances, then an editable memory: reason chips and own words (none preselected), scope (“Just this decision” by default; a lasting preference needs its own confirmation; neither allows automatic payments) and the “Review after payday” to-do.
4. **Return (S5, Home):** the completed demo payment, what is still unpaid, the follow-up, and My decisions (edit, mark no longer applies, delete; deleting never undoes the payment).
5. **Try next month (S6):** an explicit switch to the November snapshot. Confirm last month’s leftover (Nudge never claims it paid it), look back (“How did it feel?”, with a new goal for Too tight or More than I needed), reuse the confirmed phone bill in one tap, an optional prediction with a reveal, then last time vs this time and the reused reason. Compare recalculates; last time’s amount is offered only as a comparison column.

## 8. Content

**Voice:** plain, second person, calm. Explain a term the first time it appears. No urgency language, no blame.

**Glossary**

| Concept | Use | Avoid |
| --- | --- | --- |
| The key projection | “Projected cash before payday”; on Home “Projected before payday” under “IF YOU PAY IN FULL” | “Balance”, “available”, “safe to spend” |
| Current money | “Checking … today”; “Balance right after paying” | Implying the projection is the balance |
| Shortfall | “$5 short”, “Not enough before payday”, “overdraft risk”, “could overdraw checking, depending on your bank’s terms” | “You will be charged”, any fee amount |
| Remaining bill | “Bill left unpaid”, “Still unpaid on this statement” | “Debt”, “interest owed” |
| Goal | “Cash goal before payday”, “At your goal”, “$X below / above your goal” | “Best”, “Recommended” |
| Options | “Pay in full”, “Partial payment”, “Minimum”, “Same as last time”, “Your amount” | Ranking words |
| Usual habit | “Your usual” (inferred) | Stating it as fact |
| Data sources | “Demo account”, “Demo statement”, “Inferred … · Demo”, “Confirmed by you”, “Your setting” | Unlabeled figures |
| Simulation | “Simulate payment”, “Demo payment completed”, “No money moved” | “Paid”, “Sent”, “Scheduled” without “demo” |
| Memory | “Save to my decisions”, “Your reason”, “Just this decision”, “My preference going forward” | “Auto-pay”, “Nudge will pay” |
| Brand | “nudge” as the wordmark only; “Nudge” in text | |
| Apostrophes | Curly (’) in UI copy | Straight (') |

**Financial wording**
- Interest is always conditional: “may accrue interest, depending on your card’s terms and grace period. Nudge doesn’t estimate interest.” No interest or fee dollar amounts.
- Minimum: “Paying the minimum on time generally avoids a late fee.”
- Full payment: “Paying the full statement balance may avoid purchase interest when a grace period applies.”
- Templates with exact spec wording: “You usually pay your card in full. This time, paying $485 on Oct 21 would leave about −$5 after your phone bill on Oct 22, before payday on Oct 25.” · “Paying in full clears the bill, but your phone bill posts before payday …” · “Pay $60 more. Keep $60 less.” (only for the $280/$340 pair) · “Last time you kept $200 because your phone bill came before payday. This month the same reason still applies, and paying in full still keeps $200.”

## 9. Data and state

- `src/data.ts` is the one calculation source. Two independent snapshots (spec §3, §6.2): **October** (Oct 20 snapshot, $540 checking, $485 statement, $35 minimum, payment Oct 21, phone bill about $60 on Oct 22, due Oct 23, payday Oct 25) and **November** (Nov 20, $760, $500, $40 minimum, the same day pattern). The old Oct 15 / 18 / 20 scenario is retired.
- `outcome()` gives cash after payment, projected cash before payday (checking − payment − the phone bill unless removed), bill left unpaid, gap to goal and standing (`overdraft`, `below`, `at`, `above`). `goalPayment()`, `optionsFor()`, `defaultPair()`, `tradeoffs()`, `discovery()`, `calculation()` and `weekFor()` build everything on screen from it.
- `src/state.ts` holds the demo state: the active month, the goal, per-month phone-bill status (`inferred`, `confirmed`, `removed`), the comparison in progress (stored only once the user picks or swaps), the completed simulated payment, the recheck answers and the decision memories. It is saved to `localStorage` (`nudge-demo-v0.2`) on this device only; Reset demo clears it.
- A decision memory keeps a snapshot of the situation, the amount, the user’s reasons and words, the scope, the next step, validity and the recheck follow-up. Balances after a payment are derived from the snapshot, so nothing is deducted twice.

## 10. Accessibility

- Text meets 4.5:1; form fields and inferred-source outlines meet 3:1.
- Visible focus: 3px primary outline, 4px offset. Focus is never hidden behind the sticky bars (`scroll-padding-bottom`).
- Native controls: radio groups (options, scope), checkboxes (reasons, preference confirmation, to-do), a modal `<dialog>` (Escape closes and focus returns to Change), text inputs with labels and inline errors.
- Definitions and explainers open on tap with `aria-expanded`; nothing depends on hover.
- Comparison values carry the option name for screen readers; the week strip and the recheck table have text equivalents.
- A ghost-tap guard ignores the second tap of a double tap right after a screen change, so “Simulate payment” can’t also press “Save to my decisions”.

## 11. Scope and simulation

- **Simulated:** demo accounts, the payment, the reminder to-do. Every screen with a simulated action shows one PrototypeTag and one sentence that covers all of them.
- **Not implemented:** real account data or bank connection, real payments, AI or chat, background monitoring, interest or fee estimates, investing, bill types other than the credit card.
- Accounts and Profile stay disabled.

## 12. History and verification

**v0 translation notes:** one scalable CSS phone replaces three photographed devices; Phosphor icons approximate the reference icons; the Chase mark is the Simple Icons asset bundled locally.

**v0.2 revision (2026-10-22):** Notice, Compare, Review, Record, Return and Try next month replace the v0 three-screen flow; supporting text became neutral gray; glass is limited to floating and navigation surfaces; drag handles and nested device chrome on phones were removed.

**Verification:** see `design-qa.md`. `output/playwright/verify.js` holds the behavior checks; `output/playwright/capture.mjs` takes screenshots at 390 × 844, 360 × 780 and the desktop frame (Chrome software rendering, which does not draw `backdrop-filter` blur). Any change to tokens or components needs before/after screenshots of every affected screen.
