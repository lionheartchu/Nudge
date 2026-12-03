# Study B handoff: Experiments 2 (#12) and 3 (#20)

November 21, 2026 (Milestone 5 revision) · local build, not committed or deployed · source: `docs/Nudge_Experiments_2_3_Protocol_for_Claude.md` (protocol v2.1).

## What it is

`/study-b` is a separate, self-guided study route. It shares the Nudge typography, palette and Compare components but none of the product's onboarding. Study A (`/link-test`) and the product (`/`) are unchanged.

The flow:

1. Welcome and consent. Eligibility is screened by the researcher before a code is given; the criteria are listed in the researcher view. Starting the study records `eligible: true`.
2. Baselines A-PRE and B-PRE, in counterbalanced order.
3. Tool 1 (up to 6 minutes), then its post-test.
4. Tool 2 on the other topic, then its post-test.
5. One preference question: Nudge or ChatGPT.
6. Thank-you page. On the deployed site the answers are already submitted; the record download is the fallback.

The participant can't go back to a tool once its post-test starts. No answer, score or hint is ever shown.

Each quiz form shows one question at a time, with the form's scenario fixed beside it. Previous and Next work within the form until it is submitted.

## Run it locally

```bash
npx vite --port 4173                        # then open one of the links below
open "http://127.0.0.1:4173/study-b?p=QA1"   # QA, sequence A1
```

| Link | Who | Notes |
|---|---|---|
| `/study-b?p=M01` … `M20` | Main participants | Permuted blocks of four (seed 621): 5 per sequence, baseline order 10/10, preference order 10/10 |
| `/study-b?p=P01` … `P05` | Pilot | Separate run type, never in the primary analysis. Sequences B2, B1, A1, A2, A1 |
| `/study-b?p=QA1` … `QA4` | QA | A1, A2, B1, B2. Excluded from every analysis |
| `/study-b?p=QA1&fresh=1` | QA, clean slate | Every load (including a refresh) deletes that QA code's session and starts at the welcome. Participant and pilot codes ignore `fresh` |
| `/study-b?researcher=1` | Researcher | This browser's records, all codes' assignments, JSON/CSV export, restart a code, delete |

- **Sessions:** a code's first visit starts its session, and every reload resumes it with the same sequence. A new session for a code starts only from the researcher view (**Restart code**). The old record stays in the export, marked `replaced`.
- **Assignments:** each code's sequence, baseline order and preference order are listed in `src/study-b/allocation.ts` and in the researcher view.

## Where the data goes

Every record is saved in the participant's browser first (`localStorage`, key `nudge-study-b-v1`) after every answer and stage. On the deployed site it is then **submitted automatically** to the study collector; the dev server never submits.

**Submission (`src/study-b/submit.ts` → `POST /api/study-b`):**
- **What is sent:** after every save, the whole record (`{ v: 1, record }`), batched after 300 ms. It retries with backoff (1 s → 60 s), on reconnect, on the next visit to the link, and by `sendBeacon` when the tab is hidden or closed.
- **Furthest-along copy kept:** the server stores one copy per `session_id`, so a late or retried copy never rolls a record back. A session can't be claimed by another code (409).
- **Allowlist (`src/study-b/record-core.js`, shared by browser, server and scorer):**
  - exactly the record fields;
  - known codes only, with the sequence, run type and orders that belong to that code;
  - answers `A`–`D` or `null`;
  - durations only for pilot and QA.

  Anything else is refused (422) and stays local.
- **Never stored:** names, IP addresses (only a hashed rate-limit counter that expires), clock times, clicks, recommendations or chat content.
- **Limits:** 120 uploads per minute per client, 8 KB per request, at most 2,000 records. Keys are namespaced per Vercel environment (`nudge:study:v1:<env>:studyb:records`), apart from Study A.

**What the participant sees at the end:**
- **Submitted:** “Your answers have been submitted. You can close this tab.”, the study code and receipt, and a quiet **Download a copy**.
- **Still submitting after 8 seconds** (an outage): the download-and-send steps appear, with one line saying the page keeps trying. It switches to submitted once a retry succeeds.
- **No collector or a refused record** (the dev server, the current production site): the download-and-send steps, unchanged from before.
- **Stopped study:** the stopped page behaves the same way, and the stopped record is submitted.

**Researcher retrieval:**
- **All submitted records:** `node scripts/study-b-export.mjs https://nudge-study.vercel.app` saves the JSON to `study-exports/` and prints which codes completed. The token comes from `EXPORT_TOKEN` or `~/.config/nudge-study/export-token`.
  - `--scope=all` includes QA codes.
  - The endpoint is `GET /api/study-b-export` with `Authorization: Bearer <EXPORT_TOKEN>`. A token in the URL is refused, and 10 wrong tokens lock the client out for 10 minutes.
- **The researcher view** (`?researcher=1`) marks each local record “submitted”, “not yet submitted” or “not submitted (no collector)”. Download all (JSON/CSV) still works for records that never reached the collector.
- **Scoring:** the central export is a normal scorer input. It can be combined with any participant files; duplicates merge by session, and checksums are verified.

**Configuration (not done; needs your approval):** Study B uses the same storage and secret as Study A's collector (`docs/connect-flow-handoff.md` §13), so one setup serves both. In the Vercel project `nudge-study`:
1. Storage → Connect Database → Upstash for Redis (Marketplace), **free plan**, connected to Production and Preview. This adds `KV_REST_API_URL` and `KV_REST_API_TOKEN`.
2. Settings → Environment Variables → add `EXPORT_TOKEN` (24+ random characters, Sensitive), for Production and Preview. Never prefix it with `VITE_` and never commit it. Save it locally as `~/.config/nudge-study/export-token` (mode 600).
3. Deploy this branch to a Preview, then run one QA session and `scripts/study-b-export.mjs <preview-url> --scope=all` before switching production.

Until then, `/api/study-b` doesn't exist on production (404), and participants see the download handoff exactly as before.

**Record contents:**
- **Fields:** `participant_id`, `session_id`, `run_type`, `sequence`, `baseline_topic_order`, `preference_display_order`, `eligible`, `stage`, `stopped`, `completed`, `replaced`, the four answer arrays (`A`–`D` or `null`, in question order), `tool1_completed`, `tool2_completed`, `final_choice`, `durations` and a SHA-256 `checksum`.
- **`durations`:** pilot and QA only; `null` for main participants. See Pilot timing.
- **Not collected:** clock times, clicks, definitions opened, recommendations, ChatGPT content, names or financial data.

## Pilot timing

To check the planned 30–35 minutes, pilot (P01–P05) and QA records carry `durations`: whole seconds spent in each of the 10 stages. The stages run from `welcome` to `preference`, measured between stage changes; a refresh doesn't reset them. There are no clock times, so the record never says when a session happened.

The scorer's report has a **Pilot timing** section, listing each pilot session's total minutes and minutes with the tools, plus the median and range of completed sessions. The scored CSV adds `minutes_total` and `minutes_tools`; the researcher CSV adds `seconds_<stage>`. Main participants (M01–M20) are not timed.

## Scoring (offline, researcher-only)

The answer key is never in the app, the bundle, `public/` or any response. It lives in a private file outside the repo.

```bash
node scripts/study-b-score.mjs --init-key docs/Nudge_Experiments_2_3_Protocol_for_Claude.md   # once, per researcher machine
node scripts/study-b-score.mjs --self-test                                                    # protocol §9 acceptance examples
node scripts/study-b-score.mjs path/to/*.json                                                 # participant files + researcher exports
```

- **Key file:** `~/.config/nudge-study/study-b-answer-key.json`, readable only by its owner. `--key` overrides the path.
- **Merging:** inputs are merged by session; a session that appears in several files keeps its later state. Checksums are verified.
- **Outputs**, in `study-exports/` (which git ignores):
  - `study-b-scored-<time>.csv`: one row per session, with the four scores, gains, Nudge topic, Nudge-first and data-quality flags;
  - `study-b-report-<time>.md`: #12 and both #20 candidates, pilot and main reported separately.
- **No verdicts:** the report never says "holds" or "breaks".
- **Unscored forms:** a form scores only after it was submitted. An unfinished form is unscored, and its answers are kept.

## Participant copy

Participant wording is written for a moderated, in-person study. The protocol is the research specification, not a script. The 16 questions, the scenario paragraphs, the two ChatGPT prompts and the preference question are unchanged and tested word for word. The protocol's task instructions and §3 assumptions are written into each topic's situation rather than shown as separate blocks. The shared scenario gives the facts and the decision only.

## Research decisions to make before the main run

1. **#20 primary denominator: UNLOCKED.** Card 2.2 uses all 20 Nudge exposures (≥8/20). Protocol v2.1 recommends the 10 Nudge-first participants (≥4/10) to avoid ChatGPT carryover. The report shows both. Decide and update Card 2.2 before viewing main data, then pass `--primary nudge-first|all-nudge`.
2. **#20 construct.** The MCQs measure recognising a correct trade-off, not explaining one. Either reword #20 to "correctly identify the trade-offs" or report it as proxy evidence.
3. **Topic B numbers changed.** Earlier decks used $100/$200 with a 50% match; v2.1 uses $4,000 pay, 100% match up to 3%, $0 vs $120. Update the Maker Day slides and any study guides.
4. **Preference wording.** The protocol's option "ChatGPT or another familiar GenAI tool" is shown as **ChatGPT**, because participants only used ChatGPT. As a result, `final_choice` stores `chatgpt`, not `other_genai`, and `preference_display_order` stores `chatgpt_first`, not `other_first`. Confirm.
5. **Scores aren't in the browser record.** §7 lists `*_score` fields; they're computed offline so the key never ships. Confirm this is acceptable.
6. **Recommendations aren't stored.** Each task requires choosing a recommendation before Finish topic, but §7 doesn't list it, so it isn't saved. Decide whether to keep it UI-only.
7. **Central submission (Milestone 5).** The build brief said “Do NOT invent centralized capture”, and protocol §7 says browser-local results “are not automatically centralized”. Milestone 5 asks for remote submission, so it is built, but nothing is configured or deployed. To use it, approve the collector and update the protocol's persistence line. Until then, the download handoff remains the only path.
8. **Pilot timing vs “no event timestamps”.** Protocol §7 and the brief exclude timestamps and detailed timings. The pilot needs completion times, so pilot and QA records carry per-stage seconds (no clock times). Main participants are not timed. Decide whether to:
   - keep this (and note it in the protocol);
   - reduce it to one total; or
   - also time the main run, which would need a protocol change.
9. **Remote, unmoderated sessions.** Participant copy was written for moderated sessions. Remotely, nobody sees whether ChatGPT stays closed during the post-tests or whether the participant searches during the baselines. The app asks but can't enforce. Decide whether main participants may run remotely, and whether to flag remote sessions in your notes. The record has no field for this, by design.
10. **The protocol file in `docs/` contains the answer key.** It isn't in the build, but keep it out of any public repo or site.

## Deliberate design choices (review)

- **Audit revision (Nov 21, after the UX audit).**
  - **Decisions:** Nudge branding stays (the study isn't blinded); there's no minimum time on a tool; quizzes, assignment, scoring and the preference measure are unchanged.
  - **Keyboard:** the task page now keeps the action bar's clearance as bottom scroll padding. Before, a focused control sat under the fixed bar at 1440 (ChatGPT), 1280 (both tools), 390 (both) and 360 (ChatGPT); now none does.
  - **Wording:** "Up to 6 minutes" replaces "About 6 minutes" on the welcome, the intros, step 3 and the timer.
  - **Progress:** completed segments use `--entry-violet-muted`, distinct from upcoming (grey) and current (violet).
  - **Narrow cards:** a chosen card at 760 px or less shows only its border and signature rule.
  - **Stop dialog:** "Your answers so far are kept as an incomplete record." This is true whether the record is submitted or downloaded.
  - **Sam:** the situation now says the match is fully vested, as the ChatGPT prompt already does.
  - **Evidence:** before/after pairs in `output/playwright/study-b/revision/pairs/`, including six keyboard-focus pairs (`focus-*`).

- **Design pass (Nov 21).** Quizzes, scoring, data, assignment and Study A are unchanged.
  - **Stage pages:** the welcome (with a three-step outline), the tool intros, the final question and the end are a centred column. Each has a stage label.
  - **Tool intros:** "Decision n of 2", the tool's mark, the decision preview, the time, where the tool opens and the four questions that follow.
  - **Header:** the progress reads "Decision 1" / "Decision 2" in place of "Explore".
  - **Task pages:** the decision sits under the title, the facts appear as figures, and the timer is a pill.
  - **Nudge cards:**
    - a click anywhere on a card chooses it, marked "Your choice";
    - rows are linked across the two cards on hover and focus;
    - "Explain option ›" and the difference amounts are emphasised;
    - the action bar names the choice.
  - **ChatGPT steps:** connected step marks.
  - **Post-tests:** labelled "After exploring".
  - **Evidence:** the full flow is in `output/playwright/study-b/journey/after/`, with sheets in `after/sheets/` and before/after pairs in `journey/pairs/`. QA1 and QA2 cover all four tasks; 1440 and 1280 show every screen and state, and 390 shows QA1.
  - **Considered and left out:** proportional bars on the option rows, because on the 401(k) they make $4,000 and $3,880 look nearly equal and could frame the choice. A "recommended" label was also left out; "Your choice" is used instead, so nothing reads as Nudge's advice.

- **Milestone 5 revision (Nov 21).**
  - **One situation per topic** replaces “Your task”, the fact sheet and the assumptions, identical in both conditions.
    - **Contents:** the decision under the title, who the person is, the conditions, and the facts as figures.
    - **Alex:** both bills are due before payday, nothing else comes in or goes out, and $280 is listed as the required minimum.
    - **Sam:** gross pay and the match rule are given, with no invented expenses.
    - **Since the Nov 21 design pass:** the shared scenario no longer explains any trade-off (cash for the phone bill, interest, money locked in the 401(k)), so both conditions start from the same facts. Those explanations come only from Nudge or ChatGPT.
  - **Clickable terms are signposted** with the product's own pattern (Connect's “Dotted terms open explanations”). The comparison's note shows a dotted sample: “Dotted terms and “Explain option” open short explanations.”
  - **Baseline sets** are labelled “Set 1 of 2” and “Set 2 of 2”, so the second set's “Question 1 of 4” doesn't look like a repeat.
  - **Open ChatGPT** also copies the prompt, so opening ChatGPT first still leaves the prompt ready to paste.
  - **Tabs stay in sync.** If the link is opened in a second tab (easy while switching to ChatGPT), both tabs follow the newest progress. A stale tab can't overwrite it.
  - **The end page** submits automatically, with the download as the fallback (see Where the data goes).

- **Fixed amounts.** Topic A uses $540, $485, a confirmed $60 bill, and $485 vs $280. The task has no amount editor and no bill toggle, so every participant sees the same numbers. The product's Compare keeps them.
- **Neutral Topic A.**
  - No "your $200 goal" wording and no goal-green, since that would add a fact the ChatGPT condition lacks.
  - −$5 keeps the shortfall colour.
  - Definitions reuse the product's (statement, unpaid balance, interest, APR, grace period, overdraft). Cash before payday and cash buffer get neutral study versions without product dates or the $35 minimum.
- **Topic B** (Sam's 401(k)) exists only on this route. The product stays credit-card only (AGENTS.md scope).
- **Same framing for both tools.** Each task has the same instruction, plain fact sheet, timer and Finish bar. Definitions appear only on the Nudge side.
- **ChatGPT condition.**
  - The exact prompt, with **Copy prompt** and **Open ChatGPT** (chatgpt.com, new tab).
  - Nothing is observed or captured, and Finish topic counts as self-reported completion.
  - The post-test asks the participant to close the ChatGPT tab; this can't be enforced.
- **Neutral shell.** The header reads "Research study", not the Nudge wordmark. Nudge's mark appears only on the Nudge task.
- **The timer is a prompt, not a lock.** "Up to 6 minutes" counts down from Start and survives a refresh, but nothing locks at zero. ChatGPT can't be locked, so neither is Nudge.
- **Finish topic asks for confirmation**, because the tool can't be reopened afterwards.
- **Hierarchy (Nov 20 refinement).**
  - Every task page reads in the same order: title with tool and timer, then "<Name>’s situation", then the comparison or the ChatGPT steps.
  - The tool intro shows tool, decision and time at a glance.
  - The welcome splits the protocol notice into short sections; every protocol sentence is kept word for word.
- **Clarified labels.**
  - "Cash before payday" is now "Left in checking after the phone bill".
  - "Gross pay available this month" is now "Gross pay left after contributing".
  - "New retirement savings" is now "Total added to the 401(k)".
- **The difference line** is Nudge only. It states the gap between the options in numbers: "Option 1 pays $205 more now, so it leaves $205 less in checking and $205 less of the statement unpaid"; for Sam, "$120 less gross pay this month and $240 more into the 401(k)". Proportional bars were considered and left out: on the 401(k) the $4,000 vs $3,880 bars would look nearly equal and could frame the choice.
- **ChatGPT condition** as four numbered steps: copy the prompt, open ChatGPT and paste, explore, come back and choose. Steps 1 and 4 show a check when done; that is UI only and not stored.
- **Completion** is a two-step handoff: download the record (the page confirms the file name), then send it to the researcher. The study code and receipt are shown for matching.
- **Density (Nov 20, second pass).**
  - The welcome states the flow once and announces the record handoff.
  - Each tool intro has one instruction, identical for both tools.
  - The answer-on-your-own instruction appears once per assessment stage, on its first question.
  - The ChatGPT prompt opens as a two-line preview with “View full prompt”; Copy always takes the full text.

## Verification (Nov 21, Milestone 5)

- **`output/playwright/study-b/central.mjs`** (new): 46 checks, all passing. No cloud service is involved.
  - **API:** runs the real `api/study-b.js` and `api/study-b-export.js` against an in-memory Upstash emulator. Covered:
    - store, repeat and stale copies (never rolled back);
    - another code claiming a session (409);
    - 23 invalid records (422), including forged assignments, durations on a main record, clock times as durations and free-text answers;
    - malformed (400), oversize (413), method (405), rate limit (429), outage (503) and not configured (503);
    - export auth (401, token in URL 400, lockout 429), scope, no-store, and per-record checksums.
  - **Browser:** the production build (`vite preview --port 4177`) in Chrome, with `/api/*` routed to those handlers.
    - **Pilot P01:** a full walk is submitted automatically. The export holds exactly the browser record, and the checksum matches the on-screen receipt. Durations follow a fake clock (5 minutes in tool 1 records 300 s). Uploads carry only the 20 record fields.
    - **M02:** a stopped session is submitted, with no durations.
    - **M03:** progress made offline arrives when the link is reopened.
    - **QA3:** a collector outage shows “Submitting…”, then the download fallback after 8 s, then “submitted” after recovery.
    - **QA4:** with no collector (404), the download handoff shows as before.
    - **390 px:** no overflow.
    - **Network:** only this site is contacted.
  - **Scorer:** reads the central export with no checksum mismatches, merges it with the participant's copy, and reports pilot minutes.
- **Before/after pairs:** `output/playwright/study-b/milestone5/pairs/` at 1440, 390 and 360. They show the baseline set label and the Nudge comparison's term hint. The situation section is paired in `output/playwright/study-b/situation/pairs/`, for both topics and tools. The "before" was rebuilt from the previous pass, and its visible content matches the approved cleanup captures. The new end-page states are in `output/playwright/study-b/central/`.
- **Unchanged screens:** welcome, tool intro, post-tests, preference and the dev end page are 0 px against the previous pass, apart from the per-session receipt and file name.
- **Not verified:** a real deployment, Upstash itself, `sendBeacon` on an actual tab close (the code path exists; the tests cover the next-visit retry instead), Safari and Firefox.

## Verification (Nov 19–20)

- **`output/playwright/study-b/revision/journey.mjs`** (audit revision): 132 checks on the production build, all four sequences. Each checks every stage in order with its heading focused at the top, ChatGPT opened in a new tab and returned from, option choice and Finish, the preference, and a complete submitted record.
- **`output/playwright/study-b/verify.mjs`** (updated Nov 21, audit revision): 1033 assertions, all passing. The revision adds:
  - a keyboard walk of both tools at 1440, 1280, 390 and 360, with no focused control under the action bar;
  - three distinct progress colours;
  - the narrow selected card;
  - the Stop copy;
  - Sam's vesting fact.

  Design-pass checks: The design pass adds checks for:
  - the intro contents;
  - the decision line and figures;
  - the absence of trade-off wording in the shared scenario;
  - the timer pill;
  - linked rows on hover and focus;
  - whole-card selection, and terms that don't select;
  - "Your choice" and the action bar;
  - the "After exploring" label.

  Earlier Nov 21 checks: Nov 21 additions:
  - one situation section per topic, its key numbers and conditions, identical in both conditions;
  - the dotted-term sample;
  - the "Set n of 2" labels;
  - `durations` for QA records (10 stages, whole seconds) and `null` for main;
  - the per-stage CSV columns;
  - the dev server never submitting;
  - Open ChatGPT copying the prompt;
  - a second tab on the same link following the first without overwriting it.
- **Earlier coverage** (Nov 20, second pass: 877 assertions): Many are the same check repeated per question, form, sequence or width. It covers:
  - all 16 questions and the instructions, prompts and copy, matched word for word against the protocol;
  - each question shown alone with its progress, Next and Submit waiting for an answer, Previous keeping answers, and the sticky scenario;
  - the clarified labels, the Nudge-only difference line, the ChatGPT steps, and the handoff;
  - the condensed instructions and the prompt preview, with the full prompt on request and on the clipboard;
  - numeric answers recalculated independently;
  - the key file matching protocol §6;
  - the production bundle scanned for the key;
  - all four sequences end to end at 1440 (A1 and A2 also at 1280), including refresh mid-form and mid-task;
  - stop, ineligible and bad links, the researcher view and restart;
  - 44 px targets, 390 px overflow, and network (same-origin GETs only);
  - the participant files scored by the offline scorer, plus a tampered file failing its checksum.
- **Other suites (Nov 21):**
  - `scripts/study-b-score.mjs --self-test`: 7/7;
  - Study A `connect-flow/verify.mjs`: 402/402 (its own Connect pixel line is unchanged from earlier runs);
  - product Compare `compare/verify.mjs`: 88/88;
  - Study A central collection `connect-flow/central.mjs`: 52/52.
- **Product screens (Nov 21):** all 16 Card decision, Compare, explanation, custom-amount and Review captures are 0 px against `compare-simplify/refine/after`.
- **Screenshots:** `output/playwright/study-b/screens/` at 1440 and 1280. They cover welcome, baseline (question 1 and question 3), tool intro, Nudge A and B with explanations, the ChatGPT steps and recommendation for A and B, the post-tests, preference, thank-you (before and after download) and the researcher view.
- **Before/after pairs:** `output/playwright/study-b/refine/pairs/` (hierarchy pass) and `output/playwright/study-b/density/pairs/` (density pass).
- **Not tested:** Safari, Firefox, screen readers, real ChatGPT use, and a real pilot.
