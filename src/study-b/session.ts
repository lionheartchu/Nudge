// Study B records: one anonymous record per participant session (attempt), saved in this browser after every answer
// and stage, and uploaded to the study's collector on the deployed site (submit.ts). Fields follow protocol §7; this
// file adds only what keeps records intact: schema, session_id (duplicates), stage and stopped (where an
// incomplete session ended), replaced (a later attempt superseded it), how the participant came in (entry, slot) and
// the attempt history (attempt, restart_reason, prior_baseline_seen, prior_exposure), plus `durations` for pilot and
// QA sessions (whole seconds per stage; never collected for main participants). No timestamps, clickstream,
// recommendations or chat content are kept. Scores are not stored: the answer key stays offline.
import type { Assignment, BaselineOrder, PreferenceOrder, PublicAllocation, RunType, Sequence } from './allocation';
import type { FormId, Letter } from './questions';
import { SCHEMA as CORE_SCHEMA, STAGES, TIMED_STAGES, canonical, exposureOf, statusOf } from './record-core.js';

export const SCHEMA = CORE_SCHEMA as 'nudge-study-b/2';
export type RestartReason = 'before_exposure' | 'qa' | 'researcher';
const STORE_KEY = 'nudge-study-b-v1';

export type Stage = 'welcome' | 'baseline_1' | 'baseline_2' | 'tool1_intro' | 'tool1' | 'post1' | 'tool2_intro' | 'tool2' | 'post2' | 'preference' | 'done';
export type Durations = Partial<Record<Exclude<Stage, 'done'>, number>>;
export type Answers = (Letter | null)[];
export type Choice = 'nudge' | 'chatgpt';

export interface StudyBRecord {
  schema: typeof SCHEMA;
  participant_id: string;
  session_id: string;
  entry: 'code' | 'public';
  slot: number | null;
  attempt: number;
  restart_reason: RestartReason | null;
  prior_baseline_seen: boolean; // an earlier attempt showed the baseline questions
  prior_exposure: string[]; // tool periods started in earlier attempts ("nudge:A" …); empty unless a QA or researcher restart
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
// `public` is the public link's allocation in this browser: once given, the same ID and assignment come back on every
// visit. It can't stop the same person from taking part again on another device or browser.
interface Store { records: Record<string, StudyBRecord>; active: Record<string, string>; timers: Timers; public?: PublicAllocation }

function readStore(): Store {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORE_KEY) ?? 'null') as Store | null;
    if (parsed?.records && parsed.active) return { ...parsed, timers: parsed.timers ?? {} };
  } catch { /* unreadable or blocked: start empty */ }
  return { records: {}, active: {}, timers: {} };
}

export const publicAllocation = () => readStore().public ?? null;
// One random request ID per browser for the public link's allocation, so a retry (a lost reply, a second click
// after an error, another tab) is answered with the same slot rather than a new one.
export function allocationRequest() {
  const store = readStore() as Store & { request?: string };
  if (!store.request) { store.request = newId().replace(/-/g, ''); writeStore(store); }
  return store.request;
}
export function savePublicAllocation(allocation: PublicAllocation) {
  const store = readStore();
  if (store.public) return store.public; // the first allocation in this browser stays
  store.public = allocation;
  writeStore(store);
  return allocation;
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

// A participant link resumes this participant's open session on this device; a first visit starts one. Only a
// restart (below) starts a new session, so an ordinary reload never reassigns anyone. A session opened after a
// researcher restart is the participant's next attempt.
export function openSession(assignment: Assignment, first?: Partial<Pick<StudyBRecord, 'stage' | 'eligible'>>): StudyBRecord {
  const store = readStore();
  const existing = store.records[store.active[assignment.code]];
  if (existing && !existing.replaced) return existing;
  const record = startSession(store, assignment, 'researcher', first);
  writeStore(store);
  return record;
}

// QA only (QA1–QA4): set this code's session aside (kept, marked replaced, like a researcher restart) and start a
// new one with a new session ID and the code's same assignment, in one write, so another open tab follows to the
// new session instead of starting its own. Pilot and main participants have "Start over" (below) instead.
export function restartQa(assignment: Assignment): StudyBRecord | null {
  if (assignment.runType !== 'qa') return null;
  const store = readStore();
  const current = store.records[store.active[assignment.code]];
  if (current) current.replaced = true;
  const record = startSession(store, assignment, 'qa');
  writeStore(store);
  return record;
}

// Start over, before either tool has been used: the participant goes back to the first baseline questions in a new
// attempt with the same allocation; the earlier attempt is kept (replaced) and the new one records that the baseline
// questions were already seen. Not available once a tool period has started (the attempt would no longer be unexposed).
export const canStartOver = (record: StudyBRecord) => record.run_type !== 'qa' && !record.stopped && !record.completed
  && STAGES.indexOf(record.stage) >= STAGES.indexOf('baseline_1') && STAGES.indexOf(record.stage) < STAGES.indexOf('tool1');
export function startOver(assignment: Assignment): StudyBRecord | null {
  const store = readStore();
  const current = store.records[store.active[assignment.code]];
  if (!current || !canStartOver(current)) return null;
  current.replaced = true;
  const record = startSession(store, assignment, 'before_exposure', { stage: 'baseline_1', eligible: current.eligible });
  writeStore(store);
  return record;
}

// A new attempt carries what earlier attempts of this participant on this device showed: the baseline questions, and
// any tool period started (exposure), so a restarted participant is never mistaken for a fresh, unexposed one.
function startSession(store: Store, assignment: Assignment, reason: RestartReason, first?: Partial<Pick<StudyBRecord, 'stage' | 'eligible'>>): StudyBRecord {
  const earlier = Object.values(store.records).filter(r => r.participant_id === assignment.code);
  const exposure = new Set(earlier.flatMap(r => [...(r.prior_exposure ?? []), ...exposureOf(r)]));
  const attempt = earlier.length + 1;
  const stage = first?.stage ?? 'welcome';
  const record: StudyBRecord = {
    schema: SCHEMA, participant_id: assignment.code, session_id: newId(), entry: assignment.entry, slot: assignment.slot,
    attempt, restart_reason: attempt === 1 ? null : reason,
    prior_baseline_seen: attempt > 1 && earlier.some(r => r.prior_baseline_seen || STAGES.indexOf(r.stage) >= STAGES.indexOf('baseline_1')),
    prior_exposure: attempt === 1 ? [] : [...exposure].sort(),
    run_type: assignment.runType,
    sequence: assignment.sequence, baseline_topic_order: assignment.baselineOrder, preference_display_order: assignment.preferenceOrder,
    eligible: first?.eligible ?? null, stage, stopped: false, completed: false, replaced: false,
    a_pre_answers: blank(), b_pre_answers: blank(), a_post_answers: blank(), b_post_answers: blank(),
    tool1_completed: false, tool2_completed: false, final_choice: null,
    durations: assignment.runType === 'main' ? null : {},
  };
  store.records[record.session_id] = record;
  store.active[assignment.code] = record.session_id;
  store.timers[record.session_id] = { stage: { name: stage, at: Date.now() } };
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
export const recordStatus = (record: StudyBRecord) => statusOf(record) as 'qa' | 'superseded' | 'withdrawn' | 'completed' | 'incomplete';
export async function exportCSV(records: StudyBRecord[]) {
  const header = ['participant_id', 'session_id', 'entry', 'slot', 'attempt', 'restart_reason', 'prior_baseline_seen', 'prior_exposure', 'status',
    'run_type', 'sequence', 'baseline_topic_order', 'preference_display_order', 'eligible', 'stage', 'stopped', 'completed', 'replaced',
    ...formIds.flatMap(form => [1, 2, 3, 4].map(q => `${form}_q${q}`)), 'tool1_completed', 'tool2_completed', 'final_choice', ...timed.map(stage => `seconds_${stage}`), 'checksum'];
  const rows = await Promise.all(records.map(async r => [r.participant_id, r.session_id, r.entry, r.slot, r.attempt, r.restart_reason, r.prior_baseline_seen, r.prior_exposure.join(' '), recordStatus(r),
    r.run_type, r.sequence, r.baseline_topic_order, r.preference_display_order,
    r.eligible, r.stage, r.stopped, r.completed, r.replaced, ...formIds.flatMap(form => r[answersKey(form)]), r.tool1_completed, r.tool2_completed, r.final_choice,
    ...timed.map(stage => r.durations?.[stage] ?? null), await checksum(r)]));
  return [header, ...rows].map(row => row.map(csvCell).join(',')).join('\n') + '\n';
}
