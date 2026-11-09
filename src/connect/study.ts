// Linking study (#18 primary, #19 secondary): pseudonymous session, consent variant and a local event log.
// Nothing is transmitted. Events never contain institution names, search text, balances or credentials;
// a researcher exports them by hand (JSON or CSV) after the participant agrees to share results.
//
//   ?experiment=linking            start a study session; A/B assigned once at random for this tab
//   ?experiment=linking&variant=B  start a study session with a fixed variant (A or B)
//   ?variant=B                     preview a variant without recording anything
//   ?researcher=1                  open the study data panel (export, new session, delete)
//   ?handoff=transition            preview the proposed authorization transition before the reveal (needs team approval)

export type Variant = 'A' | 'B';

export type StudyEventName =
  | 'onboarding_started' | 'consent_variant_assigned'
  | 'connect_option_selected' | 'demo_option_selected' | 'intro_continued'
  | 'provider_selected'
  | 'consent_viewed' | 'continue_to_authorization_clicked' | 'continue_to_authorization_repeated'
  | 'consent_abandoned' | 'connection_skipped' | 'step_back'
  | 'prototype_reveal_shown' | 'demo_continue_selected'
  | 'demo_account_selected' | 'demo_setup_completed'
  | 'separate_view_selected' | 'unified_view_selected'
  | 'authorization_transition_shown'
  | 'view_task_started' | 'view_task_answered' | 'view_study_skipped';

export type Metadata = Record<string, string | number | boolean>;

export interface StudyEvent {
  sessionId: string;
  variant: Variant;
  event: StudyEventName;
  timestamp: string; // ISO 8601
  step?: string;
  metadata?: Metadata;
}

export interface StudySession { sessionId: string; variant: Variant; assignment: 'url' | 'random'; startedAt: string }
export interface StudyRecord { session: StudySession; events: StudyEvent[] }

export interface Study {
  active: boolean; // recording for this tab
  variant: Variant; // what the consent screen renders
  session: StudySession | null;
  researcher: boolean;
}

const SESSION_KEY = 'nudge-linking-session-v1'; // sessionStorage: this tab's study session
const LOG_KEY = 'nudge-linking-study-v1'; // localStorage: { [sessionId]: StudyRecord }

function read<T>(storage: () => Storage, key: string): T | null {
  try { const raw = storage().getItem(key); return raw ? JSON.parse(raw) as T : null; } catch { return null; }
}
function write(storage: () => Storage, key: string, value: unknown) {
  try { storage().setItem(key, JSON.stringify(value)); return true; } catch { return false; }
}

const randomVariant = (): Variant => (crypto.getRandomValues(new Uint8Array(1))[0] % 2 ? 'B' : 'A');
const newSessionId = () => (typeof crypto.randomUUID === 'function'
  ? crypto.randomUUID()
  : [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join(''));

let current: Study | null = null;
let storageOk = true;

// Resolved once per page load. A session is held for the tab, so reloads keep the same variant.
export function study(): Study {
  if (current) return current;
  const params = new URLSearchParams(location.search);
  const requested = params.get('variant')?.toUpperCase();
  const forced: Variant | null = requested === 'A' || requested === 'B' ? requested : null;
  const researcher = params.get('researcher') === '1';
  let session = read<StudySession>(() => sessionStorage, SESSION_KEY);
  if (params.get('experiment') === 'linking' && (!session || (forced !== null && forced !== session.variant))) {
    session = { sessionId: newSessionId(), variant: forced ?? randomVariant(), assignment: forced ? 'url' : 'random', startedAt: new Date().toISOString() };
    storageOk = write(() => sessionStorage, SESSION_KEY, session);
    current = { active: true, variant: session.variant, session, researcher };
    record('onboarding_started', 'entry');
    record('consent_variant_assigned', 'entry', { assignment: session.assignment });
    return current;
  }
  current = { active: session !== null, variant: session?.variant ?? forced ?? 'A', session, researcher };
  return current;
}

export const storageAvailable = () => storageOk;

export function allRecords(): StudyRecord[] {
  return Object.values(read<Record<string, StudyRecord>>(() => localStorage, LOG_KEY) ?? {});
}

export function sessionRecord(): StudyRecord | null {
  const { session } = study();
  if (!session) return null;
  return allRecords().find(r => r.session.sessionId === session.sessionId) ?? { session, events: [] };
}

// Synchronous, so a caller can record before it changes the screen.
export function record(event: StudyEventName, step?: string, metadata?: Metadata) {
  const { active, session } = study();
  if (!active || !session) return;
  const entry: StudyEvent = { sessionId: session.sessionId, variant: session.variant, event, timestamp: new Date().toISOString() };
  if (step) entry.step = step;
  if (metadata) entry.metadata = metadata;
  const log = read<Record<string, StudyRecord>>(() => localStorage, LOG_KEY) ?? {};
  (log[session.sessionId] ??= { session, events: [] }).events.push(entry);
  storageOk = write(() => localStorage, LOG_KEY, log) && storageOk;
}

const recorded = (name: StudyEventName) => sessionRecord()?.events.some(e => e.event === name) ?? false;

// PRIMARY #18 measurement: at most one conversion per session. Later clicks (after Back or a retry)
// are logged separately so they never inflate the conversion count.
export function recordAuthorizationContinue(metadata: Metadata) {
  record(recorded('continue_to_authorization_clicked') ? 'continue_to_authorization_repeated' : 'continue_to_authorization_clicked', 'consent', metadata);
}

// SECONDARY #19 hook (not wired to a screen yet). Only valid after the #18 reveal, so the view
// choice can never influence the pre-authorization decision. Returns false when it records nothing.
export function recordViewChoice(view: 'separate' | 'unified', metadata?: Metadata) {
  if (!study().active || !recorded('prototype_reveal_shown')) return false;
  record(view === 'separate' ? 'separate_view_selected' : 'unified_view_selected', 'secondary', metadata);
  return true;
}

// Counterbalanced #19 view order, stable for a session: half the session IDs see the unified view first.
export function secondaryViewOrder(): ['unified', 'separate'] | ['separate', 'unified'] {
  const id = study().session?.sessionId ?? '';
  const sum = [...id].reduce((total, ch) => total + ch.charCodeAt(0), 0);
  return sum % 2 ? ['separate', 'unified'] : ['unified', 'separate'];
}

export interface Summary {
  sessionId: string; variant: Variant; assignment: StudySession['assignment']; startedAt: string; eventCount: number;
  choseConnect: boolean; choseDemoAtEntry: boolean; continuedFromIntro: boolean; choseDemoAtIntro: boolean; viewedConsent: boolean;
  continuedToAuthorization: boolean; continuedAt: string | null; repeatClicks: number;
  revealShown: boolean; demoSetupCompleted: boolean; secondaryView: 'separate' | 'unified' | null;
}

export function summarize({ session, events }: StudyRecord): Summary {
  const has = (name: StudyEventName) => events.some(e => e.event === name);
  const secondary = [...events].reverse().find(e => e.event === 'separate_view_selected' || e.event === 'unified_view_selected');
  return {
    sessionId: session.sessionId, variant: session.variant, assignment: session.assignment, startedAt: session.startedAt, eventCount: events.length,
    choseConnect: has('connect_option_selected'),
    choseDemoAtEntry: events.some(e => e.event === 'demo_option_selected' && e.step === 'entry'),
    continuedFromIntro: has('intro_continued'),
    choseDemoAtIntro: events.some(e => e.event === 'demo_option_selected' && e.step === 'intro'),
    viewedConsent: has('consent_viewed'),
    continuedToAuthorization: has('continue_to_authorization_clicked'),
    continuedAt: events.find(e => e.event === 'continue_to_authorization_clicked')?.timestamp ?? null,
    repeatClicks: events.filter(e => e.event === 'continue_to_authorization_repeated').length,
    revealShown: has('prototype_reveal_shown'),
    demoSetupCompleted: has('demo_setup_completed'),
    secondaryView: secondary ? (secondary.event === 'separate_view_selected' ? 'separate' : 'unified') : null,
  };
}

export const exportJSON = (records: StudyRecord[]) => JSON.stringify({
  schema: 'nudge-linking-study/v1',
  exportedAt: new Date().toISOString(),
  sessions: records.map(r => ({ summary: summarize(r), events: r.events })),
}, null, 2);

const cell = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`;
export function exportCSV(records: StudyRecord[]) {
  const rows = records.flatMap(r => r.events).map(e => [e.sessionId, e.variant, e.event, e.timestamp, e.step ?? '', e.metadata ? JSON.stringify(e.metadata) : ''].map(cell).join(','));
  return ['sessionId,variant,event,timestamp,step,metadata', ...rows].join('\n');
}

// Ends this tab's session. The next load with ?experiment=linking starts a fresh one; logged events stay.
export function endSession() {
  try { sessionStorage.removeItem(SESSION_KEY); } catch { /* storage unavailable */ }
}

export function deleteStudyData() {
  try { localStorage.removeItem(LOG_KEY); } catch { /* storage unavailable */ }
}

// PROPOSED (awaiting team approval): a short, nonfunctional authorization transition before the reveal.
// Off unless the URL asks for it, so the approved immediate reveal stays the default.
export const handoffTransition = () => new URLSearchParams(location.search).get('handoff') === 'transition';
