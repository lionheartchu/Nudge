// Study B assignment: each participant code has a fixed sequence, baseline order and preference order, so a
// refresh or a second visit never reassigns anyone. The table lives in record-core.js, which the server also uses
// to refuse a record whose assignment doesn't match its code. Pilot codes are a separate run type and never enter
// the main analysis; QA codes cover the four sequences for testing and are excluded from every analysis.
import { ASSIGNMENTS, RUN_TYPES } from './record-core.js';

export type Sequence = 'A1' | 'A2' | 'B1' | 'B2';
export type RunType = 'pilot' | 'main' | 'qa';
export type BaselineOrder = 'AB' | 'BA';
export type PreferenceOrder = 'nudge_first' | 'chatgpt_first';
export interface Assignment { code: string; runType: RunType; sequence: Sequence; baselineOrder: BaselineOrder; preferenceOrder: PreferenceOrder }

const table = ASSIGNMENTS as [string, Sequence, BaselineOrder, PreferenceOrder][];
const runTypes = RUN_TYPES as Record<string, RunType>;

export const assignments: Assignment[] = table.map(([code, sequence, baselineOrder, preferenceOrder]) =>
  ({ code, runType: runTypes[code[0]], sequence, baselineOrder, preferenceOrder }));

export const assignmentFor = (code: string | null) => assignments.find(a => a.code === code?.trim().toUpperCase()) ?? null;

// The tool and topic of each period. A1 = Nudge A then ChatGPT B; A2 = Nudge B then ChatGPT A;
// B1 = ChatGPT A then Nudge B; B2 = ChatGPT B then Nudge A.
export type Topic = 'A' | 'B';
export type Tool = 'nudge' | 'chatgpt';
export function periods(sequence: Sequence): [{ tool: Tool; topic: Topic }, { tool: Tool; topic: Topic }] {
  const nudgeFirst = sequence[0] === 'A';
  const firstTopic: Topic = sequence[1] === '1' ? 'A' : 'B';
  const secondTopic: Topic = firstTopic === 'A' ? 'B' : 'A';
  return [{ tool: nudgeFirst ? 'nudge' : 'chatgpt', topic: firstTopic }, { tool: nudgeFirst ? 'chatgpt' : 'nudge', topic: secondTopic }];
}
