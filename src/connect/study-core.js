// Study data rules shared by the app (src/connect/study.ts, sync.ts) and the Vercel Functions (api/), so the
// client and the server never disagree: the event allowlist, valid participant codes, the per-session summary and
// the JSON/CSV export formats. Plain ESM JavaScript with JSDoc types, so the functions run it without a build step.

/** Every event the study may record. Anything else is rejected by the server. */
export const STUDY_EVENTS = /** @type {const} */ ([
  'onboarding_started', 'consent_variant_assigned',
  'get_started_selected', 'choice_intro_continued', 'connect_option_selected', 'demo_option_selected', 'intro_continued',
  'provider_selected',
  'consent_viewed', 'continue_to_authorization_clicked', 'continue_to_authorization_repeated',
  'consent_abandoned', 'connection_skipped', 'step_back',
  'prototype_reveal_shown', 'demo_continue_selected',
  'demo_account_selected', 'demo_setup_completed',
  'authorization_handoff_shown', 'authorization_handoff_continued', 'authorization_handoff_cancelled',
  'view_study_started', 'separate_view_selected', 'unified_view_selected', 'view_study_skipped',
  'support_study_started', 'understand_support_selected', 'automate_support_selected', 'support_study_skipped',
]);

/** Event metadata keys the study uses. Values are short tokens, numbers or booleans; never names or amounts. */
export const METADATA_KEYS = /** @type {const} */ ([
  'assignment', 'selectedCount', 'providerCount', 'via', 'to', 'repeat', 'accountId', 'selected', 'demoAccountCount',
  'order', 'position', 'changes', 'ms',
]);

/** Codes collected centrally: participants 01–20, and 999 for deployment QA. */
export const isCentralParticipant = (/** @type {unknown} */ code) => typeof code === 'string' && /^(0[1-9]|1[0-9]|20|999)$/.test(code);
export const QA_PARTICIPANT = '999';

/**
 * One summary row per session: the fields the analysis uses.
 * @param {import('./study').StudyRecord} record
 * @returns {import('./study').Summary}
 */
export function summarize({ session, events }) {
  /** @param {import('./study').StudyEventName} name */
  const has = name => events.some(e => e.event === name);
  /** @param {import('./study').StudyEventName} name */
  const count = name => events.filter(e => e.event === name).length;
  /** @param {...import('./study').StudyEventName} names */
  const first = (...names) => events.find(e => names.includes(e.event));
  /** @param {import('./study').StudyEvent | undefined} e */
  const order = e => /** @type {string | undefined} */ (e?.metadata?.order) ?? null;
  const view = first('separate_view_selected', 'unified_view_selected');
  const support = first('understand_support_selected', 'automate_support_selected');
  const declined = events.find(e => (e.event === 'demo_option_selected' && e.step === 'intro') || e.event === 'connection_skipped' || (e.event === 'consent_abandoned' && e.metadata?.via === 'not_now'));
  // Events carry a per-session sequence number from the device; a gap means some were not (yet) uploaded.
  const seqs = events.map(e => e.seq).filter(n => typeof n === 'number');
  return {
    sessionId: session.sessionId, participantId: session.participantId ?? null, variant: session.variant, assignment: session.assignment, startedAt: session.startedAt, eventCount: events.length,
    closedReason: session.closedReason ?? null,
    testSession: !session.participantId || session.participantId === QA_PARTICIPANT,
    gotStarted: has('get_started_selected'),
    viewStudyStarted: has('view_study_started'),
    viewOrder: order(first('view_study_started')),
    viewChoice: view ? (view.event === 'separate_view_selected' ? 'separate' : 'unified') : null,
    viewStudySkipped: has('view_study_skipped'),
    supportStudyStarted: has('support_study_started'),
    supportOrder: order(first('support_study_started')),
    supportChoice: support ? (support.event === 'understand_support_selected' ? 'understand' : 'automate') : null,
    supportStudySkipped: has('support_study_skipped'),
    reachedConnectIntro: ['understand_support_selected', 'automate_support_selected', 'support_study_skipped', 'intro_continued', 'connect_option_selected'].some(name => has(/** @type {import('./study').StudyEventName} */ (name)))
      || events.some(e => e.event === 'demo_option_selected' && e.step === 'intro'),
    continuedFromIntro: has('intro_continued'),
    choseDemoAtIntro: events.some(e => e.event === 'demo_option_selected' && e.step === 'intro'),
    providerSelected: has('provider_selected'),
    viewedConsent: has('consent_viewed'),
    declinedConnection: has('connection_skipped') || has('demo_option_selected') || events.some(e => e.event === 'consent_abandoned' && e.metadata?.via === 'not_now'),
    declinedAt: !declined ? null : declined.event === 'connection_skipped' ? 'providers' : declined.event === 'consent_abandoned' ? 'consent' : 'intro',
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
    missingEvents: seqs.length === events.length && seqs.length ? Math.max(...seqs) - seqs.length : 0,
    syncedAt: session.syncedAt ?? null,
    collectionWave: session.collectionWave ?? null,
  };
}

/** @param {import('./study').StudyRecord[]} records */
export const exportJSON = records => JSON.stringify({
  schema: 'nudge-linking-study/v1',
  exportedAt: new Date().toISOString(),
  sessions: records.map(r => ({ summary: summarize(r), events: r.events })),
}, null, 2);

/** @param {unknown} value */
const cell = value => `"${String(value ?? '').replace(/"/g, '""')}"`;

/** One row per event. @param {import('./study').StudyRecord[]} records */
export function exportCSV(records) {
  const rows = records.flatMap(r => r.events.map(e => [e.sessionId, r.session.participantId ?? '', e.variant, e.event, e.timestamp, e.step ?? '', e.metadata ? JSON.stringify(e.metadata) : ''].map(cell).join(',')));
  return ['sessionId,participantId,variant,event,timestamp,step,metadata', ...rows].join('\n');
}

/** One row per session, for spreadsheets: the summary fields. @param {import('./study').StudyRecord[]} records */
export function exportSummaryCSV(records) {
  const rows = records.map(summarize);
  const keys = /** @type {(keyof import('./study').Summary)[]} */ (Object.keys(rows[0] ?? summarize({ session: { sessionId: '', variant: 'A', assignment: 'random', startedAt: '' }, events: [] })));
  return [keys.join(','), ...rows.map(row => keys.map(key => cell(row[key])).join(','))].join('\n');
}
