# Nudge design system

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
