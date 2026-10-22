# Nudge progress and handoff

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
