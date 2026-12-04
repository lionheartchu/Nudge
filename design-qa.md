# Homepage scroll cue · December 4, 2026 (branch `polish/scroll-cue`)

- **Changed:**
  - `Homepage.tsx`: the chevrons, and the cue's `is-away` state past 40px.
  - `homepage-entry.css`: placement, pulse, fade, smooth anchors.
  - `editorial-v4-refined.css`: the earlier arrow anchoring is removed.
  - `hero-video.mjs`: skips the cue's infinite pulse when waiting for the hero's entrance.
  - `motion.mjs`: adds six cue checks.
- **Placement:**
  - Centring it on the page (as first asked) put it on the film, 46px inside its edge, where muted chevrons barely show.
  - Per Gloria it stays at the text column's left edge, lowered so the chevrons hang 12px below the hero's baseline.
  - The hero now sits above the next chapter (`z-index: 1`), which otherwise covered that overhang.
- **Checks (actual results):**
  - typecheck, build and vitest (55): passed.
  - `homepage/motion.mjs`: **43**. The cue checks cover:
    - the 44px target in the text column, 12px below the edge, on top;
    - the two pulses, 0.22s apart;
    - violet on hover;
    - fading, leaving the tab order and pausing past 40px, and returning;
    - a click gliding to `#how` (its 24px scroll margin);
    - reduced motion at 65% with no pulse;
    - hidden on phones.
  - The other suites pass:

    | Suite | Checks |
    |---|---|
    | `hero-video` | 53 |
    | `product` | 200 |
    | `tour` | 95 |
    | `learning` | 23 |
    | `outlook` | 33 |
    | `split` | 44 |
    | Plaid `mock` | 23 |
    | Plaid `loading` | 5 |
    | Plaid `verify` | 70 |
    | Plaid `dates` | 35 |
    | Plaid `server` | 16 |
    | Study A | 396 |
    | Study B | 1032 |
    | Study B journey | 132 |
  - Pixels against the previous capture: only the cue's 13 × 27px area changes at 1440 and 1280; every other stop, and 390 and 360, are 0px.
- **Evidence** (`output/playwright/homepage/motion/`):
  - `scroll-cue.mp4` (the pulse, hover and click);
  - `scroll-cue-closeup.mp4`;
  - `pairs/scroll-cue-{1440,1280}.png`.

# Homepage motion polish · December 4, 2026 (branch `polish/homepage-motion`, into `develop`)

- **Changed:**
  - `Homepage.tsx`: the hero masks, reveals, sheen variables and legend buttons.
  - `Landing.tsx`: the nav state.
  - `homepage-entry.css`, `landing.css`, `editorial-context-lens.css`.
  - `editorial-v4.css` and `editorial-v4-refined.css`: the hero line rules are now `h1 > span`.
  - `tokens.css`: `--ease-out-expo`.
- **Adapted from the handoff:**
  - **The nav hairline is a shadow.** A 1px border made the nav, and the whole page, 1px taller.
  - **The mask is desktop-only.** On phones the first two lines run together inline, and a mask would put them on separate lines; they fade in place instead.
  - **The mask rule outranks `.v4-refined`'s `padding: 0`.** At lower specificity the padding was zeroed while the negative margin still applied, so the headline moved.
  - **The Context Lens section is only observed, not faded.** A blur on the whole full-width section would be heavy.
  - **The `$200` tint is a shadow, not padding.** This keeps the FLIP measurements unchanged.
  - **The beckon runs once.** It is tied to `is-in` rather than `data-open`, so it doesn't replay after closing.
  - **The Growth unfold waits for the chart** (`.v4-graph` at 45%), not the section, so the bars unfold in view.
  - **The legend target is 45.5px.** The handoff's 4px padding gave 25.5px.
  - **Legend hover is mouse-only**, so a tap pins rather than flickers.
  - **The quote's rule draws over the transparent border.** Removing the border would have moved the text 2px.
- **Checks (actual results):**
  - `npm run typecheck`, `npm run build` and `npm test` (55): passed.
  - `homepage/motion.mjs` (new): **37**. It covers:
    - the hero timing and resting state;
    - the nav at the top, as glass, as dark glass over Undertow and back, at the same height;
    - the reveals, the quote rule and the sheen curve (peak, direction, off at both ends);
    - the Context Lens: the beckon once, the hover dim, the FLIP flight, $200 ↔ $260, the same box after closing, no replay;
    - Undertow: the canvas drawn and the saved reason still following `--reason-reveal`;
    - the Growth unfold order, the figures, the guide, and the legend (hover, pin, Enter, 44px);
    - 1280; reduced motion; 390 and 360 (the phone hero layout, no sheen, no horizontal scroll);
    - Try sample data and Connect accounts.
  - `homepage/hero-video.mjs`: **53**. The layout is now measured after the hero's entrance.
  - The rest pass unchanged:

    | Suite | Checks |
    |---|---|
    | `product/verify` | 200 |
    | `overview/tour` | 95 |
    | `learning` | 23 |
    | `outlook` | 33 |
    | `compare/split` | 44 |
    | Plaid `mock` | 23 |
    | Plaid `loading` | 5 |
    | Plaid `verify` | 70 |
    | Plaid `dates` | 35 |
    | Plaid `server` | 16 |
    | Study A | 396 |
    | Study B | 1032 |
    | Study B journey | 132 |
- **Pixel comparison** (`homepage/motion/capture.mjs`; before = `develop` at eed04c2):
  - With reduced motion, at 1440, 1280, 390 and 360, the hero is **0 px** and every other stop differs only in the nav band (the glass).
  - With motion, after each entrance, the desktop hero is **0 px**.
  - The remaining differences are the live Undertow canvas, and, on phones, headings at the bottom edge that haven't reached their reveal threshold yet.
- **Evidence:** `output/playwright/homepage/motion/`
  - `{before,after}/` and `pairs/`;
  - `homepage-motion.mp4` (40 s at 1440 × 900, from `record.mjs`).

# Demo Day polish · Overview tour, connection sheet, homepage arrow · December 3, 2026 (on `develop` after PR #10, awaiting review)

- **Baseline:** `develop` at c567dc1: Aarushi's unit tests in CI (#7), Plaid Sandbox statement dates (#9; #8 into `main`) and the Overview tour (#10). Nothing of theirs was reverted.
- **Changed:**
  - `Tour.tsx` and `tour.css`: a lighter dim, a closer highlight, a card in the definition-note style placed below or above its section, steps shown only once the scroll settles, shorter copy, and a last step with Done and Review decision.
  - `Overview.tsx` and `product.css`: the tour's steps adapt to the bill and the result; the welcome note is removed.
  - `PlaidConnect.tsx` and `plaid.css`: no staged reading sequence; reason-first incompatible sheet.
  - `editorial-v4-refined.css`: the scroll arrow is anchored to the film's bottom edge.
- **Unchanged:** M1 Compare, the Aperture Ribbon, definitions, decision history, `model.ts`, `flow.ts`, `data.ts`, the Plaid adapter and server, Plaid's Link, and the studies (`src/connect`, `src/study-b`, `Workspace.tsx`).
- **Fixed while testing:**
  - The tour's first highlight could be drawn at the top of the window. When the veil and the highlight swapped in the same element, React kept the element and the highlight read `top: 0`. They are now keyed separately.
  - A step could show while the Overview was still settling its layout. Steps now show once the section holds still for two frames.
  - Hidden with `visibility`, the card's text briefly read empty. It is now hidden with opacity and `inert`.
- **Checks (actual results):**
  - `npm run typecheck` and `npm run build`: passed.
  - `npm test` (Aarushi's vitest): **55** passed (model 13, adapter 35, server 7).
  - `overview/tour.mjs` (new): **95**.
    - Sample data at 1440 × 900 and 1280 × 800: every step's highlight matches its section, and the card is in the window, never over the section.
    - Nothing is highlighted while the page scrolls.
    - Focus, Tab + Enter, Escape, Back, Skip and replay; Done and Review decision.
    - The copy after a simulation and under reduced motion.
    - Three connected journeys on the mock: with a bill, without one, and with investments.
  - Product and Plaid suites, all passing:

    | Suite | Checks | Notes |
    |---|---|---|
    | `learning/verify` | 23 | The welcome-note checks are now “no welcome note”. |
    | `overview/outlook` | 33 | Same change. |
    | `plaid/mock` | 23 | The quiet reading state; no welcome note. |
    | `plaid/loading` | 5 | Rewritten: no reading state for a fast read; a progress line after 300 ms for a slow one; the data shown at once; still under reduced motion. |
    | `plaid/verify` | 70 | The eight-accounts case: reason first, only checking and the card, “6 other accounts…”, actions in view at 1440 × 640, Use sample data works. |
    | `plaid/dates` | 35 | |
    | `plaid/server` | 16 | |
    | `product/verify` | 201 | |
    | `compare/split` | 44 | |
    | `homepage/hero-video` | 53 | |
  - Two older assertions now expect the tour's “Take the tour” link at the end of the heading line (placed there by PR #10).
  - Studies: Study A **396**, Study B **1032**, Study B journey **132**, the same as before this pass. The studies' files are untouched.
  - `compare/verify` (classic): only the known `/api/study` 404 under `vite preview`.
- **Before/after:** `output/playwright/demo-day/{before,after,pairs}/` (before = c567dc1), from `capture.mjs`.
  - Every tour step at 1440, 1280, 390 and 360.
  - The Overview's first view.
  - The reading and incompatible sheets at 1440 × 640 and 390.
  - The homepage at 1440 and 1280.
  - On phones, the Cash outlook step's card sits at the bottom of the window inside the section, because the section is taller than the window.
- **Still open:**
  - The Overview's Cash outlook can overflow by 8px for one frame on its first render at 1280. It was already there and is left alone during the freeze.

# Compare · Aperture Split polish pass · December 3, 2026 (branch `feat/aperture-refinement`, uncommitted, awaiting review)

- **Changed** (`CompareSplit.tsx`, `compare-split.css` only):
  - Option B's amount is set like Option A's, in a hairline frame without a fill.
  - The slider fills in violet up to the thumb.
  - The belt is 10px, with a refined legend.
  - The cash insight sits directly under the belt, in ink.
  - The rail's arithmetic has a clearer hierarchy.
  - Green is kept for meeting the buffer.
- **Unchanged:** the layout, the interactions, the original Compare (`?compare=classic`), and the studies (`Workspace.tsx`, `src/connect`, `src/study-b`).
- **Checks (actual results):**
  - `npm run build`: passed.
  - `compare/split.mjs`: **44**. The polish adds checks for:
    - the same type on both amounts and no fill;
    - the slider fill ratio;
    - the 10px belt, with the insight under 20px from its legend and in ink;
    - the rail's size hierarchy;
    - ink, not green, below the buffer.
  - `plaid/verify.mjs` **67**, `learning/verify.mjs` **24**, Study A **396**.
  - `compare/verify.mjs` (original Compare): every functional check passes. The last check fails on the known `/api/study` 404.
- **Scenarios reviewed at 1440 × 900 and 1280 × 800:**
  - October (B selected);
  - bill excluded ($340);
  - a $480 buffer out of reach;
  - an invalid amount;
  - Option A selected (shortfall);
  - November (full payment keeps the buffer; B at the $40 minimum);
  - connected accounts with no bill before payday (the mock's “Payday before due”).
- **Evidence** (`output/playwright/compare/split/polish/`):
  - `compare-polish-side-by-side.mp4` (7.6 s, 60 fps): the same interaction on the build before and after this pass.
  - The `-before` and `-after` clips and frames.
- **Hero film:** `output/hero-film-assets/compare-payment-adjust.mp4` re-recorded on the polished design. The earlier take is in `superseded/`.

# Homepage hero film · December 3, 2026 (branch `feat/aperture-refinement`, uncommitted, awaiting review)

- **Film:** `~/Desktop/nudge-hero-vid.mp4` (approved in the Hero previewer) → `public/assets/homepage/hero/nudge-hero.mp4`.
  - Kept as delivered: 1280 × 720, 24 fps, 240 frames, 10.0 s, the same colour tags (BT.601 matrix, BT.709 primaries, sRGB transfer), no filters.
  - Changed for the web: the audio track removed; H.264 High at CRF 20 (veryslow, 2 s keyframes, faststart). 4.04 MB → 2.26 MB.
  - Against the original: VMAF 96.1 (minimum 93.8), SSIM 0.993. CRF 22 (1.70 MB, VMAF 95.1) was set aside to keep the screen detail.
- **Poster:** `nudge-hero.webp`, the encode's first frame, 1280 × 720, quality 90, 75 KB.
  - Against the decoded frame: a per-channel bias of −0.01, 0.28 and 0.02, and a mean difference of 1.0 of 255.
- **Crop:**
  - From 761px up: `52% 50%`. It was tuned from 56%; at 52% the desk shot's Nudge screen and the sofa shot's laptop are both in frame.
  - Below 761px: `56% 50%`. The film is only slightly cropped there.
  - The earlier film used 61% and 62% `center`.
- **Unchanged:** the composition, copy, navigation, both entries, the control, and the autoplay rules (in view, muted, looping, inline, paused out of view, poster only under reduced motion or Save-Data). `WindowSeat` gained optional `width`, `height` and `alt`, defaulting to the earlier film's.
- **Earlier film, recoverable:** `public/assets/homepage/editorial-v3/window-seat.mp4` and `.webp` are unchanged. Restore it with `source="/assets/homepage/editorial-v3/window-seat"` (no other props) and the 61% / 62% crop.
- **Checks:**
  - `npm run build`: passed.
  - New `homepage/hero-video.mjs`: **53**, at 1440 × 900, 1280 × 800, 390 × 844 and 360 × 780. It covers:
    - sources, poster size and description, muted, looping and inline, no decoded audio, the crop;
    - play and pause, pausing out of view;
    - reduced motion (poster only, film not loaded);
    - the poster matching the first frame (colour shift under 1.1 of 255);
    - the hero layout identical to the earlier film's, element by element;
    - no overflow, no console errors.
- **Evidence:**
  - `output/playwright/homepage/hero-video/pairs/`: the earlier vs new film at four sizes. Only the film differs.
  - `output/playwright/homepage/hero-video/homepage-hero-loop.mp4`, the review recording: 17 s, 1440 × 900, 60 fps.
    - The film plays one full loop from its first frame and starts again at 10 s.
    - From 10.7 s the page scrolls into Product Overview, where the sheet settles. Frames: `-opening`, `-loop-restart`, `-overview`.
- **Not verified:** Safari and Firefox playback, and a real mobile device or network.

# Compare · Aperture Split (Mature M1) · December 3, 2026 (branch `feat/aperture-refinement`, uncommitted, awaiting review)

- **Checks (actual results):**
  - `npm run build`: passed.
  - New `compare/split.mjs`: **40**. It covers:
    - the ledger, nothing preselected, and the defaults ($280, the slider from $35 to $485);
    - the belt level with the slider and sized $280 of $485;
    - the rail's arithmetic;
    - slider by keyboard and by pointer (live belt);
    - presets, and selection kept apart from inspection;
    - the reserved error line (no shift) and three invalid inputs;
    - Option A's shortfall, an excluded bill, and an unreachable buffer;
    - Review → simulate → result, dotted terms and Escape;
    - the FLIP both ways (none under reduced motion);
    - `?compare=classic`, and no overflow at 1280, 390 and 360.
  - `plaid/verify.mjs` **67** (now through the Aperture Split: no-bill $340, rounded $539, the $40 minimum).
  - `learning/verify.mjs` **24**, `plaid/dates.mjs` **35**, `plaid/mock.mjs` **19**, `plaid/loading.mjs` **10**, `overview/outlook.mjs` **34**.
  - Study A **396**: its product section now reads Option B through `[data-option="B"]`. Study B **1033** and **133**.
  - `compare/verify.mjs` now opens the original Compare (`?compare=classic`). Every functional check passes. The final console check fails on the known `/api/study` 404 under `vite preview`.
- **Evidence** (`output/playwright/compare/split/`):
  - `pairs/`: the original vs the Aperture Split at 1440, 390 and 360, open, Option B selected and an invalid amount.
  - Also `before/`, `after/` and the suite's screenshots.
- **Hero film:** `output/hero-film-assets/compare-payment-adjust.mp4` (3.8 s, 1920 × 1080, 60 fps): one slider drag from $400 to $280.
- **Not verified:** Safari and Firefox (the range input's track and thumb use WebKit and Mozilla pseudo-elements), and a screen reader.

# Connection review fixes · December 3, 2026 (branch `feat/aperture-refinement`, uncommitted, awaiting review)

- **Dates:**
  - Form: `checkDay`, for typed and picked dates.
  - Scenario model: `build()` throws on the same rules, and `plaidDatesProblem()` in `model.ts` checks the order of the dates. `flow.ts` won't enter a connection that fails it.
  - A statement due date that has passed, or is today, is stated as the reason the accounts can't be compared.
  - The payday estimate never counts pay due today or on the payment date.
  - “Ordered chronologically” is removed.
- **Reading state:**
  - When the data arrives, it resolves over 280 ms, then Accounts connected rises in over 200 ms. There's no artificial wait before that.
  - The local mock's account read takes `PLAID_MOCK_LATENCY` ms, 1800 by default (measured 1.80 s). It affects the dev server only.
- **Checks (actual results):**
  - `npm run build`: passed; the bundle has no mock code.
  - New `plaid/dates.mjs`: **35**.
    - Model level: past, today, payment-day and far dates; impossible dates; due dates that have passed or are today; the estimate around today; `build()` refusals; payday before, after and on the due date; the order check and the reducer.
    - Form level, dates typed on the keyboard: inline errors on leaving a field, the timeline, the same-day note, and payday before the due date through Overview, Card decision and Compare.
  - New `plaid/loading.mjs`: **10**.
    - Slow (1.8 s): the preparation lasts the whole read, resolves 1 ms after the data with no flicker, and Accounts connected follows 286 ms later.
    - Fast: rows that hadn't started come into focus gradually, and Accounts connected arrives 286 ms after the data.
    - Reduced motion: no resolution step.
  - `plaid/verify.mjs` **67**, `plaid/mock.mjs` **19**, `learning/verify.mjs` **24**, `overview/outlook.mjs` **34**.
  - Study A **396**. Study B `study-b/verify.mjs` **1033** and `revision/journey.mjs` **133**.
- **Evidence:**
  - `output/playwright/plaid/loading/`: frames of the slow read (reading, resolving, connected).
- **Not verified:** a real Plaid Link connection, Safari and Firefox.

# Account connection and contextual learning · December 3, 2026 (branch `feat/aperture-refinement`, uncommitted, awaiting review)

- **Checks (actual results):**
  - `npm run build`: passed. `dist/` has no Plaid key name, no mock stand-in and no mock token.
  - `learning/verify.mjs` (new): **24**. It covers which terms are dotted, the note's position, size, emphasis and calculation, dismissal, focus, Escape inside Compare, the welcome note, and 390 and 360 (inside the window, flipping above).
  - `plaid/mock.mjs`: **19**. `plaid/verify.mjs`: **67**. `overview/outlook.mjs`: **34**.
  - Study A `connect-flow/verify.mjs`: **396**. Study B `study-b/verify.mjs`: **1033**, and `study-b/revision/journey.mjs`: **133**. Studies keep the definition dialog.
  - `compare/verify.mjs`: every functional check passed. Its final “no console errors” check fails on a 404 from `/api/study` when it opens Study A's `/link-test`: `vite preview` has no study endpoint. `src/connect/` is unchanged.
- **Tests updated:**
  - `compare` now expects the anchored note, and that Escape closes only the note.
  - `plaid/verify` and `plaid/mock` follow the new sheet and stand-in.
  - `outlook` checks the welcome note, and enters through “Try sample data” after the homepage integration.
  - The other agent's uncommitted edits in these files are kept.
- **Not run or out of date, not caused by this change:**
  - `product/verify.mjs` stops at the homepage: `.lp-title` has been gone since the homepage integration (`b2746ef`).
  - `verify.js` still targets the v0.2 phone Home: `/` is now the homepage.
  - Both belong with the homepage work.
- **Fixed during the check:**
  - The note's title and bold figures were hidden for about 60 ms after opening. A `visibility` toggle used for measuring was inherited through a transition. The note is now placed before the first paint without it.
  - On phones, the first term click removed the welcome note above it. Scroll anchoring then fired a scroll that closed the note at once. A scroll now closes the note only when the term actually moves.
  - Under reduced motion, the note appears at full opacity at once.
  - At 360 the connection sheet's two actions wrapped. On phones they now stack, primary first.
  - The welcome dot is centred on the first line when the note wraps.
- **Evidence** (`output/playwright/connection-learning/`):
  - `pairs/`: before (`f7a1980` on a mock dev server) and after, at 1440, 390 and 360, for 11 screens: Overview, Overview with a definition, the intro, the Link stand-in, accounts connected, the connected Overview, can't compare, error, Card decision, a Compare definition, Review.
  - Also `learning/screens/` and `plaid/mock/`.
- **Not verified:** Safari, Firefox, a screen reader, and real Plaid Link (no keys here; its hosted frame is unchanged).

# Aperture refinement · phase 1: Overview Cash outlook · December 2, 2026 (branch `feat/aperture-refinement`, uncommitted, awaiting review)

- **Checks:**
  - `npm run build`: passed.
  - `overview/outlook.mjs` (new): **34**.
  - `product/verify.mjs`: **220**. `connect-flow/verify.mjs`: **401**. `plaid/verify.mjs`: **66** (its no-bill check now reads the visible full-payment line).
- **Unchanged screens:** `product/capture.mjs` at 1440, 1280, 390 and 360, comparing `feat/plaid-sandbox` with this branch. 79 of 84 screens are identical. The differences are the two Overview screens at desktop widths, as intended, and the known 25 px anti-aliasing on Compare's invalid-amount screen.
- **Fixed during the check:**
  - The chart column could grow to the SVG's initial width on narrow screens and overflow at 360 px. It's now `minmax(0, 1fr)`, with the SVG at `width: 100%`.
  - Switching to accounts without a bill drew one frame with the old steps and crashed.
  - Close dates now lean apart instead of colliding, and the last date stays on screen.
- **Evidence** (`output/playwright/aperture/phase1/`):
  - `pairs/`: full-page Overview before and after at 1440, 1280, 390 and 360, for October, the bill excluded, November and a simulated result.
  - `before/`, `after/`: the whole journey.
  - Also `output/playwright/overview/outlook-*.png`.
- **Not verified:** Safari (the ripple animates the SVG `r` property), Firefox and a screen reader.

# Plaid Sandbox integration · November 29, 2026 (branch `feat/plaid-sandbox`, not deployed)

- **Productization pass, focused checks:**
  - `npm run build`: passed; no `PLAID_` value, key or token in `dist/`.
  - `plaid/verify.mjs` (Plaid stubbed): **65**. `plaid/server.mjs` (Plaid mocked): **16**.
  - Shared copy changed, so these ran too: `product/verify.mjs` **220**, `compare/verify.mjs` **88**, `connect-flow/verify.mjs` **401**.
  - Study B suites not rerun this pass: its code and the October figures it reads are unchanged. The bill-less wording applies only when `phoneBill` is 0, which never happens for Alex.
- **Alex's demo** (`product/capture.mjs`, 1440 and 1280, compared with `develop`):
  - The only changes are the intended "Checking after payment" label, on Review completed, the result, Overview after payment and the November result.
  - Pairs: `output/playwright/plaid/alex-label-pairs/`. Also a 7–25 px border anti-aliasing diff on Compare's invalid-amount screen, seen before.
- **Earlier pass:** the same suites plus `study-b/revision/journey.mjs` **132**, `study-b/central.mjs` **46** and `connect-flow/central.mjs` **52** passed.
- **Evidence** (`output/playwright/plaid/`):
  - `screens/`: entry, intro, Link stand-in, accounts connected, Overview, Card decision, Compare, Review, Review completed, result, My decisions, the no-bill/no-payroll case, the "can't be compared" case. At 1440 and 1280.
  - `video/plaid-journey.mp4`.
  - `reference-pr2/`: PR #2's original screens.
- **Not verified:** a live Plaid Sandbox connection (no keys here), a Vercel Preview, Safari, Firefox and a screen reader. The screenshots and recording use a labeled stand-in for Plaid Link.

# Homepage redesign · November 22, 2026 (uncommitted, not deployed)

- **Results:**
  - `npm run build`: passed.
  - `product/verify.mjs`: **220**.
  - `compare/verify.mjs`: **88**.
  - `connect-flow/verify.mjs`: **401**.
  - `study-b/verify.mjs`: **1033**.
  - `study-b/revision/journey.mjs`: **132**.
  - `study-b/central.mjs`: **46**.
  - `connect-flow/central.mjs`: **52**.
  - Scorer: **7/7**.
- **Homepage checks:**
  - real figures;
  - no source inventory;
  - "See how it works" goes to the story;
  - the disclosures are in place;
  - the WebP ribbon loads;
  - everything is visible under reduced motion;
  - no overflow at 1440, 1280, 390 or 360;
  - `?variant=B` keeps the old entry.
- **Evidence** (`output/playwright/homepage/`):
  - `before/` and `after/`: first viewport and full page at 1440, 1280, 390 and 360;
  - `pairs/`: before/after;
  - `direction-ribbon/` and `direction-editorial/`: the two hero directions at 1440 and 390;
  - `references/`: Mollie, Copilot and Origin captures.
- **Not verified:** Safari (`backdrop-filter` with the `-webkit-` prefix is included), Firefox and a real screen reader.

# Product journey completion · November 21, 2026 (uncommitted, not deployed)

- **Results:**
  - `npm run build`: passed.
  - `output/playwright/product/verify.mjs`: **187** passed at 1440, 1280, 390 and 360. It covers:
    - navigation, and Back/Forward and refresh;
    - October and November figures;
    - the buffer editor and its errors;
    - amount errors beside the field;
    - focus on every view;
    - saving, editing and deleting decisions, and Reset keeping them;
    - the check-in;
    - no overflow, and no focus under the fixed bar;
    - no product memory in Study A sessions.
  - `compare/verify.mjs`: **88**.
  - `connect-flow/verify.mjs` (Study A): **402**.
  - `study-b/verify.mjs`: **1033**.
  - `study-b/revision/journey.mjs`: **132**.
  - `study-b/central.mjs`: **46**.
  - `connect-flow/central.mjs`: **52**.
  - Scorer: **7/7**.
- **Study B pixels:** 50 screens against `study-b/revision/after` are 0 px apart from the two end pages' per-session receipts.
- **Evidence:** `output/playwright/product/`:
  - `after/` holds the full journey, 21 screens per width; `after/sheets/` has one sheet per width;
  - `pairs/` holds 52 before/after pairs;
  - `new/` holds 32 screens that didn't exist before.
- **Before:** 114–194 px of horizontal overflow on every screen after Connect at 390 and 360. **After:** none.
- **Not verified:** Safari, Firefox, a real screen reader. `output/playwright/verify.js` is the stale v0.2 checker (it targets a `device-screen` element the app no longer renders) and was not run; `product/verify.mjs` replaces it for this flow.

# Study B audit revision · November 21, 2026 (uncommitted, not deployed)

- **Keyboard walk** (`output/playwright/study-b/revision/focus.mjs`, both tools at 1440, 1280, 390 and 360):
  - **Before:** a focused control was hidden behind the action bar at 1440 ChatGPT, 1280 Nudge and ChatGPT, 390 Nudge and ChatGPT, and 360 ChatGPT. See `before-focus/focus-walk.json`.
  - **After:** 0 hidden.
- **Results:**
  - `study-b/verify.mjs`: **1033**.
  - `study-b/revision/journey.mjs`: **132**, on the production build: all four sequences, ChatGPT tab and return, submitted records.
  - `study-b/central.mjs`: **46**.
  - Scorer: **7/7**.
  - `connect-flow/verify.mjs`: **402**.
  - `compare/verify.mjs`: **88**.
  - `connect-flow/central.mjs`: **52**.
  - Product captures: **0 px** (16).
- **Pairs:** `output/playwright/study-b/revision/pairs/`. That's 90 changed journey screens and 6 keyboard-focus pairs. The Stop dialog and stopped page are at 1440 and 390.
- **Not verified:** Safari, Firefox, a real screen reader, and opening the real chatgpt.com (stubbed in the journey).

# Study B design pass · November 21, 2026 (uncommitted, not deployed)

- **Results:**
  - `npm run build`: passed.
  - `study-b/verify.mjs`: **1022 passed**.
  - `study-b/central.mjs`: **46 passed**.
  - Scorer self-test: **7/7**.
  - `connect-flow/verify.mjs`: **402**.
  - `compare/verify.mjs`: **88**.
  - `connect-flow/central.mjs`: **52**.
  - Product captures against `compare-simplify/refine/after`: **0 px** (16 captures).
- **Evidence:**
  - Every screen and state, in order: `output/playwright/study-b/journey/after/`. That is 25 per code at 1440 and 1280 for QA1 and QA2, plus QA1 at 390.
  - Contact sheets: `after/sheets/`. Before/after pairs: `journey/pairs/` (125).
  - The capture uses the production build with the collector stubbed, so the end page shows the submitted state; no page errors.
- **Not verified:** Safari, Firefox and screen readers.

# Study B, Milestone 5 revision · November 21, 2026 (uncommitted, not deployed)

- **Results:**
  - `npm run build`: passed.
  - `output/playwright/study-b/verify.mjs`: **968 passed** (dev server).
  - `output/playwright/study-b/central.mjs`: **46 passed** (API on an in-memory Upstash emulator; production build at 127.0.0.1:4177 with `/api/*` routed to the real handlers).
  - `scripts/study-b-score.mjs --self-test`: **7/7**.
  - Study A `connect-flow/verify.mjs`: **402**.
  - `compare/verify.mjs`: **88**.
  - `connect-flow/central.mjs`: **52**.
- **Pixels:**
  - **Product:** the 16 product captures are **0 px** against `compare-simplify/refine/after`.
  - **Study B, unchanged screens:** welcome, tool intro, post-tests and preference are 0 px. The dev end page differs only in the per-session receipt and file name.
  - **Study B, scenario presentation:** the situation section replaces the task, fact sheet and assumptions. Pairs are in `output/playwright/study-b/situation/pairs/`, at 1440, 390 and 360 for both topics and tools. After that change: Study B 968, submission 46, scorer 7, Study A 402, Compare 88.
  - **Study B, intentional changes:** baseline set label, term hint and researcher note, at 1440, 390 and 360. Pairs are in `output/playwright/study-b/milestone5/pairs/` and pixel counts in `milestone5/pixel-diff.json`.
  - **New end-page states:** `output/playwright/study-b/central/` (submitted, submitting, retrying, no collector, 390, researcher).
- **Not verified:** a live deployment and Upstash, a real tab-close beacon, Safari, Firefox and screen readers.

# Central study collection · November 10, 2026 (branch `feat/central-collection`)

- **What it does:**
  - Every event is written locally first, then `src/connect/sync.ts` uploads it (production builds only) to `POST /api/study`, a Vercel Function backed by Upstash Redis through its REST API, with no SDK.
  - The token-protected `GET /api/study-export` returns JSON, Summary CSV or Events CSV in the in-app formats.
  - `src/connect/study-core.js` holds the event allowlist and the summary logic, shared by the app and the server.
  - Participant UI, choices, consent A/B and calculations are unchanged.
  - The end page says “already saved” once uploaded, and keeps the download as a fallback.
  - The researcher panel separates *This device* from *Central records*.
- **Local tests:**
  - `npm run typecheck`, `npm run build`: passed.
  - `verify.mjs`: **402** (dev server; uploads off there). `stash@{0}` suite: **325/325**.
  - `central.mjs`: **52 checks**. They run the real function code against an in-memory Upstash emulator, then the production build in Chrome with `/api/*` routed to it.
  - **API checks:** idempotency, out-of-order and stale replays, write-once identity and closure, a session claimed by another code (409), 17 invalid payloads (422), malformed JSON (400), oversize (413), method (405), rate limit (429), storage outage (503), environment namespacing, no IP storage, and export auth (401, token in URL 400, lockout 429, not configured 503).
  - **Export checks:** formats, scope and no-store.
  - **Browser scenarios:**
    - no backfill;
    - a new session;
    - #19, #10 and the #18 funnel;
    - exact central copy;
    - refresh;
    - offline then resync;
    - late replays;
    - end page saved state and download;
    - restart closure;
    - abandonment;
    - exit beacon;
    - two devices and codes;
    - internal and non-study codes never sent;
    - collector down: journey still completes and the end page recovers;
    - QA exclusion.
- **Not yet done:** live testing against real Upstash, which needs the Vercel storage and `EXPORT_TOKEN` configured; `central-live.mjs` is ready for it.

# Study readiness audit · November 10, 2026

Branch `feat/connect-integration` (upstream is `origin/feat/authorization-study`: push only with an explicit target).

- **Data collection:** browser-local only (`localStorage` log, `sessionStorage` tab session). There is no network call in `src/`, and verify asserts zero external requests. **There is no central collection.**
- **Summary additions (derived; no new events):**
  - `testSession` (code 999 or no code);
  - `reachedConnectIntro` (the overall #18 denominator);
  - `declinedAt` (`intro` | `providers` | `consent`);
  - `lastEvent` and `lastEventAt` (where an incomplete session stopped).
- **Hosting:** `package.json` pins `engines.node` to `22.x` for Vercel.
- **Links:** `scripts/participant-links.mjs` and `docs/participant-links.md` give Runner A P01–P10, Runner B P11–P20 and the QA code 999.
- **Docs:**
  - Corrected the spec branch name and the “Before we begin…” wording.
  - Corrected the #10 preview layout, test counts and the #18 denominators.
  - Added the old-session exclusion procedure and the push warning.
  - The runner guide gets the QA code 999, Runner A/B, export field names and the end-page fallback.
- `npm run typecheck`, `npm run build`: passed. `verify.mjs`: **402 checks passed**. `stash@{0}` suite: **325/325**.
- **Production build (vite preview, clean browser):**
  - `p=01`, `p=02`, `p=999` and `p=999&finish=1` load directly and survive a refresh.
  - A full 999 run reaches the Overview; the end-page file and the researcher Summary CSV contain all three choices, the variant and the funnel fields.
  - A new code starts fresh.
  - No failed or external requests, no errors.

# #10 interaction-model previews · November 10, 2026

Desktop Chrome via Playwright at 1440 × 900 and 1280 × 800.

- **Changes:**
  - #10 titles and descriptions now sit above the previews.
  - Understand: two options, a dotted “cash buffer” term with a real tooltip, “Why this matters”, and the user’s pick.
  - Automate: detect → rules → sending → “Payment sent”, with no human step.
  - 6 s loops, still under reduced motion.
  - Card selection now ignores the first 500 ms, so a double-click on #19’s Continue can’t pick a #10 card.
- **Checked:**
  - Both cards are 339 × 383 at both sizes.
  - The #10 card ends at 736 px, so 1280 × 800 has no page scroll.
  - The cards don’t move while animating.
  - The tooltip shows on hover and keyboard focus.
- `npm run typecheck`, `npm run build`: passed. `verify.mjs`: **399 checks passed**. `stash@{0}` suite: **325/325**.
- Frames: `output/playwright/connect-flow/study-journey/support-previews/` (t = 0, 2.4, 3.4, 4.3 s; hover; selected; reduced motion).

# Pre-test readiness · November 10, 2026

Branch `feat/connect-integration`. Desktop Chrome via Playwright at 1440 × 900 and 1280 × 800.

- **Changes:**
  - #10 previews rebuilt from the same parts. Understand adds Nudge’s “Why this matters” note; Automate shows preferences → plan → review, with nothing paid.
  - “Before we begin…” gets new copy and a small CSS loop that is still under reduced motion.
  - Participant links `/link-test?p=NN`: one session per code, researcher restart, an end page with the participant’s own study file, and `participantId` in exports.
  - Vercel and Netlify config (not deployed).
- `npm run typecheck`, `npm run build`: passed.
- `verify.mjs`: **391 checks passed**, zero page or console errors, zero external requests.
  - **New checks:**
    - Missing or invalid codes.
    - A full journey for code 01.
    - Reload and reopen keep the session.
    - Codes 02 and 01 stay isolated in the same tab and in a new tab.
    - The end page downloads the participant’s own file and records nothing.
    - Variant change and restart.
    - Export participant codes in the summaries and the CSV.
    - #10 fairness: the same parts, accents and size.
    - Preface reduced motion.
  - Unchanged and passing: consent A/B, the CTA and the #18 event order.
- **Production build** (`vite preview`): `/link-test?p=01`, `/link-test/?p=02`, `?experiment=linking` and `/link-test` (notice) load with no failed requests or errors.
- `stash@{0}` desktop suite: **325/325**.
- Screenshots: `output/playwright/connect-flow/study-journey/pretest/`.

# Study onboarding refinement · November 10, 2026

Branch `feat/connect-integration`. Desktop Chrome via Playwright at 1440 × 900 and 1280 × 800.

- **Changes:**
  - “Before we begin” (one compact card, once per session) now sits between Get started and #19.
  - #19 previews redrawn: an “All accounts” dashboard with three sections, against two separate account screens. Both show exactly the same four facts.
  - #10 sketches redrawn as mirrors: Nudge’s mark in both, one cursor and one small action each, no check badges or violet borders.
- `npm run typecheck`, `npm run build`: passed.
- `verify.mjs`: **365 checks passed**, zero page or console errors.
  - **New checks:**
    - Preface copy, single action, once per session, shown again after a reload before Continue.
    - #19 facts identical in both previews; dashboard vs separate-screen structure; equal size.
    - #10 structure, Nudge’s mark in both, no badges or violet borders, no payment wording.
  - Existing checks are unchanged and pass: consent A/B, the CTA, handoff and reveal events, resume and no-repeat.
- `stash@{0}` desktop suite: **325/325**.
- Screenshots: `output/playwright/connect-flow/study-journey/onboarding/`.

# Study journey refinement · November 9, 2026

Branch `feat/connect-integration`. Desktop Chrome via Playwright at 1440 × 900 and 1280 × 800.

- **Changes:**
  - The study welcome gets a “What Nudge works with” panel (four plain rows) under the illustration.
  - #10’s sketches are redrawn to equal weight: A vs B with a cursor picking B, and preferences → Nudge.
  - Skip on #19 and #10 uses neutral secondary text.
  - The session key is now `-v2`.
- **#19 skip, found and fixed:**
  - **Cause:** a tab still holding a pre-restructure session (with its old post-setup #19 events) went from Get started straight to #10.
  - **Fix:** with the new session key, such a tab starts a fresh session at #19.
  - **Checked:** the new-session sequence Get started → #19 → #10 → intro passes. So do the resume after a reload, and the no-repeat after Back.
- `npm run typecheck`, `npm run build`: passed.
- `verify.mjs`: **342 checks passed**, zero page or console errors.
  - **New checks:**
    - The welcome panel rows.
    - #10 sketch structure: equal size, static, no sentences.
    - Skip color, hover and focus ring at both sizes.
    - The old-session fresh start.
  - The no-clipping check now ignores intentional overhangs (badges, cursor) but still catches clipping and anything spilling out of a card.
- `stash@{0}` desktop suite: **325/325**.
- Screenshots: `output/playwright/connect-flow/study-journey/refined/`.

# Study journey restructure · November 9, 2026

Branch `feat/connect-integration`. Desktop Chrome via Playwright at 1440 × 900 and 1280 × 800.

- **Changes:**
  - Study sessions run Welcome (*Get started* only) → #19 view choice → #10 decision-support choice → #18 Connect flow → sample accounts → Overview.
  - #19 and #10 share one two-card choice layout.
  - The old post-setup #19 task is removed.
  - The flow outside study sessions is unchanged.
- `npm run typecheck`, `npm run build`: passed.
- `node output/playwright/connect-flow/verify.mjs`: **324 checks passed**, zero page or console errors, zero external requests.
  - **New checks:**
    - Welcome copy and a single action.
    - #19 and #10 copy and previews; whole-card and keyboard selection.
    - Order, position and change count recorded; double-click safety; skips.
    - No repeat after Back or a reload; no #19 after demo setup or declining.
    - Summary and export fields for all three decisions.
    - Layout, targets, contrast and no page scroll for the welcome, #19 and #10 at both sizes.
  - Consent A/B, the CTA, the handoff dialog and the reveal checks are unchanged and pass.
- `stash@{0}` desktop suite: **325/325**.
- Before/after: `output/playwright/connect-flow/study-journey/{before,after}/` (welcome, #19, #10 at both sizes).

# Connect flow final pre-test polish · November 9, 2026

Branch `feat/connect-integration`. Desktop Chrome via Playwright at 1440 × 900 and 1280 × 800.

- **Changes:**
  - Institution logos (local Simple Icons marks) in the picker, beside the Data Access title and in the handoff dialog. Capital One, Charles Schwab, Citi, Fidelity and PNC keep the generic icon.
  - B’s panel is reduced to two points (Bank sign-in, Your choice) with no note.
  - Details no longer repeats the summary or the purpose sentence.
  - The handoff dialog is restructured: “Account connection”, Nudge → institution, “Continue to {Institution}”, one sentence, one privacy line, Cancel / Continue.
- `npm run typecheck`, `npm run build`: passed.
- `node output/playwright/connect-flow/verify.mjs`: **269 checks passed**, zero page or console errors, zero external requests.
  - **New checks:**
    - Logos load from local files, and the fallback icon shows.
    - The consent and dialog logos are present.
    - The exact dialog text; no bullets or loaders.
    - Keyboard: focus starts on the title; Tab goes Cancel → Continue and stays in the dialog; Enter on Continue reaches the reveal at both sizes.
    - The exact B copy, with no repeated view-only line.
- **Dialog shift fix:** at window heights below 829 px, the picker and consent pages scrolled by up to 29 px, because of the spacing below the card. On a Mac showing classic scrollbars, the dialog's scroll lock removed that scrollbar and shifted the page 7.5 px. The spacing below fixed-height cards now shrinks to what the viewport leaves. The page no longer scrolls, and nothing moves under the dialog. This was measured with classic scrollbars at 1280 × 800, 1280 × 795 and 1280 × 720. The visible screens are byte-identical at both test sizes. `verify.mjs`: **277 checks passed**.
- **Consent fit, all 10 institutions at both sizes:** no body scroll. A has 150 px spare and B has 40 px; American Express no longer overflows in B. The CTA is identical in A and B for each institution.
- Overview, Card decision and Compare: **0 px**. `stash@{0}` desktop suite: **325/325**.
- Screenshots: `output/playwright/connect-flow/pretest-polish/` (picker, consent A/B, dialog; both sizes).

# Connect flow ready for participant testing · November 9, 2026

Branch `feat/connect-integration`. Desktop Chrome via Playwright at 1440 × 900 and 1280 × 800.

- **Changes:**
  - The teammate’s timed loader is replaced by a user-controlled handoff dialog (Continue / Cancel / Escape).
  - The three-round #19 is replaced by one exploratory view-choice task, reached after the reveal or after declining.
  - In study mode, *Not now* continues with sample data.
  - Export summary fields and a *Summary CSV* are added.
- `npm run typecheck`, `npm run build`: passed.
- `node output/playwright/connect-flow/verify.mjs`: **256 checks passed**, zero page or console errors, zero external requests.
  - The primary event is stored at the CTA.
  - `prototype_reveal_shown` is written only after the reveal is in the DOM.
  - Cancel and Escape return to consent with no reveal; repeats are not conversions.
  - #19 is reached on all four paths; both views work; the answer is double-click safe; skip works.
  - Exports pass, and layout, targets and contrast pass for the dialog and #19 at both sizes.
- Overview, Card decision and Compare: **0 px** against the base commit.
- `stash@{0}` desktop suite (scratch copy): **325/325**.

# Connect consent and sample-account spacing · November 8, 2026

Desktop Chrome via Playwright at 1440 × 900 and 1280 × 800 only.

- **Changes:**
  - Data Access uses a 12/20/16/16/12 px section rhythm in both variants; B's panel padding is 12 px vertical.
  - Sample Accounts has 12 px row padding and more space before the list, uses neutral “Required for the card-payment scenario” notes, and avoids repeated “demo” wording. The Intro and Picker are unchanged.
- `npm run typecheck`, `npm run build`: passed. `verify.mjs`: **216 checks passed**, zero page or console errors.
  - **Consent CTA:** identical in A and B for every institution at both sizes.
  - **Variant B fit:** about 9 px spare for Chase, Capital One, Bank of America and Charles Schwab. With American Express it overflows about 11 px and the body scrolls; the footer is unaffected.
  - **Variant A:** keeps about 164 px of free space above the footer.
- Overview, Card decision and Compare: **0 px**.
- Before/after: `output/playwright/connect-flow/spacing/{before,after}/` and `spacing/REVIEW.html`.

# Connect flow intro spacing and study copy · November 8, 2026

Desktop Chrome via Playwright at 1440 × 900 and 1280 × 800 only.

- `npm run typecheck`, `npm run build`: passed.
- `node output/playwright/connect-flow/verify.mjs`: **214 checks passed**, zero page or console errors, zero external requests.
  - **New checks:**
    - In study sessions there is no “demo”, “sample”, “prototype” or “fictional” text from the entry through Data Access (Details open, A and B), and the header label is hidden.
    - The intro card is 609 px at both sizes, fits its content and shares its top edge with the picker.
    - *Explore without connecting* shows the fictional-sample-data disclosure, brings back the label, and reads “Your sample accounts are ready”, never “connected”.
  - **Still passing:** consent CTA parity in A and B, Details readability, events, export, and the outside-study copy.
- Overview, Card decision and Compare: **0 px** against the base commit. The non-study entry's diff is unchanged from before this patch.
- `stash@{0}` desktop suite (scratch copy): **325/325**.
- **Evidence:** `after/{1440,1280}-link-0-entry-study.png` (new) and `after/{1440,1280}-link-1-intro.png`.

# Connect flow consent cleanup · November 8, 2026

Desktop Chrome via Playwright at 1440 × 900 and 1280 × 800 only.

- **Changes:**
  - Study sessions hide the header demo label on the intro, picker and Data Access steps and drop the consent footer note; both return or stay outside study mode.
  - The consent title is now “Review access for {Institution}” (26 px, violet name).
  - The card is fixed height with a scrolling body.
- `npm run typecheck`, `npm run build`: passed.
- `node output/playwright/connect-flow/verify.mjs`: **204 checks passed**, zero page or console errors, zero external requests.
  - **Labels:** hidden before the reveal and visible from it.
  - **Consent CTA:** identical in A and B, in study and preview mode, at both sizes.
  - **Expanded Details:** last line 24 px above the footer, and the footer doesn't move.
  - **Unchanged:** events, the one conversion per session, the researcher export and the demo path.
- Overview, Card decision and Compare: **0 px** against the base commit.
- `stash@{0}` desktop suite (scratch copy): **325/325**.
- **Known gap:** in variant B, long institution names (Bank of America, Charles Schwab, American Express) make the Data Access body scroll by 15–35 px at default; Chase fits. The footer stays identical.
- **Bug fixed during verification:** the new consent wrapper first used the class `.consent`, which collides with the entry's disclosure style. It is now `.link-consent`.
- **Evidence:** only the touched study-mode screens were recaptured: `after/{1440,1280}-link-{1,2,3,4}-*.png`.

# Connect flow final desktop polish · November 8, 2026

Desktop Chrome via Playwright at 1440 × 900 and 1280 × 800 only.

- **Copy and layout changes:** the picker’s status text, partnership disclaimer and prototype no-results copy are removed; the intro’s prototype line is removed; the intro card is widened to 760 px with a lavender/apricot illustration stage; the consent summary gets lavender icon circles; variant B’s panel gets an apricot wash.
- `npm run typecheck`, `npm run build`: passed.
- `node output/playwright/connect-flow/verify.mjs`: **191 checks passed**, zero page or console errors, zero external requests.
  - New: no status note or prototype label on the picker, intro without a prototype label, the one consent note before the reveal.
  - Still checked: consent B fits the card with the CTA identical to A at both sizes.
- Overview, Card decision and Compare: **0 px** against the base commit at both sizes.
- The `stash@{0}` desktop suite (scratch copy, same two entry edits): **325/325**.
- Only the touched screens were recaptured: intro, picker states, consent A/B (`output/playwright/connect-flow/after/{1440,1280}-link-{1,2,3,4}-*.png`).

# Connect flow desktop refinement · November 8, 2026

Target: `feat/connect-flow`. Desktop Chrome via Playwright at 1440 × 900 and 1280 × 800 only; mobile is out of scope for this refinement and was not captured or tested.

- `npm run typecheck` and `npm run build` passed.
- `node output/playwright/connect-flow/verify.mjs`: **188 checks passed**, zero page or console errors, zero external requests.
  - Existing demo path and money checks.
  - Intro identical in A and B, with its exits.
  - Picker: five popular rows, search, no-results, single choice, keyboard.
  - Consent: compact summary, details on request, A/B essentials identical, **CTA rectangle identical in A and B at both sizes**.
  - Primary event stored before the reveal renders, one conversion per session; reveal without inputs or redirect.
  - Demo setup, Overview unchanged, event privacy and schema, assignment, researcher export.
  - Each step fits its card with the footer in view; 44 px targets; rendered contrast ≥ 4.5:1.
- Pixel diff against the base commit at both sizes: Overview, Card decision and Compare **0 px**. The entry's diff is unchanged from the first round.
- The `stash@{0}` desktop suite, run from a scratch copy with the two entry-copy edits noted below: **325/325**, zero runtime errors.

Screens: `output/playwright/connect-flow/after/{1440,1280}-link-*.png`. The first round's phone-width flow captures were removed because they showed the superseded layout; its mobile results below no longer describe the flow UI. Details: `docs/connect-flow-handoff.md`.

# Connect flow skeleton · November 8, 2026

Target: `/Users/lionheart/Desktop/Nudge-rev`, branch `feat/connect-flow`. Checks ran on a separate dev server at `127.0.0.1:4173`. The base commit `2372b36` was served from a scratch copy on `4175` to capture the before set. Desktop Chrome via Playwright.

- `npm run typecheck` and `npm run build` passed.
- `node output/playwright/connect-flow/verify.mjs`: **266 checks passed**, zero page or console errors, zero requests beyond the local server.
  - Existing demo path and money: $540, $485, $5 short; $55 without the bill; below-zero guard; $35 minimum; $340 → $140/$145; $280 → $260/$200/$205; Reset.
  - Institution search, filters, multi-select, undo and focus; persistence through Back, Not now and the reveal.
  - Consent: A and B have identical essentials and the same CTA rectangle; B is phrased as planned.
  - The primary event is stored before the reveal renders, with one conversion per session.
  - Reveal has no inputs and no redirect; sample accounts are fictional.
  - Event privacy and schema; random and fixed assignment; researcher JSON/CSV export.
  - At 1440, 1280, 1024, 390, 374, 360 and 320 px: no overflow, 44 px targets, rendered text contrast ≥ 4.5:1.
- Pixel diff with `output/playwright/connect-flow/capture.mjs` at 1440, 1280, 390 and 360 px: Overview, Card decision and Compare **0 px**. Connect and Connected change only in the intended entry buttons and copy.
  - The first before set was redone because two images were taken in the same frame as a DOM change. The script now waits two animation frames.
- The Nov 6 desktop regression suite in `stash@{0}` (not applied) was run from a scratch copy: **325/325**, zero runtime errors at 1440 and 1280. The copy targets 4173, writes only to scratch, and has two spec-mandated entry edits (demo button name, disclosure text).
- The in-repo `output/playwright/verify.js` is the retired v0.2 phone suite. It already fails on the base commit at “Home states the conditional shortfall once”, so it was not updated.

Not verified: Safari, Firefox, real devices, screen readers, participants. Evidence: `output/playwright/connect-flow/` (`before/`, `after/`, `results.json`). Details and limitations: `docs/connect-flow-handoff.md`.

# Desktop quality pass · November 6, 2026

Final production build passed. Playwright passed 325 assertions with zero page or console errors. Full desktop captures cover 1440 × 900 and 1280 × 800. Continue to Overview measured 2613.5ms and 2608.7ms before the change, then 13.6ms and 17ms respectively in the final compact and wide runs. The final source-label and screenshot check reported zero browser errors. Evidence: /Users/lionheart/Desktop/Nudge/output/playwright/quality-2026-11-06/QA.md.

# Nudge brand refinement · November 6, 2026

Production build passed. The existing Playwright suite passed 341 checks with zero page or console errors. New assertions cover vertical Overview scrolling, source disclosure, the default shortfall, removal of the phone expense and recalculation using the selected draft. The default projected balance is −$5, excluding the phone bill gives $55, and a $340 draft with the bill included gives $140.

Captured Loading, Overview at the top and bottom and at full length, Card Decision, Compare, selected Compare and the detailed explanation at 1440×900 and 1280×800. Both captures used the local React app on port 4174. The capture run reported zero browser errors. Evidence: /Users/lionheart/Desktop/Nudge/output/playwright/brand-2026-11-06/REVIEW.html.

# Nudge final visual refinement — November 5, 2026

## Final visual refinement — November 5, 2026 (ready for review)

This pass follows the latest narrowly scoped visual brief. The shared desktop foundation is now oyster white (`--entry-ivory: #FAFAF8`; the existing token name is retained). Supporting neutral surfaces and rules are cleaned to `#F2F2EF` and `#DCDCD7`. Violet, ink, financial semantic colors, typography and the supplied Hero B bytes are preserved. Card Decision retains only the preceding localized lavender wash; no full-page gradient is added.

Loading now shows one meaningful status, “Preparing your financial overview,” one indeterminate progress element and the unchanged scripted-analysis disclosure. It has the same oyster base, Instrument Sans and Nudge header. The original 2.6-second transition is unchanged; no percentage or simulated completion estimate is presented. Reduced-motion users receive a static progress segment.

Overview, Card Decision and desktop Compare reuse the existing Header vocabulary: wordmark, existing destinations, current-page indication and the same actionable demo-data status. Compare identifies its current step and uses the existing Overview / Card decision / Reset handlers. Its previous compact back row remains available at narrow widths. No reducer, route or decision rule changes. Overview header geometry is unchanged; Card Decision header padding is aligned with it. Compare gains the shared header and a small spacing correction to keep its summary and disclosure clear of the footer.

Default Compare learning summaries explain the cash-versus-unpaid-balance trade-off without repeating displayed amounts. Custom exploration still explains the incremental difference from the suggestion. All branch conditions, calculations, validation, selection-versus-inspection behavior, on-demand reasoning and safety disclosures are preserved. Only brief summary copy in `learningSummary` changes; `outcome`, scenario data, `explain`, interest disclaimer and the reducer are byte-identical.

Verification: final TypeScript / Vite build passed; the updated existing Playwright CLI suite passed 335 checks with zero page/console errors. Two existing focus assertions now wait for their requestAnimationFrame focus restoration; application focus behavior was not changed. Twenty rendered text-contrast checks passed, minimum 5.03:1. Actual before/after captures cover Connect, Loading, Card Decision, Compare and Overview at 1440×900 and 1280×800, plus existing custom, learning, review and completion states. Final capture run reported zero browser errors. Connect/Connected headline, Hero, source/action geometry and all measured Overview section/row/header rectangles are identical before and after at both sizes. Default Compare learning ends at y=680.09, above the 1280×800 footer at y=719. Completion remains 676px tall with Done visible.

Evidence: `/Users/lionheart/Desktop/Nudge/output/playwright/final-refinement-2026-11-05/HANDOFF.md` and `REVIEW.html`. No added assets, dependencies, mobile-specific redesign, commit, deployment or baseline promotion. Desktop Chromium was inspected; this is not a new cross-browser or full mobile validation. Stop here for visual review. Earlier entries below describe prior phases and palettes.

---

# Desktop visual consistency — November 5, 2026

Target: `/Users/lionheart/Desktop/Nudge-rev` at port 4174. User approved the existing Overview structure and requested a visual-only consistency pass.

- Final `npm run build`: passed (TypeScript and production bundle).
- `node output/playwright/verify.js`: 303 passed, zero page/console errors. All existing financial, custom-input, bill-assumption, selection-vs-inspection, learning, keyboard focus, review, simulation, reminder, reset and navigation coverage remains. The obsolete Compare font-exclusion expectation was updated to require the Overview font; added checks verify matching ink/base/action/divider colors and the localized Decision wash.
- `verification/contrast.mjs`: 13 rendered contrast checks passed. Minimum ratio is 4.9963:1 across support text, selected values, positive results, negative-cash warning, learning copy/actions, primary actions, Review disclosure/value and Completion reminder/result. Disabled controls are not included in this normal-text contrast claim.
- Actual before/after captures cover both 1440×900 and 1280×800. Default and selected Compare, custom amount, learning, Review, Completion and return were captured with settled explanation animations. Decision, selected Compare, Review and Completion were visually inspected at the compact size; Decision, Compare and Overview were also inspected at 1440.
- Approved Overview is pixel-identical at both sizes. Connect1280 and both connected frames are pixel-identical; Connect1440 differs by 460 raster pixels around the existing right-side artwork/source region, so no blanket exact-Connect claim. Its source, style rules and asset bytes are unchanged.
- Card Decision differences stop at y=354; there are zero changed pixels below y=360. Background samples at y=300 and y=600 are exactly #f8f6f0. The new wash is confined to at most 960×260px and uses lavender only, with no blue/cyan layer.
- Compare's aligned consequence rows match at 0px across options. Default learning ends at y≈672, above the 1280 footer y=719. Choices remain at least 44px. Completion geometry remains exactly 676px; Done is visible at both sizes, including saved reminders. Financial amounts and safety copy remain fully verified.
- Source hashes confirm every application .ts/.tsx file unchanged. Only three app stylesheets changed; test expectations and documentation were updated. Two new surface tokens derive from existing colors; existing palette values are unchanged.
- No new phone-layout, Safari/Firefox, physical-device, screen-reader-speech or native zoom verification. Existing narrow Connect checks still pass; this batch is intentionally desktop only. No image generation, new assets/libraries, features, real financial actions, commit, deployment or baseline replacement.

Evidence: `/Users/lionheart/Desktop/Nudge/output/playwright/surface-2026-11-05/HANDOFF.md`.

---

# Overview hierarchy refinement — November 4, 2026

Target: `/Users/lionheart/Desktop/Nudge-rev` on port 4174. Evidence is in the original Nudge workspace at `output/playwright/overview-refinement-2026-11-04/`.

- `npm run build`: passed after final source changes.
- Updated existing `output/playwright/verify.js`: 291 assertions passed, zero console/page errors. New checks cover section order, attention separation, explicit prediction/confirmation labels, source retention, right-aligned monetary columns, 32px section gaps, decorative icons, 44px controls and Compare type hierarchy. All prior arithmetic, input guard, selection/inspection, learning, review, reminder, reset and navigation checks remain.
- `verification/final-layout.mjs`: 27 passed, zero runtime errors. After the final small bottom-padding correction, default / confirmed / excluded / completed Overview fit at both desktop sizes without scrolling; CTA and safety disclosure remain visible. The focus check waits for the existing requestAnimationFrame callback, and the reminder selector is scoped to the active completion dialog.
- Rendered contrast checked for supporting text, predicted-status badge, shortfall and primary action: minimum 5.0149:1. Text accompanies status color; decorative category icons are aria-hidden. Confirmation retains existing Change/Yes focus behavior.
- Actual before/after screenshots cover the full journey at 1440×900 and 1280×800. Overview, Discovery and Compare were visually inspected; an independent reviewer found no material visual issues in these three screens. The main Overview screenshots and four-state captures are final. Account and activity amount right edges differ by less than 1px. Section gaps measure 32px.
- Connect and Connected source/asset bytes are unchanged. Captured Connect1440 and Connected1280 are exact; the other two frames have small raster differences (495 and 512 pixels). No blanket zero-pixel claim. Returned-result screenshots are exact at both sizes. Review/Completion screenshots include the intentionally restyled Compare behind their dialogs; modal geometry remains unchanged at 676px for completion, with Done fully visible. Exact whole-image differences are recorded in `verification/visual-comparison.json`.
- Hash evidence confirms no change to model.ts, data.ts, flow.ts, learn.ts, Connect/Hero, Header/App navigation, Workspace markup, Learn, Review, Tip or Dialog. The only shared component edit adds an Overview presentation to the existing PhoneBill controller. A single new layout token is used only by Overview. Source scope is recorded in `verification/source-scope.json`.
- Impeccable's mechanical layout scanner was unavailable (no-download launcher probe exited 127). Manual source and rendered checks were used; no clean automated detector result is claimed. UI UX Pro Max checks were limited to status clarity, contrast, keyboard focus and targets, not palette/style selection.
- No new mobile or responsive design work, cross-browser/physical-device or screen-reader-speech validation. Existing narrow Connect regression checks still pass. No commit, push, deployment, baseline promotion, library install or image generation.

Stop after this desktop review. Evidence: `/Users/lionheart/Desktop/Nudge/output/playwright/overview-refinement-2026-11-04/HANDOFF.md`.

---

# Financial Overview verification — November 4, 2026

Target: `/Users/lionheart/Desktop/Nudge-rev`, served at `http://127.0.0.1:4174`. User requested one new financial overview integrated into the existing desktop flow. Original `/Users/lionheart/Desktop/Nudge` application source is untouched; evidence is stored there.

- `npm run build` passed after the final source changes (TypeScript + Vite production bundle).
- `node output/playwright/verify.js`: 270 assertions passed, zero console/page errors. Existing suite retained; navigation helper enters Overview then Discovery. Added coverage verifies shared bill confirmation/exclusion, $5 → $55 recalculation, both account labels, known dates, current nav state, definition keyboard focus, custom draft and selection retention, completed balances, local reminder, result links and reset.
- Both 1440×900 and 1280×800 default Overview frames fit without horizontal or vertical page scrolling; the primary action and simulation disclosure are visible. Navigation targets measure at least 44px high. Actual screenshots were visually inspected, including completed Overview and unchanged Discovery content.
- The existing arithmetic and safeguards pass: custom $340 with phone bill included produces $200 checking after payment / $140 before payday / $145 unpaid; excluding the phone bill gives the $340 buffer suggestion. $480 remains valid at zero projected cash; $481 is blocked. Full $485 payment with bill excluded yields $55 / $55 / $0. Overview derives these values from the existing calculator; no new fixture amounts.
- Before/after full-flow captures cover Connect, Connected, analysis, Discovery, Compare, custom amount, learning, Review, Completion, reminder and returned result at both sizes. Connect/Connected match at zero pixels. Discovery and returned-result differences are confined to the added navigation. Compare has its intentional back-label change and animation timing differences; full-screen downstream captures are not claimed pixel-identical. Review/Completion geometry remains 676px, with Done visible at both sizes. Exact image differences are in `verification/visual-comparison.json`.
- Hash comparison confirms `model.ts`, `data.ts`, glossary, Connect and Hero, Discovery, Review, Learn, PhoneBill, Tip, Dialog and existing styles/tokens are unchanged. Source changes are limited to the new Overview/style, App render/focus integration, reducer navigation, Header nav, Workspace back label, test and documentation.
- Existing narrow Connect checks still pass. No new Overview mobile, Safari, Firefox, physical device, screen-reader speech or native browser zoom validation was performed. The app continues to use its existing in-memory reducer navigation; no browser-history routing or persistence was added.

Evidence: `/Users/lionheart/Desktop/Nudge/output/playwright/overview-2026-11-04/HANDOFF.md`.

---

# Connect final polish — November 3, 2026

Scope: one application stylesheet (`src/styles/discovery.css`), desktop Connect selectors only. No component, content, behavior, asset, token sheet, Dashboard or Compare implementation changes.

Actual browser captures: A solid ivory / B local lavender glow, both 1440×900. Hero bounding box changes from 534.617×264 to 470.463×232.320 pixels (12% reduction). Headline, CTA and account-area rectangles remain identical to before. A/B text and measured rectangles are identical; both images were visually inspected. Source surface is slightly lighter, with the same structure and spacing.

`npm run build` passed. The existing regression was run through a copied evidence entry point (original test file unchanged): 222 assertions passed, zero console/page errors. Capture checks additionally exercise keyboard definition opening / Escape / restored focus, connecting / Continue, Dashboard and Compare. Hero asset and all application source files except the scoped stylesheet match pre-task hashes.

Downstream screenshots: Compare is pixel-identical. Dashboard has 7,928 differing background pixels with a maximum per-channel delta of 1/255, confined to the existing gradient; no strict zero-pixel Dashboard claim. Its source and style rules were unchanged. No new mobile/physical-device, Safari, Firefox, screen-reader or native-zoom validation in this desktop visual pass. No deployment, commit, baseline promotion, image generation or global design-system extension.

Evidence: `/Users/lionheart/Desktop/Nudge/output/playwright/connect-polish-2026-11-03/REVIEW.md`.

---

# Connect + Dashboard pair verification — October 30, 2026

Target: `/Users/lionheart/Desktop/Nudge-rev` at `http://127.0.0.1:4174`. Evidence: `/Users/lionheart/Desktop/Nudge/output/playwright/hero-dashboard-2026-10-30/`.

- Initial inspection confirmed the previous Connect still used an inline two-path arch SVG. It now uses the supplied Hero B PNG as an image. Attachment / copied file / browser response share SHA-256 `0a1224d70c078a68c038854cd170b74178741a16110a3e5e8aa3c5592c429e67`; native dimensions are 1448×1086, RGBA, 1,022,390 bytes. No image edits or generation. Desktop `object-fit` uses the asset's transparent margins; colors and alpha remain original.
- `npm run build`: passed. `node output/playwright/verify.js`: 222 passed, zero page/console errors. Existing calculation, custom amount, negative-cash guard, phone bill, term learning, selection, review, simulation, reminders and reset checks retained.
- `verification/pair-check.mjs`: 16 passed. 1440×900 and 1280×800: both default pages and connected state fit without unnecessary scrolling; action targets and account sources fit; finding precedes timeline; prediction wording remains explicit. Final screenshots were visually inspected as a pair.
- Before/after screenshots cover Connect and Dashboard at both requested sizes. Supplementary full-flow captures confirm downstream scope. Of 14 downstream comparisons, 12 are exact; Compare alone differs in the existing 700ms `explain-change` background animation region (2 pixels at 1280; 42,503 at 1440). This is not claimed as strict zero-pixel equivalence. All underlying Compare/Review/Completion/Return and shared learning/style/calculation files are byte-identical; entry font inheritance is explicitly blocked and tested while the workspace is open.
- Contrast: ink >=12.45:1, supporting text >=5.13:1, violet >=5.34:1 across all entry surface colors; CTA white on violet 6.68:1. The large orange finding is >=4.33:1 (large text threshold 3:1). Small orange warning text is below the gradient and independently checked against the rendered ivory background at both sizes (see `verification/contrast.json`).
- New desktop rules are in `@media (min-width: 961px)`; existing narrow-screen layouts remain. The existing suite's narrow Connect assertions still pass, but no new mobile-specific redesign or physical-device QA was performed. Safari, Firefox, screen-reader speech and native browser zoom are not verified in this iteration.
- No new library, account connection, real payment, generated image, added UI section, copy/terminology change, commit, push, deploy or baseline replacement. Stop here for visual review.

---

# Connect-only visual verification — October 30, 2026

Target: `/Users/lionheart/Desktop/Nudge-rev` at `http://127.0.0.1:4174`. The original Nudge app source was not edited. Concept 1 is a composition reference, not a pixel target; the attachment's future Compare guidance was not implemented.

- `npm run build`: passed (TypeScript and Vite production output).
- `node output/playwright/verify.js`: 218 passed; no page or console errors. This reuses the existing 174 checks and adds 44 focused Connect checks, including loaded font glyphs, exact copy, all seven term entries, focus restoration, responsive width and no downstream font leakage.
- Evidence `verification/visual-check.mjs`: 18 passed. Welcome / connecting / connected / reset, keyboard focus, six widths and two zoom-equivalent cases. Screenshots were viewed after capture. Spacing token substitution was verified at zero changed pixels on 1440px Connect.
- Font: official Instrument Sans upright variable, locally served. Chrome reports custom Instrument Sans glyphs in the headline. The existing wordmark font is preserved. Font source revision and OFL are bundled.
- Contrast: measured sRGB pairs range 5.28–14.42:1; normal CTA text 6.68:1 and disabled connecting text 6.28:1. No full WCAG certification is claimed.
- Actual desktop review frames: 1440×900 and 1280×900 before/after. Narrow checks: 1024×768, 390×844, 360×800, 320×800; no horizontal overflow. Normal vertical scrolling remains available.
- Zoom boundary: 720×450 and 640×450 CSS viewports with DPR 2 test 200%-equivalent reflow. Native browser zoom UI timed out; actual Chrome menu zoom is NOT_RUN. The capture harness was corrected to keep the tested narrow viewport during screenshots, and the final captures were visually rechecked.
- Downstream app/calculation/learning source hashes match the pre-change copies. Sixteen before/after downstream frames were compared: 11 exact matches; remaining frames differ by 1–62 pixels (at most 0.0054% of a frame). This is not reported as strict zero-pixel equivalence. See `verification/downstream-pixel-diff.json` for exact counts and bounds.
- Safari, Firefox, screen-reader speech, physical touch devices and native zoom remain unverified. No deployment, generated image, library install, commit, push or baseline promotion.

Evidence and screenshots: `/Users/lionheart/Desktop/Nudge/output/playwright/connect-2026-10-30/HANDOFF.md`.

---

# Batch 3 desktop full-journey verification — October 29, 2026

Target: `/Users/lionheart/Desktop/Nudge-rev`, `http://127.0.0.1:4174`. This batch follows the user-approved desktop-only brief; older mobile and phone-prototype verification below is historical, not proof for the current UI.

## Actual results

- Required production build: `npm run build` passed in the actual checkout (TypeScript + Vite 6.4.4, 4584 modules). A preliminary build in the temporary stage could not write Vite's cache through its node_modules symlink; the final actual-checkout build ran with authorized filesystem access and passed.
- Installed Playwright CLI / Chrome, fresh-load regression: **174 assertions passed**, no page/console runtime errors. The retained Batch 2 arithmetic, custom-input validation, selected-vs-inspected state, bill recalculation, learning, nested Escape, focus restoration and simulation checks run at 1280×800 and 1440×900. No mobile-specific or cross-browser QA was run, as requested.
- Connect and connected Continue are fully visible without scroll. Four source types and definitions remain; statuses are announced. Analysis still uses the existing scripted timing. Dashboard's primary action and editable phone-bill assumption fit; secondary evidence starts collapsed and expands to the correct $540 − $485 − $60 = −$5 calculation with its source labels and explicit inference.
- Both consequence rows align at 0px difference in Compare at both desktop sizes. At 1280×800 the brief ends around y=678, above the footer at y=719. Choices, metrics and the selected-amount action remain visible; final content can scroll clear of the footer.
- $340 with the phone bill included produces $200 checking after payment, $140 projected before payday and $145 unpaid. Inspecting A while custom B is selected still reviews $340. Excluding the bill yields the $340 suggestion, while retained custom amounts recalculate without being overwritten. Invalid/negative projections remain blocked, including the $480/$481 boundary.
- Review retains source, destination and qualified interest consequences. Back preserves selection. Completion content height is **676px** (before: 803px). At 1280×800 Done spans y≈666–710 inside the dialog, without internal scrolling; saved reminder and full-payment branches also fit. The full-payment branch with phone bill excluded produces $55/$55/$0 and the cleared-statement message.
- Reminder remains reversible local demo state, not a real notification. Completed definitions and returned outcomes use the simulated result; original $540 remains historical. Reset still works through the shared header. Reduced-motion preference suppresses learning feedback animation.
- Core data/formulas in `src/model.ts`, reducer in `src/flow.ts`, Workspace/Learn/PhoneBill/Dialog/Tip, glossary, and package.json were compared with the pre-batch backup and are unchanged.

## Render review

Fresh screenshots for 11 states at both sizes: Connect, Connected, Discover, Dashboard, Compare, Custom, Learn, Review, Complete, Reminder and Return. Matching before/after filenames live in `/Users/lionheart/Desktop/Nudge/output/playwright/batch3-2026-10-29/{before,after}/`. Connect/Connected and page captures use scroll position zero. Extra evidence covers expanded Dashboard sources, full-payment completion and independent A inspection while custom B is selected. The primary 1280 flow and secondary 1440 states were visually inspected. Existing brand palette, semantic colors, tabular numerals and keyboard focus styling remain; broad decorative surfaces, shadows and pill treatments were reduced. Baseline directories were not replaced.

## Remaining limits

No known blocking issue remains in the tested desktop path. Refresh still resets this in-memory demonstration; persistent recovery would be a separate product change. Physical devices, mobile layouts, Safari/Firefox, large-text/zoom and manual screen-reader testing were not performed this batch. Sources are still fictional, analysis is scripted, and payment/reminders are simulated. No real integration or AI service is implied.

[Review and before/after screenshots](/Users/lionheart/Desktop/Nudge/output/playwright/batch3-2026-10-29/HANDOFF.md)

---

# Batch 2 interactive learning and user control — October 25, 2026

Target: `/Users/lionheart/Desktop/Nudge-rev`, the existing Vite app at `http://127.0.0.1:4174`. Evidence is in `/Users/lionheart/Desktop/Nudge/output/playwright/batch2-2026-10-25/`. This entry supersedes older verification claims below for the current desktop app.

## Actual results

- `npm run build`: passed after all source corrections (TypeScript + Vite production bundle).
- Playwright CLI in Chrome: `node output/playwright/verify.js` passed **176 assertions**, with no runtime page/console errors during the final fresh-load run. Results: `verification/results.json` in the evidence folder.
- Viewports: 1440×900, 1280×800, 1024×768, 390×844, 360×780, 374×812 and 320×740. Complete connect → discover → compare → custom amount → review → simulate → completion → reminder/return journeys exercised at desktop and mobile widths.
- Separate Chrome touch-emulation flow: **14 assertions passed**, zero runtime errors, using actual Playwright `tap()` actions at 390×844. It covers the complete custom $340 flow, intentional definitions and learning, returned focus, correct selection, adding/removing the demo reminder and returned $200 checking. This does not establish physical-device behavior. Script/results: `verification/touch.mjs` and `touch-results.json`.
- Confirming the phone bill collapses to one Change action and restores focus there. Excluding it changes A to $55 projected and suggested B to $340/$200 projected/$145 unpaid; restoring it changes suggested B back to $280. Custom input survives bill changes and its explanation compares against the recalculated suggestion.
- $340 with phone bill included yields $200 checking after payment, $140 before payday and $145 unpaid. Its brief explains paying $60 more/keeping $60 less than $280. Inspecting A still reviews the selected custom $340. Detailed learning always follows the inspected amount.
- Invalid drafts (empty, below/above limits, negative, fractional, text, exponential form) show an error and dashes, disable selected-B Review and disable stale deep learning. A valid selected A is not blocked by an invalid unselected B draft. Boundary amounts $35, $36, $279, $280, $340, $480, $481 and $485 recalculate correctly; $480 is viable at $0 projected, $481 is blocked at −$1.
- Hover/focus alone opens no explanation. Enter/click/tap works. Escape closes only the topmost definition/learning dialog and restores focus. Both collapsed and expanded optional learning controls were checked for forward/reverse Tab containment. No floating popover/tooltip remains.
- Compare metric rows align at **0px** vertical difference across all seven widths. Choice controls and custom fields meet 44px minimum height. Both payment choices and metric rows are above the footer at 1440/1280/1024. At 1280×800 the short summary ends at y≈686, above the footer at y=711. At 1024×768 the summary's last line requires a small scroll; mobile uses normal vertical scrolling. Final content clears the footer at every checked width. No horizontal overflow in tested workspace/result/reminder panels.
- Completion and saved reminder were checked at 390/360/320. Checking uses the completed amount; the original $540 snapshot remains historical. Reminder is local demo state, not a scheduled notification. No inactive bill confirmation controls appear after completion.

## Corrections found during verification

Collapsed native details children can still have client rectangles. The dialog focus trap initially included the hidden concept select, preventing reverse Tab from reaching the disclosure. It now excludes controls in closed details; the complete 176-check rerun passed. An old hot-reload state initially lacked the new draft field; Workspace now defaults it to null. Final runtime-error checks were made from a fresh load, not from the earlier HMR session.

## Screenshot review and scope

Fresh before/after Compare captures: 1440/1280/1024/390/360. Before/after deep learning: 1280/390/360 with the same B/$280 context. Custom amount did not exist in Batch 1: `before/suggested-b-1280.png` documents that starting state; custom after captures cover all seven widths, plus its contextual and detailed explanation. Additional evidence covers confirmation, custom review, completion, saved reminders and return. Visual inspection covered desktop/narrow Compare, custom amount, detailed learning and mobile completion/reminder. No mockups or generated imagery were used; these are real app screenshots. Baselines are unchanged.

Remaining limits: no physical iOS/Android hardware, Safari, Firefox, manual screen-reader, large-text or zoom testing. Phone virtual-keyboard behavior is not established by viewport/touch emulation. The existing dense mobile header and connection/discovery card treatment are preserved. Mobile learning follows the comparison and requires scrolling; completion may scroll to Done. No full redesign, personalized learning system, new financial scenario or backend work was performed. No commit, push or deployment.

---

# Batch 1 desktop web verification — October 24, 2026

Target: `/Users/lionheart/Desktop/Nudge-rev`, live Vite app `http://127.0.0.1:4174`.
Scope: the user-approved Batch 1 refinement, after the read-only audit. Existing brand palette, financial assumptions and simulated flow preserved. All earlier verification entries below refer to older work and do not establish the state of this desktop build.

## Actual results

- Production build: `npm run build` passed (TypeScript + Vite).
- Browser: installed Playwright CLI, Chrome. `node output/playwright/verify.js` passed **97** checks with no runtime page/console errors during the final run.
- Tested sizes: 1440×900, 1280×800, 1024×768, 390×844, 360×780, 374×812, 320×740. Full connection → discovery → compare → review → simulate → completion → return/reset journeys completed at desktop and 390px.
- Option A explanation uses $485 / $55 after payment / −$5 before payday. Inspecting it preserves selected B; review still uses $280. B explanation uses $280 / $200 projected / $205 unpaid.
- Phone bill removal recalculates A to $55 projected and B to $340 payment / $145 unpaid. Reinclusion confirms provenance and restores A's negative-cash guard. Negative A cannot proceed; viable A can be reviewed.
- Definition hover/focus alone opens nothing. Enter/click opens explanations. Escape closes only the current explanation and restores focus. Native radio arrow keys, dialog forward/reverse Tab containment and review focus were verified.
- Completed checking display and explanation both use $260. Original $540 is explicitly labeled historical. Completed dashboard has no old finding heading or inactive bill confirmation controls. Reminder remains demo-only.
- Both metric rows align to **0px** vertical difference at every tested width. At 1280×800 selection and metrics are above the footer; the short learning summary ends at y≈697, above the footer at y=711. Narrow screens scroll; last content can clear the fixed footer. No horizontal overflow in the compared workspace/completion panels or saved reminders.
- A 320px account-source overflow was found during verification and corrected with scoped mobile wrapping. Two overly broad test selectors were then scoped to the active modal; the final 97-check run passed.

## Screenshot review

Fresh same-viewport before/after pairs are under `/Users/lionheart/Desktop/Nudge/output/playwright/batch1-2026-10-24/{before,after}/`: Compare 1440/1280/1024/390/360; Review 1280; completion 1280/390. Additional after evidence covers 320/374, deep A/B explanations, completed-balance definition, saved reminder and returned dashboard. Visually inspected the desktop Compare, mobile Compare, deep explanations, review/completion and saved-reminder states. No generated images, new libraries, baseline replacement, commit or deployment.

## Limits and deliberately deferred work

Chrome viewport verification is not physical touch-device or Safari/Firefox verification; screen-reader behavior was not manually tested. Connection/discovery still have their original verbose copy and card treatment; the mobile top bar and duplicate reset entry remain visually dense. On mobile the short learning summary follows the aligned comparison and requires scrolling. The modal completion view may require scrolling to Done, with Tab and scrolling tested. These do not block the existing flow, but remain refinement opportunities.

Historical Batch 1 boundary: no custom amounts were included in that batch. See the current Batch 2 verification above. Sliders, third options, personalization and redesigned dashboard/connection remain outside the implemented scope.

---

# Nudge visual and interaction verification

## Current: v0.2 revision (October 22, 2026; awaiting review)

Spec checked first: `docs/Nudge_App_MVP_Plan.md` and `docs/Nudge_Product_Direction.md` are both **v0.2, 2026-10-22**, and match the requested scenario (Oct 20 snapshot, $540, $485 due Oct 23, $35 minimum, phone bill about $60 on Oct 22, payment Oct 21, payday Oct 25, $200 goal). The earlier Oct 15 / 18 / 20 work (MVP round 3) was not approved and is archived on the local branch `archive/round3-month2`.

- `npm run build`: passed.
- `output/playwright/verify.js`: **146 checks passed**, with zero console errors and zero external requests. Coverage:
  - **Calculation:** the shared source matches the spec tables for $485 / $340 / $280 / $35 and November $500 / $280 / $40.
  - **Home:** one discovery, one primary action, the goal shown once, one calculation entry, source labels.
  - **No phone bill:** $55 left, no alert, below-goal state, Compare defaults to $485 vs $340.
  - **Goal edit:** validation; a $250 goal moves the goal amount to $230.
  - **Compare:** $485 vs $280 with aligned rows; tap-not-hover definitions; "Pay $60 more. Keep $60 less." only for $340/$280; custom-amount validation; Escape returns focus.
  - **Back navigation:** keeps choices.
  - **Review and simulation:** Back and cancel record nothing; a double tap records once.
  - **Memory:** no preselected reason; preference confirmation; edit, mark and delete.
  - **Persistence:** survives reload.
  - **Try next month:** the leftover question, look-back, reuse, prediction reveal and spec reuse sentence; November recalculated.
  - **Branches:** Too tight with a new goal; deleted memory with no invented history; reset.
  - **Layout:** no overflow and aligned rows at 390, 374, 360 and 320; the desktop frame; reduced motion.
  - **Wording and focus:** no "best", no interest amounts; keyboard focus never under the action bar.
- Screenshots: `output/playwright/v0.2/` at 390 × 844 and 360 × 780 (top and scrolled bottom), plus desktop Home and Compare. Reviewed at real width; content is allowed to scroll.
- Contrast: all text at least 4.5:1 (lowest 4.62). Supporting text `#5f6270` is at least 5.05:1 on every surface. Form-field borders and the inferred-source outline are 3.2:1.
- Touch targets: every interactive element on every screen is at least 44px tall.
- ui-ux-pro-max (checks only): flagged "Focus Not Obscured" for sticky bars, fixed with `scroll-padding-bottom` and now verified.
- **Bugs found and fixed while testing:**
  - The second tap of a double tap on "Simulate payment" pressed "Save to my decisions" on the next screen. A ghost-tap guard now ignores the second tap.
  - An untouched comparison kept stale defaults after the phone bill changed. Defaults now follow the inputs until the user acts.
  - Disclosures rendered open because a display rule overrode `hidden`.
- **Capture limitation:** Chrome software rendering (used for pixel-stable captures) does not draw `backdrop-filter`, so the glass bars show content behind them more sharply in the screenshots than on a GPU-rendered phone. A GPU capture was checked by hand.

The sections below are the history of earlier rounds (v0 and the MVP rounds on the retired scenario).

## v0 result

**final result: passed**

Verified on October 16, 2026. The final production build and 128 Playwright assertions pass. The rendered three-screen flow was compared with the supplied image, including focused regions. No actionable P0/P1/P2 issue remains within the requested prototype scope. Small differences and untested environments are listed below.

## Evidence and normalization

- Visual source: `assets/Three-Screen Mockup.png`, 1536 × 1024 pixels.
- Source interiors: Notice `(94,45)–(501,977)`; Decide `(564,45)–(974,977)`; Plan `(1034,45)–(1443,977)`. Each is normalized to 390 × 890 for comparison, excluding most photographic device hardware.
- Implementation: `http://127.0.0.1:4173/`, Chrome driven by Playwright CLI. Reference-sized captures use a 1440 × 1100 browser viewport and an unscaled 390 × 890 CSS device screen, at one screenshot pixel per CSS pixel.
- Matched state: $340 payment, $200 cash kept, $145 still owed, Custom selected, reminder enabled.
- Captures wait for transitions to finish. The final mobile Plan capture includes the status bar and back button at the document top.

| Screen | Final render | Full comparison | Focused comparison |
| --- | --- | --- | --- |
| Notice | [notice.png](output/playwright/notice.png) | [notice-comparison.png](output/playwright/notice-comparison.png) | [notice-detail-comparison.png](output/playwright/notice-detail-comparison.png) |
| Decide | [decide.png](output/playwright/decide.png) | [decide-comparison.png](output/playwright/decide-comparison.png) | [decide-detail-comparison.png](output/playwright/decide-detail-comparison.png) |
| Plan | [plan.png](output/playwright/plan.png) | [plan-comparison.png](output/playwright/plan-comparison.png) | [plan-detail-comparison.png](output/playwright/plan-detail-comparison.png) |

Additional evidence: [three-screen overview](output/playwright/three-screens.png), [desktop presentation](output/playwright/desktop.png), [handoff](output/playwright/handoff.png), and [machine-readable verification results](output/playwright/verification.json).

## Comparison history

### First render — corrections required

- **P2, Notice vertical rhythm:** the first sheet and its main action sat roughly 10–20px below the normalized source. Reduced the Notice header and introduction spacing, tightened the account-title spacing, and adjusted the checking-row padding.
- **P2, Decide vertical rhythm:** the cash summary and action were approximately 20–25px too low. Reduced the amount/slider gaps, aligned the flow gutters, and tightened the qualification note's bottom spacing.
- **P2, header color distribution:** the gradient was sized to the entire long screen, leaving the visible header too lavender. Limited it to a 300px header region and restricted the curved sheen to Notice.

Initial evidence is retained as `output/playwright/*-comparison-initial.png`. Revised evidence is in the comparison table above. The major regions now retain the reference's sequence, relative proportions, alignment, and visual hierarchy.

### Responsive verification — corrections required

- **P2, first-paint desktop fit:** phone scaling initially ran after paint, allowing a brief oversized frame. Moved sizing to a layout effect. The final viewport checks confirm the entire phone fits at 1440 × 900 and 1280 × 720.
- **P2, mobile and landscape usability:** a fixed 890px minimum height unnecessarily pushed mobile navigation below the viewport, while landscape scaled controls too small. Added compact mobile spacing and a centered, unscaled landscape presentation. All three screens now fit at 390 × 844; smaller viewports scroll normally.
- **Capture validity:** one early mobile Plan screenshot omitted the top chrome even though DOM scroll and geometry checks showed no persistent clipping. Recaptured after waiting for transitions to settle and verified `scrollY = 0`, phone scroll = 0, and status-bar top = 0. The final screenshots replace the transient captures.

## Required fidelity surfaces

| Surface | Result and evidence |
| --- | --- |
| Fonts / typography | System-native sans-serif retained, with large financial amounts, a two-line Notice headline, and lower-emphasis lavender labels. Headline sizes/tracking were adjusted after comparison. Glyph shapes and some line breaks differ slightly from the raster, as expected without source-font metadata. |
| Spacing / layout | Sheet start positions, content gutters, large amounts, timeline, summaries, notes, and primary actions follow the source. The 390 × 890 desktop screen preserves its proportions; compact mobile spacing keeps controls reachable. |
| Colors / tokens | Sampled mint, lavender, and action-purple inform the centralized palette. Navy text, mint cash surfaces, lavender education, orange deadline, restrained header gradients, and purple actions are retained. The source has subtle photographic/raster texture that is intentionally absent from clean HTML/CSS. |
| Assets / image quality | The screenshot is never used as interface content. The Chase mark is an existing locally bundled vector. Standard Phosphor icons replace only ordinary UI icons. The supplied separate Nudge logo remains unchanged in assets; the screen wordmark is live text. |
| Copy / content | Dates, balances, goal, labels, primary actions, and navigation copy follow the brief. Late-fee and grace-period language is appropriately qualified. Full/minimum explanations update with the amount; the extra handoff explicitly states that no payment occurred. |

## Interaction checks actually run

The script is `output/playwright/verify.js`; the final result is **128 assertions passed**.

- Full, Minimum, and Custom selection, including native radio-group arrow-key navigation.
- Slider Home/End, Page Up, one-dollar arrow changes, and pointer selection.
- Default, minimum, full, and intermediate values:

| Payment | Cash kept | Still owed | Result |
| --- | --- | --- | --- |
| $35 | $505 | $450 | Passed |
| $260 | $280 | $225 | Passed |
| $261 | $279 | $224 | Passed |
| $340 | $200 | $145 | Passed |
| $485 | $55 | $0 | Passed |

- Custom restores the last custom amount; leaving and returning to Decide retains it.
- Use this amount saves the selected amount and consistent balances to Plan.
- Full payment explains the cash-goal tradeoff and uses qualified grace-period copy.
- Reminder switches off with Space and on with a pointer.
- Continue to Chase opens only the local simulated handoff. Escape closes it and restores focus to the originating button.
- Handoff stays on the same local URL. **Zero external network requests**, **zero console errors**, and **zero uncaught exceptions** were recorded during the final run.
- Reduced-motion preference disables the screen transition.

## Responsive checks actually run

| Browser viewport | Result |
| --- | --- |
| 1440 × 1100 | Unscaled 390 × 890 screenshot comparison; all three screens captured |
| 1440 × 900 | Whole phone visible; no horizontal overflow; complete flow reachable |
| 1280 × 720 | Whole phone visible; no horizontal overflow; complete flow reachable |
| 390 × 844 | All three screens fit without vertical or horizontal overflow |
| 375 × 812 | No horizontal overflow; short vertical scrolling preserves readable controls |
| 320 × 568 | No horizontal overflow; narrow text reflows; bottom actions and handoff reachable by scrolling |
| 844 × 390 | Readable centered landscape layout; vertical scrolling; handoff reachable |

Mobile captures use `output/playwright/mobile-{width}-{notice,decide,plan}.png`; bottom-of-Plan captures use `mobile-{width}-plan-bottom.png`. Controls were checked against phone bounds, and the complete handoff was exercised at every listed responsive viewport.

## Build and preview

- `npm run build`: passed, including TypeScript compilation and the Vite production bundle.
- Browser-rendered interaction and visual checks: passed in Chrome.
- In-app HTTP preview opened successfully and reported no error-level console logs.
- Local server: `http://127.0.0.1:4173/`. The sandbox initially rejected the bind; the authorized local-server launch succeeded. A later sandboxed curl failure did not establish a server outage; the running server and browser preview were verified separately.
- Direct `file://` browsing is not the application entry point. The in-app browser rejected that protocol; the supported Vite HTTP preview is provided instead.

## Visual regression baseline

`output/playwright/baseline/` holds the approved screenshots: Notice, Decide at $35 / $340 / $485, Plan, and the handoff dialog, at 390 × 844 and 374 × 812 (2× device scale). At 374px, screens that scroll also get a scrolled-to-bottom capture. `output/playwright/capture.mjs` produces a new set and `output/playwright/diff.mjs` compares two sets pixel by pixel; usage is in each script's header.

- **Software rendering is required.** `capture.mjs` launches Chrome with `--disable-gpu --disable-gpu-rasterization --force-color-profile=srgb --disable-lcd-text` and reduced motion. With GPU rasterization, two captures of the same code differed by 54,026 px of gradient-dithering noise on the 374px Notice screen. With software rendering, three repeat captures were pixel-identical.
- **Phase 1 consolidation (October 18, 2026):** token and component consolidation was verified as zero visual change. All 16 captures were pixel-identical before and after (threshold 0). The 128 `verify.js` assertions still passed, with no console errors and no external requests.

## Phase 2: contrast, education zones and copy glossary (October 18, 2026)

Intentional visual change, so this phase was reviewed as before/after pairs instead of pixel identity. Pairs for every screen at 390px and 374px are in `output/playwright/phase2/pairs/` (before = the Phase 1 baseline). The after captures became the new `output/playwright/baseline/`. The 374px Decide at $340 no longer scrolls, because the new note is shorter, so it has no bottom capture.

Review decisions: secondary text set to `#66629f` (the first proposal, `#726eae`, failed 4.5:1 on the header gradient and the neutral note); "Pay now" became "Your payment"; the full-payment note title became "Pays the full statement balance"; curly apostrophes are kept.

- `verify.js`: **156 assertions passed**, with zero console errors and zero external requests. The original 128 plus 28 for zone copy (at $35, $36, $340, $341, $484, $485), the header subtitle, the "Your payment" caption, the grace-period sentence, the Plan note and the handoff reminder text.
- Contrast with the new text tokens, measured on rendered pixels:

| Text | Background | Ratio | 4.5:1 |
| --- | --- | --- | --- |
| Secondary text `#66629f` | Sheet `#fefdfd` | 5.42 | Pass |
| Secondary text `#66629f` | Plan compact note `#f4f4f7` | 5.02 | Pass |
| Secondary text `#66629f` | Decide header subtitle on gradient | 4.60–4.75 | Pass |
| Secondary text `#66629f` | Notice date on gradient | 4.86–4.96 | Pass |
| Deadline text `#bd3f00` | Badge `#ffead4` | 4.64 | Pass |
| Deadline text on surface `#ce4500` | Sheet `#fefdfd` | 4.62 | Pass |
| Positive text `#13795b` | Sheet / mint | 5.28 / 4.75 | Pass |

## MVP round 1: rule fixes and Confirm & save (October 20, 2026; approved)

Before/after pairs for every screen at 390px and 374px are in `output/playwright/mvp-confirm/pairs/`. Plan maps to Confirm & save, and the handoff dialog maps to the scheduled state. The approved captures became `output/playwright/baseline/`.

- `verify.js`: **194 assertions passed**, with zero console errors and zero external requests.
- The new checks cover:
  - tabular numerals on every visible dollar amount on every screen and state;
  - the 44px pencil hit area, with the icon still 25px;
  - PrototypeTag on the reminder, the Schedule payment caption and the scheduled state;
  - Only this time as the default choice;
  - the rule names for Keep $200 until payday and the full statement balance;
  - both saved-choice confirmations;
  - Done returning to Notice;
  - no navigation away from the app.
- The dialog assertions were removed with the dialog.
- **Side effect of tabular numerals:** at 374px, Decide at $485 now wraps the note to three lines ("$55" is wider), and the screen scrolls by 15px.
- **Layout check:** at 390 × 844, the Confirm & save primary action ("Schedule payment" / "Done") sits below the fold in both states. ui-ux-pro-max returned no verified match for this, so it is our own observation; it is reported for review and not changed.
- **Regression caught during review:** the `.cash-goal span` selector also styled the new money span, wrapping "Keep $200 until payday". The caption now has its own class (`.cash-goal-caption`).

## MVP round 2: Notice grouping, action bar, goal colors, rule wording (October 20, 2026; approved with three fixes)

Before/after pairs for every screen and state at 390px and 374px are in `output/playwright/round2/pairs/`; the approved captures became `output/playwright/baseline/`. New capture: Confirm at $260, which shows the "Changes your $200 goal" tag.

**Approval fixes:**
- The timeline became a non-interactive `WeekStrip`.
- The in-cell "Below your $200 cash goal" caption was removed; only the fill switches. Confirm's note now says it in text when below the goal.
- "Make it my rule" reads "Keep $X until payday, every month." with a goal-change Tag.

- `verify.js`: **250 assertions passed**, with zero console errors and zero external requests. The responsive loop now includes 374 × 812, where the cells are also checked for equal height.
- New checks:
  - Notice: no badge, a 46px Chase mark, amount and caption aligned with the content edge, no divider above Checking.
  - Mint versus neutral Cash kept fill on Decide and Confirm.
  - The action bar's primary button stays in view on Decide and Confirm, including every mobile viewport.
  - No tile and no reminder before scheduling.
  - "Pay on Oct 18", one merged note, one PrototypeTag and one simulated sentence per state.
  - Goal-based rule wording at $35, $260, $340, $341 and $485.
  - Month 1 and Month 2 default payments, read from `data.ts` in the browser.
- **Side effect:** with the action bar's padding, Decide now scrolls slightly at 390 × 844. The action stays in view.

## MVP round 3: Month 2 change review (October 20, 2026; superseded by v0.2, archived on `archive/round3-month2`)

Pairs are in `output/playwright/month2/pairs/`. Each Month 2 screen sits next to its Month 1 baseline: Home, and Decide at $360 versus $340. The revealed switch sits next to Notice. Raw captures are in `output/playwright/month2/after/`; the baseline is unchanged until approval.

- **Month 1 regression check:** all Month 1 captures are pixel-identical to the baseline except Notice (3,638 px), where the status now reads "Needs a decision" instead of "Payment to review". The scenario refactor changed nothing else visually.
- `verify.js`: **302 assertions passed**, with zero console errors and zero external requests. New checks:
  - the hidden switch is invisible, appears on the first Tab, sits above the app, switches with an arrow key and keeps the URL;
  - Month 2 Home: status, date, $520, the carried line, its own week strip and $560 checking;
  - Month 2 Decide: the question, every ComparisonCard value and its note (no interest amount), $360 / $200 / $160, the subtitle and the note;
  - Full at $520 makes Cash kept neutral;
  - Month 2 Confirm uses Nov 18 and the reminder names Nov 20;
  - reload keeps Month 2, and no parameter opens Month 1;
  - layout at 390px and 374px.
- **Bug fixed:** in development, StrictMode's double-run effects moved focus to the screen heading on page load, so the first Tab skipped everything before it. The screen-change effect now compares with the previous screen. Production builds were not affected.

## Finish review

**disposition: ship** — self-review of the requested prototype scope.

An independent finish-review agent was attempted but returned an account usage-limit error before reviewing. This report substitutes a fresh in-thread visual and source review; it does not claim independent approval. The user-specified minimal project, provided mockup, native font, and documentation locations take precedence over generic design-workflow scaffolding.

- **Persistence:** the requested design-system document, tokens, reusable components, project rules, README, screenshots, and verification record exist.
- **Fidelity:** screen topology, hierarchy, palette, copy/data, rounded surfaces, and primary actions match the provided product. Device hardware, native-font glyphs, standard icon variants, compact mobile spacing, qualified financial copy, and the simulated handoff are documented adaptations.
- **Ceiling:** the supplied visual direction is retained. No redesign, mascot, unrelated dashboard, or additional service has been introduced.
- **Material fixes:** none outstanding within this scope after the documented corrections and final captures.
- **Keep:** preserve the calm purple/navy/mint system, user-controlled choice, and explicit separation between a plan and a completed payment.

## Limitations and intentional differences

- This is a concept prototype: peripheral navigation and the cash-goal editor are disabled, reminder state is not a scheduled notification, and the handoff never opens a bank.
- P3 visual differences remain in standard icon shapes, native system-font rendering, minor gradient contours, and a few pixels of spacing. The slider intentionally uses the correct numeric position rather than the mockup's approximate thumb placement.
- All measured text meets 4.5:1 through the text-safe color tokens (lowest 4.60, the Decide header subtitle on the gradient; see Phase 2). Disabled navigation icons keep `--color-icon-muted`. No full WCAG audit (screen readers, zoom, non-text contrast) has been run, so full compliance is not claimed.
- Safari, Firefox, physical iOS/Android devices, screen readers, and large text/zoom settings were not tested. Verification covers the recorded Chromium viewports, pointer/keyboard interactions, and reduced motion.
- No deployment, commit, or push was performed.

## Implementation checklist

- [x] Documented system and centralized semantic tokens
- [x] All requested reusable components
- [x] Three implemented screens with consistent calculations
- [x] Functional payment controls, back navigation, reminder, and simulated handoff
- [x] Rendered reference comparisons and corrected material differences
- [x] Desktop, mobile, narrow, and landscape checks
- [x] Final screenshots, README, AGENTS.md, and verification evidence
