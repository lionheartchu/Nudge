# Nudge project instructions

Apply the user's general coding guidelines alongside these rules.

## Source of truth

- `docs/DESIGN_SYSTEM.md` is the source of truth, together with `src/styles/tokens.css` and `src/components/`. Read it, `docs/PROGRESS.md` and the token sheet before changing UI. When the doc and the code disagree, fix one of them in the same change.
- `assets/Three-Screen Mockup.png` is the historical reference for the v0 visuals only. It is never an app background or a substitute for HTML/CSS UI.
- Do not restyle existing visuals without approval. Preserve purple actions, navy type, mint cash surfaces, lavender learning content, warm deadline accents and soft sheets.
- Use the simple Vite + React + TypeScript project. Do not replace it with a generic component library or a larger prototype framework.
- The ui-ux-pro-max skill is for checks only (accessibility, contrast, touch targets, layout critique). Never use it to choose styles, palettes or fonts; this document and the design system win.

## MVP scope

- **Setup:** cash goal amount and user-confirmed payday.
- **Home:** Month 1 shows "Needs a decision"; Month 2 shows "Something changed".
- **Understand & decide:** Month 2 opens with a ComparisonCard and the question "Does your plan still fit?".
- **Confirm & save:** replaces Plan and the handoff dialog. A simulated "scheduled" state, Cash kept and Still owed, and the choice "Only this time" / "Make it my rule".
- **Your money rules:** list, edit and delete each rule, with the reason it was set.
- **Scenario switch:** a hidden Month 1 / Month 2 control for demos and testing.

**Out of scope:** real bank data, real payments, interest dollar estimates, chat, investing, and bill types other than the credit card. Do not add dashboards, mascots, authentication, integrations or backend services.

## Implementation

- Use shared semantic tokens and components. Put new repeated values in the token sheet. New components reuse the existing `IconCircle` sizes. Flow screens put their primary action in `ActionBar`.
- Keep all scenario data in `src/data.ts`; never duplicate balances or dates in screens. Demo dates are fixed per scenario, regardless of today's date.
- Payment stays between the active scenario's minimum and statement balance. Cash kept = checking − payment. Still owed = statement balance − payment.
- Month 1 keeps the $340 default payment and the $200 cash goal.
- Every money value uses tabular numerals through the shared money utility.
- Keep financial explanations qualified. Do not calculate APRs, interest or charges, or describe any amount as universally best.
- Payments, bank connections and reminders are simulated. Every screen with a simulated action shows one `PrototypeTag` and one sentence covering all of them. No real transaction, no external bank navigation, no claim that money moved.
- Reminders are local state only. Do not imply that a notification has been scheduled.
- Choices become rules only when the user picks "Make it my rule".
- Controls outside the MVP scope stay disabled rather than opening invented features.
- Make only surgical, scoped changes. Keep native semantic controls, visible keyboard focus and 44px touch targets.
- Use existing icon assets or the installed icon library. Do not generate or invent a new brand identity.

## Process and verification

- Work in phases and stop after each phase for review. Commit only approved work; push only when asked.
- Run `npm run build` for TypeScript and production bundle verification.
- Update `output/playwright/verify.js` with every behavior or copy change, and keep it passing.
- Screenshot baseline: `output/playwright/baseline/`, captured with `output/playwright/capture.mjs` (Chrome software rendering). Refactors must diff to 0 px; intentional visual changes are reviewed as before/after pairs for every screen at 390px and 374px. Replace the baseline only after approval.
- Keep screenshots and evidence under `output/playwright/`, and record actual results in `design-qa.md`.
- A passing build alone is not visual or behavioral verification. Report blocked or unverified checks honestly.
- Preserve local user work. Do not deploy or initiate real financial actions.
