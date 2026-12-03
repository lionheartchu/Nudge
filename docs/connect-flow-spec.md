# Nudge — Connect Flow Specification

**Status:** Implemented on `feat/connect-integration` (desktop), ready for participant testing · **Updated:** 2026-11-09
**Project:** Nudge (existing desktop-first web prototype) · **Team:** 621
**Primary experiment:** #18, willingness to proceed toward financial account linking
**Exploratory choices before it:** #19, financial view preference (combined or separate); #10, decision-support preference (understand and decide, or automate)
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
- **Exploratory, #19 and #10:** before #18, each participant makes two preference choices in the same onboarding: how they would like to view their finances (#19: combined or separate), then how they would like Nudge to help (#10: understand and decide, or automate). Each is recorded separately, once per session, as a descriptive observation, not an independent validation of either hypothesis. Both options of each choice lead to the same next step.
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
Study sessions (/link-test?p=01 for participants, ?experiment=linking internally):
Welcome ── Get started ──► Before we begin… ──► #19 Financial view ──► #10 Decision support ──► #18 Account connection
                           (once; Continue)       Combined · Separate      Understand · Automate
                                                  (Continue or Skip)       (Continue or Skip)

#18 Account connection
  ├─ Connect introduction     Back (→ Welcome) · Explore without connecting · Choose your bank
  ├─ 1 Institution (one)      Back · Not now ─────────────────────────────────────────────────┐
  ├─ 2 Data access (A or B)   Back · Not now ─────────────────────────────────────────────────┤
  │                           Continue to [Institution] sign-in   ◄ PRIMARY #18               │
  ├─ Handoff dialog           Cancel (→ Data access) · Continue                               │
  ├─ 3 Reveal                 Back to account selection · Continue with demo data             │
  └─ Demo setup: sample accounts → review                     sample-data disclosure ◄────────┘
       └──────────────────────────► Existing Overview ◄──────────── sample accounts ready

Outside study sessions: Connect entry ── Connect your accounts ──► Connect introduction … (as above)
                                     └─ Explore with demo data ──► existing demo path ──► Overview
```

- **Back** returns one step. #19 and #10 have no Back; they only move forward.
- **In study sessions:** *Explore without connecting* (intro) and *Not now* (picker or consent) continue with disclosed sample data, then the Overview.
- **Outside study sessions:** *Not now* returns to the Connect entry, and demo setup goes straight to the Overview. #19 and #10 are not shown.

### 2.1 Welcome (study) and Connect entry

- **In study sessions** (`/link-test?p=…` or `?experiment=linking`), the existing entry hero is a plain welcome:
  - “Understand your money while you decide” and one sentence: “Know what’s coming up before payday, and how a card payment fits in.”
  - One action, **Get started**, which leads to “Before we begin…” (once per session), then #19.
  - Beside it, the existing illustration and a “What Nudge works with” panel with four plain rows: Checking accounts (balances and activity), Credit cards (statements and due dates), Bills (upcoming expenses), Paychecks (income timing). No “together” framing, so it doesn’t favor a combined view.
  - Nothing asks to connect: no Connect or Skip button, no demo disclosure, no header “Demo · Sample data” label.
  - If a choice was already made in this session (after Back, Reset demo or a reload), Get started skips it. Neither choice can be shown twice. Sessions from before this order (the `-v1` session key) are never resumed; they start fresh at #19.
- **Declining later** (study sessions) returns to this hero for the existing sample-data path:
  - “Loading sample data n of 4…”, then “Your sample accounts are ready”.
  - The disclosure “You’re exploring Nudge with fictional sample data for Alex. No bank account is connected.”
  - The header label returns.
- **Outside study sessions** the entry is unchanged:
  - **Connect your accounts** and **Explore with demo data**, with the demo disclosure line and the sources panel.
  - The lede says why aggregation helps: see accounts together, notice what is coming up, compare choices.
  - The demo path never enters the linking flow.

### 2.2 Connect introduction

- A centered, slightly wider card, **sized by its content** (about 610 px at 1440 and 1280; top-aligned with the institution picker). A small CSS/SVG illustration shows separate accounts flowing into Nudge, on a soft lavender-to-apricot stage.
- **Content:**
  - one benefit line;
  - three steps: *Choose your bank · Review access · Sign in with your bank* (“You’d approve access on your bank’s own site.”).
- No separate “connecting is optional” note: the secondary action carries the alternative.
- **Actions:** *Choose your bank*, the explore action (*Explore without connecting* in study sessions, otherwise *Explore with demo data*; both take the existing demo path) and *Back* (to the welcome or entry).
- **In study sessions** it follows #10. It is the participant’s first view of the connection question.
- **Identical in A and B.** No prototype label (research consent covers it).

### 2.3 Institution selection

- A compact centered picker with a prominent search field.
- It shows **five popular institutions** until the user types, then matches the local catalogue by name or alias.
- **One institution per connection.** A new choice replaces the previous one. The state keeps a list, so adding institutions later needs no new contract.
- **States:**
  - Continue stays disabled until a choice is made.
  - No-results: “No matches for “…”. Check the spelling or try another name.” with *Clear search*.
  - Back (to the intro) and Not now (to the entry).
- **Logos:** each row has a 44 px logo circle. American Express, Bank of America, Chase, Discover and Wells Fargo show their monochrome Simple Icons mark (CC0) in the brand’s listed color, stored locally in `public/assets/institutions/`. Capital One, Charles Schwab, Citi, Fidelity and PNC have no accurate mark in that source and keep the generic category icon. Logos only identify the institution; they imply no partnership or integration.
- **Not shown:** no category filters, selection sidebar, account-type checkboxes, status text or disclaimer labels.
- **Local mock catalogue only.** No claim of live support, partnership or a verified directory.

### 2.4 Data access consent (critical study screen)

**Main view, identical in A and B:**
- “Review access for {Institution}”, with the institution’s logo beside it and only the name in Nudge violet at a slightly stronger weight; the title is 26 px.
- One purpose sentence.
- A compact 2 × 2 summary: account balances, recent transactions, credit card details, account names and types. Each has a short detail and a lavender icon circle.
- One planned-permissions line: view-only access, no money movement, disconnect at any time, all stated as **planned**.

**Details:** a collapsed “Details: why each item is needed” holds each item's purpose and “Without access, you can still explore Nudge.”

**Variant B adds only** a warm “How access would work” panel with two conditional points. It does not repeat the view-only line:
- **Bank sign-in:** You would sign in with your bank, not Nudge.
- **Your choice:** You would choose which accounts to share and could later disconnect.

**Layout parity.** The card has a fixed height and the footer never moves, so the CTA **Continue to {Institution} sign-in** has the identical position and size in A and B. Longer content, including expanded Details, scrolls inside the card body with bottom padding, never behind the footer. Variant A is not padded with extra content.

**Prototype disclosures:**
- **Study sessions** (`?experiment=linking`): no “Demo”, “Sample data” or “Prototype” wording from the Connect entry through Data Access, including Details. There is no prototype note in the footer, and the header’s “Demo · Sample data” label is hidden on the entry, intro, institution and data-access steps.
- **Outside a study:** the footer note “Prototype study · No credentials will be requested.” and the header label remain.

### 2.5 Pre-authorization handoff (team boundary)

When the participant clicks the consent CTA:
1. Record exactly one `continue_to_authorization_clicked` per session, **before** anything else changes. Later clicks are logged as `continue_to_authorization_repeated`.
2. Open the **authorization handoff dialog** (`AuthorizationHandoffDialog` in `MockAuthorizationHandoff.tsx`), a native modal over consent:
   - **Content:** the small header “Account connection”; Nudge → the institution’s logo and name; the title “Continue to {Institution}”; “You would now review and authorize account access directly with {Institution}.”; and “Nudge wouldn’t see your sign-in details.”
   - **Actions:** *Cancel* (or Escape) returns to consent without the reveal. *Continue* opens the reveal.
   - **What it never has:** a timer, progress bar, input, imitation bank sign-in, Plaid or aggregator branding, “secure connection” claim or success state.
   - **Events:** shown, continued and cancelled.
3. Stop before any sign-in, OAuth, redirect, credential or MFA.
4. On *Continue*, reveal: “You’ve reached the end of the simulated connection flow. No bank account was linked and no credentials were collected.” `prototype_reveal_shown` is recorded once the reveal is in the DOM.
5. Offer **Continue with demo data** and **Back to account selection**.

**A third-party-style authorization transition before the reveal is a research decision.** It needs team agreement. It must remain nonfunctional, collect nothing, and never misrepresent authorization. The primary event stays recorded before the module is entered.

### 2.6 Post-reveal demo setup

- Fictional, clearly labeled accounts (“Sample data”): `Checking ···· 4821` and `Credit card ···· 0832` are always included because the existing scenario uses them; `Savings ···· 1975` and `Brokerage ···· 6214` are optional.
- Then a review of the institution and accounts (“N demo accounts added”), and the existing Overview. Nothing else follows demo setup.
- The header label is visible again from the reveal on.
- Never “Your Chase account is connected”. Amounts and existing account meanings are unchanged.

### 2.7 #19 and #10 preference choices (implemented, exploratory)

**Before we begin…** (`ChoicePreface`, once per session):
- **Content:** one card with “Before we begin…”, “Two quick choices about how you’d use Nudge. Pick what feels most useful, or skip if you’re unsure.” and *Continue*. It has no Back and no Skip.
- **Animation:** a small decorative loop in CSS only, on a soft lavender stage. Two mini cards (lavender and apricot) gently settle around the Nudge fold on a dashed folded path. It has no progress meaning, never gates Continue, and stays still under `prefers-reduced-motion`.
- **Recording:** Continue records `choice_intro_continued`; a reload before then shows the screen again.

Both use one shared layout (`ChoiceScreen`): title → one context sentence → two equal, fully selectable cards with a small preview → *Skip* (neutral text, not violet) and *Continue*. Continue stays disabled until a card is selected. Nothing is recorded until Continue or Skip.

**#19 Financial view** (`ViewStudy.tsx`):
- **Title:** “Choose how you’d like to view your finances”. **Context:** “Before making an upcoming payment, which view would you prefer?”
- **Options:**
  - **Combined view**: “See your accounts together.”
  - **Separate views**: “View one account at a time.”
- **Previews:** the same four facts from `src/model.ts` in frames of the same size: checking $540, statement $485, phone bill about $60, card due Oct 23.
  - **Combined:** one dashboard under one heading, “All accounts”, with Checking, Credit card and Upcoming sections.
  - **Separate:** two separate account screens, Checking and Credit card, each with its own title bar and back arrow and a switch icon between them. There is no unified heading.
  - Each preview is marked “Example”; neither claims to be the participant’s data.

**#10 Decision support** (`SupportStudy.tsx`):
- **Title:** “How would you like Nudge to help?”. **Context:** “Your credit card payment is due before your next paycheck. How would you like to handle it?”
- **Options:**
  - **Understand & decide**: “Explore the options and make the decision yourself.”
  - **Automate for me**: “Let Nudge handle the decision based on your preferences.”
- **Layout:** the title and description sit above the preview (`textFirst`); #19 keeps the preview on top. Both previews are the same size, clip their animation, and loop once every 6 s. Every frame tells the whole story, and they hold still under `prefers-reduced-motion`.
- **Understand & decide** (Nudge explains, the user acts):
  - “Compare your options”: *Pay in full* $485 (cash left −$5) and *Pay partially* $280 (keep a **cash buffer**).
  - “Cash buffer” is a dotted term with a real tooltip, shown on hover or keyboard focus: “Money you keep aside so bills before payday are covered.”
  - A “Why this matters” note: “Paying more now leaves less cash before payday.”
  - The loop: the cursor hovers the term, the tooltip appears, then the cursor picks *Pay partially*. Footer: “You make the final choice”.
- **Automate for me** (Nudge acts on rules set and authorized earlier):
  - “Nudge Agent”: *Payment due soon* (card balance $485) → *Checking your rules* (preserve a $200 cash buffer) → *Sending $280…* → *Payment sent*, “$280 paid automatically”, in mint. Footer: “No manual action needed”.
  - There is no review, approve, confirm or choose step anywhere.
  - It is an illustration marked “Example”; nothing is paid.
- **Both options lead to #18.** Card selection ignores clicks for 500 ms after the screen opens, so a double-click on #19’s Continue can’t pick an option here.

**Both choices:**
- The left/right order is counterbalanced per session, independently for #19 and #10, and recorded.
- **Recorded:**
  - a start, with the order;
  - then one choice, with position, order, how often the selection changed and the time taken, or one skip.
- They appear before the reveal, so they use product wording: no demo, sample or prototype labels.

## 3. Interface requirements (desktop)

- **The running product is the authority.** Reuse its type, tokens, buttons, radii, dividers and icons. The flow root carries `connect--warm` to use the Connect shell.
- **One centered card per step,** with Back and progress on top, content, and actions in a stable footer. Strong type hierarchy, whitespace, short copy with optional details, restrained violet. Lavender and apricot are the only accents.
- **Avoid:** directories, admin sidebars, rows of checkboxes, security badges or imagery, generic fintech gradients, chatbot affordances, invented claims.
- **Interaction:** keyboard operation, visible focus, empty and no-results states, 44 px targets, ≥ 4.5:1 text contrast, no horizontal overflow.
- **Scope:** desktop only. Narrow windows get a basic one-column fallback; mobile is not designed or tested.

## 4. Research state, variants and events

**Entry modes:**
- `/link-test?p=01` (optionally `&variant=A|B`): a **participant link**, the same app and flow, served from the same `index.html`.
- `/link-test?p=01&finish=1`: the participant’s end page. It offers only that participant’s own study file, never the researcher panel, and records nothing.
- `?experiment=linking` (optionally `&variant=A|B`): internal testing; a session for this tab, with no participant code.
- `?variant=B`: preview only; records nothing.
- `?researcher=1`: the export panel. It shows the participant code and offers *Restart participant NN* (or *Start a new session* internally).

**Participant codes and sessions** (`study.ts`):
- **Format:** a code is up to three letters followed by one to four digits (`01`, `P01`), stored uppercase, so a name can’t be used.
- **Bad links:** a participant link with a missing or invalid code shows “This study link can’t be used”; nothing starts and nothing is stored.
- **One session per code:** each code has its own session on a device. This tab’s session is reused only for the same code; otherwise the newest open session for that code on this device is reused, otherwise a new one starts.
- **Reloads:** reloading or reopening the same link resumes the session and its outcomes, without duplicate sessions or start events. A new code in the same tab starts fresh, and codes never share a session.
- **Replaced sessions:** only a researcher replaces a session, with *Restart participant NN* or a link with a different `variant`. The old session keeps its events and is marked `closedReason: restarted | variant_changed`. A reload never resets a participant.
- **Unchanged:** A/B assignment (random per session, or set by `variant`), choice-order balancing, timestamps and once-per-session conversion counting.

**Event schema:** `{ sessionId, variant, event, timestamp (ISO 8601), step?, metadata? }`. The session carries `participantId` and, if replaced, `closedAt` and `closedReason`.

**Events:**
- `onboarding_started`, `consent_variant_assigned`
- `get_started_selected` (study welcome), `choice_intro_continued` (“Before we begin…”)
- `view_study_started`, `separate_view_selected` / `unified_view_selected` (`unified` = the combined view), `view_study_skipped` (#19, step `view_choice`)
- `support_study_started`, `understand_support_selected` / `automate_support_selected`, `support_study_skipped` (#10, step `support_choice`)
- `connect_option_selected` (Connect entry, outside study sessions), `demo_option_selected`
- `intro_continued`
- `provider_selected` (count only, never the institution)
- `consent_viewed`, **`continue_to_authorization_clicked`** (primary), `continue_to_authorization_repeated`
- `consent_abandoned`, `connection_skipped`, `step_back`
- `authorization_handoff_shown`, `authorization_handoff_continued`, `authorization_handoff_cancelled`
- `prototype_reveal_shown`, `demo_continue_selected`
- `demo_account_selected`, `demo_setup_completed`

**Measurement:**
- **Denominators:** participants who reach the Connect introduction (`reachedConnectIntro`), and, for the conditional rate, those who reach consent (`viewedConsent`).
- **Numerator:** those who voluntarily press the consent CTA before the reveal, counted at most once per session (`continuedToAuthorization`).
- **Report separately:**
  - where people declined (`declinedAt`: intro, providers or consent);
  - where incomplete sessions stopped (`lastEvent`);
  - A versus B.

  #19 and #10 have their own summary fields: `viewChoice`, `viewOrder`, `supportChoice`, `supportOrder` and the skips.
- **Which sessions count:** per participant code 01–20, the newest session without a `closedReason`. Exclude `testSession` (code 999, reserved for deployment QA, and internal sessions with no code).
- **What it is:** simulated pre-authorization continuation, not link success. A click does not show that someone would authorize live access.

**Data handling:**
- Persist pseudonymous data locally first (`localStorage` in the participant’s browser).
- **Central collection** (deployed site only): sessions with codes 01–20 and 999 are uploaded automatically and anonymously to the research team’s storage. This uses Upstash Redis through Vercel Functions; see the handoff §13. The local log stays as the offline and recovery copy.
- Provide researcher exports per session or for all sessions:
  - JSON, with a per-session summary (including `participantId` and `closedReason`) and the events;
  - an *Events CSV*, with a `participantId` column;
  - a *Summary CSV*, one row per session.
- **What is uploaded:** only the allowlisted anonymous fields:
  - code, session ID, variant and assignment;
  - event names, sequence numbers, timestamps and steps;
  - the short metadata tokens the study already records;
  - the replacement status.

  Pre-session research consent must say so.
- **Fallback:** if an upload never succeeds, the participant opens `/link-test?p=NN&finish=1` in the same browser. It retries the upload, and otherwise offers their study file to send. Clearing site data, or closing a private window, before an upload succeeds loses those events.
- Never collect names, balances, passwords, bank IDs, account numbers, transactions, institution choices or search text.

## 5. Architecture and ownership

| Module | Status |
| --- | --- |
| Connect entry adapter, intro, institution picker, consent A/B, `FlowCard` layout | **Implemented** |
| Study session, variants, events, once-per-session conversion, researcher export | **Implemented** |
| `MockAuthorizationHandoff`: handoff dialog and reveal (no login) | **Implemented** |
| Fictional demo accounts and review; sample-data path after declining | **Implemented** |
| #19 view choice and #10 support choice, before #18 | **Implemented** |
| More elaborate third-party-style authorization UI inside the handoff module | **Pending for teammate** (optional); a **research decision is required** for anything shown before the reveal |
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
- [x] Outside study sessions, the existing Connect entry and Explore with demo data work.
- [x] The intro is identical in A and B.
- [x] Institution search, one choice and persistence work.
- [x] A and B have identical essentials and the identical CTA position and size.
- [x] Expanded Details is readable without moving the footer.
- [x] `continue_to_authorization_clicked` is recorded before the reveal, once per session.
- [x] There is no Plaid, redirect, login form or credential request. The handoff dialog is user-controlled. Cancel returns to consent; Continue shows the truthful reveal, and demo continuation works.
- [x] In study sessions, Get started leads to “Before we begin…” (once), #19, then #10, then the Connect introduction. Each choice is shown once per session, can be skipped, and appears in the JSON and CSV exports. The old post-setup #19 task is gone.
- [x] Study-mode labels are hidden only before the reveal; post-reveal screens are clearly labeled sample data.
- [x] The Dashboard and financial logic are unchanged. `docs/connect-flow-handoff.md` is complete.

## 7. Git safety and change boundaries

- Work on `feat/connect-integration`; never force-push or rewrite history. Its upstream is currently `origin/feat/authorization-study` (the teammate’s branch), so push only with an explicit target: `git push -u origin feat/connect-integration`.
- Do not push, merge or deploy without explicit authorization.
- Touch only onboarding/connection files and documented adapters. Do not edit `AGENTS.md`, redesign other screens, remove financial guardrails or replace the app shell.

## 8. External references (concepts only, not authorization to connect)

Plaid Link (https://plaid.com/docs/link/), OAuth (https://plaid.com/docs/link/oauth/), Data Transparency Messaging (https://plaid.com/docs/link/data-transparency-messaging-migration-guide/), Multi-Item Link (https://plaid.com/docs/link/multi-item-link/) and Embedded Institution Search (https://plaid.com/docs/link/embedded-institution-search/). They are patterns only; the prototype does not use Plaid.

## Revision history

- **2026-11-10, pre-test readiness.**
  - #10’s two previews are rebuilt from the same parts. Understand now shows Nudge’s “Why this matters” explanation, and Automate shows preferences → plan → review.
  - “Before we begin…” gets new copy and a small reduced-motion-safe loop.
  - Adds participant links (`/link-test?p=NN`) with one session per code, researcher restart and a participant end page for the study file.
  - Exports include the participant code.
  - Adds static-hosting config (`vercel.json`, `netlify.toml`); not deployed.

- **2026-11-09, study journey restructure.**
  - Study sessions follow Welcome → #19 → #10 → #18 → sample accounts → Overview.
  - The welcome offers only *Get started*.
  - #19 becomes a two-card view preference before #18, replacing the post-setup task.
  - #10 decision support is added.
  - Declining goes straight to the Overview after the sample-data disclosure.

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
- **2026-11-09, participant testing.**
  - The teammate’s timed “secure connection” loader is replaced by a user-controlled handoff dialog.
  - Their three-round #19 study is replaced by one exploratory view-choice task, reached by every study participant (including those who decline).
  - In study sessions, *Not now* continues with sample data.
  - Adds per-session summary fields and a *Summary CSV* export.
- **2026-11-08, consent cleanup.**
  - Study sessions hide the header demo label before the reveal and drop the consent footer note.
  - The consent title became “Review access for {Institution}” (26 px, violet name), with a tighter spacing rhythm.
  - The card is fixed height with a scrolling body, so Details never sits behind the footer.
- **2026-11-08, intro spacing and study copy.**
  - The intro card is sized by its content, without the “Connecting is optional” note and divider. Its step 3 reads “You’d approve access on your bank’s own site.” Consent keeps its fixed height.
  - Study sessions use product wording from the Connect entry on (*Explore without connecting*, no demo labels) and disclose fictional sample data once the participant explores without connecting.
  - The consent *Details* sentence now ends “Without access, you can still explore Nudge.”, without “with demo data”.
