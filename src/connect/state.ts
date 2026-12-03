// Connect flow state, composed into the existing reducer in flow.ts as `state.link`.
// Selections survive Back, Not now and the reveal; Reset demo returns everything to `initialLink`.
import { defaultDemoAccounts, demoAccounts } from './fixtures';

// Study sessions start with a short `preface`, then two preference choices, #19 `views` and #10 `support`,
// before the Connect intro.
export type LinkStep = 'preface' | 'views' | 'support' | 'intro' | 'providers' | 'consent' | 'handoff' | 'accounts' | 'review';
const choiceSteps: LinkStep[] = ['preface', 'views', 'support'];

export interface LinkState {
  step: LinkStep | null; // null: the Connect entry (or the existing demo path) is showing
  // Institution IDs. The picker connects one at a time, so this holds at most one today; it stays a
  // list so adding another institution later needs no new contract.
  providers: string[];
  revealed: boolean; // the prototype reveal has been shown; demo setup steps unlock only after it
  demoAccounts: string[] | null; // fictional accounts kept after the reveal; null until first visit
}

export const initialLink: LinkState = { step: null, providers: [], revealed: false, demoAccounts: null };

export type LinkAction =
  | { type: 'start' } | { type: 'exit' }
  | { type: 'go'; step: LinkStep }
  | { type: 'authorize' }
  | { type: 'select-provider'; id: string }
  | { type: 'toggle-demo-account'; id: string };

const toggle = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter(x => x !== item) : [...list, item]);

export function linkReducer(state: LinkState, action: LinkAction): LinkState {
  switch (action.type) {
    case 'start': return { ...state, step: 'intro' };
    case 'exit': return { ...state, step: null };
    case 'go': {
      const { step } = action;
      if (step === 'consent' && state.providers.length === 0) return state;
      // The handoff opens only through the consent CTA; demo setup only after the reveal.
      if (step === 'handoff' && !state.revealed) return state;
      if ((step === 'accounts' || step === 'review') && !state.revealed) return state;
      // The preface and preference choices only move forward: Get started → preface → #19 → #10 → the Connect intro.
      if (choiceSteps.includes(step) && state.step !== null && !(choiceSteps.indexOf(state.step) >= 0 && choiceSteps.indexOf(state.step) < choiceSteps.indexOf(step))) return state;
      if (step === 'accounts' && state.demoAccounts === null) return { ...state, step, demoAccounts: defaultDemoAccounts() };
      return { ...state, step };
    }
    case 'authorize':
      return state.step === 'consent' && state.providers.length > 0 ? { ...state, step: 'handoff', revealed: true } : state;
    case 'select-provider': return { ...state, providers: [action.id] };
    case 'toggle-demo-account': {
      const account = demoAccounts.find(a => a.id === action.id);
      if (!account || account.scenario || state.demoAccounts === null) return state;
      return { ...state, demoAccounts: toggle(state.demoAccounts, action.id) };
    }
  }
}
