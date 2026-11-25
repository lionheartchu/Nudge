# Study B: researcher handoff

**Participant link:** https://nudge-study-b.vercel.app/ (one link for everyone). Share it only once recruitment is approved.

## What participants do
- They answer three eligibility questions, give consent and click **Begin**.
- They get an anonymous code (`B-…`) and the next balanced slot.
- Then: 2 baseline question sets, a decision with Nudge or ChatGPT (up to 4 minutes), 4 questions, the other tool (up to 4 minutes), 4 questions, and one preference question. About 15–20 minutes in all (the team's working estimate).
- A refresh or a return visit resumes where they were. Phones are asked to switch to a laptop or desktop.

**Team testing:** use only `https://nudge-study-b.vercel.app/study-b?p=QA1` … `QA4` (add `&fresh=1` to start clean). QA records go to the QA scope and use no slot. Never test with the public link on production.

## Setup (once, on the researcher's computer)
- Node 22, and a checkout of the `release/study-b` branch.
- The export key in `~/.config/nudge-study/export-token` (one line, `chmod 600`), shared by the project owner over a secure channel.
- For scoring only: the private answer key in `~/.config/nudge-study/study-b-answer-key.json`. Create it from the private protocol with `node scripts/study-b-score.mjs --init-key <path to the protocol>`.

## Monitor recruitment
```sh
node scripts/study-b-export.mjs https://nudge-study-b.vercel.app --scope=study
```
This saves the export under `study-exports/` and prints, per sequence: slots allocated, in progress, withdrawn, completed and **primary** (valid completions: completed, first clean attempt). Recruit until every sequence has at least 5 primary. All valid completions are analysed (`docs/study-b-release.md`, Research rules). Use `--scope=qa` for QA records.

The test allocation `B-VZAYN5RJ` (slot 1) is left out of every count, by both scripts. It still counts toward the cap, so `STUDY_B_SLOTS = 40` allows 39 participants.

## Score
```sh
node scripts/study-b-score.mjs study-exports/<export file>.json
```
This writes a scored CSV and a report: checksums, superseded attempts, flagged later attempts, slots per sequence, stopping-rule progress, and the candidate analyses.

## Close recruitment (existing participants can finish)
1. Run the export and note **N**, the number of slots allocated.
2. In Vercel, set `nudge-study-b` **Settings → Environment Variables → `STUDY_B_SLOTS`** (Production) to **N**.
3. Under **Deployments**, open the latest Production deployment, choose **⋯ → Redeploy**, and wait until it's Ready.
4. New visitors now see “This study is full”. Anyone already allocated keeps their slot and can finish and submit: uploads don't check the cap, and a repeat of their request returns their own slot.
5. Keep the site online until in-progress participants are done (the export shows “in progress”), then run the final export.

To reopen, raise `STUDY_B_SLOTS` (in blocks of 4) and redeploy.

## Deletion requests (withdrawal)
A participant emails their study code (`B-…`, shown on their end page) to one of the three team addresses.
1. Delete it from the study store:
   ```sh
   node scripts/study-b-delete.mjs https://nudge-study-b.vercel.app B-XXXXXXXX --confirm
   ```
   This removes every attempt of that code. The slot stays counted as allocated, marked deleted on request, so the balance and denominators stay correct, and any later upload from their browser is dropped.
2. Delete the code from every exported copy. The script lists local files under `study-exports/` that hold it: export again and delete the older files. Do the same for any copy saved or shared elsewhere.
3. Reply to confirm, and keep a note of the code and the date. Keep it outside the study data.

## Retention: within 90 days after the course ends
- **Delete the database:** Vercel **Storage → `nudge-study-b-db` → Settings → Delete**, or delete every key beginning `nudge:study:v1:` in Upstash.
- **Delete every exported file** (`study-exports/` and any shared copy).
- Afterwards, the Vercel project can be removed or set to “full” (`STUDY_B_SLOTS` = the number allocated).

## Where things are
- **Vercel project** `nudge-study-b` (production branch `release/study-b`).
- **Upstash Redis** `nudge-study-b-db` (Free plan).
- **Secrets:** `STUDY_B_SECRET` and `EXPORT_TOKEN` are Vercel environment variables, with local copies in `~/.config/nudge-study/`. Keep them in a password manager. Don't change `STUDY_B_SECRET` during recruitment, or participants who have started can no longer submit.
- **Errors:** 401 means a wrong or missing export key; 503 means storage or configuration (check the Vercel environment variables and the database).
