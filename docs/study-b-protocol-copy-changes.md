> **Superseded (Nov 20):** participant copy is now written for the moderated study rather than aligned to the protocol's wording. See `docs/study-b-handoff.md`, “Participant copy”.

# Study B: participant copy that differs from protocol v2.1

November 20, 2026 · for the research owner to approve or revise **before the pilot**. If approved, update protocol §4 (and §3 where noted) to match. If not, tell us which original wording to restore.

**Unchanged and verified word for word** (by `output/playwright/study-b/verify.mjs`):
- all 16 questions, every scenario paragraph and answer option (§5);
- both exact task instructions and both ChatGPT starter prompts (§3);
- the preference question (§4);
- the thank-you sentence (§4).

## Changed wording

| # | Where | Protocol v2.1 (exact copy) | Shown in the app | Why |
|---|---|---|---|---|
| 1 | Welcome | “… Anonymous answers **and interaction events** will be recorded for product research.” | “… Anonymous answers will be recorded for product research.” | §7 forbids collecting interaction events, so the notice shouldn’t promise them. |
| 2 | Welcome | One paragraph of five sentences. | The first sentence as the lede. The other sentences, verbatim, as a “Good to know” list, plus three short facts: Time (about 30–35 minutes), Tools (Nudge and ChatGPT), Data (fictional people and numbers). | Easier to scan. The meaning is the same. |
| 3 | Welcome (added) | — | “No bank account is ever connected.” · “At the end, you’ll download your study record and send it to the researcher.” | Records are browser-local, so participants must know about the handoff up front. |
| 4 | Welcome: eligibility and consent | §4 S0: “optional eligibility checks”, with no exact wording. | Checkboxes: “I am 21–30 years old.” · “I manage at least one bank account, credit card, regular bill or retirement decision myself.” · “I have used ChatGPT or another general-purpose AI tool.” · “I am using a desktop or laptop computer.” · “I have read the information above and agree to take part.” A secondary button, “I don’t meet these criteria”, records the participant as not eligible. | Taken from §2 eligibility. Please confirm the consent sentence. |
| 5 | Pre-test (shown above every baseline question) | “Answer the following questions using only the information provided. Select one answer per question. Please do not use AI, search, notes, or outside help. We will not reveal correct answers or scores until the study is over.” | “Use only the information shown. No AI, search, notes or outside help. Correct answers and scores aren’t shown during the study.” | Shorter, and repeated on each question. “Select one answer” is enforced by the radio buttons. The app never reveals answers, so it doesn’t promise a reveal. |
| 6 | After a tool (above every post-test question) | “Now answer four new questions on the topic you just explored, using a different fictional person’s numbers. Do not return to the tool or use any other help. Select one answer per question. No answers or scores will be shown yet.” | “Four new questions on the topic you just explored, about a different fictional person. Don’t return to the tool or use other help. Correct answers and scores aren’t shown during the study.” After ChatGPT, a second line: “Please close the ChatGPT tab now and don’t use it while you answer.” | Same restrictions, shorter. The close-ChatGPT line implements the brief’s instruction. Tabs can’t be blocked technically. |
| 7 | Before a tool | “You have about six minutes to explore this fictional scenario using the assigned tool. Consider the advantages and disadvantages of both options. Select the option you would recommend; it is not graded.” | Tool, decision and time (“About 6 minutes”) at a glance, then: “Weigh the pros and cons of both options, then choose the one you’d recommend to [Alex/Sam]. Your choice isn’t graded.” | The glance already shows the six minutes, the tool and the fictional scenario. The instruction is identical for both tools. |
| 8 | Between tools | “Now repeat the process with the other tool and a different financial topic. The same rules apply.” | Heading “Now explore with [tool]”; the instruction starts “Same rules as before, with the other tool and topic: weigh the pros and cons …” | Merged into the second tool’s intro. |
| 9 | Preference options | “Nudge” / “ChatGPT or another familiar GenAI tool” | “Nudge” / “ChatGPT” (stored as `nudge` / `chatgpt`) | Participants only used ChatGPT (build brief, decision 3). |

## Presentation changes (wording unchanged)

| # | Where | Change |
|---|---|---|
| 10 | §3 assumptions (both topics) | Shown verbatim, behind an “Assumptions” disclosure that starts closed. The same applies in both conditions, so the fact sheets stay identical. |
| 11 | §3 ChatGPT prompts | Shown as a two-line preview with “View full prompt”. **Copy prompt always copies the complete exact text.** |
| 12 | Quizzes | One question at a time. The form’s scenario paragraph stays visible beside the question. |

## Interface text the protocol doesn’t specify (for review)

- **ChatGPT steps:**
  1. “Copy the prompt”
  2. “Open ChatGPT in a new tab and paste the prompt into a new chat”
  3. “Explore both options in ChatGPT”, then “Ask any follow-up questions you like, within about 6 minutes.”
  4. “Come back to this tab and choose the option you’d recommend to [name]”
- **Finish confirmation:** “Finish this topic? Next come four questions without [tool]. You can’t return to this task afterwards.”
- **Stop:** “Stop the study? Your answers so far stay in this browser as an incomplete record. You can’t continue afterwards.” The stopped page reads “You’ve stopped the study”, with the same record handoff.
- **End-page handoff:**
  - Heading: “Last step: send your study record”.
  - “Your answers are saved only in this browser. The research team receives them only when this file reaches them.”
  - Steps: “Download your study record”, then “Send the file to the researcher who invited you”, followed by “For example, attach it to an email reply. If the researcher is running this session on their computer, they will collect it for you.”
  - The study code and a 12-character receipt.
- **Nudge treatment only** (product interface, not protocol copy):
  - Option-card labels: “Left in checking after the phone bill”, “Card statement left unpaid”, “Employer match”, “Total added to the 401(k)”, “Gross pay left after contributing”.
  - “Explain option” dialogs.
  - Term definitions.
  - The difference line, e.g. “Option 1 pays $205 more now, so it leaves $205 less in checking and $205 less of the statement unpaid.”
