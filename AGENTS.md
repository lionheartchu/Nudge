# Nudge project instructions

Apply the user's general coding guidelines alongside these rules.

## Source of truth

- This is a faithful implementation of `assets/Three-Screen Mockup.png`, not a redesign.
- Read `docs/DESIGN_SYSTEM.md` and `src/styles/tokens.css` before changing UI.
- Preserve purple actions, navy type, mint cash surfaces, lavender information, warm deadline accents, soft sheets, and the supplied copy/hierarchy.
- Keep the three-screen Notice → Understand & Decide → Act flow. Do not add dashboards, mascots, authentication, integrations, backend services, or unsolicited features.
- Use the simple Vite + React + TypeScript project. Do not replace it with a generic component library or a larger prototype framework.

## Implementation

- Use shared semantic tokens and components. Put new repeated values in the token sheet.
- Keep all scenario data in `src/data.ts`; never duplicate balances or dates in screens.
- Keep payment within $35–$485. Cash kept = checking − payment. Still owed = statement − payment.
- Preserve $340 default payment, $200 cash goal, and the exact demo dates regardless of today's date.
- Make only surgical, scoped changes. Keep native semantic controls and visible keyboard focus.
- The mockup is reference material, never an app background or substitute for HTML/CSS UI.
- Use existing icon assets or the installed icon library. Do not generate or invent a new brand identity.
- Keep financial explanations qualified. Do not calculate invented APRs/charges or describe any amount as universally best.
- Continue to Chase must remain an explicitly simulated local handoff. No real transaction, external bank navigation, or success claim.
- Reminder is local state only. Do not imply a notification has been scheduled.
- Controls outside the bounded flow stay disabled rather than opening invented features.

## Verification and handoff

- Run `npm run build` for TypeScript and production bundle verification.
- Use Playwright to exercise the entire flow, minimum/default/full/intermediate slider amounts, back navigation, reminder, and simulated handoff.
- Inspect screenshots of all three screens against the reference; test desktop and narrow mobile for overflow.
- Keep screenshots and evidence under `output/playwright/`, and record actual results in `design-qa.md`.
- A passing build alone is not visual or behavioral verification. Report blocked or unverified checks honestly.
- Preserve local user work. Do not commit, push, deploy, or initiate real financial actions unless separately authorized.
