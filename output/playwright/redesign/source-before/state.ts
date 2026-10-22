// Demo state: confirmations, the comparison in progress, completed simulated payments and the
// decision memory. Saved to this browser's localStorage so a refresh restores it; nothing leaves the device.
import { DEFAULT_GOAL, dates, defaultPair, expectedCost, months, outcome, type ExpectedStatus, type Inputs, type MonthId, type ReasonTag } from './data';

export type Scope = 'this-decision' | 'preference';
export type Validity = 'active' | 'no-longer-applies';
export type Feeling = 'enough' | 'too-tight' | 'more';

export type DecisionRecord = {
  id: string;
  month: MonthId;
  amount: number;
  paidOn: string;
  // The situation when the choice was made, kept for look-back. Balances are not deducted twice.
  snapshot: { checking: number; statement: number; minimum: number; expected: number; expectedStatus: ExpectedStatus; goal: number; projected: number; billLeft: number; cashAfterPayment: number };
  reasons: ReasonTag[];
  note: string;
  reasonSaved: boolean;
  scope: Scope;
  nextStep: { label: string; due: string; done: boolean } | null;
  validity: Validity;
  followUp: { leftoverPaid: 'yes' | 'not-yet' | null; feeling: Feeling | null };
};

// `touched` is set once the user picks or swaps an option. Until then the default pair follows the
// current inputs (goal, phone bill), so an untouched comparison never shows stale defaults.
export type CompareState = { left: number; right: number; selected: number | null; touched: boolean };
export type RecheckState = {
  leftover: 'yes' | 'not-yet' | null;
  feeling: Feeling | null;
  goalSettled: boolean;
  reuse: 'same' | 'changed' | null;
  prediction: 'yes' | 'no' | 'not-sure' | 'skipped' | null;
};
export type MonthState = {
  expected: ExpectedStatus;
  expectedAmount: number;
  compare: CompareState | null;
  // A completed simulated payment. Only Simulate payment sets it; cancel or back never does.
  payment: { amount: number; day: string } | null;
  recheck: RecheckState;
};
export type DemoState = { version: 2; month: MonthId; goal: number; months: Record<MonthId, MonthState>; decisions: DecisionRecord[] };

const emptyRecheck: RecheckState = { leftover: null, feeling: null, goalSettled: false, reuse: null, prediction: null };
const freshMonth = (id: MonthId): MonthState => ({ expected: 'inferred', expectedAmount: months[id].expectedAmount, compare: null, payment: null, recheck: { ...emptyRecheck } });

export const initialState = (): DemoState => ({
  version: 2, month: 'oct', goal: DEFAULT_GOAL, months: { oct: freshMonth('oct'), nov: freshMonth('nov') }, decisions: [],
});

export const STORAGE_KEY = 'nudge-demo-v0.2';

export function loadState(): DemoState {
  try {
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? 'null');
    if (saved && saved.version === 2 && saved.months?.oct && saved.months?.nov) return saved as DemoState;
  } catch { /* Private mode or blocked storage: start fresh. */ }
  return initialState();
}

export function saveState(state: DemoState) {
  try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* Not persisted; the demo still works for this visit. */ }
}

export function clearSaved() {
  try { window.localStorage.removeItem(STORAGE_KEY); } catch { /* Nothing to clear. */ }
}

export const inputsFor = (state: DemoState, month: MonthId): Inputs => ({
  expected: state.months[month].expected, expectedAmount: state.months[month].expectedAmount, goal: state.goal,
});

// The saved memory from the month before, if the user kept it.
export function lastDecision(state: DemoState, month: MonthId) {
  const previous: MonthId | null = month === 'nov' ? 'oct' : null;
  return previous ? state.decisions.find(d => d.month === previous) ?? null : null;
}

// Last time's amount is offered again only from an active memory, and always recalculated.
export function lastAmountFor(state: DemoState, month: MonthId) {
  const last = lastDecision(state, month);
  return last && last.validity === 'active' ? last.amount : null;
}

export type Action =
  | { type: 'set-expected'; month: MonthId; status: ExpectedStatus; amount?: number }
  | { type: 'set-goal'; goal: number }
  | { type: 'set-compare'; month: MonthId; compare: CompareState }
  | { type: 'simulate'; month: MonthId; amount: number }
  | { type: 'save-record'; id: string; reasons: ReasonTag[]; note: string; scope: Scope; nextStep: DecisionRecord['nextStep'] }
  | { type: 'update-record'; id: string; patch: Partial<Pick<DecisionRecord, 'validity' | 'nextStep' | 'followUp'>> }
  | { type: 'delete-record'; id: string }
  | { type: 'set-month'; month: MonthId }
  | { type: 'set-recheck'; month: MonthId; patch: Partial<RecheckState> }
  | { type: 'reset' };

export function ensureCompare(state: DemoState, month: MonthId): CompareState {
  const saved = state.months[month].compare;
  if (saved?.touched) return saved;
  return { ...defaultPair(months[month], inputsFor(state, month), lastAmountFor(state, month)), selected: null, touched: false };
}

function withMonth(state: DemoState, month: MonthId, patch: Partial<MonthState>): DemoState {
  return { ...state, months: { ...state.months, [month]: { ...state.months[month], ...patch } } };
}

export function reducer(state: DemoState, action: Action): DemoState {
  switch (action.type) {
    case 'set-expected':
      return withMonth(state, action.month, { expected: action.status, expectedAmount: action.amount ?? state.months[action.month].expectedAmount });
    case 'set-goal':
      return { ...state, goal: action.goal };
    case 'set-compare':
      return withMonth(state, action.month, { compare: action.compare });
    case 'simulate': {
      const monthState = state.months[action.month];
      // One result per month: a repeated tap, or a stale screen, cannot pay twice.
      if (monthState.payment) return state;
      const m = months[action.month];
      const inputs = inputsFor(state, action.month);
      const o = outcome(m, inputs, action.amount);
      if (!o.canSimulate) return state;
      const d = dates(m);
      const record: DecisionRecord = {
        id: `${action.month}-decision`, month: action.month, amount: action.amount, paidOn: d.payment,
        snapshot: {
          checking: m.checking, statement: m.statement, minimum: m.minimum, expected: expectedCost(inputs), expectedStatus: inputs.expected,
          goal: inputs.goal, projected: o.projected, billLeft: o.billLeft, cashAfterPayment: o.cashAfterPayment,
        },
        reasons: [], note: '', reasonSaved: false, scope: 'this-decision',
        nextStep: o.billLeft > 0 ? { label: 'Review after payday', due: d.payday, done: false } : null,
        validity: 'active', followUp: { leftoverPaid: null, feeling: null },
      };
      return {
        ...withMonth(state, action.month, { payment: { amount: action.amount, day: d.payment } }),
        decisions: [...state.decisions.filter(item => item.id !== record.id), record],
      };
    }
    case 'save-record':
      return { ...state, decisions: state.decisions.map(d => d.id === action.id
        ? { ...d, reasons: action.reasons, note: action.note.trim(), reasonSaved: true, scope: action.scope, nextStep: action.nextStep }
        : d) };
    case 'update-record':
      return { ...state, decisions: state.decisions.map(d => d.id === action.id ? { ...d, ...action.patch } : d) };
    case 'delete-record':
      // Deleting a memory does not undo the simulated payment (§5).
      return { ...state, decisions: state.decisions.filter(d => d.id !== action.id) };
    case 'set-month':
      return { ...state, month: action.month };
    case 'set-recheck':
      return withMonth(state, action.month, { recheck: { ...state.months[action.month].recheck, ...action.patch } });
    case 'reset':
      return initialState();
  }
}
