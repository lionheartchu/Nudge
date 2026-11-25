# Study B public release (branch `release/study-b`)

Status: implemented and tested locally, not deployed. Recruitment needs a live submission, persistent storage and researcher retrieval verified on the deployed site, plus team approval of the decisions below. The team-review Preview (`review/study-b-rc`) is unchanged.

## What participants get

- **One public link** (the site root, also `/study-b`), with no code and no Vercel login. The page shows the introduction, three eligibility questions (protocol §2), and consent. **Begin the study** asks the server for a slot.
- **Phones and tablets without a mouse or trackpad** can read the introduction, then are asked to continue on a laptop or desktop. QA links still run on phones.
- **Not eligible** (any “No”): a polite end. Nothing is allocated or stored.
- **Recovery:**
  - Quizzes save each answer, and **Previous** works within a set until it's submitted.
  - A refresh or a return visit resumes the same ID, assignment, step, answers and tool timer.
  - **Start over** (before either tool): a new attempt at the first questions, with the same allocation. The earlier attempt is kept, marked replaced, and the new one records `prior_baseline_seen`.
  - **Having trouble?** (after a tool period starts): **Retry current task** reloads the step without touching saved answers or the timer, and **Resume** closes the dialog. Submitted sets are never reset.
  - **Stop study** keeps its confirmation, and the record is kept as withdrawn.
- **One response per person is only enforced per browser:** a completed or stopped participant sees their end page again. Another device or browser counts as a new visitor.
- QA codes (`/study-b?p=QA1…QA4`, `&fresh=1`, full QA restart) and pilot codes (`P01–P05`) work as before. Main codes `M01–M20` are retired here: their rows are the public link's first 20 slots.

## Allocation

- `POST /api/study-b-allocate` takes the next slot atomically (Redis `INCR`), creates an anonymous ID (`B-` and 8 characters), and returns the slot's assignment, signed with `STUDY_B_SECRET`. Slots are never recycled.
- **The slot list** (`record-core.js` `allocationFor`): slots 1–20 are the M01–M20 rows, block for block, so every block of 4 holds all four sequences.
  - Within each block the order is shuffled (seed 621). In the M01–M20 table, A1 came first in 4 of 5 blocks, which would have given A1 the first arrival of almost every block.
  - Later rounds shuffle the block order too, and odd rounds swap both orders. After 40 slots, each sequence has 10, with 5/5 baseline orders and 5/5 preference orders.
- **The cap** is `STUDY_B_SLOTS` (40 on production, at most 200). At the cap, new visitors see “This study is full”.
- **Repeats never take another slot.** Each browser sends one random request ID. A retry after a lost reply, a second click or a second tab gets the same slot, ID and signature back, even once the study is full. The one exception is two copies of the same request in flight at the same instant: the visitor still gets one allocation, and one extra slot is listed as allocated and unused.
- **Limit:** one network address can take at most 10 new slots an hour.

## Records and collection (schema `nudge-study-b/2`)

- **One record per attempt.** These fields are added to protocol §7: `entry` (code or public), `slot`, `attempt`, `restart_reason` (`before_exposure`, `qa` or `researcher`), `prior_baseline_seen`, `prior_exposure` (e.g. `nudge:A`).
- **Still no timestamps, clickstream or chat.** Durations are kept for pilot and QA only.
- **Status is derived, never stored:**
  - `completed`, `incomplete` or `withdrawn` for current attempts;
  - `superseded` for an attempt replaced by a later one;
  - `qa` for QA codes.
- **Submission:** the browser saves locally first, then `POST /api/study-b` with retries (backoff, on reconnect, as the page closes). The server keeps the furthest-along copy of each session, so stale or duplicate uploads never overwrite it. It also checks public records against their signed allocation (403 otherwise) and refuses main-code records. The download on the end page is only a fallback.
- **Export (researchers only):** `GET /api/study-b-export` with `Authorization: Bearer <EXPORT_TOKEN>`, scope `study` (main and pilot), `qa` or `all`. It includes each record's checksum and status, every allocated slot, and the cap.
  - Download with `node scripts/study-b-export.mjs https://<site> --scope=study`.
  - Score with `node scripts/study-b-score.mjs <export.json>`; the report also counts slots and completed participants per sequence.
- **Never served:** the answer key, the protocol and the scripts. The published build contains only Study B, with no source maps. The release suite checks the bundle, the network responses and the private paths.

## Tests

With `npm run build && npx vite preview --port 4177 --strictPort` running (and `npm run dev` for `verify.mjs`):

```sh
node output/playwright/study-b/release.mjs        # public link, allocation, recovery, collection, exposure (54)
node output/playwright/study-b/central.mjs        # submission and export (46)
node output/playwright/study-b/revision/journey.mjs   # four sequences (132)
node output/playwright/study-b/revision/qa-restart.mjs # QA restart, desktop and phone (51)
STUDY_B_PROTOCOL=<path to the private protocol> node output/playwright/study-b/verify.mjs http://127.0.0.1:4173/  # 1039
```

## Deploying (needs the project owner)

1. **Create the project.**
   - Go to Vercel, **Add New → Project**, and import `lionheartchu/Nudge` with the project name `nudge-study-b`.
   - Under **Environment Variables** (Production and Preview), add:
     - `STUDY_B_SECRET`: paste after `pbcopy < ~/.config/nudge-study/study-b-secret`;
     - `EXPORT_TOKEN`: paste after `pbcopy < ~/.config/nudge-study/export-token`;
     - `STUDY_B_SLOTS = 20`.
   - **Deploy.** The first build uses `main`; the next step replaces it.
2. **Point it at the release branch.**
   - **Settings → Git → Production Branch:** `release/study-b`.
   - **Ignored Build Step → Custom:** `[ "$VERCEL_GIT_COMMIT_REF" != "release/study-b" ]`, so other branches don't build here.
3. **Add storage.** In **Storage → Create Database → Upstash for Redis**, choose the **Free** plan and name it `nudge-study-b-db`, then **Connect Project → nudge-study-b** (Production and Preview).
4. **Redeploy** `release/study-b` so the variables apply. **Deployment Protection** should stay on Standard (previews behind login, the production domain public).
5. **Verify live** before recruiting:
   - On a Preview (its own data namespace; needs a Protection Bypass for Automation secret), run the full public flow: allocation, export, scorer.
   - On Production, run QA codes end to end, then export and retrieve.

## Exposure time (amended 2026-11-25, before main recruitment)

- **Each tool period is now up to 4 minutes** (was 6), the same for Nudge and ChatGPT, every topic and all four sequences. One constant, `TOOL_MINUTES` in `src/study-b/Task.tsx`, drives the timer, the tool introduction, the ChatGPT steps and the welcome outline.
- **Finishing early is always allowed, and there's no minimum.** At 0 the timer reads “Time's up” and the participant chooses and finishes.
- **A refresh, Retry or a return visit keeps the original start time,** so the 4 minutes are never extended.
- **The protocol** (private copy, “Amendment 2026-11-25”) is updated to match. Questions, scenarios, scoring, hypotheses, thresholds and counterbalancing are unchanged.
- **Session estimate:** “About 15–20 minutes” on every participant-facing screen: the team's working estimate (decided 2026-11-25, no further timed pilot). The protocol's stage targets with 4-minute tools add up to about 27 minutes, and the scorer reports actual pilot minutes if any are run.

## Research rules (approved 2026-11-25)

- **Scenarios, questions and scoring are unchanged.**
- **Allocation:** the M01–M20 blocks with the order shuffled within each block (approved). Slots are never recycled.
- **Cap:** `STUDY_B_SLOTS = 40` allocations. The cap counts every slot, including the test slot below, so up to 39 participants can be allocated; set it to 41 for 40.
- **Valid completion** (the scorer's `primary_analyzable`):
  - a main-run record from the public link, eligible, completed and current (not superseded);
  - not a duplicate, with a valid checksum;
  - from an attempt that never saw the baseline questions or a tool before (`clean_attempt`).
- **Stopping rule:** recruit until every sequence has at least 5 valid completions, or until the cap. All valid completions are analysed, not just the first 5.
- **Primary analysis:** first clean attempts only. Attempts with earlier baseline exposure (a start-over) are excluded from the primary analysis and kept for a supplementary analysis, which the scorer reports separately.
- **Excluded from every participant count and analysis:**
  - QA records;
  - the test allocation `B-VZAYN5RJ` (production slot 1, A2, taken by a deployment check on 2026-11-25; no record). It's listed in `record-core.js` `TEST_ALLOCATIONS`, and the stored data is left as it is.
- Pilot records are analysed separately.
- **Reporting** (protocol §8): per sequence, slots allocated, started, completed, withdrawn and valid. The denominator isn't changed after outcomes are seen.

## Consent (final, confirmed 2026-11-25)

On the welcome page, above “I agree to take part.” (the public link, pilot and QA codes):
> **About this study.** A Cornell Tech course project (TECH 5900 Product Studio) by Nudge Team 621. Questions: sw2496@cornell.edu, zz944@cornell.edu or as4639@cornell.edu.
> **What we record.** Your answers, choices and preferred tool, under an anonymous study code: not your name or your ChatGPT conversation, and no time stamps. Answers are stored with cloud services (Vercel and Upstash) and deleted within 90 days after the course ends.
> **ChatGPT.** It opens in a new tab, where you may need to sign in to your own account. Please don't share personal information there.
> **Voluntary and unpaid.** You can stop at any time; answers given until then are kept. To have your answers deleted, email us the study code shown at the end.

The end and stopped pages add: “Questions, or want your answers deleted? Email … with your study code.” The Stop dialog is unchanged (“Your answers so far are kept as an incomplete record.”).

**Deletion requests and retention:** see `docs/study-b-researcher-handoff.md`. `scripts/study-b-delete.mjs` removes a code's records, and the slot stays counted, marked deleted on request.

## Still open before recruitment

1. **Course requirements (to verify with TECH 5900 staff, not assumed here):**
   - whether recruiting the public through online communities is allowed for this project;
   - whether Cornell's IRB, or the course, requires a review, exemption or class-project determination before data is collected outside the class;
   - whether any standard recruitment or consent wording is required.

   The consent text deliberately makes no claim of IRB approval or exemption.
2. **Known limits** (accepted):
   - no protection against the same person on another device;
   - shared networks are capped at 10 new slots an hour;
   - AI or search use during quizzes is self-reported only.
