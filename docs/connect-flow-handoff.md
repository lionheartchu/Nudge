# Connect flow: teammate handoff

**Date:** 2026-11-08 · **Branch:** `feat/connect-flow` (uncommitted, awaiting review) · **Spec:** `docs/connect-flow-spec.md`
**Scope:** desktop web prototype, verified at 1440 × 900 and 1280 × 800. Mobile is out of scope.

This document lets a teammate continue the Connect flow without rebuilding it.

### Ownership at a glance

**Implemented (works end to end today).** All of these are Nudge-owned:
- the Connect entry choice and the Connect introduction;
- the single-institution picker;
- the Data Access consent with variants A and B;
- the pre-authorization event (`continue_to_authorization_clicked`, recorded before the screen changes, once per session);
- the current prototype reveal in `MockAuthorizationHandoff`;
- fictional demo setup and the return to the existing Overview.

Also implemented:
- study sessions, variant assignment and the researcher JSON/CSV export;
- `output/playwright/connect-flow/verify.mjs` (214 checks).

**Pending for teammate.**
1. Extend `MockAuthorizationHandoff` with an **optional** third-party-style authorization transition (§7).
2. Implement experiment #19: the separate-account view, its task and recording the view choice (§6).
3. Optionally support additional institutions per connection.

**Research decision required.** The team must agree on any third-party-style simulation shown **before** the explicit reveal. If agreed, it must:
- stay nonfunctional;
- never collect credentials or any input;
- never misrepresent that authorization happened.

In every case, the authorization event remains recorded **before** the handoff module is entered.

**Future real integration (not in this prototype).**
- A real institution directory.
- OAuth or Plaid-style authorization and tokens.
- Account discovery, balances and transactions.
- Implemented security and controls, which today are only described as planned.

---

## 1. The completed flow: screens and transitions

```text
Connect entry (existing screen; stage 'welcome', link.step null)
  ├─ Explore with demo data ─► existing demo: Connecting 1–4 of 4 → Connected → Continue → Overview   (unchanged)
  │    study sessions: “Explore without connecting” → “Loading sample data…” → “Your sample accounts are ready” + disclosure
  └─ Connect your accounts ─► link.step 'intro'
       Intro            [Back → entry] [Explore with demo data / without connecting → existing demo] [Choose your bank → 'providers']
       Institution (1)  [Back → 'intro'] [Not now → entry] [Continue → 'consent']  (enabled after a choice)
       Data access (2)  [Back → 'providers'] [Not now → entry] [Continue to {Institution} sign-in → 'handoff']  ◄ PRIMARY
       Sign in (3)      MockAuthorizationHandoff reveal: [Back to account selection → 'providers'] [Continue with demo data → 'accounts']
       Demo setup (1)   fictional sample accounts: [Back → 'handoff'] [Review demo setup → 'review']
       Demo setup (2)   review: [Back → 'accounts'] [Edit institution → 'providers'] [Edit sample accounts → 'accounts'] [Continue to overview]
                          └─► stage 'overview': the existing Overview → Card decision → Compare → Review → simulated completion
```

| Screen | What the user sees | Key behavior |
| --- | --- | --- |
| **Entry** | Existing hero. Primary **Connect your accounts**. Secondary **Explore with demo data** plus the demo disclosure line, or in study sessions **Explore without connecting**, with no demo line or header label and a neutral “What Nudge brings together” panel (generic names, no sample-figure definitions) | Demo path is the pre-existing one. In study sessions it is labeled “Loading sample data…” / “Your sample accounts are ready” and discloses “You’re exploring Nudge with fictional sample data for Alex. No bank account is connected.”; the header label returns |
| **Intro** | Wider card **sized by its content** (~610 px), top-aligned with the picker. Illustration (three account tiles flowing into a Nudge tile) on a soft lavender→apricot stage. “Bring your accounts together”, one-line benefit, three steps (Choose your bank · Review access · Sign in with your bank: “You’d approve access on your bank’s own site.”). No separate “optional” note | Identical in A and B. The secondary action reads **Explore without connecting** in study sessions. The header label is hidden here, on the picker and on Data Access in study sessions |
| **Institution** | “Choose your bank”, large search, **Popular**: American Express, Bank of America, Capital One, Chase, Wells Fargo. Typing searches the full catalogue by name or alias | One institution (native radios); a new choice replaces the old one. No-results: “No matches for “…”. Check the spelling or try another name.” + Clear search. No status text, disclaimer, filters, sidebar or account-type checkboxes |
| **Data access** | “Review access for **{Institution}**” (26 px; only the name in violet, semibold), one-sentence purpose, 2 × 2 summary with lavender icon circles, one planned-permissions line. Collapsed **Details** (opens inside the card’s scrolling body, never behind the footer). Variant B only: warm “How access would work” panel. Footer note “Prototype study · No credentials will be requested.” **only outside study sessions** | CTA “Continue to {Institution} sign-in”, same position and size in A and B, unchanged when Details opens |
| **Sign in (reveal)** | “You’ve reached the end of the simulated connection flow. No bank account was linked and no credentials were collected.”, the chosen institution | No inputs, no redirect. Shown immediately after the CTA |
| **Demo setup** | “Sample data” tag, “Choose sample accounts”, one fictional-data sentence (“These accounts belong to Alex, a fictional person…”); Checking ···· 4821 and Credit card ···· 0832 “Required for the card-payment scenario” (always included); Savings ···· 1975 and Brokerage ···· 6214 “Optional · not used in calculations”; footer “N accounts selected”. Then a review with the truthful status “N demo accounts added” | All accounts are fictional fixtures; notes never name an institution |

Everywhere in the flow:
- **Focus:** the step heading takes focus on each step change.
- **Double-click guard:** clicks within 500 ms of a step change are ignored (`SETTLE_MS`), so a double-click can’t land on the next step’s footer action.
- **Not now:** focus returns to *Connect your accounts* on the entry.
- **Persistence:** selections survive Back, Not now and the reveal. **Reset demo** (header, on Overview/Card decision) clears them.
- **Reload:** returns to the entry; only the study session and log persist.

## 2. Source files and responsibilities

| Path | Responsibility |
| --- | --- |
| `src/connect/ConnectFlow.tsx` | Container: routes `link.step` to a screen, focus, double-click guard, **records every study event** (in handlers, before the dispatch that changes the screen) |
| `src/connect/state.ts` | `LinkState`, `LinkAction`, `linkReducer` (steps, selection, guards) |
| `src/connect/parts.tsx` | `FlowCard` (the one layout surface), `Steps` (progress), category/account icon maps |
| `src/connect/ConnectIntro.tsx` | Intro and its decorative illustration |
| `src/connect/ProviderSelect.tsx` | Institution picker |
| `src/connect/Consent.tsx` | Consent A/B |
| `src/connect/MockAuthorizationHandoff.tsx` | **Team boundary**: the reveal (see §7) |
| `src/connect/DemoSetup.tsx` | `DemoAccounts`, `DemoReview` (post-reveal) |
| `src/connect/fixtures.ts` | All mock data and consent copy (see §8) |
| `src/connect/study.ts` | Study session, variant, event log, summary, JSON/CSV export, #19 hook |
| `src/connect/ResearchPanel.tsx` | Researcher-only export dialog (`?researcher=1`) |
| `src/styles/link.css` | Flow styles, scoped under `.link-page` (+ `.research-dialog`) |
| `output/playwright/connect-flow/` | `verify.mjs` (checks), `capture.mjs` (screens), `before/`, `after/`, `results.json` |

Minimal adapters in existing files:

| File | Change |
| --- | --- |
| `src/views/Connect.tsx` | Entry choices; renders `ConnectFlow` while `state.link.step` is set; focus return; lede, panel heading (“What the demo brings together”) and demo disclosure copy |
| `src/flow.ts` | `State.link` + actions `link` (only while `stage === 'welcome'`) and `link-finish` (review → `overview`). Existing cases untouched |
| `src/App.tsx` | `<ResearchPanel />` (renders nothing unless `?researcher=1`) |
| `src/styles/connect.css` | `.connect-choices` row and the warm secondary button on the entry |
| `src/styles/tokens.css` | `--entry-plane`, `--entry-peach` |

## 3. Desktop visual patterns to preserve

- **Shell.**
  - The flow root is `<div class="link-page connect--warm">`. `connect--warm` opts into the existing Connect shell (oyster ivory, ink, violet, Instrument Sans, 1280 px header, violet focus). Keep it; don't add a parallel theme.
- **`FlowCard`, one centered card per step.**
  - Size: 680 px wide (intro: `wide`, 760 px), panel fill, 1 px `--entry-rule` border, 12 px radius.
  - Header: Back and `Steps`. Then content. Then a footer with an optional `note` and `actions`.
  - Height: **fixed** at `min(700px, 100dvh − 100px)` on every step except the intro, whose `wide` card is sized by its content (`height: auto`, 40 px body bottom padding). The footer never moves. Content that runs longer (for example, expanded Details) scrolls inside the card body (`.link-card-body`: `overflow-y: auto`, `scroll-padding-block` and 24 px bottom padding). Opening Details scrolls it into view.
  - **The fixed height is what keeps the consent CTA identical in A and B. Don’t shorten it, and keep the default content of both variants inside it** (`verify.mjs` checks body fit, CTA parity and Details readability at both sizes).
- **Type.**
  - Titles 28 px medium (`.link-title`). The Data Access title is 26 px (`.consent-title`), with the institution in `.link-title-accent` (violet, semibold).
  - Ledes 16 px muted, line-height 1.5 (`.link-lede`). Uppercase 13 px captions (`.link-caption`).
  - Data Access follows one spacing rhythm (`.link-consent`): 12 px after the title, 20 px before the summary, 16 px between summary rows, 16 px before the permissions line (and B’s panel), 12 px before *Details*. Identical in A and B. Variant B fits the fixed card with about 9 px to spare (Chase, Capital One, Bank of America, Charles Schwab); with American Express, B’s first trust line wraps and the body scrolls about 11 px at default.
  - Sample accounts: roomier rows (12 px vertical padding) and 12 px extra before the list. The picker’s rows are unchanged.
- **Study-mode header.** In study sessions, `data-study-prereveal` is set on the entry section (`Connect.tsx`, stage `welcome` only) and on the flow root (`ConnectFlow`, on the intro, picker and Data Access steps). `link.css` then hides `.topbar .demo-tag`. `Header.tsx` is unchanged.
- **Controls.**
  - Buttons: existing `btn btn-primary btn-large` (violet), `btn-secondary` (1 px outline), `btn-quiet`.
  - Picker: 56 px rows with plain category icons and native radios. The selected row uses `--entry-selection` and a 2 px violet inset.
- **Accents.**
  - Lavender icon circles (44 px, the `--icon-circle-xsmall` size) in the consent summary.
  - Lavender→apricot (`--entry-lavender`, `--entry-peach`) only on the intro illustration stage. Apricot wash only on B’s panel.
  - No red, no badges, no extra gradients or animation. The illustration’s connectors animate gently and are still under reduced motion.
- **Truthful labels.** “Sample data” lavender tag; green “N demo accounts added” status.

## 4. Institution selection and consent behavior

**Implemented.**
- **Picker.**
  - Five `popular` institutions show until the user types. The search matches name or alias, ignoring case and punctuation.
  - One institution: state keeps a list (`providers: string[]`), the picker replaces it (`select-provider`).
  - Continue is disabled until a choice is made. Arrow keys move the choice (native radio group).
- **Consent, both variants:**
  - Title with the institution name.
  - Purpose (`accessPurpose`).
  - Summary of four data classes (`dataAccess` title + detail).
  - Planned-permissions line (`plannedPermissions`).
  - **Details** disclosure (per-item purposes + `whyNeeded`).
  - The prototype footer note, **outside study sessions only** (`Consent`’s `prototypeNote` prop, set by `ConnectFlow` from `study().active`).
- **Variant B adds** “How access would work” (`plannedControls(name)` + `plannedNote`). Every line is conditional (“you’d…”, “would…”, “isn’t designed to…”); nothing claims a built feature.
- **Consent CTA.** Always “Continue to {Institution} sign-in”.

**Pending for teammate.** “Add another institution” (see TODOs). The copy “Start with one; you can add more later” describes the intended product, not a built feature.

## 5. Experiment #18: willingness to proceed toward account linking

**Objective.** At least 60% of eligible participants proceed to the simulated authorization handoff after seeing institution selection and a consent explanation. It is a behavioral proxy, not real consent or linking.

**Variants** (identical except B’s consent panel):
- **A (standard):** compact consent with essentials and one planned-permissions line.
- **B (transparent):** A, plus the “How access would work” panel.
- **Identical in both:** intro, picker, copy, exits, CTA label, CTA position and size.

**Launch URLs**

| URL | Behavior |
| --- | --- |
| `/?experiment=linking&variant=A` · `…&variant=B` | Study session, fixed variant (`assignment: "url"`) |
| `/?experiment=linking` | Study session, variant randomized once (`assignment: "random"`) |
| `/?variant=B` | Preview only; records nothing |
| `/?researcher=1` | Study data panel; open it alone, in the participant’s tab |

**Session rules.**
- A session lives in the browser tab (`sessionStorage` `nudge-linking-session-v1`): reloads keep it.
- A link with a different fixed variant starts a new session. Reset demo does **not** start one.
- Use a fresh tab per participant, or **Start a new session** in the panel. For balanced groups, hand out fixed-variant links from a pre-randomized schedule.
- Events: `localStorage` `nudge-linking-study-v1`, per browser profile.

**Events** (schema `{ sessionId, variant, event, timestamp (ISO, UTC), step?, metadata? }`)

| Event | When | step | metadata |
| --- | --- | --- | --- |
| `onboarding_started`, `consent_variant_assigned` | Session created | entry | `assignment` on the second |
| `connect_option_selected` | *Connect your accounts* | entry | |
| `demo_option_selected` | *Explore with demo data* (*Explore without connecting* in study sessions) | entry \| intro | |
| `intro_continued` | *Choose your bank* | intro | |
| `provider_selected` | A choice is made or changed | providers | `selectedCount: 1` only |
| `connection_skipped` | *Not now* on the picker | providers | `providerCount` |
| `consent_viewed` | Each *Continue* into consent | consent | `providerCount` |
| `consent_abandoned` | *Back* / *Not now* on consent | consent | `via` |
| **`continue_to_authorization_clicked`** | **First** consent CTA click in the session, stored before the screen changes | consent | `providerCount` |
| `continue_to_authorization_repeated` | Later consent CTA clicks | consent | `providerCount` |
| `prototype_reveal_shown` | Right after the CTA; `repeat: true` on return from sample accounts | handoff | |
| `step_back` | Back from intro/picker, *Back to account selection*, Back from sample accounts, *Edit institution* | step left | `to` |
| `demo_continue_selected` | *Continue with demo data* | handoff | |
| `demo_account_selected` | Optional sample account toggled | accounts | `accountId`, `selected` |
| `demo_setup_completed` | *Continue to overview* | review | `demoAccountCount` |
| `separate_view_selected` / `unified_view_selected` | Reserved, #19 | secondary | caller-defined |

**Measurement.**
- **Numerator:** sessions containing `continue_to_authorization_clicked`. One per session by construction.
- **Denominator:** “eligible participants who actually start the linking experiment”. The export summary flags support either reading:
  - `choseConnect`, `continuedFromIntro`, `viewedConsent`
  - `choseDemoAtEntry`, `choseDemoAtIntro`
  - `continuedToAuthorization`, `revealShown`, `demoSetupCompleted`
- **Step drop-off:** intro = `connect_option_selected` without `intro_continued`; picker = `intro_continued` without `consent_viewed`.
- **Small sample:** with 16–20 people, report A vs B as exploratory.

**Export.** After the participant agrees, open `/?researcher=1` in the same tab.
- **Summary:** the panel shows the session summary.
- **Downloads:** **JSON** or **CSV** for this session or for all sessions on the device.
  - JSON is `{ schema: "nudge-linking-study/v1", exportedAt, sessions: [{ summary, events }] }`.
  - CSV columns are `sessionId,variant,event,timestamp,step,metadata`.
- **Remote participants:** the panel has copyable JSON text.
- **Housekeeping:** **Start a new session** and a two-step **Delete study data on this device**.

## 6. Experiment #19: value of a unified account view (secondary)

**Objective.** After the #18 reveal and a fictional-data demonstration, observe whether participants choose the unified view (the existing Overview) or a separate-account view for a new cross-account task. It is recorded separately and must not influence #18.

**Implemented (hook only):**
- `recordViewChoice(view, metadata)` in `study.ts`. It records `separate_view_selected` / `unified_view_selected` and refuses before `prototype_reveal_shown`.
- `secondaryViewOrder()`: a counterbalanced order per session.
- The fictional `demoAccounts` fixtures to show.

**Pending for teammate:**
- **A separate-account view.** Build it as a new post-reveal step on `FlowCard`, or a new stage; do **not** rebuild the Overview.
- **The task prompt** and the view-choice UI.
- **Recording** of the chosen view and task outcome (`{ task, outcome }`).
- **Balances for the optional sample accounts,** if the task needs them. These are new fictional numbers and need team approval (`AGENTS.md` restricts scenario numbers).

## 7. Extending `MockAuthorizationHandoff` (the integration boundary)

**Where:** `src/connect/MockAuthorizationHandoff.tsx`, rendered by `ConnectFlow.tsx` in `case 'handoff'`. It is mounted only by the consent CTA, after the primary event is stored and `link.revealed` is set.

**Contract today:**

```ts
interface MockAuthorizationHandoffProps {
  providerIds: string[];      // chosen institution IDs (fixtures.ts); one today
  variant: 'A' | 'B';         // consent variant shown
  sessionId: string | null;   // pseudonymous study session; null outside a study
  onBack: () => void;         // → 'providers' (records step_back)
  onDemoContinue: () => void; // → 'accounts' (records demo_continue_selected)
  onAbort?: () => void;       // optional exit; renders "Exit" only when passed (not passed today)
}
```

**Order of operations (do not change).** The consent CTA handler in `ConnectFlow` runs three steps in order:
1. `recordAuthorizationContinue()` stores the primary event.
2. `authorize` mounts this module.
3. `prototype_reveal_shown` is recorded.

The primary event is therefore always stored before the module is entered, whatever the module shows.

**How to extend, for example with a modal styled after real connection flows:**
1. **Build inside this module.** Use the existing native `Dialog` component (`src/components/Dialog.tsx`, focus trap, Escape) and `FlowCard`/`link.css` styles, so it stays Nudge. Resolve names with `institutionsById(providerIds)`.
2. **Keep the reveal truthful.** Today the reveal sentence is the first thing shown after the CTA.
   - **Before the reveal:** any third-party-style transition shown before it is a **research decision**. It needs team agreement, must stay nonfunctional and collect nothing, and must never state or imply that authorization happened.
   - **After the reveal:** extensions don't need that decision.
   - **Rename the event if the order changes:** if a transition is approved before the reveal, record `prototype_reveal_shown` when the reveal actually appears (move that call into a callback) rather than at the CTA.
3. **No credentials, ever:** no username, password, MFA, account number or OTP field; no redirect, no `window.open`, no network call. `verify.mjs` asserts `main input` count is 0 on the reveal; extend that check to any modal.
4. **New interactions need events.** Add optional callback props (for example, `onEvent?: (name: StudyEventName, metadata?) => void`) and record them in `ConnectFlow`, never inside the module. Add names to `StudyEventName` in `study.ts`.
5. **Keep both exits.** `onBack` and `onDemoContinue` must remain reachable, so the flow stays fully navigable.
6. **Don’t touch the primary event.** `recordAuthorizationContinue` in `ConnectFlow`’s consent handler stays as is.

With no teammate changes, the current module is complete: the flow runs end to end.

## 8. What is simulated and where fixtures live

All in `src/connect/fixtures.ts` unless noted:

| Data | Definition | Notes |
| --- | --- | --- |
| Institution catalogue | `institutions` (10, stable IDs, `categories`, `aliases`, `popular`) | Names only; no logos, no live directory |
| Consent copy | `dataAccess`, `accessPurpose`, `plannedPermissions`, `whyNeeded`, `plannedControls()`, `plannedNote` | Shared by A and B except `plannedControls`/`plannedNote` |
| Fictional demo accounts | `demoAccounts` (`demo-checking-4821`, `demo-credit-0832`, `demo-savings-1975`, `demo-brokerage-6214`) | No balances. The first two map to the existing scenario (`demo.checkingName`, `demo.cardName` in `src/model.ts`) and are always included |
| Financial scenario | `src/model.ts` (`demo`: $540 checking, $485 statement, $35 minimum, $60 phone bill, Oct 21–25 dates, $200 goal) | **Not part of this feature; do not change** |
| “Connection” on the demo path | `src/views/Connect.tsx` timer (4 sources × 650 ms) | Pre-existing simulation |

## 9. Privacy and research-consent boundaries

**Before the session,** the research consent must state:
- that this is an early-stage prototype study;
- that no real banking credentials will be requested or authorizations made;
- that institution names appear only for testing and imply no affiliation (the in-product disclaimer was removed);
- what interaction data is collected, and that it is shared only with agreement.

**Do not mention the tracked Continue action** before the task.

**In the product, study sessions (`?experiment=linking`):**
- Product wording before the decision: no “Demo”, “Sample data” or “Prototype” from the Connect entry through Data Access (Details included; `verify.mjs` checks it).
  - The header label is hidden on the entry, intro, picker and Data Access steps; there is no consent footer note.
  - The secondary action reads *Explore without connecting*.
  - The entry's source panel uses generic names without the sample-figure definitions.
- Choosing *Explore without connecting* immediately discloses fictional sample data (“You’re exploring Nudge with fictional sample data for Alex. No bank account is connected.”). The header label returns, and nothing says an account was connected.
- Copy note: the consent *Details* text now ends “Without access, you can still explore Nudge.” in every mode, identically in A and B.
- Nothing sensitive is requested: there are no input fields beyond the institution search, and no claim that a real connection exists.
- The explicit reveal follows the CTA. From the reveal on, the header label is back, and every demo screen is labeled “Sample data”.

**Outside study sessions** (plain or `?variant=` preview), the entry keeps *Explore with demo data* and its demo line, and the header label and the consent footer note (“Prototype study · No credentials will be requested.”) stay visible throughout.

**Stored:** pseudonymous session ID, variant, event names, timestamps, step names, counts and fixture IDs.
**Never stored:** institution names or IDs, search text, real names, balances, account numbers or credentials.
**Never transmitted:** nothing is sent; export is manual.

## 10. Limitations, open decisions and acceptance criteria

**Running sessions.** Events are stored only in the browser that runs the session, so run participants on a team laptop (in person, or over Zoom with remote control), not on their own devices. Start a fresh session for each participant (researcher panel → New session, `?researcher=1`), or every participant shares one variant and one log.

**Known limitations.**
- No real integration; the handoff is a reveal.
- One institution per pass; there is no add-another flow.
- Desktop only. Narrow windows get a minimal one-column fallback and have not been verified.
- **Long names in variant B.** With American Express, B’s first trust line wraps and the Data Access body scrolls about 11 px at default; the other catalogue names fit, with about 9 px spare. The footer and CTA are unaffected and match A. Shortening B’s copy would remove this; that is a copy decision.
- Session per tab, storage per browser profile: export before closing a private window.
- `README.md` still describes the retired phone architecture.
- The in-repo `output/playwright/verify.js` is the retired v0.2 phone suite. The current desktop suite is in `stash@{0}` (not applied).

**Open decisions (research lead / team).**
1. **Denominator:** all started sessions, or only those that chose *Connect*. Also the exclusion rule for pilot sessions.
2. ~~Consent prototype note~~ and ~~header tag~~: **resolved**. Both are off before the reveal in study sessions; research consent covers them.
3. **Planned permissions in A:** variant A carries one planned-permissions line (required for the main view). Compare with any earlier sessions accordingly.
4. **Investments:** the investment institutions and the brokerage fixture conflict with `AGENTS.md`’s “investing out of scope”. They are display-only.
5. **Authorization before the reveal:** a research decision (see Ownership and §7.2).

**Acceptance criteria (current state).**
- [x] Existing Connect entry and Explore with demo data work (from the entry and from the intro).
- [x] Intro identical in A and B; picker searchable, one choice, choice persists through Back, Not now and the reveal.
- [x] Consent A and B have identical essentials; CTA identical in position and size at 1440 and 1280.
- [x] `continue_to_authorization_clicked` stored before the reveal renders; one conversion per session.
- [x] No Plaid, redirect, sign-in or credential field; reveal immediate and truthful.
- [x] Post-reveal accounts clearly fictional; Overview and all financial values unchanged.
- [x] Study sessions hide prototype labels only before the reveal; post-reveal screens are labeled sample data.
- [x] Expanded Details is fully readable inside the card; the footer and CTA do not move.
- [x] Researcher export (JSON/CSV) works; nothing transmitted.
- [ ] #19 view choice (pending).
- [ ] Teammate authorization extension (pending; optional).

## 11. Run, verify and test

```sh
npm ci
npm run dev                 # Vite on http://127.0.0.1:4173 (strict port)
npm run typecheck && npm run build
```

Browser checks use Playwright with installed Chrome, without adding a dependency:

```sh
npm i --no-save playwright                              # or: export PLAYWRIGHT_PATH=/path/to/playwright/index.mjs
node output/playwright/connect-flow/verify.mjs [baseURL]   # 214 checks; writes results.json
node output/playwright/connect-flow/capture.mjs output/playwright/connect-flow/after [baseURL]   # desktop screens
```

`verify.mjs` covers:
- **Existing financial path:** $540 / $485 / $5 short / $55 / guard / $280 → $260, $200, $205.
- **Intro and picker:** the intro, and the picker rules (five popular, search, no-results, single choice, no status text).
- **Consent A/B:** identical essentials, CTA parity in study and preview mode, card fit with no default body scroll, expanded Details readable above a stable footer, the 26 px title with the violet name.
- **Study-mode copy:**
  - No demo, sample or prototype wording, and the header label hidden, from the entry through Data Access (Details open, A and B).
  - The label is back from the reveal on.
  - *Explore without connecting* discloses fictional sample data and never says an account was connected.
  - The intro card is 580–660 px, fits its content and is top-aligned with the picker.
- **Primary event:** timing and dedupe.
- **Reveal:** no inputs or redirect.
- **Demo setup.**
- **Study session:** privacy, assignment, export.
- **Every step:** 44 px targets and ≥ 4.5:1 rendered contrast at both sizes.
- **Pixel check:** a pixel diff that Overview, Card decision and Compare are unchanged against `before/`.

**Manual smoke test:** open `/?experiment=linking&variant=A`, then:
1. Connect your accounts → Choose your bank → Chase → Continue → Continue to Chase sign-in → reveal.
2. Continue with demo data → Review demo setup → Continue to overview.
3. Open `/?researcher=1` and confirm the summary says *Continued to authorization: Yes*.

## 12. Do not modify

The dashboard and the financial decision experience are out of bounds for Connect work:
- **Views:** `src/views/Overview.tsx` (Accounts, Needs attention, Upcoming activity, Cash outlook), `Dashboard.tsx` (Card decision / result), `Workspace.tsx` (Compare), `Review.tsx`, `Learn.tsx`, `Header.tsx`.
- **Logic and definitions:** `src/model.ts` (all numbers and calculations), `src/learn.ts` (definitions), and the existing cases of the reducer in `src/flow.ts`.
- **Shared components:** `src/components/` (`Dialog`, `PhoneBill`, `Tip`).
- **Styles:** `web.css`, `discovery.css`, `overview.css`.
- **The demo path:** the existing Connect demo connection timing and the Connected state.
- **Unused legacy files:** `src/data.ts`, `src/components/ui.tsx`, `src/styles/app.css`. Leave them.

Overview, Card decision and Compare must stay pixel-identical (checked by `verify.mjs`). Any change there needs its own reviewed brief.

## Teammate TODOs

1. **Optional:** extend the handoff per §7.
2. **Build #19** per §6.
3. **Add another institution.**
   - Offer it after demo setup (or from the reveal).
   - Route back to `providers` with an *append* action alongside `select-provider`.
   - Add a multi-institution CTA label in `Consent`.
   - Extend `verify.mjs`.
4. **Resolve the open decisions** in §10.
5. **Restore the desktop regression suite** from `stash@{0}` as `output/playwright/verify.js`, updating its two entry assertions (the demo button is now *Explore with demo data*; the disclosure line changed). Fold in `connect-flow/verify.mjs`.
6. **Future real integration:**
   - Replace only the handoff module.
   - Revise “planned” copy to fact only once the behavior exists.
   - Re-add an in-product institution-affiliation disclaimer if real names are used outside research.

---

## Update 2026-11-09: authorization transition (proposed) and experiment #19 (branch `feat/authorization-study`)

**Task A, authorization transition: PROPOSED, off by default.** The approved immediate reveal is unchanged and stays the default. Preview the proposal with `?handoff=transition` (e.g. `?experiment=linking&handoff=transition`).
- After the consent CTA, `MockAuthorizationHandoff` shows a Nudge-styled card for about 2.2 s: "Preparing a secure connection to [institution]", with what would happen in a full version (sign in on the institution's own page, Nudge never sees the password, read-only). Then the existing reveal appears automatically. A Cancel button returns to institution selection.
- No inputs, no redirect, no network call, no bank styling, and no claim that authorization happened.
- Events: `continue_to_authorization_clicked` is unchanged (recorded before the screen changes). With the transition, `authorization_transition_shown` is recorded at the CTA and `prototype_reveal_shown` only when the reveal actually appears (via the new `onRevealShown` prop). Without the flag, the order is exactly as before.
- Needs team approval before it becomes the default (research decision, §7).

**Task B, experiment #19: implemented.** A new post-reveal step `views` (`src/connect/ViewStudy.tsx`) runs after demo setup ("Continue to overview"), before the Overview, **only in study sessions** (`?experiment=linking`). Outside a study, "Continue to overview" goes straight to the Overview as before.
- Rounds 1–2: the same fictional facts shown as separate account screens (checking and credit card tabs) or one unified Nudge view, in the counterbalanced order from `secondaryViewOrder()`. Each round asks one cross-account question; the answer and time are recorded.
- Round 3: the participant chooses which view to use for a last question (`recordViewChoice`, the #19 behavior), then continues to the Overview.
- Questions and answers come from `model.ts` (`outcome`, `bufferPayment`): pay in full → checking would drop below $0 (No); most you can pay and keep $200 → $280; unpaid after paying the minimum → $450. No new numbers.
- New events: `view_task_started`, `view_task_answered` (`view`, `task`, `round`, `correct`, `ms`, `chosen`), `view_study_skipped`. Exports include them automatically.
- "Skip to Nudge" goes straight to the Overview.

**Running sessions.** Events are stored only in the browser that runs the session, so run participants on a team laptop (in person, or over Zoom with remote control), not on their own devices. Start a fresh session for each participant (researcher panel → New session, `?researcher=1`), or every participant shares one variant and one log.

**Known limitations.**
- The unified view is a compact rendering of the Overview's facts (accounts plus the upcoming timeline), not the full Overview component.
- Each view gets a different question, so view and question are confounded within a session; counterbalancing spreads this across sessions.
- `output/playwright/connect-flow/verify.mjs` has not been rerun. Checks that run inside a study session may expect "Continue to overview" to land on the Overview directly; update them to pass through (or skip) the #19 step. Non-study runs are unchanged.
