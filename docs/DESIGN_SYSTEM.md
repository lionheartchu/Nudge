# Nudge design system

## Authority and purpose

The approved `assets/Three-Screen Mockup.png` is the visual source of truth. This system translates that image into real HTML/CSS, not a redesign. Nudge helps young adults understand a payment decision while making it: **Notice → Understand & Decide → Act**.

The brief fixes the product, copy, data, scope, and system-native font. The image fixes the palette, composition, hierarchy, and spacing relationships. No financial recommendation or universal best payment is implied.

## Visual tokens

All semantic values live in `src/styles/tokens.css`. Sampling the supplied raster found dominant mint RGB (227,245,240), lavender (239,238,253), and action-purple (72,49,242); the semantic colors follow those samples and visual comparison. No new brand palette is introduced. Values are visually derived from the supplied raster; no original Figma values or font metadata were supplied. Gradients are limited to the existing header and primary actions.

| Role | Value | Usage |
| --- | --- | --- |
| Primary | `#4b2bf7` | Selected payment option, slider, info icon |
| Primary gradient | `#512bfa → #4831f2` | Main action and selected segment |
| Navy | `#0c0b2d` | Headlines, amounts, primary copy |
| Secondary lavender | `#7f7bb5` | Supporting labels and captions |
| Muted lavender | `#8985b7` | Small reference-matched labels |
| White / warm white | `#ffffff` / `#fefdfd` | Sheets and content surfaces |
| Lavender info | `#efeefd` | Payment education |
| Mint / mint text | `#e3f5ef` / `#064b3d` | Cash kept and cash goal |
| Positive | `#168b68` | Payday and enabled reminder |
| Deadline / tint | `#e84e00` / `#ffead4` | Due date and deadline badge |
| Divider / track | `#f0f0f5` / `#ddddeb` | Quiet separators and range track |

Secondary text intentionally retains the light lavender of the reference; this is not a claim of full WCAG contrast compliance. Keyboard focus receives a distinct primary outline. Color never carries payment consequences alone.

## Type

Use `-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Segoe UI', sans-serif`. No remote fonts. System rendering varies across operating systems.

| Role | Size / weight | Line height |
| --- | --- | --- |
| Payment amount | 58px / 600 | 1.12 |
| Statement amount | 52px / 600 | 1.12 |
| Notice headline | 35px / 600 | 1.15 |
| Decision heading | 29px / 600 | 1.18 |
| Account title | 22px / 500 | 1.35 |
| Header / action | 20px / 19px, 400–500 | 1.35 |
| Labels | 18px / 400 | 1.35 |
| Body | 16px / 400 | 1.35 |
| Notes | 14px / 400 | 1.35 |
| Navigation | 12px / 400 | 1.35 |

Financial numerals use tabular figures. Headings use modest negative tracking. Uppercase labels have 0.075em tracking. The wordmark is live lowercase text, as in the screen reference; the separate supplied logo artwork is preserved but not introduced into the approved screens.

## Layout and surfaces

- Reference screen interiors are approximately 410 × 932 pixels; target CSS canvas is 390 × 890, preserving their portrait proportions.
- Desktop presents one phone, scaled uniformly to fit the browser. A compact mobile layout fits all three screens at 390 × 844. Smaller phones scroll vertically; landscape uses a readable centered mobile layout instead of shrinking the controls.
- Spacing uses a 4px base: 4, 8, 12, 16, 20, 24, 28, 32, 36, 40, 48, 56, 64, 72, 80.
- Main sheet padding is 18px; Decide uses 14px with 4px inset controls. Header inset is 26px. Nested content aligns to these shared edges.
- Radii: 10px badge, 16px card, 18px note, 32px sheet, pill actions/segments.
- Main actions are 56px high. Other actionable touch regions are at least 44px high.
- Shadows are restricted to the avatar, slider thumb, and desktop presentation frame.
- The decorative handle is not a draggable sheet. Device chrome is illustrative browser presentation, with no connection to system status.
- Screen transitions are a subtle 180ms fade; reduced-motion removes them.

## Component API and responsibilities

| Component | Purpose and variants |
| --- | --- |
| AppHeader | `notice`: wordmark/avatar; `flow`: back button, centered title and optional subtitle |
| BottomNavigation | Home active; Accounts/Profile visibly disabled in this bounded prototype |
| PrimaryButton | Purple action; arrow or external-link icon; native button semantics |
| SecondaryButton | Quiet action used to return from simulated handoff |
| RoundedCard | White sheet, mint goal, lavender information, neutral notice variants |
| StatusBadge | Deadline label with warm surface |
| FinancialAmount | Statement, hero, and inline sizes; shared USD formatting |
| AccountRow | Label/value row; optional divider |
| Timeline | Due date and payday with labeled endpoints |
| SegmentedControl | Native radio group for Full/Minimum/Custom, including arrow-key navigation |
| AmountSlider | Native integer range with visible endpoints and accessible value text |
| CashSummary | Two columns in Decide; stacked rows in Act |
| EducationNote | Expanded lavender education; compact neutral reminder |
| ToggleSwitch | Native checkbox exposed as a switch; visible focus and enabled state |

Phosphor supplies standard icons ([source](https://github.com/phosphor-icons/react)). The Chase mark uses the existing Simple Icons brand asset ([source](https://github.com/simple-icons/simple-icons)), bundled locally; no hand-drawn replacement or live asset requests.

## State and financial logic

`src/data.ts` is the single scenario source. It includes October 15, $485 statement, October 18 due date, October 20 payday, $540 checking, $35 assumed minimum, $200 cash goal, and $340 initial selection. These are demo dates, independent of the computer clock.

`paymentSummary()` derives cash kept and remaining balance. All screen amounts use the same selected payment. Full selects $485; Minimum selects $35; Custom restores the last custom amount. Moving the slider selects Custom. Choosing an amount saves it for Act. Back retains the current selection. Reload resets this deliberately ephemeral prototype.

The brief's qualified financial wording takes precedence over the mockup's absolute late-fee sentence. No APR, interest estimate, real bank connection, payment submission, or real reminder scheduling is implemented. The handoff is explicitly simulated and offers a return to the plan.

## Intentional differences / assumptions

1. One scalable CSS phone on a quiet charcoal stage replaces the three photographed devices. Browser chrome is illustrative, not a reproduction of metallic hardware.
2. Standard Phosphor icons approximate the reference icons; the Chase brand mark is an existing vector asset.
3. System font rasterization can vary slightly from the mockup. No custom typeface is inferred.
4. Explanations qualify minimum-payment and grace-period conditions as requested. Amount-specific explanations change for full and minimum selections.
5. Custom's initial $340 is placed at its mathematically correct position (67.8% of $35–$485); the raster thumb appears slightly farther left.
6. Accounts, Profile, avatar, and cash-goal pencil are disabled presentation controls. No unrelated screens or goal editor are added; the $200 scenario stays fixed.
7. Small screens may scroll vertically. Primary controls and content remain accessible, with no horizontal overflow.
8. The handoff is an additional local dialog clearly stating that no payment occurred. The reminder is local UI state, not a scheduled notification.

## Verification

See `design-qa.md` for rendered comparisons, tested values, viewport coverage, and remaining limitations. Final screenshots live in `output/playwright/`.
