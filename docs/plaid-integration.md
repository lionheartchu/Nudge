# Plaid Sandbox on `develop`: integration plan

Status, November 23, 2026: PR #2 (`aarushi/plaid-sandbox`, new work in commit `c6d2189`) is built on the November 9 `feat/authorization-study` branch. It conflicts with 9 files on `develop` and should not be merged as is. Port it onto `develop` in a fresh branch instead.

## Target behavior (team decision)

1. The one-click Alex demo stays the default and works exactly as today.
2. Plaid Sandbox is an optional way to connect test accounts.
3. Missing Plaid configuration never blocks the demo: the option is hidden or disabled with a plain note.
4. Plaid credentials and access tokens stay on the server.
5. The demo and both studies keep their fixed dates (October 20 / November 20 snapshots in `src/data.ts`).
6. Plaid data may use its own real dates, labeled as Plaid Sandbox data.
7. Calculations and the decision workflow are the same for both sources. Plaid accounts don’t have to fit Alex’s story.

## What to reuse from PR #2

| PR #2 file | Reuse | Where it goes |
| --- | --- | --- |
| `server/plaidDevApi.ts` | The Plaid calls: link token, public-token exchange, `/accounts/get`, `/liabilities/get`, `/transactions/get` with the `PRODUCT_NOT_READY` retry | Vercel Functions `api/plaid/*.js`, plain `fetch` like `api/study.js` |
| `src/connect/plaid.ts` | Loading Plaid Link and `connectWithPlaid()` | `src/plaid/link.ts` |
| `src/connect/PlaidAccounts.tsx` | The “accounts connected” screen | `src/plaid/PlaidAccounts.tsx` |
| `src/connect/plaidScenario.ts` | Heuristics: pick checking and card, statement and minimum from Liabilities, phone-like recurring charge, payday from payroll deposits | The adapter below |
| `.env.example`, `docs/plaid-custom-user-alex.json` | As is | Same paths |

Leave behind:
- `src/dates.ts`: today-relative dates for the demo.
- Mutating the shared `demo` object: both studies read it.
- Removing “Explore with demo data”.
- The edits to `src/connect/*` (`ConnectFlow`, `ConnectIntro`, `state.ts`, `ViewStudy`) and `src/views/Connect.tsx`: that is Study A’s code.
- The module-level `accessToken`: serverless instances don’t share memory.

## Where `develop` differs from PR #2’s base

| Area | PR #2 assumed | `develop` now | Port as |
| --- | --- | --- | --- |
| Data model | One mutable `demo` object with today-relative dates | `Scenario` per month (`scenarioFor`, `scenarios.oct/nov`, `withGoal`); every calculation takes a scenario | Keep the Plaid scenario in state; don’t mutate `demo` |
| Entry | Connect page with “Connect your accounts” and a demo button | Homepage at `/` with one-click **Try the interactive demo**; the Connect page shows only in Study A sessions and `?variant=` previews | A new, optional entry (placement agreed with the homepage owner), shown only when the server reports Plaid as configured |
| Flow | Plaid as a Study A link step (`connected`), finished by `link-finish` | Product stages: overview, dashboard, decisions, revisit; month `oct`/`nov` | A product action such as `{ type: 'plaid-linked', scenario }` that opens the Overview |
| Labels | Source labels passed through `demo` | “Chase checking”, “Chase card statement” from the scenario | Add optional source labels to `Scenario` |
| My decisions, revisit | Not present | Records store their own figures; **Try next month** switches to the November snapshot | Records carry `source`; don’t offer **Try next month** for Plaid (there is no second snapshot) |
| Overview chart | Rescaled for arbitrary numbers | Scaled for Alex’s numbers | Recheck scaling with large or negative balances |

## Proposed adapter

```ts
// src/plaid/adapter.ts
export function plaidScenario(snapshot: PlaidSnapshot, asOf: Date):
  { ok: true; scenario: Scenario; assumptions: string[] } | { ok: false; reason: string }
```

- **checking:** the first depository checking account, available balance, else current.
- **statement and minimum:** from Liabilities `last_statement_balance` and `minimum_payment_amount`. Fall back to the card’s current balance only with a labeled assumption.
- **due date:** Liabilities `next_payment_due_date`. Sandbox often returns none, so use a stated default and list it in `assumptions`.
- **upcoming bill:** a recurring phone-like charge from checking, if any. Otherwise none, and the phone-bill card is hidden.
- **payday:** from payroll deposits. If there are none, use a stated default and list it in `assumptions`.
- **Invariants the calculations need:** minimum ≤ statement, and the payment date comes before the due date. If they can’t be met, return `ok: false`, and the UI says the accounts can’t be compared, instead of inventing numbers.

`scenarioOf(state)` then returns the Plaid scenario when the source is Plaid, otherwise `withGoal(scenarios[month], goal)`. Study code keeps reading `demo`, which never changes.

## Server and configuration

- **Environment:** `PLAID_CLIENT_ID`, `PLAID_SECRET`, `PLAID_ENV=sandbox`.
  - Locally in `.env` (git-ignored); in Vercel, the **Preview** environment only.
  - Never use a `VITE_` prefix.
- **Functions:**
  - `GET /api/plaid/status` returns `{ configured }`.
  - `POST /api/plaid/link-token`.
  - `POST /api/plaid/exchange` exchanges the token, fetches the accounts and returns the normalized snapshot in one request, without keeping the access token.
- **Local development:** a small Vite dev plugin (as in PR #2) can mount the same handler modules, so `npm run dev` and Vercel run identical code.
- **Previews:** Vercel Previews are login-protected. The Hobby plan allows one share link, currently used by Study B, so don’t create another without agreeing first.

## Research impact

- **Study A** (`src/connect/`, `/link-test`): never show Plaid when `study().active` is true. Don’t edit `src/connect/*` or the study branch of `src/views/Connect.tsx`.
- **Study B** (`/study-b`): reads `demo` and the Compare styles. Keep both unchanged.
- **Both:** run the Study A and Study B suites before opening the PR (see README).

## Acceptance criteria

1. Without `.env`: `npm ci && npm run dev`, then homepage, demo and November all work as before, with no console errors. The Plaid option is hidden or disabled.
2. With sandbox keys:
   - Plaid Link opens and `user_good` / `pass_good` links a test bank.
   - The accounts screen lists the accounts.
   - **Continue** opens the Overview with Plaid figures labeled as Plaid Sandbox data.
3. Compare, Review, Simulate, the result and My decisions work with Plaid figures. Records show their source, and Reset demo returns to Alex.
4. Demo and study dates are unchanged.
5. No `PLAID_*` value or access token appears in `dist/` or in the browser, and `.env` is never committed.
6. It works on a Vercel Preview with Preview-only variables, not just on `npm run dev`.
7. Existing suites pass: product, Compare, Study A, Study B (including `revision/journey.mjs` and `central.mjs`). New Plaid checks stub the `/api/plaid/*` responses; no live Plaid calls in tests.
8. Checked at 1440 and 1280 px.

**Optional polish afterwards:** the `user_nudge` custom user that reproduces Alex, choosing among several cards or checking accounts, better payday inference, and keeping the Plaid scenario across reloads.

## Steps

```sh
git switch develop && git pull
git switch -c feat/plaid-sandbox
git checkout origin/aarushi/plaid-sandbox -- server/plaidDevApi.ts src/connect/plaid.ts \
  src/connect/PlaidAccounts.tsx src/connect/plaidScenario.ts .env.example docs/plaid-custom-user-alex.json
# move them into api/plaid/ and src/plaid/, then build the adapter and entry against develop
```

Open the pull request into `develop`. Once it’s merged, PR #2 can be closed as superseded.
