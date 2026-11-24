// Study B records: one anonymous record per participant session, saved in this browser after every answer and
// stage, and uploaded to the study's collector on the deployed site (submit.ts). Fields follow protocol §7; this
// file adds only what keeps records intact: schema, session_id (duplicates), stage and stopped (where an
// incomplete session ended) and replaced (a researcher restart), plus `durations` for pilot and QA sessions (whole
// seconds per stage, to check the planned 30–35 minutes; never collected for main participants). No timestamps,
// clickstream, recommendations or chat content are kept. Scores are not stored: the answer key stays offline.
import type { Assignment, BaselineOrder, PreferenceOrder, RunType, Sequence } from './allocation';
import type { FormId, Letter } from './questions';
import { SCHEMA as CORE_SCHEMA, TIMED_STAGES, canonical } from './record-core.js';

export const SCHEMA = CORE_SCHEMA as 'nudge-study-b/1';
const STORE_KEY = 'nudge-study-b-v1';

export type Stage = 'welcome' | 'baseline_1' | 'baseline_2' | 'tool1_intro' | 'tool1' | 'post1' | 'tool2_intro' | 'tool2' | 'post2' | 'preference' | 'done';
export type Durations = Partial<Record<Exclude<Stage, 'done'>, number>>;
export type Answers = (Letter | null)[];
export type Choice = 'nudge' | 'chatgpt';

export interface StudyBRecord {
  schema: typeof SCHEMA;
  participant_id: string;
  session_id: string;
  run_type: RunType;
  sequence: Sequence;
  baseline_topic_order: BaselineOrder;
  preference_display_order: PreferenceOrder;
  eligible: boolean | null;
  stage: Stage;
  stopped: boolean;
  completed: boolean;
  replaced: boolean;
  a_pre_answers: Answers;
  b_pre_answers: Answers;
  a_post_answers: Answers;
  b_post_answers: Answers;
  tool1_completed: boolean;
  tool2_completed: boolean;
  final_choice: Choice | null;
  durations: Durations | null;
}
export const answersKey = (form: FormId) => `${form}_answers` as const;

// Local only and never exported: the tool timer's start (a refresh doesn't restart the six minutes) and when the
// current stage began (for the pilot's stage durations).
type Timers = Record<string, { tool1?: number; tool2?: number; stage?: { name: Stage; at: number } }>;
interface Store { records: Record<string, StudyBRecord>; active: Record<string, string>; timers: Timers }

function readStore(): Store {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORE_KEY) ?? 'null') as Store | null;
    if (parsed?.records && parsed.active) return { ...parsed, timers: parsed.timers ?? {} };
  } catch { /* unreadable or blocked: start empty */ }
  return { records: {}, active: {}, timers: {} };
}
function writeStore(store: Store) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); return true; } catch { return false; }
}

// Without storage, answers would vanish on refresh, so the study doesn't start.
export function storageWorks() {
  try { localStorage.setItem(`${STORE_KEY}-probe`, '1'); localStorage.removeItem(`${STORE_KEY}-probe`); return true; } catch { return false; }
}

const blank = (): Answers => [null, null, null, null];
const newId = () => (typeof crypto.randomUUID === 'function'
  ? crypto.randomUUID()
  : [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join(''));

// A participant link resumes this code's open session on this device; a first visit starts one. Only a
// researcher restart (below) starts a new session for a code, so an ordinary reload never reassigns anyone.
export function openSession(assignment: Assignment): StudyBRecord {
  const store = readStore();
  const existing = store.records[store.active[assignment.code]];
  if (existing && !existing.replaced) return existing;
  const record = startSession(store, assignment);
  writeStore(store);
  return record;
}

// QA only (QA1–QA4): set this code's session aside (kept, marked replaced, like a researcher restart) and start a
// new one with a new session ID and the code's same assignment, in one write, so another open tab follows to the
// new session instead of starting its own. Pilot and main codes never restart from the participant pages.
export function restartQa(assignment: Assignment): StudyBRecord | null {
  if (assignment.runType !== 'qa') return null;
  const store = readStore();
  const current = store.records[store.active[assignment.code]];
  if (current) current.replaced = true;
  const record = startSession(store, assignment);
  writeStore(store);
  return record;
}

function startSession(store: Store, assignment: Assignment): StudyBRecord {
  const record: StudyBRecord = {
    schema: SCHEMA, participant_id: assignment.code, session_id: newId(), run_type: assignment.runType,
    sequence: assignment.sequence, baseline_topic_order: assignment.baselineOrder, preference_display_order: assignment.preferenceOrder,
    eligible: null, stage: 'welcome', stopped: false, completed: false, replaced: false,
    a_pre_answers: blank(), b_pre_answers: blank(), a_post_answers: blank(), b_post_answers: blank(),
    tool1_completed: false, tool2_completed: false, final_choice: null,
    durations: assignment.runType === 'main' ? null : {},
  };
  store.records[record.session_id] = record;
  store.active[assignment.code] = record.session_id;
  store.timers[record.session_id] = { stage: { name: 'welcome', at: Date.now() } };
  return record;
}

/** Another tab of this study changed the stored records (e.g. the link reopened while ChatGPT was open). */
export const onOtherTab = (listener: () => void) => {
  const handle = (event: StorageEvent) => { if (event.key === STORE_KEY || event.key === null) listener(); };
  window.addEventListener('storage', handle);
  return () => window.removeEventListener('storage', handle);
};

export function saveRecord(record: StudyBRecord) {
  const store = readStore();
  store.records[record.session_id] = record;
  return writeStore(store);
}

export const listRecords = () => Object.values(readStore().records)
  .sort((a, b) => a.participant_id.localeCompare(b.participant_id) || Number(a.replaced) - Number(b.replaced));

// Researcher restart: the current session stays in the export, marked replaced; the code's next visit starts fresh.
export function restartCode(code: string) {
  const store = readStore();
  const current = store.records[store.active[code]];
  if (current) current.replaced = true;
  delete store.active[code];
  writeStore(store);
}

// QA only (/study-b?p=QA1&fresh=1): forget this QA code's sessions entirely, so every load starts clean.
// Records from pilot and main codes are never touched.
export function discardQaCode(code: string) {
  const store = readStore();
  for (const [id, record] of Object.entries(store.records)) {
    if (record.participant_id === code && record.run_type === 'qa') { delete store.records[id]; delete store.timers[id]; }
  }
  if (store.records[store.active[code]] === undefined) delete store.active[code];
  writeStore(store);
}

export function deleteAllRecords() {
  try { localStorage.removeItem(STORE_KEY); } catch { /* nothing stored */ }
}

export function toolStart(sessionId: string, slot: 'tool1' | 'tool2', start = false): number | null {
  const store = readStore();
  const timers = (store.timers[sessionId] ??= {});
  if (start && timers[slot] === undefined) { timers[slot] = Date.now(); writeStore(store); }
  return timers[slot] ?? null;
}

// Moving to another stage (or stopping) adds the time spent in the current one, in whole seconds. Records without
// durations (main participants) are returned unchanged.
export function timedStep(record: StudyBRecord, next: Partial<StudyBRecord>): StudyBRecord {
  const merged = { ...record, ...next };
  const leaving = (next.stage !== undefined && next.stage !== record.stage) || (next.stopped === true && !record.stopped);
  if (!leaving) return merged;
  const store = readStore();
  const timers = (store.timers[record.session_id] ??= {});
  const now = Date.now();
  if (record.durations && record.stage !== 'done' && timers.stage?.name === record.stage) {
    const key = record.stage as Exclude<Stage, 'done'>;
    merged.durations = { ...record.durations, [key]: (record.durations[key] ?? 0) + Math.max(0, Math.round((now - timers.stage.at) / 1000)) };
  }
  timers.stage = { name: merged.stage, at: now };
  writeStore(store);
  return merged;
}

// ── Exports ──
// Canonical JSON (record-core.js) so the same record hashes the same here, on the server and in the scorer.
export async function checksum(record: StudyBRecord) {
  // Records saved before durations existed are read as having none.
  const bytes = new TextEncoder().encode(canonical({ ...record, durations: record.durations ?? null }));
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
}

export async function exportJSON(records: StudyBRecord[]) {
  const signed = await Promise.all(records.map(async record => ({ ...record, durations: record.durations ?? null, checksum: await checksum(record) })));
  return JSON.stringify({ schema: SCHEMA, exported_at: new Date().toISOString(), note: 'Anonymous Study B records from one browser. Scores are computed offline.', records: signed }, null, 2);
}

const formIds: FormId[] = ['a_pre', 'b_pre', 'a_post', 'b_post'];
const timed = TIMED_STAGES as Exclude<Stage, 'done'>[];
const csvCell = (value: unknown) => {
  const text = value === null || value === undefined ? '' : String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};
export async function exportCSV(records: StudyBRecord[]) {
  const header = ['participant_id', 'session_id', 'run_type', 'sequence', 'baseline_topic_order', 'preference_display_order', 'eligible', 'stage', 'stopped', 'completed', 'replaced',
    ...formIds.flatMap(form => [1, 2, 3, 4].map(q => `${form}_q${q}`)), 'tool1_completed', 'tool2_completed', 'final_choice', ...timed.map(stage => `seconds_${stage}`), 'checksum'];
  const rows = await Promise.all(records.map(async r => [r.participant_id, r.session_id, r.run_type, r.sequence, r.baseline_topic_order, r.preference_display_order,
    r.eligible, r.stage, r.stopped, r.completed, r.replaced, ...formIds.flatMap(form => r[answersKey(form)]), r.tool1_completed, r.tool2_completed, r.final_choice,
    ...timed.map(stage => r.durations?.[stage] ?? null), await checksum(r)]));
  return [header, ...rows].map(row => row.map(csvCell).join(',')).join('\n') + '\n';
}
