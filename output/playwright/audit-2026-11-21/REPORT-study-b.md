# Audit A: Study B (`/study-b`), November 21, 2026

**Method:** dual-agent (a separate design-review sub-agent and a browser-evidence sub-agent).
- Built on Impeccable critique and audit, UI UX Pro Max checks (checks only, per AGENTS.md) and the Playwright CLI.
- Impeccable's detector was **unavailable**: its engine binary isn't installed and would have to be downloaded.
- The main claims were spot-checked independently in the parent session.

**Evidence:** `study-b-A/` (design review) and `study-b-B/` (38 screenshots, `measure-*.txt`, `keyboard-evidence.txt`).

## Scores

| | Score |
|---|---|
| Nielsen heuristics (design review) | **30/40**, Good |
| Technical audit: Accessibility 3 · Performance 3 · Theming 3 · Responsive 3 · Integrity 3 | **15/20**, Good |

## Verdict

The study is usable and calm. The two stand-out choices are the quiz with its pinned scenario and the "situation" figures shown identically to both conditions. No answer or hint leaks.

The biggest risks are not visual. **The study shell presents itself as Nudge**, and **the dose of each tool is neither held equal nor recorded for main participants.** Both are threats to the preference result (#12).

## Prioritized findings

| # | Sev | Finding | Evidence | Fix |
|---|---|---|---|---|
| 1 | **P1** · validity | **The study shell carries Nudge's identity.** The browser tab reads "Nudge — Your payment plan" on every stage, including the ChatGPT task and the preference question. The favicon is Nudge's fold. ChatGPT step 4 says "come back to this tab", and that tab is labelled Nudge. The welcome always names Nudge first. | `index.html:9–10`; verified by `document.title` at 1440. `study-b-B/16-chatgpt-task-1440.png`, `20-preference-1440.png` | Set a neutral, per-stage title on `/study-b` (e.g. "Research study · Part 4 of 6"). Name the tools in the participant's own sequence order. Consider neutral styling for the study's own controls, keeping violet inside Nudge. |
| 2 | **P1** · validity | **Time on each tool is not equal or recorded.** Finish works at 0:05. The ChatGPT task can be finished without ever opening ChatGPT. The timer scrolls out of view and can't be seen from the ChatGPT tab. Its countdown is `aria-hidden`. Durations are recorded for pilot and QA only. | `Task.tsx:28` · `study-b-A/1440-09-…`, `1440-34-QA2-timesup-after-refresh.png` | **Research decision.** Either a symmetric soft floor (the Finish dialog states the time left), or record tool seconds for main participants (needs a protocol change). Show the time left in the tab title and the action bar in both conditions. |
| 3 | **P1** · a11y | **Keyboard focus is hidden behind the fixed action bar.** On the ChatGPT task at 1440×900, Tab lands on the Option 1 radio at y 880–900, under the bar at y 819; `elementFromPoint` returns `.actionbar`. "Explain option 1/2" are covered at 1280×800, and the radio is covered at 360. Fails WCAG 2.4.11. | Verified in the parent session. `study-b-B/17-…1440x900.png`, `08-…1280x800.png`, `31-…360x780.png` | Add `scroll-padding-bottom` for the bar's height on the study page, as the product already does at `web.css:107`. |
| 4 | **P2** | **Progress reads backwards.** Finished segments (lavender `#e7e2f5`) are lighter than upcoming ones (`#dcdcd7`); the ratio is 1.09:1. | `study-b.css:29, 83` | Make finished segments muted violet and upcoming ones grey. |
| 5 | **P2** | **The ending is flat.** "Thank you for participating." is followed only by the handoff: no debrief, and not the protocol's thank-you sentence. | `Screens.tsx` Done / Stopped | Use the protocol's thank-you sentence as the lede. |
| 6 | **P2** · copy | **Stop dialog copy is wrong once the collector is live.** It says answers "stay in this browser". | `StudyB.tsx` stop dialog | Rephrase it to be accurate in both cases. |
| 7 | **P2** · validity | **The "Assume…" conditions are unequal.** For Topic B (Sam), ChatGPT participants get "ignore taxes… fully vested" in the pasted prompt. Nudge participants see vesting only inside an Explain dialog. | `scenarios.ts` prompt; `Task.tsx:67` | **Research decision.** Your earlier direction was "no Assumptions section", so decide whether one short shared condition line is warranted or the asymmetry is acceptable. |
| 8 | **P2** | **The first Nudge screen at 1440×900** shows the situation (about 300 px) and cuts off the option cards. The timer and "The difference" are never on screen together. | `study-b-A/1440-08-nudge-task-top.png` | Compress the figures row, or make the timer reachable (see #2). |
| 9 | P3 | **Raw values outside the tokens:** weight 550 ×6, 120 ms transitions (the token is 140 ms), 1.55/1.6 line-heights, fixed 600/340/640 px widths. | `study-b.css` | Promote them to tokens if they persist. |
| 10 | P3 | **Bundle waterfall.** `/study-b` loads the 411 KB product bundle before its own 65 KB chunk, with a blank Suspense fallback. | `main.tsx:3` | Lazy-load `App`, or split the entry. |

**Smaller:**
- At 390 px a lone check floats beside the signature dash.
- "$1 for each $1" is set at amount size.
- The preference heading wraps narrowly.
- Dotted terms are 19 px tall. They pass WCAG 2.5.8 through the spacing exception but miss the project's 44 px rule.

## What works

- **The shared situation** is identical in both tools, contains no trade-off text and no clickable terms. All checks pass.
- **Dialogs** use native `showModal`, trap focus, close on Escape and return focus, including nested definitions. "Finish" and "Stop" default to the safe action.
- **Text contrast passes AA** everywhere: the lowest secondary text is 5.72:1, the warm −$5 is 5.37:1. There is no overflow from 320 to 1440 px, no console errors, and CLS is 0.

## Ruled out

- **Disabled-button contrast:** exempt.
- **20 px radios:** each is wrapped in a 44 px or larger label.
- **Quiz legend taking focus:** this happens only under dev StrictMode.

## Run notes

- **Assessments:** both ran as isolated sub-agents.
- **Browser cross-talk:** the Playwright CLI's `--session name` flag isn't honoured by the installed CLI 0.1.22, which needs `-s=name`. Some commands reached another agent's browser. Evidence was re-collected in correct sessions, and judgments were not shared between agents.
- **Not tested:** the "Submitting…" and "sent" end states locally (these are covered by `study-b/central.mjs`), opening ChatGPT itself, Safari, Firefox and a real screen reader.
- **Snapshot persistence and trend:** skipped, because they need the engine binary.
