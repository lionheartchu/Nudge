# Nudge progress and handoff

Last updated October 20, 2026. Start a new session by reading `AGENTS.md`, `docs/DESIGN_SYSTEM.md` and this file, in that order.

## Where things stand

The v0 three-screen prototype (Notice → Understand & Decide → Act) is consolidated into a documented design system. Commits through `da1323c` are pushed to https://github.com/lionheartchu/Nudge (private). `f3d03a0` (AGENTS.md MVP scope) is committed locally. MVP rounds 1 and 2 are committed and pushed.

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

## Visual baseline and screenshots

- **Baseline:** `output/playwright/baseline/`, 15 PNGs:
  - Notice, Decide at $35 / $340 / $485, Plan and the handoff dialog;
  - at 390 × 844 and 374 × 812, at 2× scale;
  - screens that scroll at 374px also get a `-bottom` capture.
- **Capture and compare:**
  ```sh
  npm i --no-save playwright pngjs pixelmatch@5   # once; needs Google Chrome installed
  npm run dev                                      # serves http://127.0.0.1:4173/
  node output/playwright/capture.mjs /tmp/nudge-after
  node output/playwright/diff.mjs output/playwright/baseline /tmp/nudge-after /tmp/nudge-diff
  ```
- `capture.mjs` launches Chrome with `--disable-gpu --disable-gpu-rasterization --force-color-profile=srgb --disable-lcd-text` and reduced motion. Keep those flags, or identical code will not produce identical pixels.
- **Refactors** must diff to 0 px. **Intentional visual changes** are reviewed as before/after pairs for every screen at both widths; the pair images in `output/playwright/phase2/pairs/` show the format. After approval, replace `baseline/` with the new captures.
- **Behavior:** `output/playwright/verify.js` (156 assertions). Run it with the `playwright-cli` commands in `README.md`; it expects the dev server on `127.0.0.1:4173`. It also rewrites the older evidence screenshots in `output/playwright/` (`notice.png`, `mobile-*.png` and so on).

## Open items

2. `Timeline` should take dates as props before Month 2 screens use it.
3. `ToggleSwitch` has a hardcoded accessible name ("Review after payday, Oct 20"). It needs a label prop before any second use.
4. Saved rules live only in App state. `localStorage` persistence arrives with Your money rules.
5. `README.md` and the older evidence screenshots in `output/playwright/` (`three-screens.png`, `notice.png` and others) still show v0 and the handoff dialog. `verify.js` regenerates most of them; the README flow description needs a rewrite.
6. Untested: Safari, Firefox, physical devices, screen readers, zoom and large text.

## Next step

Next round (approved scope): the Month 2 flow, with a hidden Month 1 / Month 2 switch. Home gets the "Something changed" state using the week strip. Decide opens with a ComparisonCard ("Last time" vs "This time") and the question "Does your plan still fit?". Stop for review.

Then continue with the MVP screens in `AGENTS.md`. Build only from existing tokens, components and `IconCircle` sizes, and stop for review after each:

- Your money rules: list, edit and delete each rule, with its reason; `localStorage` persistence.
- Home: Month 1 "Needs a decision" and Month 2 "Something changed", plus the hidden ScenarioSwitch.
- Month 2 Understand & decide: it opens with a ComparisonCard and the question "Does your plan still fit?".
- Setup: AmountInput and DateConfirm.
