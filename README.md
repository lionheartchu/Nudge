# Nudge

A faithful, interactive implementation of the supplied three-screen mockup: **Notice → Understand & Decide → Act**. Built with Vite, React, TypeScript, CSS custom properties, and Phosphor icons. All scenario data and state are local.

## Run locally

Requires Node.js 20.19+ or 22.12+ and npm.

```sh
cd Nudge
npm ci
npm run dev
```

Open **http://127.0.0.1:4173/**. Open the server URL rather than double-clicking `index.html`; Vite serves and compiles the TypeScript application.

If dependencies are already installed, the restart command is simply:

```sh
cd Nudge
npm run dev -- --host 127.0.0.1 --port 4173 --strictPort
```

The development server binds to this computer only. No backend, accounts, or environment variables are required.

```sh
npm run typecheck
npm run build
npm run preview
```

`npm run build` type-checks the project and emits the production bundle in `dist/`. The preview command serves that bundle; use the URL it prints.

## Try the flow

1. Choose **Review my options** on Notice.
2. Select **Full**, **Minimum**, or **Custom**, or move the slider. The payment, cash kept, remaining balance, and explanation update together. The native radio group supports arrow keys; the slider supports arrows, Home, End, and Page Up/Down.
3. Choose **Use this amount** to save the selection to Your plan.
4. Change **Review after payday** with a click or Space. Back navigation retains the payment and reminder preference.
5. Choose **Continue to Chase** to see the simulated handoff. No bank opens and no payment is made. Escape or **Back to your plan** closes the dialog and returns focus.

Refresh resets the demo. Accounts, Profile, avatar, and the cash-goal pencil are disabled because they are outside this bounded flow. The $200 cash goal remains fixed. Reminder changes are preview state only; no notification is scheduled.

## Demo calculations

The centralized scenario is in `src/data.ts`: October 15, $485 statement balance, October 18 due date, October 20 payday, $540 checking balance, $35 assumed minimum, $200 cash goal, and $340 default payment.

| Payment | Cash kept | Still owed |
| --- | --- | --- |
| $35 | $505 | $450 |
| $260 | $280 | $225 |
| $340 | $200 | $145 |
| $485 | $55 | $0 |

The explanations qualify late fees and grace periods without inventing APRs or charges. No payment is described as universally optimal.

## Project map

| Path | Responsibility |
| --- | --- |
| `docs/DESIGN_SYSTEM.md` | Palette, typography, spacing, components, assumptions, and intentional differences |
| `src/styles/tokens.css` | Shared semantic design tokens |
| `src/styles/app.css` | Components, screen composition, responsive layout, and reduced motion |
| `src/components/ui.tsx` | Reusable controls, cards, financial displays, headers, and handoff dialog |
| `src/screens/` | Notice, Decide, and Plan compositions |
| `src/data.ts` | Demo scenario, formatting, calculations, and education copy |
| `src/App.tsx` | Local flow state, saved selection, reminder, and responsive phone presentation |
| `AGENTS.md` | Rules for future implementation changes |
| `design-qa.md` | Actual verification, comparison history, and known limitations |
| `output/playwright/` | Screenshots, comparison boards, and browser-check evidence |

## Screenshots and verification

![The three implemented screens](output/playwright/three-screens.png)

- Individual reference-sized renders: [Notice](output/playwright/notice.png), [Decide](output/playwright/decide.png), [Plan](output/playwright/plan.png).
- [Desktop presentation](output/playwright/desktop.png), [simulated handoff](output/playwright/handoff.png).
- [Notice comparison](output/playwright/notice-comparison.png), [Decide comparison](output/playwright/decide-comparison.png), [Plan comparison](output/playwright/plan-comparison.png).
- [Browser results](output/playwright/verification.json) and [verification script](output/playwright/verify.js).

The Playwright CLI verification uses a dedicated Chrome session and does not require a test runner dependency in the app. With the dev server running:

```sh
npx --yes --package @playwright/cli playwright-cli -s=nudge open http://127.0.0.1:4173/ --browser chrome
npx --yes --package @playwright/cli playwright-cli -s=nudge run-code --filename=output/playwright/verify.js
```

## Intentional differences from the image

- One responsive phone replaces the three photographed devices. Mobile has compact spacing and allows vertical scrolling on small screens or in landscape.
- Native system type and Phosphor icons can differ slightly from the raster artwork; the Chase mark is a locally bundled Simple Icons asset.
- The slider uses the mathematically correct $340 position. Explanations use the brief's qualified financial wording.
- The extra handoff dialog explicitly identifies the simulation; peripheral controls stay disabled.

The separate supplied Nudge logo artwork is preserved in `assets/`; the screens retain the reference's live lowercase wordmark. No deployment or real financial integration is included.
