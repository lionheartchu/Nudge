// Participant study: #19 view choice → #10 support choice → #18 account connection (primary), in one
// pseudonymous session with a consent variant and a local event log.
// Nothing is transmitted. Events never contain institution names, search text, balances or credentials;
// a researcher exports them by hand (JSON or CSV) after the participant agrees to share results.
//
//   /link-test?p=01                a participant's study link: one session per participant ID on this device;
//                                  reloading (or reopening) the same link resumes it, a new ID starts fresh
//   /link-test?p=01&variant=B      the same, with a fixed consent variant (A or B)
//   /link-test?p=01&finish=1       participant-safe end page: download that participant's own study file
//   ?experiment=linking            internal testing: a study session for this tab, no participant ID
//   ?experiment=linking&variant=B  internal testing with a fixed variant
//   ?variant=B                     preview a variant without recording anything
//   ?researcher=1                  open the study data panel (export, restart, delete)

export type Variant = 'A' | 'B';

export type StudyEventName =
  | 'onboarding_started' | 'consent_variant_assigned'
  | 'get_started_selected' | 'choice_intro_continued' | 'connect_option_selected' | 'demo_option_selected' | 'intro_continued'
  | 'provider_selected'
  | 'consent_viewed' | 'continue_to_authorization_clicked' | 'continue_to_authorization_repeated'
  | 'consent_abandoned' | 'connection_skipped' | 'step_back'
  | 'prototype_reveal_shown' | 'demo_continue_selected'
  | 'demo_account_selected' | 'demo_setup_completed'
  | 'authorization_handoff_shown' | 'authorization_handoff_continued' | 'authorization_handoff_cancelled'
  | 'view_study_started' | 'separate_view_selected' | 'unified_view_selected' | 'view_study_skipped'
  | 'support_study_started' | 'understand_support_selected' | 'automate_support_selected' | 'support_study_skipped';

export type Metadata = Record<string, string | number | boolean>;

export interface StudyEvent {
  sessionId: string;
  variant: Variant;
  event: StudyEventName;
  timestamp: string; // ISO 8601
  step?: string;
  metadata?: Metadata;
}

export interface StudySession {
  sessionId: string; variant: Variant; assignment: 'url' | 'random'; startedAt: string;
  participantId?: string; // pseudonymous study code from the link (`p`), never a name
  closedAt?: string; closedReason?: 'restarted' | 'variant_changed'; // set when a researcher replaces the session
}
export interface StudyRecord { session: StudySession; events: StudyEvent[] }

export interface Study {
  active: boolean; // recording for this tab
  variant: Variant; // what the consent screen renders
  session: StudySession | null;
  researcher: boolean;
  participant: string | null; // the participant ID this tab is recording for
  linkProblem: 'missing' | 'invalid' | null; // a study link without a usable participant ID: nothing starts
  finishing: boolean; // the participant's end page (`finish=1`): read-only, records nothing
}

// sessionStorage: this tab's study session. v2 is the Welcome → #19 → #10 → #18 order: a tab still holding a
// session from the earlier order (with its post-setup #19 events) starts fresh instead of skipping #19.
const SESSION_KEY = 'nudge-linking-session-v2';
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

// Study links: /link-test (participant links) or ?experiment=linking (internal). A participant ID is a short
// code, an optional prefix of up to three letters and one to four digits (01, P01), so a name can't be used.
const STUDY_PATH = /\/link-test\/?$/;
const PARTICIPANT_ID = /^[A-Za-z]{0,3}\d{1,4}$/;

// A participant's latest session on this device that no researcher has replaced.
const openSessionFor = (participant: string) => allRecords().map(r => r.session)
  .filter(s => s.participantId === participant && !s.closedAt)
  .sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0] ?? null;

// Marks a session as replaced (its events stay in the log and the exports). Researcher actions only.
export function closeSession(sessionId: string, reason: NonNullable<StudySession['closedReason']>) {
  const log = read<Record<string, StudyRecord>>(() => localStorage, LOG_KEY) ?? {};
  const record = log[sessionId];
  if (!record || record.session.closedAt) return;
  record.session = { ...record.session, closedAt: new Date().toISOString(), closedReason: reason };
  storageOk = write(() => localStorage, LOG_KEY, log) && storageOk;
}

// Resolved once per page load. A session is never shared between participant IDs: this tab's session is
// resumed only for the same ID (or, internally, for no ID), otherwise that ID's open session on this device,
// otherwise a new one. Reloads therefore keep the session, variant and recorded outcomes.
export function study(): Study {
  if (current) return current;
  const params = new URLSearchParams(location.search);
  const requested = params.get('variant')?.toUpperCase();
  const forced: Variant | null = requested === 'A' || requested === 'B' ? requested : null;
  const researcher = params.get('researcher') === '1';
  const participantLink = STUDY_PATH.test(location.pathname);
  const studyLink = participantLink || params.get('experiment') === 'linking';
  const rawId = params.get('p')?.trim() ?? null;
  const participant = rawId && PARTICIPANT_ID.test(rawId) ? rawId.toUpperCase() : null;
  const base = { researcher, participant, linkProblem: null, finishing: false };
  // A participant link needs a valid ID (and an ID, when given, must be valid): nothing starts or records.
  if (studyLink && (rawId !== null ? !participant : participantLink)) {
    current = { ...base, active: false, variant: forced ?? 'A', session: null, participant: null, linkProblem: rawId ? 'invalid' : 'missing' };
    return current;
  }
  let session = read<StudySession>(() => sessionStorage, SESSION_KEY);
  if (studyLink) {
    if (session && (session.participantId ?? null) !== participant) session = null;
    if (participant) {
      // The log is authoritative (it knows about restarts); this tab's copy covers a browser that blocks localStorage.
      const logged = allRecords().some(r => r.session.sessionId === session?.sessionId);
      session = openSessionFor(participant) ?? (session && !logged ? session : null);
    }
    // The end page only reads: it never starts a session or records.
    if (params.get('finish') === '1') {
      current = { ...base, active: false, variant: session?.variant ?? 'A', session, finishing: true };
      return current;
    }
    if (session && forced !== null && forced !== session.variant) { closeSession(session.sessionId, 'variant_changed'); session = null; }
    if (!session) {
      session = { sessionId: newSessionId(), variant: forced ?? randomVariant(), assignment: forced ? 'url' : 'random', startedAt: new Date().toISOString() };
      if (participant) session.participantId = participant;
      storageOk = write(() => sessionStorage, SESSION_KEY, session);
      current = { ...base, active: true, variant: session.variant, session };
      record('onboarding_started', 'entry');
      record('consent_variant_assigned', 'entry', { assignment: session.assignment });
      return current;
    }
    storageOk = write(() => sessionStorage, SESSION_KEY, session);
  }
  current = { ...base, active: session !== null, variant: session?.variant ?? forced ?? 'A', session, participant: session?.participantId ?? null };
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

// #19 and #10 (exploratory preference choices) come first, before #18, and are shown at most once per
// session: each records `*_started` once, then one choice or one skip. Option order is counterbalanced per
// session and recorded as `order` (the option on the left first).
export type ViewChoice = 'unified' | 'separate'; // `unified` is the combined view
export type SupportChoice = 'understand' | 'automate';
const answered = (...names: StudyEventName[]) => sessionRecord()?.events.some(e => names.includes(e.event)) ?? false;
const viewDone = () => answered('separate_view_selected', 'unified_view_selected', 'view_study_skipped');
const supportDone = () => answered('understand_support_selected', 'automate_support_selected', 'support_study_skipped');

// Where Get started leads: the short “Before we begin” screen (until it is continued once), then the first
// preference choice not yet made, or straight to #18 once both are made.
export function nextChoice(): 'preface' | 'views' | 'support' | null {
  if (!study().active || (viewDone() && supportDone())) return null;
  if (!answered('choice_intro_continued')) return 'preface';
  return !viewDone() ? 'views' : 'support';
}

// Stable per session; the two screens use different bits of the session ID, so their orders vary independently.
const orderBit = (salt: number) => [...(study().session?.sessionId ?? '')].reduce((total, ch, i) => total + ch.charCodeAt(0) * (i % salt + 1), 0) % 2;
export const viewOrder = (): [ViewChoice, ViewChoice] => (orderBit(1) ? ['separate', 'unified'] : ['unified', 'separate']);
export const supportOrder = (): [SupportChoice, SupportChoice] => (orderBit(7) ? ['automate', 'understand'] : ['understand', 'automate']);

export function startViewStudy() {
  if (!answered('view_study_started')) record('view_study_started', 'view_choice', { order: viewOrder().join('-') });
}
export function recordViewChoice(view: ViewChoice | null, metadata: Metadata) {
  if (viewDone()) return;
  record(view === null ? 'view_study_skipped' : view === 'separate' ? 'separate_view_selected' : 'unified_view_selected', 'view_choice', metadata);
}
export function startSupportStudy() {
  if (!answered('support_study_started')) record('support_study_started', 'support_choice', { order: supportOrder().join('-') });
}
export function recordSupportChoice(mode: SupportChoice | null, metadata: Metadata) {
  if (supportDone()) return;
  record(mode === null ? 'support_study_skipped' : mode === 'understand' ? 'understand_support_selected' : 'automate_support_selected', 'support_choice', metadata);
}

export interface Summary {
  sessionId: string; participantId: string | null; variant: Variant; assignment: StudySession['assignment']; startedAt: string; eventCount: number;
  // Set when a researcher replaced this session (restart or a changed variant link); analyze the newest open one.
  closedReason: StudySession['closedReason'] | null;
  // Internal (no participant code) or deployment QA (code 999): exclude from analysis.
  testSession: boolean;
  gotStarted: boolean;
  // #19 view choice. `viewChoice` uses the event names: `unified` is the combined view.
  viewStudyStarted: boolean; viewOrder: string | null; viewChoice: ViewChoice | null; viewStudySkipped: boolean;
  // #10 decision-support choice.
  supportStudyStarted: boolean; supportOrder: string | null; supportChoice: SupportChoice | null; supportStudySkipped: boolean;
  // #18 account connection. `reachedConnectIntro` is the funnel denominator (the intro follows #10 directly);
  // `viewedConsent` is the conditional one. `declinedAt` is where the participant first chose not to connect.
  reachedConnectIntro: boolean; continuedFromIntro: boolean; choseDemoAtIntro: boolean;
  providerSelected: boolean; viewedConsent: boolean; declinedConnection: boolean; declinedAt: 'intro' | 'providers' | 'consent' | null;
  continuedToAuthorization: boolean; continuedAt: string | null; repeatClicks: number;
  handoffShown: number; handoffContinued: boolean; handoffCancelled: number;
  revealShown: boolean; demoSetupCompleted: boolean;
  // Where an incomplete session stopped.
  lastEvent: StudyEventName | null; lastEventAt: string | null;
}

export function summarize({ session, events }: StudyRecord): Summary {
  const has = (name: StudyEventName) => events.some(e => e.event === name);
  const count = (name: StudyEventName) => events.filter(e => e.event === name).length;
  const first = (...names: StudyEventName[]) => events.find(e => names.includes(e.event));
  const order = (e: StudyEvent | undefined) => (e?.metadata?.order as string | undefined) ?? null;
  const view = first('separate_view_selected', 'unified_view_selected');
  const support = first('understand_support_selected', 'automate_support_selected');
  return {
    sessionId: session.sessionId, participantId: session.participantId ?? null, variant: session.variant, assignment: session.assignment, startedAt: session.startedAt, eventCount: events.length,
    closedReason: session.closedReason ?? null,
    testSession: !session.participantId || session.participantId === '999',
    gotStarted: has('get_started_selected'),
    viewStudyStarted: has('view_study_started'),
    viewOrder: order(first('view_study_started')),
    viewChoice: view ? (view.event === 'separate_view_selected' ? 'separate' : 'unified') : null,
    viewStudySkipped: has('view_study_skipped'),
    supportStudyStarted: has('support_study_started'),
    supportOrder: order(first('support_study_started')),
    supportChoice: support ? (support.event === 'understand_support_selected' ? 'understand' : 'automate') : null,
    supportStudySkipped: has('support_study_skipped'),
    reachedConnectIntro: ['understand_support_selected', 'automate_support_selected', 'support_study_skipped', 'intro_continued', 'connect_option_selected'].some(name => has(name as StudyEventName))
      || events.some(e => e.event === 'demo_option_selected' && e.step === 'intro'),
    continuedFromIntro: has('intro_continued'),
    choseDemoAtIntro: events.some(e => e.event === 'demo_option_selected' && e.step === 'intro'),
    providerSelected: has('provider_selected'),
    viewedConsent: has('consent_viewed'),
    declinedConnection: has('connection_skipped') || has('demo_option_selected') || events.some(e => e.event === 'consent_abandoned' && e.metadata?.via === 'not_now'),
    declinedAt: (() => {
      const first = events.find(e => (e.event === 'demo_option_selected' && e.step === 'intro') || e.event === 'connection_skipped' || (e.event === 'consent_abandoned' && e.metadata?.via === 'not_now'));
      return !first ? null : first.event === 'connection_skipped' ? 'providers' : first.event === 'consent_abandoned' ? 'consent' : 'intro';
    })(),
    continuedToAuthorization: has('continue_to_authorization_clicked'),
    continuedAt: events.find(e => e.event === 'continue_to_authorization_clicked')?.timestamp ?? null,
    repeatClicks: count('continue_to_authorization_repeated'),
    handoffShown: count('authorization_handoff_shown'),
    handoffContinued: has('authorization_handoff_continued'),
    handoffCancelled: count('authorization_handoff_cancelled'),
    revealShown: has('prototype_reveal_shown'),
    demoSetupCompleted: has('demo_setup_completed'),
    lastEvent: events.at(-1)?.event ?? null,
    lastEventAt: events.at(-1)?.timestamp ?? null,
  };
}

export const exportJSON = (records: StudyRecord[]) => JSON.stringify({
  schema: 'nudge-linking-study/v1',
  exportedAt: new Date().toISOString(),
  sessions: records.map(r => ({ summary: summarize(r), events: r.events })),
}, null, 2);

const cell = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`;
export function exportCSV(records: StudyRecord[]) {
  const rows = records.flatMap(r => r.events.map(e => [e.sessionId, r.session.participantId ?? '', e.variant, e.event, e.timestamp, e.step ?? '', e.metadata ? JSON.stringify(e.metadata) : ''].map(cell).join(',')));
  return ['sessionId,participantId,variant,event,timestamp,step,metadata', ...rows].join('\n');
}

// One row per session, for spreadsheets: the summary fields above.
export function exportSummaryCSV(records: StudyRecord[]) {
  const rows = records.map(summarize);
  const keys = Object.keys(rows[0] ?? summarize({ session: { sessionId: '', variant: 'A', assignment: 'random', startedAt: '' }, events: [] })) as (keyof Summary)[];
  return [keys.join(','), ...rows.map(row => keys.map(key => cell(row[key])).join(','))].join('\n');
}

// Researcher restart: closes this tab's session (its events stay in the log and exports) and forgets it, so
// the next load of the same link, same participant ID included, starts a fresh session.
export function endSession() {
  const { session } = study();
  if (session) closeSession(session.sessionId, 'restarted');
  try { sessionStorage.removeItem(SESSION_KEY); } catch { /* storage unavailable */ }
}

export function deleteStudyData() {
  try { localStorage.removeItem(LOG_KEY); } catch { /* storage unavailable */ }
}
