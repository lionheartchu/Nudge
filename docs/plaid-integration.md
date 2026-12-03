# Plaid Sandbox on `develop`: integration plan

Status, November 23, 2026: PR #2 (`aarushi/plaid-sandbox`, new work in commit `c6d2189`) is built on the November 9 `feat/authorization-study` branch. It conflicts with 9 files on `develop` and should not be merged as is. Port it onto `develop` in a fresh branch instead.

**Credit:** the Plaid Sandbox integration was first built by Aarushi Singh ([@aarushsii](https://github.com/aarushsii)) in PR #2 (`aarushi/plaid-sandbox`): the Plaid API calls and the `PRODUCT_NOT_READY` retry, the Plaid Link loader, the heuristics that read the statement, minimum, recurring bill and payday from the snapshot, and the `user_nudge` custom user in `docs/plaid-custom-user-alex.json` (restored from PR #2, unchanged). PR #3 ported that work onto `develop`, and Aarushi verified the live Sandbox connection before merging it.

**Implemented, November 29, 2026,** on `feat/plaid-sandbox` (pull request into `develop`). What was built and where it differs from the plan below:

- **Entry:** **Connect your accounts**, marked "Plaid Sandbox", beside the Overview's Accounts heading (not on the homepage). The app asks `GET /api/plaid/status` once the product views open, never on the homepage or a study route. With connected accounts the same place offers **Use sample data** and **Connect other accounts**.
- **Flow** (`src/plaid/PlaidConnect.tsx`):
  - **Intro:** "Plaid Sandbox · Test accounts only", one sentence, and the test sign-in details in a collapsed disclosure.
  - **Plaid Link**, then **Accounts connected:** the accounts and their balances (a card shows what's owed), plus only the dates the comparison needs and the accounts don't include.
  - **Overview.**
- **Adapter** (`src/plaid/adapter.ts`, `readSnapshot`). It invents nothing:
  - The **statement and minimum** come only from the card statement. Without them, or with a statement more than two months old, the accounts can't be compared; the dialog says why and offers sample data.
  - The **due date** comes from the statement when usable; otherwise the user enters it. A statement due date that has passed, or is today (before the payment date), is stated, and the accounts can't be compared: the last statement's balance no longer belongs to an upcoming due date.
  - The **payday** is estimated from at least two regular payroll deposits; otherwise the user enters it. It has to come after the payment date. Pay due today is treated as already in the balance, so it is never counted again. A deposit expected today or tomorrow moves the estimate to the next one.
  - **Entered dates,** typed or picked, are checked in the form (`checkDay`), when the scenario is built (`build`) and when it is connected (`plaidDatesProblem` in `model.ts`, used by `flow.ts`). Each is a real date, not in the past, no later than about two months out. The due date is on or after the payment date. Payday may fall before or after the due date, or on the same day.
  - The **upcoming bill** is optional: a monthly phone-like charge whose next date falls before payday. Without one, `Scenario.phoneBill` is 0. The comparison then uses checking, the payment and the statement; the bill rows, the confirmation and the "phone bill" reason are hidden; and the Overview says no recurring bills were found before payday.
  - The payment date is tomorrow, as in the demo. Amounts are rounded to whole dollars toward caution, stated in "How this was calculated".
- **Sources:** `Scenario.plaid` (absent for Alex) holds the bank, which checking balance it gave, where the due date and payday came from (`SourceKind`: bank, estimated, entered, calculated) and ISO dates.
  - Screens show short notes ("From First Platypus Bank", "From the card statement", "Estimated from payroll deposits", "Entered by you"). Sources & calculation gives each kind its own look.
  - The header's "Sandbox · Test data" tag identifies the source once.
  - Activity is listed in date order; Alex's keeps its fixed order.
- **Wording:**
  - Balances after a simulated payment are "Checking after payment" everywhere, including Alex's demo (was "Checking now" / "Checking balance now").
  - With connected accounts, "Demo payment" and "Demo result" become "Payment simulated" and "Result". Alex's sample demo and both studies keep their wording.
  - The simulation disclosures stay at Review and the result.
- **Decisions:** `State.plaid.decisions`, separate from Alex's `decisions`. They are kept in session storage only and end with Use sample data, a new connection or Reset. **Try next month** is hidden.
- **Server:**
  - `api/_lib/plaid.js` and `api/plaid/{status,link-token,exchange}.js`. Exchange reads the snapshot, then removes the Item (`/item/remove`).
  - `server/plaid-api.js` mounts the same handlers in `npm run dev` and `npm run preview`.
  - `vercel.json` gives `exchange` 30 seconds, because Plaid retries while it prepares transactions.
- **Tests:** `output/playwright/plaid/server.mjs` (Plaid mocked) and `output/playwright/plaid/verify.mjs` (Link and `/api/plaid/*` stubbed). No live Plaid calls in tests.

### Investments (brokerage and retirement accounts)

- **Optional product:** the link token asks for `investments` under `optional_products`, so a bank or test user without investment accounts still links.
- **Read once:** exchange calls `/investments/holdings/get` with the other reads and returns `holdings` (account, name, ticker, type, quantity, value). Without investment accounts it returns an empty list.
- **Display only:** `readInvestments` in `src/plaid/adapter.ts` puts each investment account in the Overview's Accounts table. It shows the bank's balance, or the sum of the holdings when the bank gives no balance, plus the three largest holdings. No calculation reads investments: only checking counts as cash before payday, and the Overview says why.
- **Try it:** `user_good` / `pass_good` at First Platypus Bank includes test IRA and 401(k) accounts. `user_nudge` has none until investment accounts are added to the custom user. In mock mode, choose "With a brokerage and a 401(k)".

### Local mock mode (no credentials)

To review and refine the connected-account experience without Plaid keys:

```sh
PLAID_MOCK=1 npm run dev
PLAID_MOCK=1 PLAID_MOCK_LATENCY=0 npm run dev   # no simulated latency
```

- **Plaid isn't contacted:** `/api/plaid/*` answer from `server/plaid-fixtures.js`, the same fixtures the Plaid test suite uses.
- **Simulated latency:** the mock answers the account read after `PLAID_MOCK_LATENCY` milliseconds (1800 by default, 0–10000), so the reading state can be reviewed and recorded in full. The app itself adds no waiting. It only resolves the reading state for about 280 ms once the data is in.
- **A stand-in replaces Plaid Link:** “Plaid Link runs here”, with five simulated returns:
  - due before payday;
  - payday before due;
  - with a brokerage and a 401(k) (Investments);
  - an old statement (can't be compared);
  - a connection error.

  The first two pre-fill their dates (`mockDates`, a mock-only field Plaid never sends). ← Back closes it without connecting.
- **Everything after the stand-in is the product's own UI:** Accounts connected, Overview, Card decision, Compare, Review, the result and My decisions.
- **Labeled throughout:**
  - “Plaid mock · Local only” on the entry;
  - the intro sentence says Plaid isn't contacted;
  - “First Platypus Bank (mock)” as the bank;
  - “Mock · Local data” in the header.
- **Development only:**
  - Only the dev server honors `PLAID_MOCK` and `PLAID_MOCK_LATENCY`. `npm run preview`, builds and the Vercel functions ignore them.
  - The stand-in and the fixtures are served by the dev server and are never in the app bundle.
  - Study routes never ask about Plaid.
- **Check:** `output/playwright/plaid/mock.mjs`.

### Setup

1. **Local:** copy `.env.example` to `.env` and add the Sandbox `PLAID_CLIENT_ID` and `PLAID_SECRET`. Then restart `npm run dev`.
2. **Test user:** in Plaid Link, choose First Platypus Bank.
   - `user_nudge` (any password) gives Alex's month, after creating it in the Plaid Dashboard from `docs/plaid-custom-user-alex.json` (Sandbox → Sandbox Studio → Users).
   - Plaid's `user_good` / `pass_good` is Plaid's standard test user.
   - **Sample statement dates:** Plaid Sandbox can't set a test card's statement dates, for `user_good` or for custom users like `user_nudge`. They come back as Plaid's fixed samples (a May 2019 statement). For snapshots from Sandbox (`sandbox: true`), the adapter sets those stale dates aside and asks for the card's due date. The statement balance and minimum are still used. Outside Sandbox, an old statement still means the accounts can't be compared.
3. **Vercel Preview:** in a Vercel project for the product (not `nudge-study-b` or the Study A project), add `PLAID_CLIENT_ID`, `PLAID_SECRET` and `PLAID_ENV=sandbox` to the **Preview** environment only. Without them the option stays hidden.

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
