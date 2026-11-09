# Nudge — Connect Flow Specification

**Status:** Implemented on `feat/connect-flow` (desktop) · **Updated:** 2026-11-08
**Project:** Nudge (existing desktop-first web prototype) · **Team:** 621
**Primary experiment:** #18, willingness to proceed toward financial account linking
**Secondary experiment:** #19, value of a unified account view
**Deliverable:** A native-to-Nudge Connect onboarding frontend and a teammate handoff file (`docs/connect-flow-handoff.md`). **No real bank integration.**

This specification describes the flow as built. It is the source of truth for the Connect flow:
- **Desktop only**, at 1440 × 900 and 1280 × 800.
- **One institution per connection.**
- **Progressive-disclosure consent.**

Earlier requirements it replaces are listed in [Revision history](#revision-history).

> **Core instruction:** extend the current repository, using its actual components, styling, logic and routing. Do not regenerate Nudge. The current source code takes precedence over older design references.

---

## 0. Source of truth and what must not regress

Read first: `AGENTS.md` (do not overwrite), `README.md`, `docs/` (this spec, the handoff, `DESIGN_SYSTEM.md`, `PROGRESS.md`), `design-qa.md` and the code in `src/`. Render the app before changing visuals.

**Authority:** this specification for the Connect flow → repository instructions and code for current behavior and style → current runtime → older references. Flag genuine conflicts; otherwise make the smallest compatible change.

**Preserve without regression:**
- **Design language.** Instrument Sans as loaded, the `--entry-*` tokens, spacing, buttons, hierarchy. No new design system.
- **The existing Nudge experience.** *Explore with demo data*, Overview/Dashboard, Needs attention, Compare and explanations, Review, the simulated completion, and Reset.
- **Demo financial logic and disclaimers.** Checking $540; statement $485; phone bill $60; paying in full projects −$5 before payday; a $280 payment leaves $260 now, $200 before payday and $205 unpaid. Never hardcode computed values or call one payment best.
- **Decision rules.** Selected vs. inspected options, term explanations, bill confirmation, the below-zero simulation guard, the conditional interest caveat, and no-real-payment messaging.
- **Accessibility.** Visible focus, keyboard operation, semantic controls.

**Do not edit Overview, Card decision, Compare, Review, Completion or `src/model.ts` for the Connect flow.**

## 1. Goal and experiment model

**Nudge proposition:** *Understand your money while you decide.* The research goal is to observe **behavioral willingness to approach authorization** in a realistic, *nonfunctional* connection journey: a preliminary proxy for trust, **not actual connection or consent**.

- **Primary, #18:** at least 60% of eligible participants proceed to the simulated authorization handoff after seeing institution selection and a consent explanation.
- **Secondary, #19:** after the #18 reveal and a fictional-data demonstration, observe whether participants choose the unified account view or separate account views for a **new task**. It is recorded separately and must not influence #18.
- **Participants:** about 16–20 adults aged 21–25 who manage at least two financial accounts, recruited outside the immediate team, class and friend network.
- **Comparison:** standard consent A versus transparent consent B, randomly assigned or set by link, and held stable per session.
- **Limit:** about 8–10 per variant. A/B differences are exploratory, not statistically established.

### Responsible study framing

Before the session, research consent must state:
- that this is an early prototype study;
- that no real banking credentials will be requested and no real authorization occurs;
- that institution names are shown for testing and imply no affiliation;
- what interaction data is collected.

**Do not reveal the primary metric (the Continue click) before the task.**

The UI may look realistic, but it may never claim verified integration, active account access or implemented security. Immediately after the measured action, an explicit reveal states that nothing was linked and no credentials were collected, and offers demo continuation. There is never a fake bank login, credential or MFA field, bank redirect, or Plaid invocation.

## 2. Journey

```text
Connect entry
  ├─ Explore with demo data ─────────────► existing demo (connection animation → Overview)
  │    (study sessions: “Explore without connecting”, then a fictional-sample-data disclosure)
  └─ Connect your accounts
       ├─ Connect introduction          Back · Explore with demo data (study: without connecting) · Choose your bank
       ├─ 1 Institution (one)           Back · Not now · Continue
       ├─ 2 Data access (A or B)        Back · Not now · Continue to [Institution] sign-in   ◄ PRIMARY
       ├─ 3 Reveal (MockAuthorizationHandoff)   Back to account selection · Continue with demo data
       ├─ Demo setup: sample accounts → review
       └─ Existing Overview
            └─ #19 separate-vs-unified task (not built; hook only)
```

Back returns one step. Not now returns to the Connect entry. The chosen institution persists through Back, Not now and the reveal.

### 2.1 Connect entry

- The existing entry hero offers **Connect your accounts** (primary) and a secondary option to explore with sample data instead.
- **In study sessions** (`?experiment=linking`), the entry reads like the product until the participant decides:
  - The secondary action says **Explore without connecting**.
  - No demo disclosure line or header “Demo · Sample data” label.
  - The source panel is “What Nudge brings together”, with generic names and no sample-figure definitions.
- **Choosing Explore without connecting** (study sessions) runs the existing demo path, with these labels:
  - “Loading sample data n of 4…”, then “Your sample accounts are ready”.
  - The disclosure “You’re exploring Nudge with fictional sample data for Alex. No bank account is connected.”
  - The header label returns.
- **Outside study sessions** the entry is unchanged: *Explore with demo data* and its demo disclosure line.
- The lede says why aggregation helps: see accounts together, notice what is coming up, compare choices.
- The demo path is unchanged and never enters the linking flow.

### 2.2 Connect introduction

- A centered, slightly wider card, **sized by its content** (about 610 px at 1440 and 1280; top-aligned with the institution picker). A small CSS/SVG illustration shows separate accounts flowing into Nudge, on a soft lavender-to-apricot stage.
- **Content:**
  - one benefit line;
  - three steps: *Choose your bank · Review access · Sign in with your bank* (“You’d approve access on your bank’s own site.”).
- No separate “connecting is optional” note: the secondary action carries the alternative.
- **Actions:** *Choose your bank*, the explore action (*Explore without connecting* in study sessions, otherwise *Explore with demo data*; both take the existing demo path) and *Back*.
- **Identical in A and B.** No prototype label (research consent covers it).

### 2.3 Institution selection

- A compact centered picker with a prominent search field.
- It shows **five popular institutions** until the user types, then matches the local catalogue by name or alias.
- **One institution per connection.** A new choice replaces the previous one. The state keeps a list, so adding institutions later needs no new contract.
- **States:**
  - Continue stays disabled until a choice is made.
  - No-results: “No matches for “…”. Check the spelling or try another name.” with *Clear search*.
  - Back (to the intro) and Not now (to the entry).
- **Not shown:** no category filters, selection sidebar, account-type checkboxes, status text or disclaimer labels. No logos; plain category icons.
- **Local mock catalogue only.** No claim of live support, partnership or a verified directory.

### 2.4 Data access consent (critical study screen)

**Main view, identical in A and B:**
- “Review access for {Institution}”, with only the name in Nudge violet at a slightly stronger weight; the title is 26 px.
- One purpose sentence.
- A compact 2 × 2 summary: account balances, recent transactions, credit card details, account names and types. Each has a short detail and a lavender icon circle.
- One planned-permissions line: view-only access, no money movement, disconnect at any time, all stated as **planned**.

**Details:** a collapsed “Details: what each item includes and why” holds each item's purpose and the longer explanation.

**Variant B adds only** a warm “How access would work” panel. It says you’d sign in with the institution, not Nudge; you’d choose what is shared; you could turn it off. A note says these describe planned behavior. Every line is conditional; nothing is stated as built.

**Layout parity.** The card has a fixed height and the footer never moves, so the CTA **Continue to {Institution} sign-in** has the identical position and size in A and B. Longer content, including expanded Details, scrolls inside the card body with bottom padding, never behind the footer. Variant A is not padded with extra content.

**Prototype disclosures:**
- **Study sessions** (`?experiment=linking`): no “Demo”, “Sample data” or “Prototype” wording from the Connect entry through Data Access, including Details. There is no prototype note in the footer, and the header’s “Demo · Sample data” label is hidden on the entry, intro, institution and data-access steps.
- **Outside a study:** the footer note “Prototype study · No credentials will be requested.” and the header label remain.

### 2.5 Pre-authorization handoff (team boundary)

When the participant clicks the consent CTA:
1. Record exactly one `continue_to_authorization_clicked` per session, **before** the screen changes. Later clicks are logged as `continue_to_authorization_repeated`.
2. Enter the isolated `MockAuthorizationHandoff` module. It receives the institution IDs, variant, session ID and callbacks.
3. Stop before any sign-in, OAuth, redirect, credential or MFA.
4. Immediately reveal: “You’ve reached the end of the simulated connection flow. No bank account was linked and no credentials were collected.”
5. Offer **Continue with demo data** and **Back to account selection**.

**A third-party-style authorization transition before the reveal is a research decision.** It needs team agreement. It must remain nonfunctional, collect nothing, and never misrepresent authorization. The primary event stays recorded before the module is entered.

### 2.6 Post-reveal demo setup

- Fictional, clearly labeled accounts (“Sample data”): `Checking ···· 4821` and `Credit card ···· 0832` are always included because the existing scenario uses them; `Savings ···· 1975` and `Brokerage ···· 6214` are optional.
- Then a review of the institution and accounts (“N demo accounts added”), and the existing Overview.
- The header label is visible again from the reveal on.
- Never “Your Chase account is connected”. Amounts and existing account meanings are unchanged.

### 2.7 Secondary #19 (pending)

- **Only after the #18 reveal:** offer the existing unified Overview and a minimal separate-account view built from the same fictional dataset.
- **The task:** participants choose a view for a new cross-account task. Record the chosen view and the task outcome, and counterbalance the view order.
- **Built today:** the recording hook (`recordViewChoice`) and order helper (`secondaryViewOrder`). The view, the task and their UI are not built.

## 3. Interface requirements (desktop)

- **The running product is the authority.** Reuse its type, tokens, buttons, radii, dividers and icons. The flow root carries `connect--warm` to use the Connect shell.
- **One centered card per step,** with Back and progress on top, content, and actions in a stable footer. Strong type hierarchy, whitespace, short copy with optional details, restrained violet. Lavender and apricot are the only accents.
- **Avoid:** directories, admin sidebars, rows of checkboxes, security badges or imagery, generic fintech gradients, chatbot affordances, invented claims.
- **Interaction:** keyboard operation, visible focus, empty and no-results states, 44 px targets, ≥ 4.5:1 text contrast, no horizontal overflow.
- **Scope:** desktop only. Narrow windows get a basic one-column fallback; mobile is not designed or tested.

## 4. Research state, variants and events

**Entry modes:**
- `?experiment=linking&variant=A|B`: a study session with a fixed variant.
- `?experiment=linking`: a study session with A/B assigned once per session and kept across reloads.
- `?variant=B`: preview only; records nothing.
- `?researcher=1`: the export panel.

**Event schema:** `{ sessionId, variant, event, timestamp (ISO 8601), step?, metadata? }`.

**Events:**
- `onboarding_started`, `consent_variant_assigned`
- `connect_option_selected`, `demo_option_selected`
- `intro_continued`
- `provider_selected` (count only, never the institution)
- `consent_viewed`, **`continue_to_authorization_clicked`** (primary), `continue_to_authorization_repeated`
- `consent_abandoned`, `connection_skipped`, `step_back`
- `prototype_reveal_shown`, `demo_continue_selected`
- `demo_account_selected`, `demo_setup_completed`
- `separate_view_selected` / `unified_view_selected` (#19)

**Measurement:**
- **Denominator:** eligible participants who actually start the linking experiment.
- **Numerator:** those who voluntarily press the consent CTA before the reveal, counted at most once per session.
- **Report separately:** intro and institution-step drop-off, and A versus B.
- **What it is:** simulated pre-authorization continuation, not link success. A click does not show that someone would authorize live access.

**Data handling:**
- Persist only pseudonymous data locally.
- Provide a researcher JSON/CSV export per session or for all sessions.
- Never transmit automatically; transfer only by hand, after the participant agrees.
- Never collect names, balances, passwords, bank IDs, account numbers, transactions, institution choices or search text.

## 5. Architecture and ownership

| Module | Status |
| --- | --- |
| Connect entry adapter, intro, institution picker, consent A/B, `FlowCard` layout | **Implemented** |
| Study session, variants, events, once-per-session conversion, researcher export | **Implemented** |
| `MockAuthorizationHandoff` (reveal, callbacks, no login) | **Implemented** (skeleton) |
| Fictional demo accounts and review | **Implemented** |
| Optional third-party-style authorization transition inside the handoff module | **Pending for teammate**; a **research decision is required** for anything shown before the reveal |
| #19 separate-account view and task | **Pending for teammate** (hook implemented) |
| Additional institutions per connection | **Pending for teammate** (optional) |
| Real provider authorization, tokens, live data | **Future real integration**; not part of this prototype |

The handoff boundary takes institution IDs, the variant, the session ID, `onBack`, `onDemoContinue` and an optional `onAbort`. No credentials, tokens or live financial data cross it. Teammates extend mocks through `src/connect/fixtures.ts` and the handoff module, not by redesigning the intro, picker or consent.

## 6. Verification and acceptance

**Verify at 1440 and 1280:**
- typecheck and build;
- `output/playwright/connect-flow/verify.mjs`;
- Connect → Demo, from both the entry and the intro;
- the full A and B paths to the Overview;
- Back, Not now and Reset;
- the existing financial decision path, unchanged.

**Acceptance (P0, all met):**
- [x] The existing Connect entry and Explore with demo data work.
- [x] The intro is identical in A and B.
- [x] Institution search, one choice and persistence work.
- [x] A and B have identical essentials and the identical CTA position and size.
- [x] Expanded Details is readable without moving the footer.
- [x] `continue_to_authorization_clicked` is recorded before the reveal, once per session.
- [x] There is no Plaid, redirect, login form or credential request. The reveal is immediate and truthful, and demo continuation works.
- [x] Study-mode labels are hidden only before the reveal; post-reveal screens are clearly labeled sample data.
- [x] The Dashboard and financial logic are unchanged. `docs/connect-flow-handoff.md` is complete.

## 7. Git safety and change boundaries

- Work on `feat/connect-flow`; never force-push or rewrite history.
- Do not push, merge or deploy without explicit authorization.
- Touch only onboarding/connection files and documented adapters. Do not edit `AGENTS.md`, redesign other screens, remove financial guardrails or replace the app shell.

## 8. External references (concepts only, not authorization to connect)

Plaid Link (https://plaid.com/docs/link/), OAuth (https://plaid.com/docs/link/oauth/), Data Transparency Messaging (https://plaid.com/docs/link/data-transparency-messaging-migration-guide/), Multi-Item Link (https://plaid.com/docs/link/multi-item-link/) and Embedded Institution Search (https://plaid.com/docs/link/embedded-institution-search/). They are patterns only; the prototype does not use Plaid.

## Revision history

- **2026-11-08, first build.** It had a full-page institution directory with filters and multi-select, optional account types before authorization, a two-column consent and a fixed bottom bar. It was verified at phone widths too.
- **2026-11-08, desktop refinement.**
  - Added the Connect introduction.
  - Replaced the directory with a single-select picker (five popular, search).
  - **Removed** pre-authorization account-type selection and multi-select.
  - Moved consent to progressive disclosure, with actions in a centered card footer.
  - Narrowed scope to desktop; mobile QA was removed.
- **2026-11-08, polish.**
  - Removed the picker status text, partnership disclaimer and the intro’s prototype line.
  - Widened the intro, with an illustration stage, consent icon circles and B’s warm panel.
- **2026-11-08, consent cleanup.**
  - Study sessions hide the header demo label before the reveal and drop the consent footer note.
  - The consent title became “Review access for {Institution}” (26 px, violet name), with a tighter spacing rhythm.
  - The card is fixed height with a scrolling body, so Details never sits behind the footer.
- **2026-11-08, intro spacing and study copy.**
  - The intro card is sized by its content, without the “Connecting is optional” note and divider. Its step 3 reads “You’d approve access on your bank’s own site.” Consent keeps its fixed height.
  - Study sessions use product wording from the Connect entry on (*Explore without connecting*, no demo labels) and disclose fictional sample data once the participant explores without connecting.
  - The consent *Details* sentence now ends “Without access, you can still explore Nudge.”, without “with demo data”.
