# Audit B: Nudge product (`/`), November 21, 2026

**Method:** dual-agent (a separate design-review sub-agent and a browser-evidence sub-agent).
- Built on Impeccable critique and audit, UI UX Pro Max checks (checks only) and the Playwright CLI.
- Impeccable's detector was **unavailable**: its engine binary isn't installed and would have to be downloaded.
- The main claims were spot-checked in the parent session.

**Evidence:** `product-A/` (41 screenshots, A-01 to A-35) and `product-B/` (screenshots 01–32).

## Scores

| | Score |
|---|---|
| Nielsen heuristics (design review) | **26/40**, Acceptable |
| Technical audit: Accessibility 3 · Performance 3 · Theming 2 · Responsive **1** · Integrity 2 | **11/20**, Acceptable |

## Verdict

The visual language is calm and trustworthy: oyster ground, ink, restrained violet, the fold mark. Three moments are distinctly Nudge:
- the Card decision headline ("Paying in full could leave you $5 short.");
- the dated timeline;
- the in-place `Pay $[280]` field.

Elsewhere the structure is generic fintech. The product's differentiator, *timing* between a payment and payday, fades after Card decision. The story stops at "Demo payment completed": **Resolve is only half built**, so the "remembers why you chose" promise never pays off.

**Readiness:** ready for a moderated desktop demo (1280–1440) of S0–S3 plus the simulated payment. Not ready for external or mobile showing.

## Prioritized findings

| # | Sev | Finding | Evidence | Fix |
|---|---|---|---|---|
| 1 | **P1** | **Every screen after Connect overflows sideways on phones.** Overview is 554 px wide and Card decision and Compare are 522 px at a 390 px viewport (verified in the parent session); the same at 360 and 320. "Reset demo" is off-screen. On Overview, "Yes, include it" overlaps the Phone bill title. Fails WCAG 1.4.10. | `Header.tsx:8–18` (nav never collapses); `overview.css:46` (fixed 64 / 1fr / 264 / 80 px columns, 48 px padding at all widths; the only breakpoint is 850 px). `product-B/32-…`, `29-390-overview-agenda-overlap.png`, `product-A/A-31`, `A-32` | Give Overview a one-column layout at ≤600 px with the bill controls under the label, and wrap or collapse the header nav. |
| 2 | **P1** | **Resolve stops at the payment.** There is no reason capture, scope, My decisions or "Try next month". Reset is the only next step. This contradicts AGENTS.md MVP scope S4–S6. | `src/flow.ts` has no record or month stage. `reasonTags` (`data.ts:246`) and the November snapshot are unused. `product-A/A-19` | Build the smallest Record step (the three reason chips plus "Just this decision" → Save) and a "Try next month" entry. Otherwise, drop the memory claim from the demo story. |
| 3 | **P1** | **The $200 goal is asserted but never confirmed or editable.** It drives B's $280 and the green $200 ("A cushion Alex chose"), yet the user never set it. This treats an inference as a confirmed preference, against AGENTS.md's inferred-vs-confirmed rule. | `learn.ts:46–47`, `Workspace.tsx:62`; `goalText` (`model.ts:59`) is unused. `product-A/A-08` | Show "Cash to keep until payday: $200 · Change" on Card decision and Compare. |
| 4 | **P2** | **Implementation drifts from the system.** `src/components/ui.tsx` (ActionBar, PrototypeTag, MoneyText, PhoneFrame) is imported by nothing. `output/playwright/verify.js` measures overflow on `[data-testid="device-screen"]`, which the app never renders, so the P1 overflow went uncaught. On phones, Discovery and Compare switch to the older `#4b2bf7` violet and system font mid-flow. | Verified: no imports of `components/ui`; `verify.js:36, 78`; `discovery.css:2`, `web.css:268` vs `overview.css:6` | Re-point `verify.js` at the real document overflow, and use one palette scope at all widths. |
| 5 | **P2** | **The overdraft block names the problem but not the way out.** It reads only "Cannot simulate: −$5 before payday.", in 12 px text on phones. | `Workspace.tsx:77–78`, `web.css:252`. `product-A/A-09`, `product-B/31-…` | Say what to do: "Not enough before payday (−$5). Lower the amount or choose Option B." |
| 6 | **P2** | **Option B amount field: weak boundary, focus and labelling.** The resting border is 1.14–1.35:1 (WCAG 1.4.11 needs 3:1). Focus is a 1 px border plus a faint glow, the only control without the 3 px outline. The visible label "Pay" is replaced by `aria-label`. Errors announce on every keystroke and sit 124–230 px below the field. | `web.css:146, 148`; `Workspace.tsx:53–66`. `product-B/10-…`, `12-…`, `30-…` | Give the field a 3:1 border and the standard focus ring. Use `aria-labelledby` with the visible "Pay". Validate on blur or after a pause, and place the error next to the field. |
| 7 | **P2** | **The finding is split, and the personal "why" is buried.** Overview's "$5 short" line is 16 px against 28 px balances. Reaching Compare takes two hops (Review decision → Explore my options). The inferred "usual full payment" appears only inside a collapsed Sources section. | `Overview.tsx:59`, `Dashboard.tsx:82`. `product-A/A-04`, `A-06` | Lead Overview with the conflict, point straight to Compare ("Compare my options", the AGENTS.md copy), and show the habit with Change. |
| 8 | **P2** | **Focus drops to `<body>`** after "Explore with demo data", the result "Done", and "Reset demo". Browser Back leaves the app and loses all state; a reload does too. | `Connect.tsx:70–76`, `Dialog.tsx:14`, `App.tsx:17–22` | Focus the new heading after each of these, and keep the stage in history or session storage. |
| 9 | **P2** | **Vocabulary drifts.** "Yes, include it / Not this month" vs "Include bill / Exclude bill". "Cash goal" vs "buffer". The unpaid $205 is shown as "Due Oct 23" though it carries over. Toggling the bill chips turns "predicted" into "Confirmed by you". | `PhoneBill.tsx:26`, `Review.tsx:31`, `Learn.tsx:40`. `product-A/A-20` | One terminology sheet, then a polish pass. |
| 10 | **P2** · release | **Real bank logos** (Amex, BofA, Chase, Wells Fargo) appear in a sign-in-shaped flow. A **1 MB hero PNG** downloads on phones where it's hidden. | `Connect.tsx:83`, `connect.css:73`. `product-A/A-22` | Clear the marks or use generic ones before any external showing. Serve a responsive or compressed image. |

**Smaller:**
- "Connecting 1 of 4…" staging is fake progress (`Connect.tsx:31`).
- Overview reads "No payment scheduled · Planned · Not selected".
- The violet "Calculated from the figures above" looks like a link.
- "Reset demo" has no confirmation.
- Clicking a card body doesn't select it; Study B does.
- Body text is in the system font while headings are in Instrument Sans.

## What works

- **Card decision:** names the conflict in the user's numbers with a qualified overdraft warning. The predicted bill can be included or excluded, and everything recalculates, tone included.
- **Compare:** aligned rows. B's amount is edited in place with specific range errors. The overdraft option can be explored but not simulated.
- **Honesty and accessibility:** "Predicted · Needs confirmation", "Simulation only · No money moves", and "No bank account was linked and no credentials were collected". The dialogs (nested Escape, focus return) are excellent. Text contrast passes AA everywhere, with a lowest of 5.02:1. There are no console errors and CLS is 0.013.

## Value proposition

"Understand your money while you decide" could belong to any money app, and the hero art is decorative. The product's sharpest truth, "Your balance says $540; before payday you'd be $5 short", only appears two screens in.

## Run notes

- **Assessments:** both ran as isolated sub-agents.
- **Browser cross-talk:** the Playwright CLI session flag mismatch (`--session name` vs `-s=name`) routed some commands between agents. Product-A finished its walk with a standalone Playwright script; product-B re-collected all evidence in its own session.
- **Not reachable:** "Try next month" and My decisions, which aren't built.
- **Not tested:** dark mode (none exists), text-only zoom, Safari and Firefox.
- **Snapshot persistence:** skipped, because it needs the engine binary.
