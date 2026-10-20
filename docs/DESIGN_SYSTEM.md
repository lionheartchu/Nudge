# Nudge design system

**Status:** v1, living document. Updated as the prototype grows from the three-screen demo (v0) to the MVP.
**Source of truth:** `src/styles/tokens.css` and `src/components/`. When this document and the code disagree, fix one of them in the same change. The original `assets/Three-Screen Mockup.png` is the historical reference for v0 visuals only.

## 1. Product principles

Nudge helps early-career adults understand a money decision while making it, remembers the goals and choices they set, and helps them revisit those choices when their situation changes.

- **Nudge does the routine work.** Collecting balances, remembering dates and calculating outcomes happen without asking the user.
- **The user makes the judgment calls.** When a bill conflicts with the user's own goal, Nudge shows the trade-off and the user decides.
- **Choices become rules only by consent.** After deciding, the user picks "Only this time" or "Make it my rule".
- **Changes are reviewed, not assumed.** When a condition changes, Nudge asks whether the earlier plan still fits and explains why. Confirming "no change needed" is a valid outcome.
- **Learning moments:** the first time a situation appears, and when a condition behind an earlier choice changes.

## 2. Color

One meaning per color. Color never carries a financial consequence alone; every state also has a text label.

| Role | Token | Value | Use |
| --- | --- | --- | --- |
| Brand action | `--color-primary` | `#4b2bf7` | Slider, focus ring, info icon, selected states |
| Brand action gradient | `--gradient-primary` | `--color-primary-start` `#512bfa` to `--color-primary-end` `#4831f2` | Primary button and selected segment only |
| Brand action, dark | `--color-primary-dark` | `#3513aa` | Active navigation item, text selection |
| Ink | `--color-text` | `#0c0b2d` | Headlines, amounts, body copy |
| Secondary text | `--color-text-secondary` | `#66629f` | Subtitles, captions, endpoints, notes, navigation labels, Confirm eyebrows, PrototypeTag |
| Learn | `--color-lavender` | `#efeefd` | Education note background |
| Kept / goal (fill) | `--color-mint` | `#e3f5ef` | Cash goal card, and Cash kept only while the cash goal is kept. Below the goal, Cash kept uses `--color-surface-neutral`; the screen's note says "Below your $200 cash goal" so color is not the only signal |
| Kept / goal (text on mint) | `--color-mint-text` | `#064b3d` | Text on mint fills |
| Kept / goal (accent) | `--color-positive` | `#168b68` | Week strip Payday dot, goal icon, toggle on. Not for text |
| Kept / goal (text) | `--color-positive-text` | `#13795b` | Green text on white or mint |
| Deadline (accent) | `--color-deadline` | `#e84e00` | Week strip Due dot. Not for text |
| Deadline (fill) | `--color-deadline-surface` | `#ffead4` | Status badge background (StatusBadge is reserved) |
| Deadline (text on fill) | `--color-deadline-text` | `#bd3f00` | Status badge text |
| Deadline (text on white) | `--color-deadline-text-on-surface` | `#ce4500` | Week strip "Due" label |
| Neutral fill | `--color-surface-neutral` | `#f4f4f7` | Icon circles, segmented control, neutral notes |
| Icons | `--color-icon-dark` / `--color-icon-muted` | `#2b2b38` / `#8985b7` | Confirm card icon and compact-note icon / disabled navigation icons. Not for text |
| Divider / track | `--color-border` / `--color-track` | `#f0f0f5` / `#ddddeb` | Separators, slider track, toggle off |
| Surfaces | `--color-surface` / `--color-surface-warm` | `#ffffff` / `#fefdfd` | Cards / phone screen and sheets |
| Header | `--gradient-header` | `--color-header-start` `#f9f6ff`, `--color-header-mid` `#ebe8ff`, `--color-header-end` `#d6f2ef` | App header background only |
| Header sheen | `--gradient-header-sheen` | `--color-sheen-start` `#f6f2ff`, `--color-sheen-mid` `#eeedff`, `--color-sheen-end` `#f0fcf8` | Curved overlay on the Notice header only |
| Supporting | `--color-handle` / `--color-chase` / `--color-scrim` | `#d8d8e5` / `#0088cf` / `rgb(12 11 45 / 22%)` | Sheet handle / Chase mark / dialog backdrop (reserved since the handoff dialog was removed) |
| Shadow colors | `--color-shadow-soft` / `--color-shadow-thumb` / `--color-shadow-phone` | `rgb(12 11 45 / 9%)` / `rgb(12 11 45 / 18%)` / `rgb(0 0 0 / 34%)` | Used only inside the shadow tokens |
| Browser theme | `--color-browser-theme` | `#f6f4ff` | Not used in CSS. Mirrored by hand in the `theme-color` meta tag in `index.html` |

Presentation-only tokens (`--color-chrome`, `--color-chrome-edge`, `--color-stage`, `--color-stage-light`, `--shadow-phone-edge`) style the phone frame and stage. They are not part of the product UI.

**Rules**
- Text uses text-safe tokens only, at 4.5:1 or higher against its background. Accent tokens (`--color-positive`, `--color-deadline`) are for dots, icons and fills.
- No red for financial states. Deadline orange means "time-sensitive", not "wrong".
- Purple marks what the user can act on, plus learning content. Avoid purple as decoration.

## 3. Typography

System font stack (`--font-family`): `-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Segoe UI', sans-serif`. No remote fonts. Weights: `--weight-regular` 400, `--weight-medium` 500, `--weight-semibold` 600.

| Role | Tokens | Size / weight | Line height |
| --- | --- | --- | --- |
| Payment amount (hero) | `--font-amount`, `--line-tight` | 58px / 600 (54px at 374px or less) | 1.12 |
| Statement amount | `--font-statement`, `--line-tight` | 52px / 600 | 1.12 |
| Wordmark | `--font-brand`, `--line-none` | 30px / 600 | 1 |
| Notice headline | `--font-headline`, `--line-notice` | 35px / 600 (29px at 374px or less) | 1.15 |
| Decision heading | `--font-section`, `--line-heading` | 29px / 600 | 1.18 |
| Summary amount | `--font-summary`, `--line-tight` | 26px / 400 | 1.12 |
| Account title / inline amount | `--font-subheading` | 22px / 500, 22px / 400 | 1.35 / 1.12 |
| Header title | `--font-title`, `--weight-medium` | 20px / 500 | 1.35 |
| Amount caption, Confirm rows | `--font-title` | 20px / 400 | 1.35 |
| Primary action | `--font-action` | 19px / 400 | 1.35 |
| Labels | `--font-label` | 18px / 400 (16px at 374px or less) | 1.35 |
| Body | `--font-body`, `--line-body` | 16px / 400 | 1.35 |
| Notes | `--font-small` | 14px / 400 | 1.35 (grace-period note 1.45, `--line-relaxed`) |
| Eyebrow | `--font-eyebrow`, `--tracking-label` | 13px / 600, uppercase, 0.075em | 1.35 |
| Navigation | `--font-caption` | 12px / 400 | 1.35 |

**Rules**
- All money uses tabular numerals, including inline amounts in sentences, endpoints and dialogs. The one shared utility is the `.money` class: `FinancialAmount` applies it, and `MoneyText` wraps every dollar amount inside a string. `AppHeader`, `ListRow`, `EducationNote` and `SaveChoice` pass their text through `MoneyText`. `verify.js` checks every visible amount on every screen.
- One hero number per screen.
- Headings use `--tracking-heading` (-0.025em). Do not repeat the literal value.
- Tracking scale: `--tracking-snug` -0.015em, `--tracking-tight` -0.025em (`--tracking-heading` is an alias), `--tracking-tighter` -0.035em, `--tracking-amount` -0.04em, `--tracking-label` 0.075em.

## 4. Spacing, radius, elevation

- **Spacing:** 4px base, `--space-1` to `--space-20` (the number × 4px). In use: 4, 8, 12, 16, 20, 24, 28, 32, 36, 56, 72. Reserved: 40, 48, 64, 80.
- **Semantic spacing:** `--card-padding` 18px (14px at 374px or less), `--flow-padding` 14px, `--content-inset` 26px (22px at 374px or less), `--slider-inset` 10px.
- **Radius:** `--radius-small` 10 (badge), `--radius-card` 16, `--radius-note` 18, `--radius-tile` 22, `--radius-sheet` 32, `--radius-pill` 999. `--phone-radius` 65 and `--screen-radius` 54 are presentation only.
- **Elevation:** `--shadow-soft` (avatar, toggle knob), `--shadow-thumb` (slider thumb), `--shadow-phone` (phone frame, dialog). Cards use tonal surfaces, not shadows.
- **Lines:** `--border-divider` (1px `--color-border`) for every divider; focus uses `--focus-outline` (3px primary) and `--focus-offset` (4px).
- **Icon sizes:** `--icon-small` 20 (save-choice radio), `--icon-action` 25 (button and pencil icons), `--icon-medium` 26, `--icon-large` 30, `--icon-xlarge` 45 (Confirm card icon).
- **Icon circle sizes:** `--icon-circle-xsmall` 44 (calendar at 374px or less), `--icon-circle-small` 46, `--icon-circle-medium` 50, `--icon-circle-large` 62, tile `--icon-tile-width` × `--icon-tile-height` 86 × 82, ring `--icon-circle-ring` 4. New components reuse these sizes; do not add new ones.
- **Reserved tokens** (defined, not yet used; keep them): `--weight-bold`, `--color-scrim`, `--space-10`, `--space-12`, `--space-16`, `--space-20`.
- **Hit areas:** when a control must look smaller than 44px (the disabled cash-goal pencil is 32px wide), a centered `::before` of `--touch-target` × `--touch-target` provides the hit area without moving the icon.
- Device-chrome and component-internal sizes stay as literals in `app.css`; anything shared across components belongs in `tokens.css`.
- **Touch targets:** primary actions 56px high (`--control-height`); all other interactive regions at least 44px (`--touch-target`).

## 5. Layout and presentation

- Screen canvas 390 × 890 CSS px (`--phone-width`, `--phone-height`, bezel `--phone-bezel`). Desktop shows one phone scaled to fit on a charcoal stage; mobile renders the app full-screen at 390 × 844 and scrolls vertically on smaller phones. No horizontal overflow.
- Device chrome (status bar, dynamic island, home indicator) is illustrative and not connected to system state. Fixed heights: `--status-height` 54, `--status-row-height` 26, `--header-height` 62, `--home-height` 28, `--nav-height` 70; the header gradient covers `--header-gradient-height` 300.
- Screen transitions are a 180ms fade (`--duration-screen`); control transitions are 140ms (`--duration-control`), easing `--ease-out`. Both are removed under `prefers-reduced-motion`.

## 6. Components

Status: **Current** exists in code. **Planned** is needed for the MVP.

| Component | Status | Purpose and variants |
| --- | --- | --- |
| StatusBar | Current | Illustrative 9:41 status bar; no props |
| AppHeader | Current | `variant`: `notice` (wordmark and avatar) or `flow` (back button, `title`, optional `subtitle`, `onBack`) |
| BottomNavigation | Current | Home active; Accounts and Profile disabled in the prototype |
| PrimaryButton | Current | Gradient action; `icon`: `arrow` or `external` (`external` is unused since the Chase handoff was removed; reserved) |
| SecondaryButton | Current | Quiet action. Unused since the handoff dialog was removed (reserved) |
| RoundedCard | Current | `variant`: `sheet`, `mint`, `lavender`, `neutral`; `surface` is the default value but no screen uses it (reserved) |
| StatusBadge | Current | Deadline label on deadline fill. Unused since Notice dropped the badge; the week strip carries the due date (reserved) |
| FinancialAmount | Current | `size`: `hero`, `statement`, `inline`; shared USD formatting |
| ListRow | Current | `label`, optional `detail`, leading `icon`, `trailing` (amount or control); `className` adds context such as dividers. Replaced AccountRow |
| WeekStrip | Current | `week` from `weekFor(scenario)`. Non-interactive strip of seven days from today in small secondary text; dots and labels under Today (neutral), Due (deadline) and Payday (positive) only. No connecting line. `role="img"` with a summary label such as "Bill due Oct 18, two days before payday Oct 20". Replaced Timeline; every scenario reuses it |
| SegmentedControl | Current | `value`, `onChange`; Full / Minimum / Custom as a native radio group |
| AmountSlider | Current | Native range with endpoints and value text. Planned: threshold markers at minimum, cash-goal line and statement balance |
| CashSummary | Current | `amount`; `variant`: `columns` (Decide), `rows` (Confirm & save): Cash kept and Still owed. Cash kept is mint only when the cash goal is kept, otherwise neutral; no caption inside the cell, both cells keep equal height. The text signal is in the screen's note |
| ActionBar | Current | Sticky bottom action bar for every flow screen's primary action (Decide, Confirm & save, future screens): surface background, top hairline, safe-area padding; content scrolls above it |
| EducationNote | Current | Lavender learning note with optional `title`; `compact` neutral reminder |
| ToggleSwitch | Current | `checked`, `onChange`; native checkbox exposed as a switch. Its accessible name is fixed to Review after payday |
| MoneyText | Current | Wraps each dollar amount in a string in `.money` (tabular numerals); non-string children pass through |
| Tag / PrototypeTag | Current | `Tag`: small neutral pill (`.tag`), used for "Changes your $200 goal". `PrototypeTag`: a "Simulated" Tag. One per screen, followed by one sentence that covers every simulated action on that screen (Confirm & save: "Scheduling won’t move any money." before, "No money moved and no reminder will be sent." after) |
| PhoneFrame | Current | Presentation frame, status bar and home indicator; scales to fit on desktop. `screenRef` exposes the scroll container |
| IconCircle | Current | `size`: `xsmall`, `small` (avatar, Chase mark), `medium` (calendar), `large` (reserved), `tile` (Confirm card icon); `tone`: `surface`, `neutral`, `outline`; `as`: `div` or `button` |
| Eyebrow | Current | Uppercase section label |
| ComparisonCard | Planned | "Last time" and "This time" side by side: the condition that changed and its effect on the plan |
| SaveChoice | Current | `value` (`once` or `rule`), `onChange`, `ruleDescription`, `ruleNote`. Native radio pair: "Only this time" ("Nudge asks again next month.", default) / "Make it my rule" ("Keep $280 until payday, every month.", "Pay the minimum payment, every month." or "Pay the full statement balance, every month."), with a "Changes your $200 goal" Tag only when the rule differs from the goal |
| RuleCard / RulesList | Planned | A stored goal or rule, when it was set, why, with edit and delete |
| AmountInput, DateConfirm | Planned | Setup: cash goal amount and user-confirmed payday |
| Confirm & save (screen) | Current | `src/screens/Confirm.tsx`. Replaced Plan and HandoffDialog. Before: You chose, Pay by Oct 18, Cash kept / Still owed, one note (it starts "Below your $200 cash goal." when below the goal), SaveChoice; ActionBar with Schedule payment. After: calendar tile, Scheduled, Pay on Oct 18, one merged note, Review after payday; ActionBar with Done |
| ScenarioSwitch | Planned | Hidden demo control: Month 1 / Month 2 |

## 7. Patterns

1. **First-time decision:** Notice, then Understand & decide, then Confirm & save (confirmation and the saved choice on one screen).
2. **Change review (Month 2):** Notice shows what changed. Understand opens with a ComparisonCard and the question "Does your plan still fit?". The user can keep the plan, adjust this time only, or update the rule.
3. **Rules:** every stored goal or rule is visible, editable and deletable, with the reason it was set.
4. **Optional prediction prompt:** before revealing the outcome of a change, ask "Do you think last month's plan still works?". This is used in user testing to measure learning.

## 8. Content

**Voice:** plain, second person, calm. Explain a term the first time it appears. No urgency language, no blame.

**Glossary**

| Concept | Use | Avoid |
| --- | --- | --- |
| Bill amount | "Statement balance" (label); "card bill" (headlines) | "bill total" |
| Remaining amount | "Still owed" | "remaining balance", "the remaining $X" |
| Money left in checking | "Cash kept" | "Cash left" |
| Status date | "Due Oct 18" | "Bill due Oct 18" in badges |
| Action date | "Pay by Oct 18" | "Pay now" when the payment is scheduled |
| Scheduled date | "Pay on Oct 18" under the "Scheduled" eyebrow | "Scheduled for Oct 18" (repeats Scheduled) |
| Amount caption (Decide) | "Your payment" | "Pay now" |
| Header subtitle | "$485 · Due Oct 18" | |
| Options | "Full", "Minimum", "Custom" (controls); "full statement balance", "minimum payment" (sentences) | |
| Reminder | "Review after payday" | "reminder" alone |
| Brand | "nudge" as the wordmark only; "Nudge" in text | |
| Apostrophes | Curly apostrophes (’) in UI copy | Straight apostrophes (') |

**Financial wording**
- Qualify outcomes: "generally avoids a late fee", "may accrue interest".
- Grace period, one sentence only: "Paying the full statement balance may avoid purchase interest when a grace period applies." It lives in `gracePeriodNote` in `data.ts`.
- No "Recommended" badge. Options carry factual labels tied to the user's goal (for example "Keeps your $200 cash goal").
- No interest dollar amounts unless calculated from real account data.
- Describe changes as "Does your plan still fit?". Do not imply the earlier choice was wrong.

## 9. Data and state

- `src/data.ts` holds the demo scenario: October 15, $485 statement balance, due Oct 18, payday Oct 20, $540 checking, $35 minimum, $200 cash goal, $340 initial selection. Demo dates are independent of the device clock.
- Derived values: `validPayment()` clamps to minimum and statement balance; `paymentSummary()` returns Cash kept and Still owed; `money()` formats USD with no decimals; `paymentEducation()` returns the note title and body for the current zone. All UI reads from these functions.
- **Education note by zone** (goal line = checking minus cash goal):
  - at the minimum payment: minimum avoids a late fee, Still owed may accrue interest;
  - above minimum, up to the goal line: keeps the cash goal, Still owed may accrue interest;
  - above the goal line, below the statement balance: below the cash goal, Still owed may accrue interest;
  - full statement balance: "Pays the full statement balance" / "You’ll keep $55, below your $200 cash goal."
- `ruleFor()` names the rule that "Make it my rule" saves. Rules are goal-based, never a fixed dollar payment: "Pay the minimum payment", "Pay the full statement balance", or in between "Keep $[Cash kept] in checking until payday", flagged "Changes your $200 goal" when it differs from the current goal. Each rule keeps the reason it was set. Saved rules live in App state for now.
- `defaultPayment(scenario)`: from the saved rule if one exists, otherwise checking minus the current cash goal. Month 1: $540 − $200 = $340. Month 2: $560 − $200 = $360.
- Scenario dates are stored once as day numbers (`today`, `dueDay`, `paydayDay`); `currentDate`, `dueDate` and `payday` strings are derived. `weekFor(scenario)` builds the week strip.
- `scenarios.month2` (draft, not yet wired to screens): November 15; $520 statement balance including $145 carried from October, $35 minimum, due Nov 18, payday Nov 20, $560 checking, saved rule keep $200 in checking until payday. Copy may say the carried amount may have accrued interest, never an interest amount.
- **Planned (MVP):** user goals and rules stored in `localStorage`; a hidden scenario switch for demos and testing.

## 10. Accessibility

- Text meets 4.5:1 contrast through the text-safe tokens in section 2.
- Visible focus: 3px primary outline, 4px offset.
- Native controls (radio group, range, checkbox, dialog) with accessible names and value text that state consequences, for example "$340 payment, $200 cash kept, $145 still owed".
- Live amounts update inside `aria-live="polite"`.

## 11. Scope and simulation

- **Simulated:** bank connection, payment, reminders. Every screen with a simulated action shows one `PrototypeTag` and one sentence covering all of them.
- **Not implemented:** real account data, payment submission, APR or interest estimates, investment content, chat.
- **v0 limits to lift in the MVP:** fixed $200 goal and disabled goal editor; no persistence across reloads; Accounts and Profile disabled.

## 12. History and verification

**v0 translation notes** (from the image-to-code pass): one scalable CSS phone replaces three photographed devices; Phosphor icons approximate the reference icons; the Chase mark is the Simple Icons asset bundled locally; the $340 thumb sits at its mathematically correct position (67.8% of $35 to $485); system font rendering may differ slightly from the mockup.

**Verification:** see `design-qa.md` for rendered comparisons and viewport coverage. Screenshots live in `output/playwright/`; the approved baseline is `output/playwright/baseline/`, produced by `output/playwright/capture.mjs` (Chrome software rendering) and compared with `output/playwright/diff.mjs`. Any change to tokens or components needs before/after screenshots of every screen at 390px and 374px. `output/playwright/verify.js` holds the behavior assertions.
