# Connect flow and study: handoff

**Updated:** 2026-11-09 · **Branch:** `feat/connect-integration` (uncommitted, awaiting review) · **Spec:** `docs/connect-flow-spec.md`
**Scope:** desktop web prototype, checked at 1440 × 900 and 1280 × 800. Mobile is out of scope.

One participant session is one continuous product experience with three separately recorded decisions:
- **#19 (exploratory):** how the participant would like to view their finances (combined or separate).
- **#10 (exploratory):** how they would like Nudge to help (understand and decide, or automate).
- **#18 (primary):** willingness to proceed toward connecting accounts.

#19 and #10 are single preference observations per session, made before #18. They are **not** powered comparisons and cannot on their own validate either hypothesis.

### Status at a glance

**Implemented (works end to end today):**
- Study welcome (*Get started*), then **#19 and #10** as two-card choices, then the Connect introduction.
- Connect entry (outside study sessions), introduction, single-institution picker, Data Access consent A/B.
- The primary event `continue_to_authorization_clicked`.
- A user-controlled **authorization handoff dialog**, then the prototype reveal and fictional demo setup.
- Both declining paths (*Explore without connecting*, *Not now*) continue with disclosed sample data.
- Both paths end in the existing Overview.
- **Participant links** `/link-test?p=NN`: one session per participant code, with researcher restart and a participant end page (`&finish=1`) for downloading their own study file.
- Session IDs, A/B assignment, the browser-local event log, and researcher JSON/CSV export (events and per-session summary, with the participant code).
- **Automatic central collection** (§13): Vercel Functions `/api/study` (ingest) and `/api/study-export` (token-protected export), backed by Upstash Redis, with the local log as backup.
- Static-hosting config for Vercel (`vercel.json`) and Netlify (`netlify.toml`), **not deployed**; see §11.
- `output/playwright/connect-flow/verify.mjs`: 402 checks.

**Pending for teammate (optional):**
- A more elaborate third-party-style authorization UI.
- Support for more than one institution.

**Research decision required:** any third-party-style screen shown **before** the explicit reveal needs team agreement. It must stay nonfunctional, never collect credentials or any input, and never suggest that authorization happened. `continue_to_authorization_clicked` must stay recorded at the consent CTA, before the handoff.

**Future real integration (not in this prototype):** a real institution directory, OAuth or Plaid-style authorization and tokens, real accounts and transactions, and implemented security controls (today these are described only as planned).

---

## 1. Participant flow (study sessions: `/link-test?p=NN`, or `?experiment=linking` internally)

```text
Welcome ─ Get started ─► Before we begin… ─► #19 Financial view ─► #10 Decision support ─► Intro ─► Institution picker ─► Consent A/B
                          Combined · Separate    Understand · Automate      │            │                 │
                          (Continue or Skip)     (Continue or Skip)         │            │                 ├─ Continue to {Institution} sign-in   ◄ PRIMARY #18
                                                                            │            │                 │     └─► Handoff dialog ─ Continue ─► Reveal ─► Sample accounts ─► Review ─┐
                                                                            │            │                 │                       └ Cancel / Esc ─► back to Consent                   │
                                                                            │            └ Not now ────────┴ Not now ──────────────┐                                                   │
                                                                            └ Explore without connecting ─────────────────────────┤                                                   │
                                     Sample-data path: “Loading sample data n of 4…” → “Your sample accounts are ready”                                                           │
                                     + “You’re exploring Nudge with fictional sample data for Alex. No bank account is connected.”                                               │
                                                              └─ Continue ─► Existing Overview → Card decision → Compare → Review → Completion ◄──────────────────────────────┘
```

- **Start:** welcome → *Get started* → “Before we begin…” (once per session) → #19 → #10 → the Connect introduction. Each choice records once, then *Continue* (after selecting a card) or *Skip*; both lead to the next step.
- **Path A, toward connecting:** intro → picker → consent → *Continue to {Institution} sign-in* (the primary event) → handoff dialog → *Continue* → reveal → sample accounts → review → Overview.
- **Path B, declining:** *Explore without connecting* (intro), or *Not now* (picker or consent) → the sample-data path with its disclosure → Overview.
- **Back** returns one step. #19 and #10 have no Back. Intro *Back* returns to the welcome. Choices already made in this session are skipped after Back, Reset demo or a reload, so neither is ever shown twice.
- **Handoff dialog:** *Cancel* (or Escape) closes it and returns to consent; nothing is revealed and focus returns to the CTA. Clicking the CTA again counts as a repeat, not a second conversion.
- **Outside study sessions** (plain URL or `?variant=` preview):
  - The entry offers *Connect your accounts* and *Explore with demo data*, as before; #19 and #10 are not shown.
  - *Not now* returns to the entry.
  - Demo setup goes straight to the Overview.
  - The handoff dialog is the same in every mode.

**Labels before the decision (study sessions).** The welcome, “Before we begin…”, #19, #10, intro, picker, consent and handoff dialog show no “Demo”, “Sample data” or “Prototype” wording, and the header’s “Demo · Sample data” label is hidden. Disclosure begins at the reveal (Path A) or as soon as a participant declines (Path B). Participants are told before the session that this is a prototype study with no real authorization or credentials.

## 2. Screens added or changed for testing

### Authorization handoff dialog (`AuthorizationHandoffDialog`, in `MockAuthorizationHandoff.tsx`)

- A native modal (the existing `Dialog`) over the consent screen, in Nudge’s visual language.
- **Content:**
  - Small header: “Account connection”.
  - Nudge → the chosen institution’s logo and name (decorative; the title names the institution).
  - Title: “Continue to {Institution}”.
  - One sentence: “You would now review and authorize account access directly with {Institution}.”
  - Privacy line: “Nudge wouldn’t see your sign-in details.”
- **Actions:** *Cancel* and *Continue*. No timer, progress bar, inputs, imitation bank sign-in, Plaid branding, “secure connection” claim or success state.
- **Behavior:** Continue ignores clicks in the first 400 ms, so a double-click on the CTA can’t pass straight through. Focus starts on the title.

### Prototype reveal (`MockAuthorizationHandoff`)

Unchanged copy: “You’ve reached the end of the simulated connection flow. No bank account was linked and no credentials were collected.” It offers *Continue with demo data* and *Back to account selection*.

### Study welcome (`src/views/Connect.tsx`)

- **Copy:** the existing hero, “Understand your money while you decide”, with one sentence: “Know what’s coming up before payday, and how a card payment fits in.”
- **Action:** one, **Get started** (no connection request, no Skip).
- **Panel:** the illustration, plus a “What Nudge works with” panel: Checking accounts, Credit cards, Bills, Paychecks, each with one short line. It has no “together” framing, so it doesn’t favor a combined view before #19.
- **Unchanged outside study sessions.**

### Before we begin…, #19 and #10 (`ChoiceScreen.tsx`, `ViewStudy.tsx`, `SupportStudy.tsx`)

**Before we begin…** (`ChoicePreface`):
- **Content:** one card with “Two quick choices about how you’d use Nudge. Pick what feels most useful, or skip if you’re unsure.” and *Continue*.
- **Animation:** a small CSS-only loop on a lavender stage. Two mini cards (lavender, apricot) gently settle around the Nudge fold on a dashed path. It has no progress meaning, never delays Continue, and stays still under reduced motion.
- **Once per session:** Continue records `choice_intro_continued`, and *Get started* skips the screen afterwards.

**Shared layout:** title → one context sentence → two equal, fully selectable cards (native radios, arrow keys) → *Skip* (neutral secondary text, with the usual hover fill and focus ring) · *Continue*. #19 cards show a 196 px preview, then the title and one sentence. #10 cards show the title and sentence first, then a 260 px animated preview. The selected card gets the violet border and `--entry-selection` fill. Continue is disabled until a card is selected.

**#19** “Choose how you’d like to view your finances” / “Before making an upcoming payment, which view would you prefer?”:
- **Combined view** (“See your accounts together.”) and **Separate views** (“View one account at a time.”).
- Both previews show the same four facts from `src/model.ts`, labeled “Example”, in frames of the same size: checking $540, statement $485, phone bill about $60, card due Oct 23.
  - **Combined:** one “All accounts” dashboard with Checking, Credit card and Upcoming sections.
  - **Separate:** two separate account screens, each with its own title bar and back arrow, and a switch icon between them.

**#10** “How would you like Nudge to help?” / “Your credit card payment is due before your next paycheck. How would you like to handle it?”:
- **Understand & decide** (“Explore the options and make the decision yourself.”) and **Automate for me** (“Let Nudge handle the decision based on your preferences.”).
- **Previews (#10 only):** the title and description sit above the preview. Both previews loop every 6 s and hold still under reduced motion.
  - **Understand & decide:** two options with their cash-flow effect, a dotted **cash buffer** term with a real tooltip (hover or keyboard focus), “Why this matters”, and the user picking *Pay partially*.
  - **Automate for me:** Payment due soon → Checking your rules ($200 buffer) → Sending $280… → **Payment sent**, “$280 paid automatically”. There is no review, approve, confirm or choose step.
  - Both previews are illustrations marked “Example”.
- Both lead to #18; nothing is automated.

**Both:**
- Left/right order is counterbalanced per session, independently for each screen.
- Nothing is recorded until *Continue* or *Skip*.
- The old post-setup #19 task (Alex’s question, tabs and answers) is removed.

## 3. Files

| Path | Responsibility |
| --- | --- |
| `src/connect/ConnectFlow.tsx` | Step routing, focus, double-click guard, the handoff dialog state, and **all #18 events** (recorded in handlers). Declining in study mode starts the sample-data path. Records `prototype_reveal_shown` once the reveal has rendered |
| `src/connect/MockAuthorizationHandoff.tsx` | **Team boundary.** `AuthorizationHandoffDialog` and the reveal |
| `src/connect/ChoiceScreen.tsx` | `ChoicePreface` (“Before we begin…”), and the shared two-card choice layout for #19 and #10 (selection, Skip, Continue, settle guard) |
| `src/connect/ViewStudy.tsx`, `src/connect/SupportStudy.tsx` | #19 and #10: options, previews, counterbalanced order; record their choice or skip in handlers |
| `src/connect/study.ts` | Session, variant, event log, #19/#10 start and choice helpers, `nextChoice` (never repeats a choice), per-session `summarize`, exports (`exportJSON`, `exportCSV`, `exportSummaryCSV`) |
| `src/connect/ResearchPanel.tsx` | `?researcher=1`: session summary (with the participant code), *JSON*, *Events CSV*, *Summary CSV*, *Restart participant NN* / *Start a new session*, delete |
| `src/connect/StudyNotice.tsx`, `src/main.tsx` | Study links that don’t start the journey: a link with a missing or invalid code, and the participant end page (`&finish=1`, own study file only). `main.tsx` picks it before `App` |
| `vercel.json`, `netlify.toml` | Static hosting for the Vite build, serving `/link-test` from `index.html`. Not deployed |
| `src/connect/state.ts`, `src/flow.ts` | `views` and `support` steps, forward-only, before `intro`; `link-finish` (from review) goes to the Overview |
| `src/views/Connect.tsx` | Welcome (study: *Get started* via `nextJourneyStep`) or Connect entry, and the sample-data path |
| `src/styles/link.css`, `src/styles/choices.css` | Dialog, and #19/#10 card styles (existing tokens only) |
| Unchanged | Intro, picker, consent (A/B content and CTA), sample accounts, review, Overview, Card decision, Compare, Review, Completion, `model.ts` |

## 4. Experiment #18 (primary)

**Objective:** at least 60% of eligible participants who start the Connect task proceed to the simulated authorization handoff.
- **Numerator:** sessions with `continue_to_authorization_clicked`.
- **Denominators:**
  - overall: participants who reach the Connect introduction (`reachedConnectIntro`);
  - conditional: those who reach consent (`viewedConsent`).

  Report both. `continuedFromIntro` counts those who chose to start connecting.
- **A/B:** standard consent A vs transparent consent B. The content, assignment and CTA position are unchanged; the comparison is descriptive.

A click is simulated pre-authorization continuation, not a real connection or real consent.

## 5. Events and export

Schema: `{ sessionId, variant, event, timestamp (ISO, UTC), step?, metadata? }`. Nothing identifying is stored: no institution names, search text, account details or credentials.

| Event | When | Metadata |
| --- | --- | --- |
| `onboarding_started`, `consent_variant_assigned` | Session created | `assignment` |
| `get_started_selected` | *Get started* on the study welcome | |
| `choice_intro_continued` | *Continue* on “Before we begin…” (once per session) | |
| `connect_option_selected` / `demo_option_selected` | Entry (outside study sessions) or intro choice | (`step`: entry \| intro) |
| `intro_continued`, `provider_selected`, `consent_viewed` | Funnel steps | counts only |
| `connection_skipped` | *Not now* on the picker | `providerCount` |
| `consent_abandoned` | *Back* / *Not now* on consent | `via` |
| **`continue_to_authorization_clicked`** | First consent-CTA click per session | `providerCount` |
| `continue_to_authorization_repeated` | Later CTA clicks | `providerCount` |
| `authorization_handoff_shown` / `…_continued` / `…_cancelled` | Dialog opened, Continue, Cancel or Escape | |
| `prototype_reveal_shown` | **After** the reveal is in the DOM (`repeat: true` when returning to it) | |
| `step_back`, `demo_continue_selected`, `demo_account_selected`, `demo_setup_completed` | Navigation and demo setup | |
| `view_study_started` | #19 shown (once per session) | `order` (`unified-separate` \| `separate-unified`, left first) |
| `separate_view_selected` / `unified_view_selected` | #19 *Continue* (`unified` = the combined view) | `position` (left \| right), `order`, `changes`, `ms` |
| `view_study_skipped` | #19 *Skip* | `order`, `changes`, `ms` |
| `support_study_started` | #10 shown (once per session) | `order` (`understand-automate` \| `automate-understand`) |
| `understand_support_selected` / `automate_support_selected` | #10 *Continue* | `position`, `order`, `changes`, `ms` |
| `support_study_skipped` | #10 *Skip* | `order`, `changes`, `ms` |

**Duplicates:**
- The primary event is recorded once per session; retries are `…_repeated`.
- The dialog, #19 and #10 actions record once per click, guarded against double-clicks.
- #19 and #10 each record at most one start and one outcome per session. A page reload returns to the welcome and keeps the same session; *Get started* resumes at the first unanswered choice.
- The tab’s session key is `nudge-linking-session-v2`. A tab still holding a session from the earlier order (`-v1`, with its post-setup #19 events) starts a fresh session, so #19 is never skipped for a new participant. The event log key is unchanged, so earlier sessions still export.
- **Participant codes:** each code (`p`: up to three letters plus one to four digits, such as `01` or `P01`) has its own session on a device.
  - Reloading or reopening the same code, even in a new tab, resumes it with no duplicate session or start events.
  - A different code in the same tab starts fresh. Codes never share a session.
  - A missing or invalid code on `/link-test` shows a notice, and nothing starts or is stored.
- **Researcher-only replacement:** *Restart participant NN* in the panel, or a link with a different `variant`, starts a new session for that code. The old one keeps its events and is marked `closedReason` (`restarted` / `variant_changed`). Analyze each code’s newest session without a `closedReason`.
- **Internal links** (`?experiment=linking`, no code) keep the tab-based behavior; use **Start a new session** in the panel for a fresh one.

**Per-session summary** (in the JSON and *Summary CSV*):
- **Assignment and session:** `participantId`, `closedReason`, `variant`, `assignment`, `startedAt`. The *Events CSV* also has a `participantId` column.
- **Start and analysis status:** `gotStarted`, `testSession` (code 999 or no code; exclude), `lastEvent` and `lastEventAt` (where an incomplete session stopped).
- **#19:** `viewStudyStarted`, `viewOrder`, `viewChoice`, `viewStudySkipped`.
- **#10:** `supportStudyStarted`, `supportOrder`, `supportChoice` (`understand` \| `automate`), `supportStudySkipped`.
- **#18 funnel:** `reachedConnectIntro`, `continuedFromIntro`, `choseDemoAtIntro`, `providerSelected`, `viewedConsent`, `declinedConnection`, `declinedAt` (`intro` \| `providers` \| `consent`), `continuedToAuthorization`, `continuedAt`, `repeatClicks`.
- **Handoff and reveal:** `handoffShown`, `handoffContinued`, `handoffCancelled`, `revealShown`, `demoSetupCompleted`.

## 6. Running a session

**Production:** `https://nudge-study.vercel.app` (Vercel project `nudge-study`, Node 22). Its production branch is `feat/connect-integration`, so every push to that branch redeploys the live study; freeze the branch while sessions run.

**Links:** give each participant their own code: `/link-test?p=01`, `/link-test?p=02` and so on. Use codes only, never names.
- **Link list:** `docs/participant-links.md` (Runner A P01–P10, Runner B P11–P20). Generate it from one production URL with `node scripts/participant-links.mjs <url> > docs/participant-links.md`.
- **Code 999** is reserved for deployment QA and exported as `testSession`.
- **Assignment:** A/B is assigned at random per session. To balance the variants yourself, add `&variant=A` or `&variant=B` to each link (a research decision).
- **Internal testing:** use `?experiment=linking`.

1. **Before the session:** research consent explains:
   - that this is an early prototype;
   - that no real bank authorization happens and no credentials are collected;
   - that institution names are shown for testing only;
   - what interaction data is recorded.

   Do not mention that the Continue button is being measured.
2. **Open the participant’s link:**
   - **Locally:** run `npm run dev`, then open `http://127.0.0.1:4173/link-test?p=01`.
   - **Once deployed:** open `https://<site>/link-test?p=01`.
   - Reloading keeps that participant’s progress. A different code in the same tab starts fresh.
3. **Task prompt (suggested):** “Get started with Nudge and set it up however you like.” The participant goes through “Before we begin…”, #19, #10 and the connection step to the Overview; the moderator can continue with the decision tasks.
4. **Collect results:** uploads are automatic (§13). Download everything from the central export: the researcher panel’s *Central records*, or `node scripts/study-export.mjs`. Nothing is needed from participants.
   - **Fallback, only for a session missing centrally:** have the participant open `/link-test?p=01&finish=1` in the **same browser**.
     - The page retries the upload. If it says “already saved”, nothing more is needed.
     - Otherwise they click **Download study file** and send it to you (`nudge-study-01-<date>.json`). It holds only their own session and has no names, passwords, bank details or search terms.
5. **Redo a participant:** open `/link-test?p=01&researcher=1` and click **Restart participant 01**. The previous session stays in the exports, marked `restarted`.
6. **Combine files:** each file’s `sessions[].summary` carries `participantId`. Use each code’s session without a `closedReason`.

## 7. Extending the handoff (team boundary)

**Where:** `MockAuthorizationHandoff.tsx`. The dialog opens from `ConnectFlow`’s consent CTA handler, **after** `recordAuthorizationContinue()`.

**Rules:**
- Keep the reveal sentence and both reveal actions.
- Never add inputs, a bank-branded imitation, a redirect or a network call.
- Record any new interaction from `ConnectFlow` through a callback; never from inside the module. Add new names to `StudyEventName`.
- Anything shown before the reveal is a research decision (see Status at a glance).

## 8. Visual patterns to preserve

- **Shell:** the flow root is `<div class="link-page connect--warm">`. `FlowCard` is a centered card, 680 px wide; intro, #19 and #10 cards are `wide` at 760 px and sized by their content. Other steps have a fixed height, `min(700px, 100dvh − 100px)`, which keeps the consent CTA identical in A and B. Don’t shorten it. The space below those cards shrinks with the window, so the page never scrolls. A page scrollbar would disappear under the dialog’s scroll lock and shift the page.
- **Data Access:**
  - 26 px title, with the institution in violet.
  - A 12/20/16/16/12 px section rhythm.
  - The Details disclosure scrolls inside the card body, never behind the footer.
- **Study-mode header:** `data-study-prereveal` hides `.topbar .demo-tag` on the welcome, #19, #10, intro, picker and consent steps. `Header.tsx` is unchanged.
- **Tokens:** existing ones only. Lavender icon circles and the intro’s lavender→apricot stage are the only accents.

## 9. Fixtures and simulated data

- **Institutions, consent copy and demo accounts:** `src/connect/fixtures.ts`.
- **Institution logos:** local SVGs in `public/assets/institutions/` (Simple Icons 16.37.0, CC0), set per institution with `logo`. `InstitutionLogo` (`parts.tsx`) falls back to the category icon. Capital One, Charles Schwab, Citi, Fidelity and PNC have no accurate mark yet; to add one, place an official SVG there and set `logo`. Never draw or approximate a mark.
- **Financial scenario:** `src/model.ts` ($540 checking, $485 statement, $35 minimum, $60 expected phone bill, Oct 21–25, $200 goal). **Do not change it.**
- **Simulated by design:** the demo connection animation, the reveal and all accounts.

## 10. Limitations and research assumptions

- **#19 and #10 are exploratory:** one stated preference each per participant. With about 16–20 participants the results are descriptive.
- **Order:** the left/right orders come from two different hashes of the session ID. Each is roughly balanced but cannot be set by the researcher.
- **Order effects:** #19 and #10 come before #18 by design, so they may prime it; for example, a combined view or automation implies connected accounts. Interpret #18 with that in mind.
- **Central collection is best effort per event:**
  - Every event is kept locally first and uploaded after each step, with retries.
  - Events can be lost only if a participant goes offline and then clears site data or closes a private window before reconnecting.
  - The page-exit beacon is best effort.
  - A gap shows as `missingEvents` in the export.
- **Codes are pseudonyms, not identity:** anyone with a link can submit as that code. Cross-check the export against the tracker.
- **Same device, same code:** reopening a code on the same device resumes its session, including a completed one. Use **Restart participant NN** to run that code again. On a different device, the same code starts a separate session, because devices don’t share storage.
- **The researcher panel on a deployed site:** anyone can open `?researcher=1`. It only shows data stored in that same browser, so it never exposes another device’s results.
- **Declining ends the #18 opportunity:** in study mode, *Not now* goes to the sample-data path; the participant cannot return to Connect without a new session.
- **Assumption:** pre-session research consent covers prototype disclosure. In study mode, the product shows none before the decision.
- **Desktop only.** Narrow windows get a basic fallback and are not verified.
- `README.md` still describes the retired phone layout. The in-repo `output/playwright/verify.js` is the retired phone suite; the desktop suite is in `stash@{0}`.

## 11. Run, verify and test

```sh
npm ci && npm run dev                      # http://127.0.0.1:4173
npm run typecheck && npm run build
npm i --no-save playwright                 # or: export PLAYWRIGHT_PATH=/path/to/playwright/index.mjs
node output/playwright/connect-flow/verify.mjs [baseURL]   # 402 checks; writes results.json
```

**Deploying later (not done; needs approval):** the app is a static Vite build (`npm run build` → `dist/`) served from the site root. `/link-test` has no file of its own; both configs serve `index.html` there.
- **Vercel:**
  1. Import the repository, or run `npx vercel` from the repository root.
  2. Choose the commit approved for testing; `vercel.json` sets the build command, the `dist` output and the `/link-test` rewrite.
  3. Node 22 comes from `engines` in `package.json` (`22.x`); Project Settings should match.
  4. Deploy, then check `https://<project>.vercel.app/link-test?p=01`.
- **Netlify:**
  1. Import the repository, or run `npx netlify deploy --prod` after `npm run build`.
  2. `netlify.toml` sets the build, the `dist` publish directory, Node 22 and the `/link-test` rewrite (status 200).
- **After deploying, check:**
  - `/link-test?p=01` starts a session (`?researcher=1` shows participant 01);
  - `/link-test` without a code shows the notice;
  - a full run reaches the Overview;
  - `&finish=1` downloads the study file.
- **Local equivalent:** `npm run build && npx vite preview --port 4176`, then open `http://127.0.0.1:4176/link-test?p=01`.
  - **Checked on 2026-11-10, in a clean browser:**
    - `p=01`, `p=02`, `p=999` and `p=999&finish=1` load directly and keep their session on refresh;
    - a full `p=999` run reaches the Overview;
    - the end-page file and the researcher *Summary CSV* contain #19, #10, #18, the variant and the stopping point;
    - a new code in the same tab starts fresh;
    - there were no failed or external requests and no console errors.
- **Git:** `feat/connect-integration` tracks `origin/feat/authorization-study` (the teammate’s branch). Push with an explicit target, `git push -u origin feat/connect-integration`, never a bare `git push`, and never merge into `main` for this.

**Old demo and test sessions:** study data lives per browser and per origin.
- **Origins are separate:** `http://127.0.0.1:4173`, `:4174` and the deployed `https://…vercel.app` each have their own storage, so local demo sessions can never appear on the deployed site.
- **Back up first:** open `/?researcher=1` on that origin and download *All sessions on this device* (JSON).
- **To reset a single code:** use *Restart participant NN*. Its history stays, marked `restarted`.
- **To clear a browser:** use *Delete study data on this device* (after a backup). It removes only the study log, not other site data.
- **In analysis:** keep codes 01–20 only, with no `closedReason`, from the production origin.
- Never run `localStorage.clear()`.

`verify.mjs` covers:
- **Financial path:** the existing calculations ($540 / $485 / $5 short / $55 / $280 → $260, $200, $205).
- **Connect flow:** intro, picker, consent A/B (identical essentials and CTA position), study-mode labels.
- **Handoff dialog:** the primary event stored at the CTA; open, Cancel and Escape; Continue → reveal; the reveal event written only once the reveal is in the DOM; event order; repeats.
- **Study journey:** the welcome offers only *Get started*, which leads to “Before we begin…” (once) → #19 → #10 → intro. Each choice checks its copy, identical #19 preview facts, whole-card and keyboard selection, the order, position and change count, double-click safety and skip. No choice repeats after Back, a reload or the end of setup, and no old #19 task appears after demo setup or after declining.
- **Researcher panel:** the summary and all three exports.
- **Participant links:**
  - missing and invalid codes;
  - a full journey for one code;
  - reload and reopen keep the session;
  - a second code in the same tab, and a new tab, stay isolated;
  - the end page downloads only that participant’s file and records nothing;
  - variant change and restart keep the old session, marked;
  - the all-sessions export carries the participant code in the summaries and the CSV.
- **#10 fairness:** the same parts, size, density and violet accents; no badges; static.
- **“Before we begin…”:** copy, one immediate Continue, the decorative loop, and no animation under reduced motion.
- **Desktop checks at 1440 and 1280:** no overflow, 44 px targets and ≥ 4.5:1 contrast on every step including the welcome, #19, #10 and the dialog. Overview, Card decision and Compare stay pixel-identical.

## 12. Do not modify

- The Overview, Card decision, Compare, Review, Completion and `src/model.ts`.
- Consent A/B content and CTA position.
- The order of operations in the consent CTA handler (primary event first).

## 13. Central collection (automatic upload and protected export)

**Data flow:**
1. `record()` (study.ts) writes each event to `localStorage` first, with a per-session sequence number.
2. `sync.ts` then uploads the session’s unacknowledged events to `POST /api/study`. It does this after each step (batched after 400 ms), on load, on reconnect, with backoff retries (1 s → 60 s), and by `sendBeacon` when the tab is hidden or closed.
3. The server stores each event once by sequence number in Upstash Redis. Retries, beacons and late or out-of-order requests can only add missing events; they never duplicate or overwrite anything.

**What uploads:**
- Production builds only; the dev server never uploads.
- Only sessions started or resumed on the site after this release. Old local logs are never backfilled.
- Only participant codes 01–20 and 999. Internal (`?experiment=linking`) and other codes stay local.

**Stored fields (allowlist, `api/_lib/validate.js`):**
- **Session:** `participantId`, `sessionId`, `variant`, `assignment`, `startedAt`, and if replaced `closedAt` and `closedReason`. The server adds `syncedAt`.
- **Event:** `seq`, `event` (allowlisted names in `study-core.js`), `timestamp`, `step`, and `metadata` limited to the keys the study already uses, as short tokens, numbers or booleans.
- **Anything else rejects the whole request (422):** unknown fields, events or metadata keys, free text, wrong codes, more than 100 events or 32 KB per request.
- **Never stored:** names, IP addresses, institutions, search text, balances, credentials or browser state. The client address is used only as a hashed rate-limit counter that expires within 10 minutes.

**Protection:**
- **Rate limits:** 120 uploads per minute per client, and 60 per minute per session.
- **Ownership:** a session ID can never be claimed by a second code (409).
- **Write-once fields:** identity fields and the closure are write-once.
- **Capacity:** at most 5,000 sessions.
- **Separate data per environment:** keys are namespaced by `VERCEL_ENV`, so preview tests never mix with production data.
- **No public reads:** nothing is publicly readable.

**Export (`GET /api/study-export`):**
- **Authorization:** `Authorization: Bearer <EXPORT_TOKEN>` on every request. A token in the URL is refused, and 10 wrong tokens per client lock it out for 10 minutes.
- **Formats:** `?format=json|summary-csv|events-csv`, the same formats as the in-app exports.
- **Scope:** `?scope=study` (codes 01–20 only) or `all` (includes 999, flagged `testSession`).
- **Caching:** responses are never cached.
- **Three ways to use it:**
  1. The researcher panel’s *Central records* section, where the token is typed per use and kept in memory only.
  2. `node scripts/study-export.mjs https://nudge-study.vercel.app [--scope=all]`, with the token from `EXPORT_TOKEN` or `~/.config/nudge-study/export-token`; it is never printed.
  3. Any HTTP client that sends the header.

**Configuration (Vercel project `nudge-study`):**
- **Storage:** Upstash for Redis from Vercel Marketplace (free plan), connected to Production and Preview. It injects `KV_REST_API_URL` and `KV_REST_API_TOKEN` (or `UPSTASH_REDIS_REST_URL` and `_TOKEN`).
- **Export secret:** `EXPORT_TOKEN` (24+ random characters, marked Sensitive) for Production and Preview. Never prefix it with `VITE_`, and never commit it.
- **Without these,** the endpoints answer 503; the app keeps recording locally and retries.

**QA data:**
- P999 sessions are stored but flagged `testSession` and left out by `scope=study`; leave them in place.
- **To delete them anyway:**
  1. Export `scope=all` first, as a backup.
  2. In the Upstash console, for each ID in `SMEMBERS nudge:study:v1:production:participant:999`, run `DEL …:session:<id>`, `DEL …:events:<id>` and `SREM …:sessions <id>`.
  3. Then run `DEL …:participant:999`.

  Never run `FLUSHDB`.

**Tests:**
- **Local:** `output/playwright/connect-flow/central.mjs`.
  - It runs the real function code against an in-memory Upstash emulator, plus the production build in Chrome with `/api/*` routed to it.
  - Setup: `npm run build && npx vite preview --port 4176`, then `node output/playwright/connect-flow/central.mjs`.
- **Live:** `output/playwright/connect-flow/central-live.mjs <url>`. It uses P999 only on production.
