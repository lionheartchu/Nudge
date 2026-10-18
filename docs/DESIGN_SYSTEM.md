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
| Brand action gradient | `--gradient-primary` | `#512bfa` to `#4831f2` | Primary button and selected segment only |
| Ink | `--color-text` | `#0c0b2d` | Headlines, amounts, body copy |
| Secondary text | `--color-text-secondary` | `#726eae` | Subtitles, captions, endpoints, notes |
| Learn | `--color-lavender` | `#efeefd` | Education note background |
| Kept / goal (fill) | `--color-mint` | `#e3f5ef` | Cash goal card, Cash kept |
| Kept / goal (text on mint) | `--color-mint-text` | `#064b3d` | Text on mint fills |
| Kept / goal (accent) | `--color-positive` | `#168b68` | Payday dot, goal icon, toggle on. Not for text |
| Kept / goal (text) | `--color-positive-text` | `#13795b` | Green text on white or mint |
| Deadline (accent) | `--color-deadline` | `#e84e00` | Due-date dot. Not for text |
| Deadline (fill) | `--color-deadline-surface` | `#ffead4` | Status badge background |
| Deadline (text on fill) | `--color-deadline-text` | `#bd3f00` | Status badge text |
| Deadline (text on white) | `--color-deadline-text-on-surface` | `#ce4500` | Timeline "Bill due" label |
| Neutral fill | `--color-surface-neutral` | `#f4f4f7` | Icon circles, segmented control, neutral notes |
| Divider / track | `--color-border` / `--color-track` | `#f0f0f5` / `#ddddeb` | Separators, slider track, toggle off |
| Surfaces | `--color-surface` / `--color-surface-warm` | `#ffffff` / `#fefdfd` | Cards / phone screen and sheets |
| Header | `--gradient-header` | lavender to mint | App header background only |

Presentation-only tokens (`--color-chrome`, `--color-chrome-edge`, `--color-stage`, `--color-stage-light`) style the phone frame and stage. They are not part of the product UI.

**Rules**
- Text uses text-safe tokens only, at 4.5:1 or higher against its background. Accent tokens (`--color-positive`, `--color-deadline`) are for dots, icons and fills.
- No red for financial states. Deadline orange means "time-sensitive", not "wrong".
- Purple marks what the user can act on, plus learning content. Avoid purple as decoration.

## 3. Typography

System font stack: `-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Segoe UI', sans-serif`. No remote fonts.

| Role | Size / weight | Line height |
| --- | --- | --- |
| Payment amount (hero) | 58px / 600 (54px at 374px or less) | 1.12 |
| Statement amount | 52px / 600 | 1.12 |
| Notice headline | 35px / 600 (29px at 374px or less) | 1.15 |
| Decision heading | 29px / 600 | 1.18 |
| Summary amount | 26px / 400 | 1.12 |
| Account title / inline amount | 22px / 500, 22px / 400 | 1.35 / 1.12 |
| Header title | 20px / 500 | 1.35 |
| Primary action | 19px / 400 | 1.35 |
| Labels | 18px / 400 | 1.35 |
| Body | 16px / 400 | 1.35 |
| Notes | 14px / 400 | 1.35 |
| Eyebrow | 13px / 600, uppercase, 0.075em | 1.35 |
| Navigation | 12px / 400 | 1.35 |

**Rules**
- All money uses tabular numerals, including inline amounts in sentences, endpoints and dialogs.
- One hero number per screen.
- Headings use `--tracking-heading` (-0.025em). Do not repeat the literal value.

## 4. Spacing, radius, elevation

- **Spacing:** 4px base. In use: 4, 8, 12, 16, 20, 24, 28, 32, 36, 56, 72. Reserved: 40, 48, 64, 80.
- **Semantic spacing:** card padding 18px (14px at 374px or less), flow padding 14px, content inset 26px (22px at 374px or less), slider inset 10px.
- **Radius:** badge 10, card 16, note 18, icon tile 22, sheet 32, pill 999. Phone frame 65 and screen 54 are presentation only.
- **Elevation:** `--shadow-soft` (avatar, toggle knob), `--shadow-thumb` (slider thumb), `--shadow-phone` (phone frame, dialog). Cards use tonal surfaces, not shadows.
- **Touch targets:** primary actions 56px high; all other interactive regions at least 44px.

## 5. Layout and presentation

- Screen canvas 390 × 890 CSS px. Desktop shows one phone scaled to fit on a charcoal stage; mobile renders the app full-screen at 390 × 844 and scrolls vertically on smaller phones. No horizontal overflow.
- Device chrome (status bar, dynamic island, home indicator) is illustrative and not connected to system state.
- Screen transitions are a 180ms fade, removed under `prefers-reduced-motion`.

## 6. Components

Status: **Current** exists in code. **Extract** exists as repeated markup and should become a component. **Planned** is needed for the MVP.

| Component | Status | Purpose and variants |
| --- | --- | --- |
| AppHeader | Current | `notice`: wordmark and avatar; `flow`: back button, title, optional subtitle |
| BottomNavigation | Current | Home active; Accounts and Profile disabled in the prototype |
| PrimaryButton | Current | Gradient action; `arrow` or `external` icon |
| SecondaryButton | Current | Quiet action |
| RoundedCard | Current | `sheet`, `mint`, `lavender`, `neutral` (`surface` reserved) |
| StatusBadge | Current | Deadline label on deadline fill |
| FinancialAmount | Current | `hero`, `statement`, `inline`; shared USD formatting |
| AccountRow, to become ListRow | Current / Extract | Label and value; optional leading icon and trailing value |
| Timeline | Current | Bill due and payday endpoints; should take dates as props |
| SegmentedControl | Current | Full / Minimum / Custom as a native radio group |
| AmountSlider | Current | Native range with endpoints and value text. Planned: threshold markers at minimum, cash-goal line and statement balance |
| CashSummary | Current | `columns` (Decide), `rows` (Plan): Cash kept and Still owed |
| EducationNote | Current | Lavender learning note; `compact` neutral reminder |
| ToggleSwitch | Current | Native checkbox exposed as a switch |
| HandoffDialog | Current (v0) | Simulated bank handoff; replaced by ConfirmPayment in the MVP |
| PhoneFrame | Extract | Presentation frame from `App.tsx` |
| IconCircle | Extract | Unifies avatar, bank mark, calendar icon, plan icon |
| Eyebrow | Extract | Uppercase section label |
| ComparisonCard | Planned | "Last time" and "This time" side by side: the condition that changed and its effect on the plan |
| SaveChoice | Planned | Radio pair: "Only this time" / "Make it my rule" |
| RuleCard / RulesList | Planned | A stored goal or rule, when it was set, why, with edit and delete |
| AmountInput, DateConfirm | Planned | Setup: cash goal amount and user-confirmed payday |
| ConfirmPayment | Planned | In-app confirmation labeled as simulated |
| ScenarioSwitch | Planned | Hidden demo control: Month 1 / Month 2 |

## 7. Patterns

1. **First-time decision:** Notice, then Understand & decide, then Confirm, then Save choice.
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
| Header subtitle | "$485 · Due Oct 18" | |
| Options | "Full", "Minimum", "Custom" (controls); "full statement balance", "minimum payment" (sentences) | |
| Reminder | "Review after payday" | "reminder" alone |
| Brand | "nudge" as the wordmark only; "Nudge" in text | |

**Financial wording**
- Qualify outcomes: "generally avoids a late fee", "may accrue interest".
- Grace period, one sentence only: "Paying the full statement balance may avoid purchase interest when a grace period applies."
- No "Recommended" badge. Options carry factual labels tied to the user's goal (for example "Keeps your $200 cash goal").
- No interest dollar amounts unless calculated from real account data.
- Describe changes as "Does your plan still fit?". Do not imply the earlier choice was wrong.

## 9. Data and state

- `src/data.ts` holds the demo scenario: October 15, $485 statement balance, due Oct 18, payday Oct 20, $540 checking, $35 minimum, $200 cash goal, $340 initial selection. Demo dates are independent of the device clock.
- Derived values: `validPayment()` clamps to minimum and statement balance; `paymentSummary()` returns Cash kept and Still owed; `money()` formats USD with no decimals. All UI reads from these functions.
- **Education note by zone** (goal line = checking minus cash goal):
  - at the minimum payment: minimum avoids a late fee, Still owed may accrue interest;
  - above minimum, up to the goal line: keeps the cash goal, Still owed may accrue interest;
  - above the goal line, below the statement balance: below the cash goal, Still owed may accrue interest;
  - full statement balance: full-payment note.
- **Planned (MVP):** Month 1 and Month 2 scenarios in `data.ts`; user goals and rules stored in `localStorage`; a hidden scenario switch for demos and testing.

## 10. Accessibility

- Text meets 4.5:1 contrast through the text-safe tokens in section 2.
- Visible focus: 3px primary outline, 4px offset.
- Native controls (radio group, range, checkbox, dialog) with accessible names and value text that state consequences, for example "$340 payment, $200 cash kept, $145 still owed".
- Live amounts update inside `aria-live="polite"`.

## 11. Scope and simulation

- **Simulated:** bank connection, payment, reminders. Every simulated action says so on screen.
- **Not implemented:** real account data, payment submission, APR or interest estimates, investment content, chat.
- **v0 limits to lift in the MVP:** fixed $200 goal and disabled goal editor; no persistence across reloads; Accounts and Profile disabled.

## 12. History and verification

**v0 translation notes** (from the image-to-code pass): one scalable CSS phone replaces three photographed devices; Phosphor icons approximate the reference icons; the Chase mark is the Simple Icons asset bundled locally; the $340 thumb sits at its mathematically correct position (67.8% of $35 to $485); system font rendering may differ slightly from the mockup.

**Verification:** see `design-qa.md` for rendered comparisons and viewport coverage. Screenshots live in `output/playwright/`. Any change to tokens or components needs before/after screenshots of every screen at 390px and 374px.
