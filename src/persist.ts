// The product demo's memory on this device. Saved decisions live in localStorage, so My decisions survives a
// refresh or a new tab; the journey in progress lives in sessionStorage, so a refresh returns to the same view.
// Study A sessions (/link-test, ?experiment=linking) keep neither: nothing carries between participants.
import { study } from './connect/study';
import { initial, type DecisionRecord, type State } from './flow';

const DECISIONS = 'nudge-decisions-v1';
const SESSION = 'nudge-product-session-v1';
const enabled = () => !study().active;

function read<T>(storage: Storage, key: string): T | null {
  try { return JSON.parse(storage.getItem(key) ?? 'null') as T | null; } catch { return null; }
}
function write(storage: Storage, key: string, value: unknown) {
  try { storage.setItem(key, JSON.stringify(value)); } catch { /* storage full or blocked: the demo still works */ }
}

export function restore(): State {
  if (!enabled()) return initial;
  const decisions = read<DecisionRecord[]>(localStorage, DECISIONS) ?? [];
  const saved = read<State>(sessionStorage, SESSION);
  // A refresh mid-connection or mid-analysis starts that step again from the entry.
  if (!saved || ['welcome', 'connecting', 'connected', 'analyzing'].includes(saved.stage)) return { ...initial, decisions };
  return { ...initial, ...saved, review: false, explaining: null, decisions };
}

// Nothing is written until there is something to keep: a view past Connect, or a saved decision (or the deletion
// of the last one).
export function persist(state: State) {
  if (!enabled()) return;
  try {
    if (state.decisions.length || localStorage.getItem(DECISIONS) !== null) write(localStorage, DECISIONS, state.decisions);
    if (['welcome', 'connecting', 'connected', 'analyzing'].includes(state.stage)) sessionStorage.removeItem(SESSION);
    else write(sessionStorage, SESSION, { ...state, decisions: undefined });
  } catch { /* storage blocked: the demo still works, without memory */ }
}
