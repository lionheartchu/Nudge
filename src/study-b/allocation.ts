// Study B assignment: each participant code has a fixed sequence, baseline order and preference order, so a
// refresh or a second visit never reassigns anyone. The table lives in record-core.js, which the server also uses
// to refuse a record whose assignment doesn't match its code. Pilot codes are a separate run type and never enter
// the main analysis; QA codes cover the four sequences for testing and are excluded from every analysis.
// Main participants come through the public link: the server allocates the next slot of the same balanced table
// (record-core.js allocationFor) and signs it, and this browser keeps that allocation.
import { ASSIGNMENTS, MAIN_BY_CODE, RUN_TYPES } from './record-core.js';

export type Sequence = 'A1' | 'A2' | 'B1' | 'B2';
export type RunType = 'pilot' | 'main' | 'qa';
export type BaselineOrder = 'AB' | 'BA';
export type PreferenceOrder = 'nudge_first' | 'chatgpt_first';
export interface Assignment {
  code: string; // the participant ID: a code (QA1, P01) or the public link's anonymous ID (B-…)
  runType: RunType; sequence: Sequence; baselineOrder: BaselineOrder; preferenceOrder: PreferenceOrder;
  entry: 'code' | 'public'; slot: number | null;
}
/** What the server returns for the public link (and this browser keeps): the slot, its assignment and the signature. */
export interface PublicAllocation {
  participant_id: string; slot: number; sequence: Sequence; baseline_topic_order: BaselineOrder; preference_display_order: PreferenceOrder; token: string;
}

const table = ASSIGNMENTS as [string, Sequence, BaselineOrder, PreferenceOrder][];
const runTypes = RUN_TYPES as Record<string, RunType>;

export const assignments: Assignment[] = table.map(([code, sequence, baselineOrder, preferenceOrder]) =>
  ({ code, runType: runTypes[code[0]], sequence, baselineOrder, preferenceOrder, entry: 'code' as const, slot: null }));

export const assignmentFor = (code: string | null) => assignments.find(a => a.code === code?.trim().toUpperCase()) ?? null;
/** Main codes (M01–M20) are retired on the public release: their rows are the public link's first slots. */
export const codeLinkRetired = (a: Assignment) => a.runType === 'main' && !MAIN_BY_CODE;

export const publicAssignment = (a: PublicAllocation): Assignment => ({
  code: a.participant_id, runType: 'main', sequence: a.sequence, baselineOrder: a.baseline_topic_order, preferenceOrder: a.preference_display_order, entry: 'public', slot: a.slot,
});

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
