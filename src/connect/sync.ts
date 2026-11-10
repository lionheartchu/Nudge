import { isCentralParticipant } from './study-core.js';
import { allRecords, onStudyChange, study, type StudyEvent, type StudyRecord } from './study';

// Automatic central collection. Events are always written to this browser first (study.ts); this uploads the
// sessions of participant codes 01–20 and 999 to /api/study, which stores each event once by sequence number.
// - Only sessions this site started or resumed after sync existed are uploaded: older local logs (demos) never are.
// - Retries with backoff after failures, on reconnect, after later events and on the next page load; a
//   page-exit beacon is a best-effort extra, never the only path. Nothing here blocks or slows the journey.
// - Production builds only: the dev server (local demos, verify.mjs) never uploads.
const ENDPOINT = '/api/study';
const STATE_KEY = 'nudge-linking-sync-v1'; // localStorage: { [sessionId]: { acked, closed?, rejected? } }
const BATCH = 100;
const BACKOFF = [1000, 2000, 5000, 10_000, 30_000, 60_000];

interface Entry { acked: number; closed?: boolean; rejected?: number }
type State = Record<string, Entry>;
export type SyncStatus = 'off' | 'pending' | 'synced' | 'rejected' | 'unavailable';

const readState = (): State => { try { return JSON.parse(localStorage.getItem(STATE_KEY) ?? '{}') as State; } catch { return {}; } };
const writeState = (state: State) => { try { localStorage.setItem(STATE_KEY, JSON.stringify(state)); } catch { /* storage unavailable */ } };

let started = false, busy = false, again = false, unavailable = false, failuresInRow = 0;
let timer: number | undefined;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach(listener => listener());
export const onSyncChange = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

const seqOf = (event: StudyEvent, index: number) => event.seq ?? index + 1;

// The upload: only the allowlisted anonymous fields, never the whole local log.
function payload(record: StudyRecord, entry: Entry) {
  const { sessionId, participantId, variant, assignment, startedAt, closedAt, closedReason } = record.session;
  const session: Record<string, string> = { sessionId, participantId: participantId ?? '', variant, assignment, startedAt };
  if (closedAt && closedReason) Object.assign(session, { closedAt, closedReason });
  const events = record.events.map((e, i) => ({ e, seq: seqOf(e, i) })).filter(({ seq }) => seq > entry.acked).slice(0, BATCH)
    .map(({ e, seq }) => {
      const event: Record<string, unknown> = { seq, event: e.event, timestamp: e.timestamp };
      if (e.step) event.step = e.step;
      if (e.metadata) event.metadata = e.metadata;
      return event;
    });
  return { v: 1, session, events };
}

function pendingWork() {
  const state = readState();
  const records = allRecords();
  return Object.entries(state).flatMap(([sessionId, entry]) => {
    const record = records.find(r => r.session.sessionId === sessionId);
    if (!record || entry.rejected) return [];
    const unsent = record.events.some((e, i) => seqOf(e, i) > entry.acked);
    const close = Boolean(record.session.closedAt) && !entry.closed;
    return unsent || close ? [{ record, entry }] : [];
  });
}

function schedule(delay: number) {
  if (unavailable) return;
  window.clearTimeout(timer);
  timer = window.setTimeout(() => { void flush(); }, delay);
}

async function flush() {
  if (busy) { again = true; return; }
  busy = true;
  try {
    for (let work = pendingWork()[0]; work; work = pendingWork()[0]) {
      const body = payload(work.record, work.entry);
      const controller = new AbortController();
      const abort = window.setTimeout(() => controller.abort(), 10_000);
      let response: Response;
      try {
        response = await fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: controller.signal, cache: 'no-store' });
        await response.text(); // read the reply so the connection is released
      } finally { window.clearTimeout(abort); }
      const state = readState();
      const entry = state[work.record.session.sessionId];
      if (!entry) break; // study data deleted on this device meanwhile
      if (response.ok) {
        entry.acked = Math.max(entry.acked, ...body.events.map(e => e.seq as number));
        if (body.session.closedAt) entry.closed = true;
        writeState(state);
        failuresInRow = 0;
        notify();
        continue;
      }
      if (response.status === 404 || response.status === 405) { unavailable = true; notify(); return; } // no collector here
      if ([400, 409, 413, 422].includes(response.status)) { entry.rejected = response.status; writeState(state); notify(); continue; } // never accepted: kept locally
      throw new Error(`upload ${response.status}`); // 429, 5xx: try again later
    }
  } catch {
    failuresInRow++;
    schedule(BACKOFF[Math.min(failuresInRow - 1, BACKOFF.length - 1)]);
  } finally {
    busy = false;
    if (again) { again = false; schedule(0); }
  }
}

// Best effort while the page goes away: the server ignores anything it already has, and the next visit retries.
function beacon() {
  if (unavailable || typeof navigator.sendBeacon !== 'function') return;
  for (const { record, entry } of pendingWork()) {
    navigator.sendBeacon(ENDPOINT, new Blob([JSON.stringify(payload(record, entry))], { type: 'application/json' }));
  }
}

/** Starts collection for this page: registers the current participant session and uploads anything pending. */
export function startSync() {
  if (!import.meta.env.PROD || started) return;
  started = true;
  const { active, session } = study();
  if (active && session && isCentralParticipant(session.participantId)) {
    const state = readState();
    if (!state[session.sessionId]) { state[session.sessionId] = { acked: 0 }; writeState(state); }
  }
  onStudyChange(() => schedule(400));
  window.addEventListener('online', () => { failuresInRow = 0; schedule(0); });
  window.addEventListener('pagehide', beacon);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') beacon(); else schedule(0); });
  schedule(0);
}

/** For the researcher panel and the end page: how far this session's upload has got. */
export function syncStatus(sessionId: string | undefined): { status: SyncStatus; uploaded: number; total: number } {
  const record = allRecords().find(r => r.session.sessionId === sessionId);
  const entry = sessionId ? readState()[sessionId] : undefined;
  const total = record?.events.length ?? 0;
  if (!import.meta.env.PROD || !entry || !record) return { status: 'off', uploaded: 0, total };
  const uploaded = record.events.filter((e, i) => seqOf(e, i) <= entry.acked).length;
  const status: SyncStatus = entry.rejected ? 'rejected' : unavailable ? 'unavailable'
    : uploaded === total && (!record.session.closedAt || entry.closed) ? 'synced' : 'pending';
  return { status, uploaded, total };
}
