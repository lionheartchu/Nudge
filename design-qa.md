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
