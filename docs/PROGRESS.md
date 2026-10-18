# Nudge progress and handoff

Last updated October 18, 2026. Start a new session by reading `AGENTS.md`, `docs/DESIGN_SYSTEM.md` and this file, in that order.

## Where things stand

The v0 three-screen prototype (Notice → Understand & Decide → Act) is consolidated into a documented design system. All work is committed on `main`. **Nothing after `7bac898` has been pushed**; `origin` is https://github.com/lionheartchu/Nudge (private).

| Commit | Change |
| --- | --- |
| `7bac898` | Initial prototype, built with Codex |
| `9fbd4c9` | Phase 1: token and component consolidation, zero visual change |
| `d38ab1b` | Phase 2: contrast, education note zones, copy glossary |
| `88fd814` | Phase 3a: `docs/DESIGN_SYSTEM.md` replaced with the provided v1 |
| `72cf18f` | Phase 3b: design system doc reconciled with the code |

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

Rules in `docs/DESIGN_SYSTEM.md` that the code does not yet meet. These were left unchanged on purpose and need a decision:

1. **Tabular numerals for all money** (section 3). Only `.financial-amount` uses them. Missing in:
   - slider endpoints;
   - header subtitle;
   - education note body;
   - "Keep $200 until payday";
   - the handoff dialog's amount.
2. **"Every simulated action says so on screen"** (section 11). The Plan reminder toggle does not say it is simulated; only the handoff dialog does.
3. **Touch targets at least 44px** (section 4). The disabled cash-goal pencil button is `min-width: 32px` (44px tall).
4. **"minimum payment" in sentences** (section 8). The minimum-zone note uses the user-specified "Paying the $35 minimum on time…".

Component work the doc already anticipates:

5. `Timeline` should take dates as props before Month 2 data exists.
6. `ToggleSwitch` has a hardcoded accessible name ("Review after payday, Oct 20"). It needs a label prop before any second use.

Housekeeping:

7. `README.md` and the older evidence screenshots in `output/playwright/` (`three-screens.png`, `notice.png` and others) still show v0 copy and colors. `README.md` step 2 says "remaining balance". Refresh them on the next `verify.js` run.
8. Untested: Safari, Firefox, physical devices, screen readers, zoom and large text.
9. Commits after `7bac898` are local only. Push when the user asks.

## Next step: MVP screens

**Step 0: update `AGENTS.md` before building, with the user's approval.** It still says to keep the three-screen flow, add no unsolicited features, and keep "Continue to Chase" as a dialog handoff. The MVP in `docs/DESIGN_SYSTEM.md` (sections 1, 6, 7, 9 and 11) changes that scope.

**Step 1: ConfirmPayment merged with SaveChoice, as one full-screen screen.** It replaces `HandoffDialog`.

- Pattern 1 in the doc: Notice → Understand & decide → Confirm → Save choice.
- Confirmation is labeled as simulated on screen. No real payment and no success claim.
- SaveChoice is a radio pair: "Only this time" / "Make it my rule". Choices become rules only by consent. Storing rules in `localStorage` is planned in section 9.
- Build only from existing tokens and components. Reuse the existing `IconCircle` sizes. Follow the glossary and financial wording rules.
- Update `verify.js` for the new flow and remove the dialog assertions. Capture before/after pairs for every screen at 390px and 374px. Then update the baseline, `design-qa.md` and the component table in the doc.

Later planned components (doc section 6):

- ComparisonCard
- RuleCard / RulesList
- AmountInput and DateConfirm
- ScenarioSwitch
- AmountSlider threshold markers
