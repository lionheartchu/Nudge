# Nudge

An interactive concept prototype of the Nudge v0.2 spec (`docs/Nudge_App_MVP_Plan.md`). It spots the money conflict hiding behind a balance, compares two payment options in the user’s own numbers, simulates the payment, and remembers why the user chose, so the next month’s decision starts from that reason. Built with Vite, React, TypeScript, CSS custom properties and Phosphor icons.

Everything is sample data for a fictional person. There is no bank connection, no real payment, no AI and no background monitoring.

## Connect flow skeleton (study prototype)

The desktop entry offers **Connect your accounts**, a nonfunctional linking flow for research, or **Explore with demo data**. No bank is contacted and no credentials are requested. Start a study session with `?experiment=linking` (or `&variant=A` / `B`); export results with `?researcher=1`. See `docs/connect-flow-handoff.md`; checks are in `output/playwright/connect-flow/verify.mjs`.

## Plaid sandbox (real linking, test data)

Outside study sessions, **Connect your accounts → Choose your bank** opens Plaid Link in Plaid's **sandbox**. Linked accounts appear on a "Your accounts are connected" screen. The Overview still uses Alex's sample scenario.

1. Get free sandbox keys at https://dashboard.plaid.com/developers/keys.
2. Copy `.env.example` to `.env` and fill in `PLAID_CLIENT_ID` and `PLAID_SECRET` (`.env` is git-ignored).
3. Restart `npm run dev`. In Plaid Link, pick any test bank (for example First Platypus Bank) and sign in with `user_good` / `pass_good`.

### Alex's scenario as a Plaid custom user

`docs/plaid-custom-user-alex.json` recreates Alex's situation in Plaid: $540 checking, a $485 card statement with a $35 minimum, and a $60 Verizon bill in past transactions. After linking, Nudge uses Plaid's checking balance, card statement (Liabilities), minimum and phone bill on every screen; dates and the $200 goal stay as in the demo (Sandbox custom users can't set card due dates). **Reset demo** restores Alex's sample figures.

1. In the Plaid Dashboard, open **Sandbox → Sandbox Studio → Users** and create a custom user named `user_nudge`.
2. Paste the JSON from `docs/plaid-custom-user-alex.json` as its configuration and save.
3. In Plaid Link pick **First Platypus Bank** and sign in with `user_nudge` and any non-empty password.

The secret and access token stay on the Vite dev server (`server/plaidDevApi.ts`); the browser only receives a link token and account summaries. Study sessions (`?experiment=linking`) keep the mock flow, so the #18 measure is unchanged. Sandbox only: never enter real bank credentials.

## Run locally

Requires Node.js 20.19+ or 22.12+ and npm.

```sh
cd Nudge
npm ci
npm run dev
```

Open **http://127.0.0.1:4173/**. Open the server URL rather than double-clicking `index.html`; Vite serves and compiles the TypeScript application. On a desktop browser the app sits in a presentation phone frame; at phone width (or in DevTools device mode) it fills the screen without the frame.

```sh
npm run typecheck
npm run build
npm run preview
```

## Try the flow

1. **Home (Notice).** “If you pay in full: $5 short, projected before payday.” This is a projection, not the balance. Below it, the evidence shows where each figure comes from. Tap **Not this month** on the inferred phone bill and the alert becomes “$55 left, $145 below your $200 goal”; **Undo** brings it back. **Edit** the goal (the only place it can be edited) or open **How this is calculated**.
2. **Compare my options.** $485 (your usual) against $280 (at your goal), with aligned rows and one shared payment date. Tap a row label for its definition. **Change** swaps in $340 or $35, or lets you type an amount; $340 vs $280 shows “Pay $60 more. Keep $60 less.” $485 is comparable but marked “Not enough before payday”. **Choose** $280.
3. **Review $280 payment**, then **Simulate payment**. Back or **Back to compare** records nothing.
4. **Demo payment completed.** Pick a reason (none is preselected), choose the scope, keep the “Review after payday” to-do, and **Save to my decisions**. Home shows the $205 still unpaid and the memory, which you can edit, mark as no longer applying or delete.
5. **Try next month.** Confirm last month’s $205, say how the $200 goal felt, reuse the phone bill in one tap, try the optional prediction, then compare November’s numbers. Last time’s amount is recalculated, not reused.

Your progress is saved in this browser only (`localStorage`). **Reset demo** on Home clears it.

## Demo numbers (spec §3, §6.2)

October 20 snapshot: checking $540, statement $485 due Oct 23, minimum $35, phone bill about $60 on Oct 22 (inferred), payment Oct 21, payday Oct 25, cash goal $200.

| Payment | Balance right after | Projected before payday | Bill left unpaid |
| --- | --- | --- | --- |
| $485 | $55 | −$5 | $0 |
| $340 | $200 | $140 | $145 |
| $280 | $260 | $200 | $205 |
| $35 | $505 | $445 | $450 |

November 20 snapshot: checking $760, statement $500, minimum $40, same day pattern. Paying in full leaves $200, exactly the goal.

Interest is always described conditionally; no interest or fee amounts are calculated.

## Project map

| Path | Responsibility |
| --- | --- |
| `docs/Nudge_App_MVP_Plan.md`, `docs/Nudge_Product_Direction.md` | v0.2 product spec and direction |
| `docs/DESIGN_SYSTEM.md` | Color, type, spacing, components, patterns, content rules |
| `docs/PROGRESS.md` | What changed, decisions, open items, next step |
| `src/data.ts` | Demo snapshots and the one shared calculation source |
| `src/state.ts` | Demo state, reducer and local persistence |
| `src/components/ui.tsx` | Shared components |
| `src/screens/` | Home, Compare, Review, Record and Recheck |
| `src/styles/tokens.css`, `src/styles/app.css` | Design tokens and styles |
| `AGENTS.md` | Rules for future changes |
| `design-qa.md` | Verification results and known limitations |
| `output/playwright/` | Behavior checks, capture scripts and screenshots |

## Screenshots and verification

Current screenshots are in `output/playwright/v0.2/` (390 × 844, 360 × 780 and the desktop frame). Earlier rounds are kept in `output/playwright/` for history.

`output/playwright/verify.js` holds the behavior checks. With the dev server running:

```sh
npx --yes --package @playwright/cli playwright-cli -s=nudge open http://127.0.0.1:4173/ --browser chrome
npx --yes --package @playwright/cli playwright-cli -s=nudge run-code --filename=output/playwright/verify.js
```

To retake screenshots: `npm i --no-save playwright pngjs pixelmatch@5`, then `node output/playwright/capture.mjs <outDir>`.
