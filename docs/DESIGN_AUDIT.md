# Nudge prototype: design implementation audit

Scope: `src/`, `index.html`, `public/`, at commit `7bac898`. Audit was read-only; values are quoted from the code.

## 1. Stack

- **Framework:** React 19 (`react`, `react-dom` `^19.2.0`) with TypeScript `~5.9.3`.
- **Styling:** plain global CSS. There are two sheets, both imported in `src/main.tsx`: `src/styles/tokens.css` (CSS custom properties on `:root`) and `src/styles/app.css` (BEM-like class names). No Tailwind, CSS modules or CSS-in-JS.
- **Icons:** `@phosphor-icons/react` `^2.1.10`.
- **Build tool:** Vite `^6.3.5` with `@vitejs/plugin-react`. `vite.config.ts` sets `server: { host: '127.0.0.1', port: 4173, strictPort: true }`.
- **Entry:** `index.html` loads `<script type="module" src="/src/main.tsx">`. `main.tsx` renders `<App />` in `<React.StrictMode>`.

File tree:

```
src/
├── App.tsx
├── main.tsx
├── data.ts
├── components/
│   └── ui.tsx
├── screens/
│   ├── Notice.tsx
│   ├── Decide.tsx
│   └── Plan.tsx
└── styles/
    ├── tokens.css
    └── app.css
public/
└── assets/
    └── chase.svg
```

**Screen organization:** one page with no router. `App.tsx` holds `const [screen, setScreen] = useState<Screen>('notice')`, where `Screen = 'notice' | 'decide' | 'plan'`. It conditionally renders one screen inside `<main className="screen-container" key={screen}>`, all inside a simulated phone frame. `HandoffDialog` is a native `<dialog>` rendered outside the phone.

## 2. Typography

**Font family**

- `--font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Segoe UI', sans-serif` (`tokens.css:35`). It is applied on `body` (`app.css:2`), and `button, input { font: inherit; }` (`app.css:3`).
- Fonts load from: none. This is a system stack only, with no web fonts, `@font-face` or Google Fonts.

**Weights**

| Token | Value | Used by |
|---|---|---|
| `--weight-regular` | 400 | `.primary-button`, `.financial-amount--inline` (2 uses) |
| `--weight-medium` | 500 | `.header-title`, `.statement-details h2`, `.secondary-button` (3 uses) |
| `--weight-semibold` | 600 | `h1, h2`, `.status-time`, `.wordmark`, `.eyebrow`, `--hero`, `--statement`, `.handoff-label` (7 uses) |
| `--weight-bold` | 700 | never used |

`<strong>` inside the dialog uses the browser default weight. Everything else inherits 400 from `body`.

**Size / line-height / weight combinations**

Defaults inherited from `body`: line-height `--line-body` 1.35 and weight 400.

| Size | Line-height | Weight | Tracking | Where |
|---|---|---|---|---|
| 12 `--font-caption` | 1.35 | 400 | — | `.nav-item` labels (`app.css:87`) |
| 13 `--font-eyebrow` | 1.35 | 600 | 0.075em, uppercase | `.eyebrow`: "Payment to review", "You chose" (`app.css:50`) |
| 14 `--font-small` | 1.35 | 400 | — | `.header-subtitle`, `.cash-goal span`, `.reminder-copy span`, `.handoff-caption`, `.handoff-reminder`, dialog `.rounded-card`, `.timeline-labels` at ≤374px |
| 14 | 1.35 | 400 | -0.015em | `.education-body` (`app.css:120`) |
| 14 | **1.45** (hardcoded) | 400 | — | `.grace-note` (`app.css:121`) |
| 14 | 1.35 | 600 | — | `.handoff-label` (`app.css:153`) |
| 16 `--font-body` | 1.35 | 400 | — | body default: `.current-date`, `.status-badge`, `.timeline-labels`, `.segment`, `.cash-summary--columns` labels, dialog `p` |
| 16 | **26px** (hardcoded) | 600 | — | `.status-time` "9:41" (`app.css:22`) |
| 16 | 1.35 | 500 | — | `.secondary-button` (`app.css:48`) |
| 16 | 1.35 | 400 | -0.035em | `.education-title` (`app.css:119`) |
| 18 `--font-label` (16 at ≤374px) | 1.35 | 400 | — | `.account-row`, `.statement-caption`, `.slider-endpoints`, `.avatar` |
| 18 | 1.35 | 400 | -0.025em | `.cash-goal p`, `.reminder-copy p` |
| 19 `--font-action` | 1.35 | 400 | -0.025em | `.primary-button` (`app.css:45`) |
| 20 `--font-title` | 1.35 | 500 | -0.025em | `.header-title` (`app.css:37`) |
| 20 | 1.35 | 400 | — | `.payment-display p` "Pay now", `.pay-by` |
| 20 | 1.35 | 400 | -0.025em | `.cash-summary--rows > div` labels on Plan (`app.css:131`) |
| 22 `--font-subheading` | 1.35 | 500 | -0.015em | `.statement-details h2` "Chase card" (`app.css:68`) |
| 22 | 1.12 | 400 | -0.025em | `.financial-amount--inline`: Checking amount, Plan row amounts (`app.css:54`) |
| 26 `--font-summary` | 1.12 | 400 | -0.025em | `.cash-summary--columns .financial-amount` (`app.css:114`) |
| 29 `--font-section` | 1.18 `--line-heading` | 600 | -0.025em | `.decision-content h1`, `.handoff-dialog h2` |
| 30 `--font-brand` | **1** (hardcoded) | 600 | -0.025em | `.wordmark` "nudge" (`app.css:31`) |
| 35 `--font-headline` (29 at ≤374px) | 1.15 `--line-notice` | 600 | -0.025em | `.notice-introduction h1` (`app.css:61`) |
| 52 `--font-statement` | 1.12 `--line-tight` | 600 | -0.04em | `.financial-amount--statement`, $485 on Notice |
| 58 `--font-amount` (54 at ≤374px) | 1.12 | 600 | -0.04em | `.financial-amount--hero`, $340 on Decide and Plan |

**Tabular numerals**

- Applied to the `.financial-amount` class only: `font-variant-numeric: tabular-nums;` (`app.css:51`).
- Money rendered outside that class has no tabular numerals: `.slider-endpoints` ($35 / $485), `.header-subtitle` ("$485 due Oct 18"), `.cash-goal p` ("Keep $200…"), `.education-body`, and the `<strong>` amount in `.handoff-dialog`.

## 3. Color

**Hardcoded colors outside `tokens.css`**

- `index.html:6`: `<meta name="theme-color" content="#f6f4ff" />`. This is the only one.
- `app.css` and all `.tsx` files contain no hex, rgb or hsl literals.
- `chase.svg` has no fill. Its color comes from `--color-chase` through a CSS mask.

**Every color value (all defined in `src/styles/tokens.css`)**

"Uses" counts `var()` references in `app.css`.

| Token | Value | Uses | Example locations |
|---|---|---|---|
| `--color-primary` | `#4b2bf7` | 11 | focus outlines, `.secondary-button` text, `.info-icon`, `.education-title`, slider track fill and thumb, `.handoff-label` |
| `--color-primary-start` | `#512bfa` | 0 direct (1 in token) | `--gradient-primary` only |
| `--color-primary-end` | `#4831f2` | 0 direct (1 in token) | `--gradient-primary` only |
| `--color-primary-dark` | `#3513aa` | 2 | `::selection`, `.nav-item.is-active` |
| `--color-text` | `#0c0b2d` | 2 | `body`, `.handoff-dialog` |
| `--color-text-secondary` | `#7f7bb5` | 12 | `.header-subtitle`, `.current-date`, `.statement-caption`, `.payment-display p`, `.slider-endpoints`, `.grace-note`, `.pay-by`, … |
| `--color-text-muted` | `#8985b7` | 2 | `.nav-item`, `.plan-selection .eyebrow` |
| `--color-surface` | `#ffffff` | 7 | `.rounded-card`, `.avatar`, button text, slider thumb border, toggle knob |
| `--color-surface-warm` | `#fefdfd` | 6 | `.phone-screen`, sheet, `.home-indicator`, dialog, mobile `body` |
| `--color-surface-neutral` | `#f4f4f7` | 5 | `.segmented-control`, `.bank-mark` border, `.plan-card-icon`, `.calendar-icon`, `--neutral` card |
| `--color-lavender` | `#efeefd` | 3 | `::selection`, `--lavender` card, `.secondary-button` |
| `--color-mint` | `#e3f5ef` | 2 | `--mint` card, `.cash-kept` |
| `--color-mint-text` | `#064b3d` | 2 | `--mint` card, `.cash-kept` |
| `--color-positive` | `#168b68` | 6 | timeline payday dot and label, `.goal-icon`, `.cash-goal span`, `.goal-edit`, toggle on state |
| `--color-deadline` | `#e84e00` | 3 | `.status-badge`, timeline due dot and label |
| `--color-deadline-surface` | `#ffead4` | 1 | `.status-badge` |
| `--color-border` | `#f0f0f5` | 6 | `.checking-row`, `.bottom-navigation`, segment divider, `.cash-summary--columns`, `.plan-selection`, `.reminder-row` |
| `--color-track` | `#ddddeb` | 6 | `.timeline-line`, slider track, toggle off state, `.secondary-button:hover` |
| `--color-handle` | `#d8d8e5` | 1 | `.sheet-handle` |
| `--color-chase` | `#0088cf` | 1 | `.bank-mark span` |
| `--color-chrome` | `#080809` | 5 | phone frame, `.status-bar` text, `.dynamic-island`, `.home-indicator span`, frame inset shadow |
| `--color-chrome-edge` | `#83837f` | 1 | `.phone-frame` outline |
| `--color-stage` | `#353534` | 2 | `body` background, stage gradient |
| `--color-stage-light` | `#555553` | 1 | stage gradient |
| `--color-icon-dark` | `#2b2b38` | 2 | `.plan-card-icon`, `.education-note--compact .info-icon` |
| `--color-scrim` | `rgb(12 11 45 / 22%)` | 1 | `.handoff-dialog::backdrop` |

**Gradients**

- `--gradient-primary: linear-gradient(115deg, var(--color-primary-start), var(--color-primary-end))`, 2 uses: `.primary-button`, `.segment.is-selected`.
- `--gradient-header: linear-gradient(125deg, #f9f6ff 4%, #ebe8ff 44%, #d6f2ef 100%)`, 1 use: `.app-surface`. Its stops are raw hex inside the token.
- `--gradient-header-sheen: linear-gradient(100deg, #f6f2ff 4%, #eeedff 57%, #f0fcf8 100%)`, 1 use: `.app-surface:has(.screen--notice)::before`. Stops are raw hex inside the token.
- `.prototype-stage` builds an inline radial gradient from tokens: `radial-gradient(ellipse at 50% 42%, var(--color-stage-light), var(--color-stage) 75%)` (`app.css:14`).
- The slider track builds an inline linear gradient: `linear-gradient(to right, var(--color-primary) 0%, … var(--range-progress), var(--color-track) …)` (`app.css:105`).

**Shadow colors** (inside shadow tokens): `rgb(12 11 45 / 9%)`, `rgb(12 11 45 / 18%)`, `rgb(0 0 0 / 34%)`.

**Tokens vs hardcoded:**

- Every color is tokenized except:
  - the `index.html` theme-color `#f6f4ff`;
  - the six raw hex gradient stops inside the two header gradient tokens;
  - the three `rgb()` values inside the shadow tokens.
- `docs/DESIGN_SYSTEM.md` (102 lines) documents the tokens.

## 4. Spacing, radius, elevation

**Spacing tokens**

| Token | Value | Uses |
|---|---|---|
| `--space-1` | 4px | 19 |
| `--space-2` | 8px | 20 |
| `--space-3` | 12px | 24 |
| `--space-4` | 16px | 20 |
| `--space-5` | 20px | 13 |
| `--space-6` | 24px | 7 |
| `--space-7` | 28px | 3 |
| `--space-8` | 32px | 1 |
| `--space-9` | 36px | 2 |
| `--space-14` | 56px | 3 (as height/width) |
| `--space-18` | 72px | 2 (as width/height) |
| `--space-10` / `-12` / `-16` / `-20` | 40 / 48 / 64 / 80px | 0, unused |

Semantic spacing tokens:

- `--card-padding: 18px` (14px at ≤374px)
- `--flow-padding: 14px`
- `--content-inset: 26px` (22px at ≤374px)
- `--slider-inset: 10px`

**Hardcoded spacing**

- `margin-top: 2px` on `.status-badge` (`app.css:71`)
- `margin: 3px 0 var(--space-2)` on `.education-title` (`app.css:119`)
- `padding: 3px` on `.toggle-track` (`app.css:143`)
- `margin-top: -13px` on the WebKit slider thumb (`app.css:106`)
- `calc(env(safe-area-inset-bottom) + 12px)` (`app.css:166`)
- `calc(100vw - 32px)` on `.handoff-dialog`
- `calc(-1 * var(--space-1))` on `.cash-summary--rows`

**Gaps used:** 4, 8, 12, 16, 20px, all via tokens.

**Border radius**

| Value | Source | Where |
|---|---|---|
| 10px | `--radius-small` | `.status-badge` |
| 16px | `--radius-card` | `.rounded-card` base (mint cash goal, dialog lavender card), `.cash-summary--columns` |
| 18px | `--radius-note` | `.education-note`, `.cash-summary--rows > div` |
| **22px** | hardcoded | `.plan-card-icon` (`app.css:126`) |
| 32px | `--radius-sheet` | sheet top corners, `.handoff-dialog` |
| 999px | `--radius-pill` | 18 uses: buttons, segments, avatar, handle, slider, toggle, icon circles, dynamic island, home indicator |
| 65px | `--phone-radius` | `.phone-frame` |
| 54px | `--screen-radius` | `.phone-screen` |
| **58% 12%** | hardcoded | Notice sheen `border-radius: 0 0 58% 12%` (`app.css:20`) |

**Shadows**

- `--shadow-soft: 0 3px 9px rgb(12 11 45 / 9%)`: `.avatar`, toggle knob
- `--shadow-thumb: 0 3px 9px rgb(12 11 45 / 18%)`: WebKit and Firefox slider thumbs
- `--shadow-phone: 0 18px 48px rgb(0 0 0 / 34%)`: `.phone-frame`, `.handoff-dialog`
- `inset 0 0 0 3px var(--color-chrome)`: hardcoded addition on `.phone-frame` (`app.css:16`)

**Borders and outlines**

- `1px solid var(--color-border)`: `.checking-row` top, `.bottom-navigation` top, `.cash-summary--columns`, `.plan-selection` bottom, `.reminder-row` top. The segment divider is a 1px-wide `::before` filled with `--color-border`.
- `4px solid var(--color-surface-neutral)`: `.bank-mark`
- `5px solid var(--color-surface)`: slider thumbs
- `outline: 2px solid var(--color-chrome-edge)`: `.phone-frame`
- Focus ring: `outline: 3px solid var(--color-primary); outline-offset: 4px` (`app.css:8`, `:147`)
- Resets: `border: 0` on `button, fieldset`; `border: none` on `.handoff-dialog`

## 5. Components

Real components live in `src/components/ui.tsx` unless noted.

| Piece | Location | Props / variants | Real or copied |
|---|---|---|---|
| Status bar | `StatusBar`, `ui.tsx:9` | none; "9:41" hardcoded | Real |
| Header | `AppHeader`, `ui.tsx:17` | `variant: 'notice' \| 'flow'`, `title`, `subtitle`, `onBack`. The notice variant renders the wordmark and avatar | Real |
| Avatar | inside `AppHeader` notice variant | none | Inline markup in the component |
| Tab bar | `BottomNavigation`, `ui.tsx:30` | none; Home active, Accounts and Profile disabled | Real, used once |
| Primary button | `PrimaryButton`, `ui.tsx:38` | `icon: 'arrow' \| 'external'`, `className`, native button attributes | Real, used 3× |
| Secondary button | `SecondaryButton`, `ui.tsx:43` | native button attributes | Real, used 1× (dialog) |
| Card / bottom sheet | `RoundedCard`, `ui.tsx:47` | `variant: 'surface' \| 'sheet' \| 'mint' \| 'lavender' \| 'neutral'`; `sheet` adds `.sheet-handle` | Real. `surface` is never used |
| Pill / tag | `StatusBadge`, `ui.tsx:53` | `children` | Real, used 1× |
| Money text | `FinancialAmount`, `ui.tsx:57` | `amount`, `size: 'hero' \| 'statement' \| 'inline'` | Real |
| List row | `AccountRow`, `ui.tsx:63` | `label`, `amount`, `className` | Real, used 1× (Checking) |
| Timeline | `Timeline`, `ui.tsx:67` | none; reads `demo` directly | Real, used 1× |
| Segmented control | `SegmentedControl`, `ui.tsx:78` | `value`, `onChange`; options are fixed to the module-level `modes` | Real (native radios) |
| Slider | `AmountSlider`, `ui.tsx:88` | `value`, `onChange`; min, max and endpoints read `demo` | Real (native range) |
| Stat pair | `CashSummary`, `ui.tsx:99` | `amount`, `variant: 'columns' \| 'rows'` | Real, used on Decide and Plan |
| Info box | `EducationNote`, `ui.tsx:107` | `title?`, `children`, `compact` (compact switches lavender to neutral) | Real. The dialog's lavender notice is a separate `RoundedCard` with no icon (`ui.tsx:131`) |
| Toggle | `ToggleSwitch`, `ui.tsx:114` | `checked`, `onChange`; aria-label is hardcoded `Review after payday, ${demo.payday}` | Real, used 1× |
| Dialog | `HandoffDialog`, `ui.tsx:121` | `open`, `amount`, `reminder`, `onClose` | Real (native `<dialog>`) |
| Phone frame | `App.tsx:52–64` | none | Inline markup in `App`, not a component |
| Home indicator | `App.tsx:62` | none | Inline markup |
| Icon button | `.icon-button` class | none | Class reused on the back button (`ui.tsx:25`) and goal edit (`Notice.tsx:23`); not a component |
| Eyebrow | `.eyebrow` class | none | Class reused in `Notice.tsx:11` and `Plan.tsx:16`; not a component |
| Statement block / bank mark | `Notice.tsx:12–17` | none | Screen-local markup |
| Cash goal card | `Notice.tsx:20–24` | none | Screen-local markup wrapping `RoundedCard variant="mint"` |
| Payment display | `Decide.tsx:14` | none | Screen-local markup |
| Plan selection header | `Plan.tsx:14–17` (`.plan-card-icon`) | none | Screen-local markup |
| Reminder row | `Plan.tsx:20` (`.reminder-row`, `.calendar-icon`) | none | Screen-local markup |
| Icon circles | `.avatar`, `.bank-mark`, `.calendar-icon`, `.plan-card-icon` | none | Four separate class definitions for a similar pattern; no shared component |

## 6. Screens and content

### Notice: `src/screens/Notice.tsx`

**Components used:** `AppHeader` (notice variant), `RoundedCard` (sheet, mint), `FinancialAmount` (statement), `StatusBadge`, `Timeline`, `AccountRow`, `PrimaryButton`, `BottomNavigation`, plus Phosphor `TargetIcon` and `PencilSimpleIcon`.

**Visible copy:**

- "9:41"
- "nudge"
- "A"
- "October 15"
- "Your card bill is due before payday" (h1)
- "Payment to review" (rendered uppercase by CSS)
- "Chase card"
- "$485"
- "Statement balance"
- "Due Oct 18"
- "Oct 18 · Bill due"
- "Oct 20 · Payday"
- "Checking"
- "$540"
- "Keep $200 until payday"
- "Your cash goal"
- "Review my options"
- "Home", "Accounts", "Profile"

**Non-visible copy:**

- aria-label "Nudge"
- "Profile, unavailable in this prototype"
- title "Profile is outside this prototype"
- "Main navigation"
- "Accounts is outside this prototype"
- `Bill due Oct 18, payday Oct 20`
- "Cash goal is fixed for this prototype"
- title "The demo cash goal is fixed"

### Understand & Decide: `src/screens/Decide.tsx`

**Components used:** `AppHeader` (flow), `RoundedCard` (sheet), `SegmentedControl`, `FinancialAmount` (hero), `AmountSlider`, `CashSummary` (columns), `EducationNote`, `PrimaryButton`.

**Visible copy:**

- "Chase card"
- "$485 due Oct 18"
- "How much to pay?"
- "Full", "Minimum", "Custom"
- "$340"
- "Pay now"
- "$35", "$485"
- "$200" "Cash kept"
- "$145" "Still owed"
- "Full payment may avoid purchase interest when a grace period applies."
- "Use this amount"

**Education note:** text comes from `paymentEducation()` in `data.ts:37–53`.

- When fully paid:
  - Title: "Paying your statement in full"
  - Body: "Paying $485 clears this statement balance. You'll keep $55, below your $200 cash goal."
- When the amount is $35:
  - Title: "Minimum doesn't mean interest-free"
  - Body: "Paying the required minimum on time generally avoids a late fee. The remaining $450 may accrue interest."
- Otherwise:
  - Title: "Minimum doesn't mean interest-free"
  - Body: "Pay at least $35 on time to generally avoid a late fee. A smaller-than-full payment may add interest."

**Non-visible copy:**

- "Go back"
- "Payment option" (legend)
- "Payment amount"
- aria-valuetext `"$340 payment, $200 cash kept, $145 still owed"`

### Act: `src/screens/Plan.tsx`

**Components used:** `AppHeader` (flow), `RoundedCard` (sheet), `FinancialAmount` (hero), `CashSummary` (rows), `EducationNote` (compact), `ToggleSwitch`, `PrimaryButton` (external), plus Phosphor `CreditCardIcon` and `CalendarDotsIcon`.

**Visible copy:**

- "Your plan"
- "You chose" (uppercase via CSS)
- "$340"
- "Pay by Oct 18"
- "Cash kept" "$200"
- "Still owed" "$145"
- Note (still owed > 0): "Interest may apply to the remaining balance and new purchases."
- Note (still owed = 0): "Full payment may avoid purchase interest when the applicable grace-period conditions are met."
- "Review after payday"
- "Oct 20"
- "Continue to Chase"
- "You complete the payment in Chase."

**Non-visible copy:**

- sr-only h1 "Your payment plan"
- "Go back"
- toggle "Review after payday, Oct 20"

### Handoff dialog: `HandoffDialog`, `ui.tsx:121`

- "Simulated handoff"
- "Your next step is in Chase"
- "You chose to pay **$340** by Oct 18. In a connected product, you would review and complete the payment in Chase."
- "**No payment has been made.** This preview doesn't open your bank or send money."
- Reminder on: "Your Oct 20 reminder is on for this preview only. No notification has been scheduled."
- Reminder off: "Your review reminder is off."
- "Back to your plan"

### Document

- `<title>`: "Nudge — Your payment plan"
- Meta description: "Nudge — understand your options, make your plan. An interactive concept prototype."

## 7. Data and state

**Source:** the `demo` constant in `src/data.ts:1–11`:

```ts
currentDate: 'October 15'
accountName: 'Chase card'
statementBalance: 485
dueDate: 'Oct 18'
payday: 'Oct 20'
checkingBalance: 540
minimumPayment: 35
cashBufferGoal: 200
defaultPayment: 340
```

**Derived values**

- `validPayment()` clamps to 35–485.
- `paymentSummary()` returns `cashKept = checkingBalance - payment` and `stillOwed = statementBalance - payment`.
- `paymentEducation()` picks the note copy.
- `money()` uses `Intl.NumberFormat` (USD, 0 decimals).

**Literals not taken from `data.ts`**

- "9:41" (`ui.tsx:11`) and "A" (`ui.tsx:22`)
- The bank name "Chase" in the dialog title, the dialog body, "Continue to Chase" and "You complete the payment in Chase."
- `AmountSlider` aria-valuetext computes `demo.checkingBalance - value` and `demo.statementBalance - value` inline instead of calling `paymentSummary()` (`ui.tsx:93`).

**React state** (all `useState` in `App.tsx:9–16`)

- `screen`
- `amount`, initially 340
- `customAmount`, initially 340
- `mode`, initially `'custom'`
- `savedAmount`, initially 340
- `reminder`, initially `true`
- `handoff`, initially `false`
- `scale`, the phone scale factor

**Interactivity**

- **Slider:** `changeAmount` sets the mode to custom and updates `amount`. Big amount, "Cash kept", "Still owed" and the education note re-render live. The summary is wrapped in `aria-live="polite"`.
- **Segmented control:** `selectMode` sets `amount` to 485 for Full, 35 for Minimum, or the remembered `customAmount` for Custom.
- **"Use this amount":** copies `amount` into `savedAmount`. Plan renders from `savedAmount`.
- **Toggle:** changes `reminder`, which only changes the dialog copy.

**Persistence and global state**

- `localStorage` / `sessionStorage`: none.
- Global state, context or store: none. Props are drilled from `App`.
- `App` reads `--phone-width`, `--phone-height` and `--phone-bezel` from CSS at runtime with `getComputedStyle` to compute `scale` (`App.tsx:22–26`).

## 8. Inconsistencies

### Near-duplicate values

**Colors**

- Purple: `--color-primary #4b2bf7`, `--color-primary-start #512bfa` and `--color-primary-end #4831f2`. Solid primary is used on the slider, focus ring and info icon; the gradient is used on buttons and the selected segment.
- Secondary text: `--color-text-secondary #7f7bb5` vs `--color-text-muted #8985b7`.
- White: `--color-surface #ffffff` vs `--color-surface-warm #fefdfd`.
- Pale lavender-greys: `--color-border #f0f0f5` vs `--color-lavender #efeefd` vs `--color-surface-neutral #f4f4f7`.
- Track grey: `--color-track #ddddeb` vs `--color-handle #d8d8e5`.
- Very light purples:
  - header stops `#f9f6ff` and `#f6f2ff`;
  - `index.html` theme-color `#f6f4ff`;
  - mid stops `#ebe8ff` and `#eeedff`.

**Font sizes**

- 18 / 19 / 20 (`--font-label` / `--font-action` / `--font-title`)
- 12 / 13 / 14 (caption / eyebrow / small)
- 26 / 29 / 30 (summary / section / brand)
- 52 / 58 (statement / amount)
- On Plan rows, the label is 20px (`.cash-summary--rows > div`) while the amount inside is 22px (`--inline`).

**Line heights**

- `--line-tight 1.12`, `--line-notice 1.15`, `--line-heading 1.18`
- Hardcoded `1.45` (`.grace-note`) vs `--line-body 1.35`
- Hardcoded `26px` (`.status-time`) and `1` (`.wordmark`)

**Letter spacing**

- A `--tracking-heading: -0.025em` token exists, but literal `-0.025em` is repeated in:
  - `.primary-button` (`:45`)
  - `.financial-amount--inline` (`:54`)
  - `.cash-goal p` (`:82`)
  - `.cash-summary--rows > div` (`:131`)
  - `.reminder-copy p` (`:139`)
- Other untokenized values: `-0.015em` (`:68`, `:120`) and `-0.035em` (`:119`).

**Radii**

- 16 (`--radius-card`) vs 18 (`--radius-note`). The mint cash-goal card is 16 and the columns summary is 16, while the education note and the mint Plan rows are 18.
- Hardcoded 22px on `.plan-card-icon` sits between the two.

**Sizes**

- Icon-circle diameters: `.avatar` 46, `.calendar-icon` 50 (44 at ≤374px), `.bank-mark` 62, `.plan-card-icon` 86×82 (non-square; 72×72 at short heights).
- `.sheet-handle` width is 46px, the same as `.avatar`.
- Slider thumb is `34px` in WebKit (`:106`) vs `24px` in Firefox (`:109`).

**Spacing tokens used as dimensions**

- `.toggle-switch` width is `var(--space-14)`, while `.toggle-track` width is a literal `56px` (`:141`, `:143`).
- `.plan-card-icon` uses `var(--space-18)` for width and height (`:177`).
- `.cash-summary--rows` uses `var(--space-14)` for min-height (`:131`).

**Unused tokens**

- `--weight-bold`
- `--icon-small`
- `--space-10`, `--space-12`, `--space-16`, `--space-20`
- the `surface` variant of `RoundedCard`

**Hardcoded px dimensions in `app.css`**

- 126×36 dynamic island
- 18 / 25×24 status icons
- 39 Chase mark
- 3px timeline line, 17px dots
- 8px slider track
- 86 min-height on `.cash-summary--columns`
- 123 and 68 min-heights on education notes
- 45px Plan card svg
- 33px and 27px toggle; `translateX(23px)`
- 354px dialog
- 135×5 home indicator
- 174px sheen
- `min-width: 32px` on `.goal-edit`
- `min-height: 68px` on `.bottom-navigation` at short heights, vs `--nav-height: 70px`

**Icon sizes in TSX**

Phosphor `size` props bypass the `--icon-*` tokens (20 / 26 / 30): `CaretLeftIcon size={26}`, `PrimaryButton` icon `size={25}`, `PencilSimpleIcon size={25}`.

**Duplicate CSS rule**

`.bottom-navigation { margin-top: auto }` (`:85`) is repeated by `.notice-content + .bottom-navigation { margin-top: auto; }` (`:86`).

### Same concept named differently in copy

**The bill**

- "Your card bill" (Notice h1)
- "Statement balance" (Notice)
- "Bill due" (timeline)
- "statement balance" / "Paying your statement in full" (education note)
- "$485 due Oct 18" (header)

**The remaining amount**

- "Still owed" (summary)
- "The remaining $450" (minimum note)
- "the remaining balance" (Plan note)

**The due date**

- "Due Oct 18" (badge)
- "Oct 18 · Bill due" (timeline)
- "due Oct 18" (header)
- "Pay by Oct 18" (Plan)
- "by Oct 18" (dialog)

**Payment timing**

- "Pay now" (Decide)
- "Pay by Oct 18" (Plan)
- "You chose to pay" (dialog)

**Full payment**

- "Full" (segment)
- "Paying your statement in full" (note)
- "Full payment may avoid purchase interest when a grace period applies." (Decide)
- "…when the applicable grace-period conditions are met." (Plan)

**Minimum**

- "Minimum" (segment)
- "the required minimum" (note)
- "Pay at least $35" (note)

**Reminder**

- "Review after payday" (Plan row)
- "Your Oct 20 reminder" (dialog, on)
- "Your review reminder" (dialog, off)

**Plan**

- "Your plan" (header)
- "Your payment plan" (sr-only h1 and `<title>`)
- "Back to your plan" (dialog)

**Brand:** "nudge" (lowercase wordmark) vs "Nudge" (aria-label and `<title>`).

**Education title:** "Minimum doesn't mean interest-free" is shown for any custom amount, for example $340, not only for the minimum (`data.ts:47–51`).

### Inline styles that bypass the stylesheet

- `App.tsx:53`: `style={{ '--phone-scale': scale } as CSSProperties}`
- `ui.tsx:94`: `style={{ '--range-progress': `${progress}%` } as CSSProperties}`

### Other markup outside the styling system

- `className="headline-break"` on the `<br>` in `Notice.tsx:8` has no matching rule in `app.css`.
- `@media (max-width: 374px)` overrides five `:root` tokens: `--font-headline`, `--font-label`, `--font-amount`, `--card-padding` and `--content-inset` (`app.css:183`).
