# Nudge

An interactive, desktop-first prototype of Nudge (spec v0.2, `docs/Nudge_App_MVP_Plan.md`). It notices that a card bill and a phone bill both land before payday, compares two payments in Alex’s numbers, explains each figure in place, simulates the payment, remembers why the user chose, and starts next month’s decision from that. Built with Vite, React 19, TypeScript, CSS custom properties and Phosphor icons.

Everything is sample data for a fictional person, Alex. There is no real bank connection, no real payment, no AI and no background monitoring.

## Branches

| Branch | What it is |
| --- | --- |
| **`develop`** | **The shared development baseline.** Start every feature branch here and open pull requests back into it. |
| `main` | An older snapshot. Nothing is merged into it until the team decides to. |
| `feat/connect-integration` | Production branch of the Vercel project `nudge-study` (Study A, live at nudge-study.vercel.app). Don’t push to it. |
| `review/study-b-rc` | Study B team-review Preview (its share link is in use). Don’t push to it. |
| `release/study-a`, `feat/central-collection` | Study A with central collection. Kept for reference; Study A now runs on a separate Google Apps Script deployment. |

Start a feature:

```sh
git switch develop && git pull
git switch -c feat/<short-name>
# … commit …
git push -u origin feat/<short-name>   # then open a pull request into develop
```

## Run locally

Requires Node.js 22 (see `engines` in `package.json`) and npm.

```sh
git clone https://github.com/lionheartchu/Nudge.git && cd Nudge
git switch develop
npm ci
npm run dev        # http://127.0.0.1:4173/
```

`npm run typecheck`, `npm run build` and `npm run preview` (production build) also work. No environment variables are needed to run the product or the studies locally.

**Optional Plaid Sandbox:** with Sandbox keys in `.env` (copy `.env.example`), the Overview offers **Connect your accounts** (Plaid Sandbox, test accounts only), then the same journey on the connected test figures. Without keys the option is hidden. Without keys, `PLAID_MOCK=1 npm run dev` runs the same screens on local fixtures, clearly labeled as a mock. See `docs/plaid-integration.md` for test users, data rules, the mock and Vercel Preview setup.

## Routes

| URL | What opens |
| --- | --- |
| `/` | Homepage, then **Try the interactive demo** (one click into Alex’s demo) |
| `/link-test?p=NN` | Study A participant link (research, see below) |
| `/study-b?p=CODE` | Study B (research, see below) |
| `?researcher=1` | Researcher panel for data stored in this browser |

## The demo journey

1. **Homepage → Try the interactive demo.** The four demo sources “connect”, then **Continue**.
2. **Overview:** balances, what’s coming before payday, and the card decision Nudge noticed.
3. **Card decision:** paying the $485 statement in full leaves −$5 before payday; the inferred $60 phone bill can be confirmed or removed.
4. **Compare:** two options side by side with shared dates. Option B starts at the amount that keeps a $200 cash buffer, an example until the user sets their own. Dotted terms open explanations in the user’s numbers.
5. **Review → Simulate payment → result:** what was paid, what’s left unpaid, and an optional reason.
6. **My decisions:** saved simulations with their reasons (add, edit, delete), kept in this browser.
7. **Try next month:** the November check-in (last month’s unpaid part, how the buffer felt, the phone bill, an optional prediction), then the November decision. Last month’s amount is a comparison, never the answer.

**Reset demo** starts the scenario over; saved decisions are cleared only from My decisions.

## Demo numbers (spec §3, §6.2)

October 20 snapshot: checking $540, statement $485 due Oct 23, minimum $35, phone bill about $60 on Oct 22 (inferred), payment Oct 21, payday Oct 25, cash buffer $200.

| Payment | Balance right after | Projected before payday | Bill left unpaid |
| --- | --- | --- | --- |
| $485 | $55 | −$5 | $0 |
| $340 | $200 | $140 | $145 |
| $280 | $260 | $200 | $205 |
| $35 | $505 | $445 | $450 |

November 20 snapshot: checking $760, statement $500, minimum $40, same day pattern. Paying in full leaves $200, exactly the buffer.

These dates are fixed on purpose: the studies and the October → November story depend on them. Interest is always described conditionally; no interest or fee amounts are calculated.

## Project map

| Path | Responsibility |
| --- | --- |
| `src/data.ts` | The October and November snapshots |
| `src/model.ts` | `Scenario` and every calculation and explanation (one shared source) |
| `src/flow.ts`, `src/persist.ts` | The product state machine; saved decisions (`localStorage`) and session (`sessionStorage`) |
| `src/App.tsx`, `src/main.tsx` | App shell, browser history, routes |
| `src/views/` | Landing (homepage), Connect (demo entry), Overview, Dashboard (card decision and result), Workspace (Compare), Review, Decisions, Revisit, Learn, Header |
| `src/plaid/`, `api/plaid/`, `api/_lib/plaid.js`, `server/plaid-api.js` | Optional Plaid Sandbox connection: Link, the snapshot adapter, the server functions and their dev/preview mount |
| `src/components/` | Shared components: Tip/Term explanations, Dialog, PhoneBill, BufferSetting |
| `src/learn.ts` | Explanation content |
| `src/styles/tokens.css` | Design tokens (see `docs/DESIGN_SYSTEM.md`) |
| `src/connect/`, `api/study*.js` | **Study A** (research) |
| `src/study-b/`, `api/study-b*.js`, `scripts/study-b-*` | **Study B** (research) |
| `docs/` | Spec, design system, progress, study handoffs, Plaid integration plan |
| `output/playwright/` | Test suites and capture scripts (screenshots stay local) |

## Research code: leave it alone unless you’re working on a study

Study A (`/link-test`, `src/connect/`) and Study B (`/study-b`, `src/study-b/`) are research instruments: don’t change their questions, conditions, routes, scoring or data collection in product work.

They also read shared product code, so these changes can alter a study without touching its folder:

- `src/model.ts` and `src/data.ts`: Study A’s #19 and #10 questions and Study B’s Nudge task use the October figures and calculations.
- `src/components/Tip.tsx`, `src/components/Dialog.tsx`, `src/learn.ts`: explanations and dialogs used by both studies.
- `src/styles/web.css` (Compare `.option` styles), `src/styles/tokens.css`, `src/styles/connect.css`: Study B’s Nudge condition reuses the product Compare styles.
- `src/views/Connect.tsx`, `src/views/Header.tsx`, `src/flow.ts`: Study A’s entry and flow.

If you change any of these, run the Study A and Study B suites below. The Study B protocol with its answer key is never committed.

## Tests

The suites use the Playwright library with your installed Chrome. Install it once without changing `package.json`:

```sh
npm i --no-save playwright
```

With `npm run dev` running:

```sh
node output/playwright/product/verify.mjs        # the demo journey, homepage to November
node output/playwright/compare/verify.mjs        # Compare and the cash buffer
node output/playwright/connect-flow/verify.mjs   # Study A
node output/playwright/study-b/verify.mjs        # Study B
node output/playwright/overview/outlook.mjs      # Overview Cash outlook (Aperture Ribbon)
node output/playwright/plaid/verify.mjs          # Plaid Sandbox path (Plaid stubbed; no keys needed)
node output/playwright/plaid/server.mjs          # Plaid API functions (Plaid mocked; no server needed)
```

With a production build (`npm run build && npx vite preview --port 4177 --strictPort`):

```sh
node output/playwright/study-b/revision/journey.mjs http://127.0.0.1:4177/   # Study B, all four sequences
node output/playwright/study-b/central.mjs http://127.0.0.1:4177/            # Study B submission
node output/playwright/connect-flow/central.mjs http://127.0.0.1:4177/       # Study A collection
```

The scripts also accept `PLAYWRIGHT_PATH=<path to playwright/index.mjs>` if Playwright is installed elsewhere.

- `study-b/verify.mjs` also needs two research-only files that are never committed: the Study B protocol at `docs/Nudge_Experiments_2_3_Protocol_for_Claude.md` and the answer key at `~/.config/nudge-study/study-b-answer-key.json` (ask the Study B lead). Without them, run `study-b/revision/journey.mjs` and `study-b/central.mjs`, which cover the participant journey and submission.
- `connect-flow/central.mjs` occasionally fails at “Separate views … did not change its state”: Study A ignores selections in a screen’s first moments, and the test sometimes clicks inside that window. Rerun it.
- Use free ports: `vite preview` fails if its port is taken, and the suites then test whatever else is running there. Results and design notes are recorded in `design-qa.md` and `docs/PROGRESS.md`.

## More

- `docs/DESIGN_SYSTEM.md`: colors, type, spacing, components and content rules
- `docs/PROGRESS.md`: what changed, decisions and open items
- `docs/plaid-integration.md`: the Plaid Sandbox integration: plan, what was built, setup
- `docs/connect-flow-handoff.md` (Study A), `docs/study-b-handoff.md` (Study B)
- `AGENTS.md`: rules for changes (read before editing UI)
