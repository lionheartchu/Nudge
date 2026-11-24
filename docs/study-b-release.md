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
- **The cap** is `STUDY_B_SLOTS` (default 20, at most 200). At the cap, visitors see “This study is full”.
- **Limit:** one network address can take at most 10 slots an hour.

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

## Decisions for the team before recruitment

1. **Eligibility wording:** the three questions, “No” ending politely without storing anything, and the laptop/desktop requirement as a block (not just a notice).
2. **Consent and data handling:** the consent text should mention storage with a third-party cloud service (Vercel, Upstash), what's collected, retention, and what happens to a withdrawal's partial record (currently kept as withdrawn).
3. **Stopping rule and cap:** for example, stop when each sequence has 5 counted completions, extending in balanced blocks of 4 (`STUDY_B_SLOTS`). Slots aren't recycled, so dropouts are replaced by extending, not reusing.
4. **Allocation order:** approve shuffling within each M01–M20 block, and the mirrored orders for slots 21+.
5. **Later attempts:** whether a start-over attempt (`prior_baseline_seen`) counts in the primary analysis or only in a sensitivity analysis. Also decide how to treat any researcher restart after exposure (`prior_exposure`).
6. **Live check on Production:** use the Preview namespace only, or accept one documented test allocation on Production and exclude its ID.
7. **Known limits:**
   - no protection against the same person on another device;
   - shared networks are capped at 10 starts an hour;
   - AI or search use during quizzes is self-reported only.
