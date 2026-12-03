# Nudge project instructions

Apply the user's general coding guidelines alongside these rules.

## Source of truth

- `docs/DESIGN_SYSTEM.md` is the source of truth, together with `src/styles/tokens.css` and `src/components/`. Read it, `docs/PROGRESS.md` and the token sheet before changing UI. The product scope, demo numbers and copy rules come from `docs/Nudge_App_MVP_Plan.md` (v0.2) and `docs/Nudge_Product_Direction.md`; check their version line first. When the doc and the code disagree, fix one of them in the same change.
- `assets/Three-Screen Mockup.png` is the historical reference for the v0 visuals only. It is never an app background or a substitute for HTML/CSS UI. Do not recreate or embed `assets/Pocket scenes for everyday money choices.png`.
- Do not restyle existing visuals without approval. Preserve the wordmark, purple actions, navy type, neutral supporting text, the restrained header gradient, white content surfaces, mint for the goal kept, lavender learning content, warm shortfall accents and small brand details (the Chase mark, the week strip). Glass is for floating and navigation surfaces only.
- Use the simple Vite + React + TypeScript project. Do not replace it with a generic component library or a larger prototype framework.
- The ui-ux-pro-max skill is for checks only (accessibility, contrast, touch targets, layout critique). Never use it to choose styles, palettes or fonts; this document and the design system win.

## MVP scope (v0.2)

One continuous, simulated path from `docs/Nudge_App_MVP_Plan.md` §4:

- **Notice (S0 + S1, Home):** one conditional discovery (“IF YOU PAY IN FULL / $5 short / Projected before payday”), one primary action “Compare my options”, compact evidence with source labels, the inline phone-bill confirmation, the one editable goal and one calculation detail.
- **Compare (S2):** two options side by side with aligned rows and a shared payment date; swap an option or type an amount; definitions on tap.
- **Review (S3), Simulate and Record (S4):** review separate from the simulated result; an editable memory of the choice, the user’s reason, scope and next step.
- **Return (S5):** the demo payment, what is still unpaid, the follow-up and My decisions.
- **Try next month (S6):** an explicit switch to the November snapshot: leftover confirmation, look-back, one-tap reuse, optional prediction, then recalculation.

**Out of scope:** real bank data, real payments, AI or chat, background monitoring, interest or fee estimates, investing, and bill types other than the credit card. Do not add dashboards, mascots, authentication, integrations or backend services. Exception agreed November 23, 2026: an optional Plaid Sandbox connection with test data, as described in `docs/plaid-integration.md` (the Alex demo stays the default and keeps its fixed dates; credentials stay server-side).

## Implementation

- Use shared semantic tokens and components. Put new repeated values in the token sheet. New components reuse the existing `IconCircle` sizes. Flow screens put their primary action in `ActionBar`.
- Keep all scenario data and calculations in `src/data.ts` (the one shared calculation source); never duplicate balances or dates in screens. Use only the v0.2 numbers: October 20 snapshot, $540 checking, $485 statement due Oct 23, $35 minimum, phone bill about $60 on Oct 22, payment Oct 21, payday Oct 25, $200 goal; November per spec §6.2. Never mix in the retired Oct 15 / 18 / 20 scenario.
- Payment stays between the month’s minimum and statement balance. Projected cash before payday = checking − payment − the phone bill (unless the user removed it). Bill left unpaid = statement − payment. An option that would overdraw can be compared but not simulated.
- Respect inferred vs confirmed data: label inferences, ask for confirmation, and recalculate everything when the user confirms, removes or changes them.
- Every money value uses tabular numerals through the shared money utility.
- Keep financial explanations qualified. Do not calculate APRs, interest or charges, or describe any amount as universally best.
- Payments, bank connections and reminders are simulated. Every screen with a simulated action shows one `PrototypeTag` and one sentence covering all of them. No real transaction, no external bank navigation, no claim that money moved.
- Reminders are local state only. Do not imply that a notification has been scheduled.
- Record only completed simulations. Save only reasons the user picks or writes; never infer one. A lasting preference needs its own confirmation, and nothing grants automatic payment.
- Rechecks reuse the confirmed context and the saved reason, then recalculate. Never reuse last time’s amount as the answer.
- Controls outside the MVP scope stay disabled rather than opening invented features.
- Make only surgical, scoped changes. Keep native semantic controls, visible keyboard focus and 44px touch targets.
- Use existing icon assets or the installed icon library. Do not generate or invent a new brand identity.

## Process and verification

- Work in phases and stop after each phase for review. Commit only approved work; push only when asked.
- Run `npm run build` for TypeScript and production bundle verification.
- Update `output/playwright/verify.js` with every behavior or copy change, and keep it passing.
- Screenshot baseline: `output/playwright/baseline/`, captured with `output/playwright/capture.mjs` (Chrome software rendering). Refactors must diff to 0 px; intentional visual changes are reviewed as before/after pairs for every affected screen at real phone widths (390px and 360px) plus the desktop frame. `verify.js` also checks 320px and the 374px breakpoint. Replace the baseline only after approval.
- Keep screenshots and evidence under `output/playwright/`, and record actual results in `design-qa.md`.
- A passing build alone is not visual or behavioral verification. Report blocked or unverified checks honestly.
- Preserve local user work. Do not deploy or initiate real financial actions.
