// One reducer drives Connect → Overview → Card decision → Compare → Review → simulated result → My decisions →
// November check-in → the November decision. The historical "dashboard" stage is the Card decision / result screen.
import { bufferPayment, checkAmount, outcome, plaidDatesProblem, scenarios, withGoal, type Bill, type Scenario } from './model';
import { DEFAULT_GOAL, nextMonth, type MonthId, type ReasonTag } from './data';
import { initialLink, linkReducer, type LinkAction, type LinkState } from './connect/state';

export type Stage = 'welcome' | 'connecting' | 'connected' | 'analyzing' | 'overview' | 'dashboard' | 'decisions' | 'revisit';
export type Choice = 'A' | 'B';
export type View = 'overview' | 'decision' | 'compare' | 'decisions' | 'revisit';

// A saved decision: only completed simulations are recorded, and only reasons the user picked or wrote (§4 S4, §5).
export interface DecisionRecord {
  id: string;
  month: MonthId;
  snapshot: string;
  payment: number;
  statement: number;
  minimum: number;
  afterPayment: number;
  projected: number;
  remaining: number;
  goal: number;
  goalSet: boolean;
  bill: Bill;
  phoneBill: number;
  paymentDate: string;
  dueDate: string;
  payday: string;
  reasons: ReasonTag[];
  note: string;
  // What the user said in the next month's check-in (never assumed).
  followUp?: 'paid' | 'not-yet';
  feeling?: 'enough' | 'tight' | 'more';
  source?: 'plaid'; // a Plaid Sandbox decision; kept with its connection only (PlaidSession)
}

// Plaid Sandbox test accounts in view (docs/plaid-integration.md). The scenario replaces Alex's for every
// calculation; its decisions live here, apart from Alex's history, and end with the connection (a new
// connection, Use the sample demo, or Reset).
export interface PlaidSession {
  id: string;
  scenario: Scenario;
  decisions: DecisionRecord[];
  mock?: true; // local mock fixtures (PLAID_MOCK=1 npm run dev), never Plaid
}

// The November check-in answers (§6.1). Each is optional; nothing is preselected.
export interface Revisit {
  paidRest: 'paid' | 'not-yet' | null;
  feeling: 'enough' | 'tight' | 'more' | null;
  bill: 'same' | 'not' | null;
  prediction: 'yes' | 'no' | 'unsure' | null;
}
const noRevisit: Revisit = { paidRest: null, feeling: null, bill: null, prediction: null };

export interface State {
  stage: Stage;
  linked: number; // how many of the four demo sources have finished "connecting"
  month: MonthId; // which snapshot is in view: October, then November after "Try next month"
  bill: Bill; // predicted phone bill: predicted → confirmed or rejected by the user
  goal: number; // cash buffer to keep until payday
  goalSet: boolean; // false while the $200 is only an example
  workspace: boolean; // decision workspace open
  choice: Choice | null;
  customDraft: string | null; // Option B's typed amount; null keeps the default. Invalid drafts cannot be paid
  explaining: Choice | null; // which option's explanation is open; reading it never selects a payment
  review: boolean; // review and resolve dialog open
  paid: number | null; // simulated payment amount once completed
  recordId: string | null; // the record saved by the last simulation, so its reason can be added
  reminder: boolean; // "Review after payday" reminder (local demo state only)
  decisions: DecisionRecord[];
  revisit: Revisit;
  link: LinkState; // Connect flow skeleton before the demo (src/connect/state.ts)
  plaid: PlaidSession | null; // null: Alex's sample demo
}

export const initial: State = {
  stage: 'welcome', linked: 0, month: 'oct', bill: 'predicted', goal: DEFAULT_GOAL, goalSet: false, workspace: false, choice: null, customDraft: null,
  explaining: null, review: false, paid: null, recordId: null, reminder: false, decisions: [], revisit: noRevisit, link: initialLink, plaid: null,
};

export type Action =
  | { type: 'sample-start' } | { type: 'connect' } | { type: 'link-next' } | { type: 'continue' } | { type: 'analysis-done' }
  | { type: 'show-overview' } | { type: 'show-discovery' } | { type: 'show-decisions' } | { type: 'go'; view: View }
  | { type: 'bill'; bill: Bill } | { type: 'goal'; goal: number }
  | { type: 'open-workspace' } | { type: 'close-workspace' }
  | { type: 'choose'; choice: Choice } | { type: 'explain'; choice: Choice | null } | { type: 'amount'; draft: string }
  | { type: 'open-review' } | { type: 'close-review' } | { type: 'simulate' }
  | { type: 'reasons'; id: string; reasons: ReasonTag[]; note: string } | { type: 'delete-record'; id: string } | { type: 'clear-records' }
  | { type: 'reminder' } | { type: 'finish' } | { type: 'reset' }
  | { type: 'next-month' } | { type: 'revisit'; answer: Partial<Revisit> } | { type: 'revisit-done' }
  | { type: 'link'; action: LinkAction } | { type: 'link-finish' }
  | { type: 'plaid-connect'; session: PlaidSession } | { type: 'plaid-leave' };

export const LINKED_TOTAL = 4;

// The scenario in view, with the buffer the user has (or hasn't) set.
export const scenarioOf = (state: Pick<State, 'month' | 'goal'> & Partial<Pick<State, 'plaid'>>): Scenario =>
  withGoal(state.plaid ? state.plaid.scenario : scenarios[state.month], state.goal);

// The decisions of the source in view: Alex's demo history, or this Plaid connection's.
export const recordsOf = (state: Pick<State, 'decisions' | 'plaid'>) => (state.plaid ? state.plaid.decisions : state.decisions);
const withRecords = (state: State, list: DecisionRecord[]): State =>
  (state.plaid ? { ...state, plaid: { ...state.plaid, decisions: list } } : { ...state, decisions: list });

// The latest saved decision for a month of Alex's demo, if the user kept it.
export const lastRecord = (state: Pick<State, 'decisions'>, month: MonthId) => [...state.decisions].reverse().find(r => r.month === month) ?? null;

// Option A pays the whole statement. Option B starts from the amount that keeps the buffer; in November it starts
// from last month's saved amount when there is one (a comparison, never the answer), else the buffer amount, else
// the minimum.
export function defaultB(state: State): number {
  const s = scenarioOf(state);
  const previous = state.month === 'nov' ? lastRecord(state, 'oct')?.payment ?? null : null;
  const candidates = [previous, bufferPayment(state.bill, s)];
  return candidates.find((a): a is number => a !== null && a !== s.statement && a >= s.minimum && a <= s.statement) ?? s.minimum;
}

export function paymentFor(state: State, choice: Choice): number | null {
  const s = scenarioOf(state);
  if (choice === 'A') return s.statement;
  if (state.customDraft === null) return defaultB(state);
  const parsed = checkAmount(state.customDraft, s);
  return parsed.ok ? parsed.amount : null;
}

const newId = () => Math.random().toString(36).slice(2, 10);
const monthReset = { choice: null, customDraft: null, explaining: null, review: false, paid: null, recordId: null, reminder: false, workspace: false } as const;
// Switching between Alex's demo and Plaid test accounts starts the decision over, with the example buffer.
const sourceReset = { ...monthReset, month: 'oct', bill: 'predicted', goal: DEFAULT_GOAL, goalSet: false, revisit: noRevisit, stage: 'overview' } as const;

export function reducer(state: State, action: Action): State {
  const afterConnect = !['welcome', 'connecting', 'connected', 'analyzing'].includes(state.stage);
  switch (action.type) {
    case 'sample-start': return state.stage === 'welcome' && !state.link.step ? { ...state, ...sourceReset, plaid: null } : state;
    case 'connect': return { ...state, stage: 'connecting', linked: 0 };
    case 'link-next': {
      if (state.stage !== 'connecting') return state;
      const linked = state.linked + 1;
      return { ...state, linked, stage: linked >= LINKED_TOTAL ? 'connected' : 'connecting' };
    }
    case 'continue': return { ...state, stage: 'analyzing' };
    case 'analysis-done': return state.stage === 'analyzing' ? { ...state, stage: 'overview' } : state;
    case 'show-overview': return afterConnect ? { ...state, stage: 'overview', workspace: false, review: false, explaining: null } : state;
    case 'show-discovery': return afterConnect ? { ...state, stage: 'dashboard', workspace: false, review: false, explaining: null } : state;
    case 'show-decisions': return afterConnect ? { ...state, stage: 'decisions', workspace: false, review: false, explaining: null } : state;
    // Browser Back and Forward: return to a view the history recorded, when it still makes sense.
    case 'go': {
      if (!afterConnect) return state;
      const quiet = { review: false, explaining: null };
      if (action.view === 'compare') return state.paid === null ? { ...state, ...quiet, stage: 'dashboard', workspace: true } : { ...state, ...quiet, stage: 'dashboard', workspace: false };
      if (action.view === 'revisit') return state.month === 'nov' ? { ...state, ...quiet, stage: 'revisit', workspace: false } : state;
      return { ...state, ...quiet, workspace: false, stage: action.view === 'overview' ? 'overview' : action.view === 'decision' ? 'dashboard' : 'decisions' };
    }
    case 'bill': return state.paid !== null ? state : { ...state, bill: action.bill };
    case 'goal': return state.paid !== null ? state : { ...state, goal: action.goal, goalSet: true };
    case 'open-workspace': return state.paid !== null ? state : { ...state, workspace: true, explaining: null };
    case 'close-workspace': return { ...state, workspace: false, review: false, explaining: null };
    case 'choose': return { ...state, choice: action.choice };
    case 'explain': return { ...state, explaining: action.choice };
    case 'amount': return state.paid !== null ? state : { ...state, customDraft: action.draft };
    case 'open-review': {
      if (!state.choice) return state;
      // An option that overdraws can be explored but never simulated.
      const payment = paymentFor(state, state.choice);
      return payment !== null && outcome(payment, state.bill, scenarioOf(state)).viable ? { ...state, review: true } : state;
    }
    case 'close-review': return state.paid !== null ? state : { ...state, review: false };
    case 'simulate': {
      if (!state.choice || state.paid !== null) return state;
      const payment = paymentFor(state, state.choice);
      const s = scenarioOf(state);
      if (payment === null || !outcome(payment, state.bill, s).viable) return state;
      const o = outcome(payment, state.bill, s);
      const record: DecisionRecord = {
        id: newId(), month: state.month, snapshot: s.snapshot, payment, statement: s.statement, minimum: s.minimum,
        afterPayment: o.afterPayment, projected: o.projected, remaining: o.remaining, goal: s.goal, goalSet: state.goalSet,
        bill: state.bill, phoneBill: s.phoneBill, paymentDate: s.paymentDate, dueDate: s.dueDate, payday: s.payday, reasons: [], note: '',
        ...(state.plaid ? { source: 'plaid' as const } : {}),
      };
      return { ...withRecords(state, [...recordsOf(state), record]), paid: payment, recordId: record.id };
    }
    case 'reasons': return withRecords(state, recordsOf(state).map(r => (r.id === action.id ? { ...r, reasons: action.reasons, note: action.note.trim().slice(0, 140) } : r)));
    // Deleting a record never undoes the simulated payment it describes.
    case 'delete-record': return { ...withRecords(state, recordsOf(state).filter(r => r.id !== action.id)), recordId: state.recordId === action.id ? null : state.recordId };
    case 'clear-records': return { ...withRecords(state, []), recordId: null };
    case 'reminder': return { ...state, reminder: !state.reminder };
    case 'finish': return { ...state, review: false, workspace: false, explaining: null };
    // Reset starts Alex's scenario over. His saved decisions are a separate memory, cleared only from My decisions;
    // a Plaid connection and its decisions end here.
    case 'reset': return { ...initial, decisions: state.decisions };
    // "Try next month": an explicit switch to the independent November snapshot. The phone bill and buffer start
    // from what the user answers in the check-in, not from October's choices.
    case 'next-month': {
      const next = nextMonth[state.month];
      if (!next || !afterConnect || state.plaid) return state; // Plaid has one snapshot, no next month
      return { ...state, ...monthReset, stage: 'revisit', month: next, bill: 'predicted', revisit: noRevisit };
    }
    case 'revisit': {
      const revisit = { ...state.revisit, ...action.answer };
      const bill: Bill = revisit.bill === 'same' ? 'confirmed' : revisit.bill === 'not' ? 'rejected' : 'predicted';
      // "Enough" confirms the buffer as the user's own; "Too tight" or "More than I needed" asks for a new amount.
      const goalSet = action.answer.feeling === 'enough' ? true : state.goalSet;
      const previous = lastRecord(state, 'oct');
      const decisions = previous && ('paidRest' in action.answer || 'feeling' in action.answer)
        ? state.decisions.map(r => (r.id === previous.id ? { ...r, followUp: revisit.paidRest ?? undefined, feeling: revisit.feeling ?? undefined } : r)) : state.decisions;
      return { ...state, revisit, bill, goalSet, decisions };
    }
    case 'revisit-done': return state.stage === 'revisit' ? { ...state, stage: 'dashboard' } : state;
    // The Connect flow (and, in study sessions, the #19 and #10 choices before it) runs only from the entry;
    // finishing demo setup opens the existing Overview.
    case 'link': return state.stage === 'welcome' ? { ...state, link: linkReducer(state.link, action.action) } : state;
    case 'link-finish':
      return state.stage === 'welcome' && state.link.step === 'review' ? { ...state, stage: 'overview', link: { ...state.link, step: null } } : state;
    // Plaid Sandbox, from the Overview: the new accounts replace whatever was in view, including an earlier
    // connection and its decisions. Leaving returns to Alex's October Overview with his history.
    // A connected scenario whose dates are out of order is never entered (model.ts, plaidDatesProblem).
    case 'plaid-connect': return (afterConnect || (state.stage === 'welcome' && !state.link.step)) && action.session.scenario.plaid && !plaidDatesProblem(action.session.scenario.plaid.dates) ? { ...state, ...sourceReset, plaid: action.session } : state;
    case 'plaid-leave': return state.plaid ? { ...state, ...sourceReset, plaid: null } : state;
  }
}

// Which view a state shows, for browser history.
export function viewOf(state: State): View | null {
  if (state.stage === 'overview') return 'overview';
  if (state.stage === 'decisions') return 'decisions';
  if (state.stage === 'revisit') return 'revisit';
  if (state.stage === 'dashboard') return state.workspace ? 'compare' : 'decision';
  return null;
}
