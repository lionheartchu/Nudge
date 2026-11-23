// One reducer drives Connect → Overview → existing Discovery → Compare → simulated result.
// The historical "dashboard" stage is the existing Discovery / result detail screen.
import { bufferPayment, checkAmount, demo, outcome, type Bill, type Topic } from './model';
import { initialLink, linkReducer, type LinkAction, type LinkState } from './connect/state';

export type Stage = 'welcome' | 'connecting' | 'connected' | 'analyzing' | 'overview' | 'dashboard';
export type Choice = 'A' | 'B';

export interface State {
  stage: Stage;
  linked: number; // how many of the four demo sources have finished "connecting"
  bill: Bill; // predicted phone bill: predicted → confirmed or rejected by the user
  workspace: boolean; // decision workspace open
  choice: Choice | null;
  inspected: Choice; // reading an explanation never selects a payment
  customDraft: string | null; // null keeps B's suggestion; invalid drafts cannot be paid
  topic: Topic | null; // which contextual explanation is open
  review: boolean; // review and resolve dialog open
  paid: number | null; // simulated payment amount once completed
  reminder: boolean; // "Review after payday" reminder (local demo state only)
  link: LinkState; // Connect flow skeleton before the demo (src/connect/state.ts)
}

export const initial: State = {
  stage: 'welcome', linked: 0, bill: 'predicted', workspace: false, choice: null, inspected: 'B', customDraft: null, topic: null, review: false, paid: null, reminder: false, link: initialLink,
};

export type Action =
  | { type: 'connect' } | { type: 'link-next' } | { type: 'continue' } | { type: 'analysis-done' }
  | { type: 'show-overview' } | { type: 'show-discovery' }
  | { type: 'bill'; bill: Bill }
  | { type: 'open-workspace' } | { type: 'close-workspace' }
  | { type: 'choose'; choice: Choice } | { type: 'inspect'; choice: Choice } | { type: 'topic'; topic: Topic | null }
  | { type: 'customize' } | { type: 'amount'; draft: string } | { type: 'restore-suggestion' }
  | { type: 'open-review' } | { type: 'close-review' } | { type: 'simulate' }
  | { type: 'reminder' } | { type: 'finish' } | { type: 'reset' }
  | { type: 'link'; action: LinkAction } | { type: 'link-finish' };

export const LINKED_TOTAL = 4;

// Option A pays the whole statement. Option B keeps the $200 buffer.
export function paymentFor(choice: Choice, bill: Bill, customDraft: string | null = null): number | null {
  if (choice === 'A') return demo.statement;
  if (customDraft === null) return bufferPayment(bill);
  const parsed = checkAmount(customDraft);
  return parsed.ok ? parsed.amount : null;
}

export function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'connect': return { ...state, stage: 'connecting', linked: 0 };
    case 'link-next': {
      if (state.stage !== 'connecting') return state;
      const linked = state.linked + 1;
      return { ...state, linked, stage: linked >= LINKED_TOTAL ? 'connected' : 'connecting' };
    }
    case 'continue': return { ...state, stage: 'analyzing' };
    case 'analysis-done': return state.stage === 'analyzing' ? { ...state, stage: 'overview' } : state;
    case 'show-overview':
    case 'show-discovery':
      return state.stage === 'overview' || state.stage === 'dashboard'
        ? { ...state, stage: action.type === 'show-overview' ? 'overview' : 'dashboard', workspace: false, review: false, topic: null } : state;
    case 'bill': return state.paid !== null ? state : { ...state, bill: action.bill };
    case 'open-workspace': return { ...state, workspace: true, topic: null };
    case 'close-workspace': return { ...state, workspace: false, review: false, topic: null };
    case 'choose': return { ...state, choice: action.choice, inspected: action.choice };
    case 'inspect': return { ...state, inspected: action.choice, topic: null };
    case 'customize': return state.paid !== null ? state : { ...state, customDraft: String(bufferPayment(state.bill)), inspected: 'B', topic: null };
    case 'amount': return state.paid !== null ? state : { ...state, customDraft: action.draft, inspected: 'B', topic: null };
    case 'restore-suggestion': return state.paid !== null ? state : { ...state, customDraft: null, inspected: 'B', topic: null };
    case 'topic': return { ...state, topic: action.topic };
    case 'open-review': {
      if (!state.choice) return state;
      // An option that overdraws can be explored but never simulated.
      const payment = paymentFor(state.choice, state.bill, state.customDraft);
      return payment !== null && outcome(payment, state.bill).viable ? { ...state, review: true } : state;
    }
    case 'close-review': return state.paid !== null ? state : { ...state, review: false };
    case 'simulate': {
      if (!state.choice || state.paid !== null) return state;
      const payment = paymentFor(state.choice, state.bill, state.customDraft);
      return payment !== null && outcome(payment, state.bill).viable ? { ...state, paid: payment } : state;
    }
    case 'reminder': return { ...state, reminder: !state.reminder };
    case 'finish': return { ...state, review: false, workspace: false, topic: null };
    case 'reset': return initial;
    // The Connect flow runs only from the entry; finishing demo setup opens the existing Overview.
    case 'link': return state.stage === 'welcome' ? { ...state, link: linkReducer(state.link, action.action) } : state;
    case 'link-finish':
      return state.stage === 'welcome' && (state.link.step === 'review' || state.link.step === 'views' || state.link.step === 'connected') ? { ...state, stage: 'overview', link: { ...state.link, step: null } } : state;
  }
}
