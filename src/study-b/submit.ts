// Automatic submission: after every save, this browser's Study B records are sent to /api/study-b, which keeps
// the furthest-along copy of each session. Retries with backoff, again when the connection returns, on the next
// visit, and as a best-effort beacon when the page closes. Only the record's allowlisted fields are sent: no
// timers, names or chat content. The dev server never uploads. Without a collector (404, or 503 "not
// configured") or when a record is refused, the end page falls back to the JSON download.
import { checksum, listRecords, type StudyBRecord } from './session';

const ENDPOINT = '/api/study-b';
const STATE_KEY = 'nudge-study-b-sync-v1'; // localStorage: { [session_id]: { sent?: checksum, rejected?: status } }
const BACKOFF = [1000, 2000, 5000, 10_000, 30_000, 60_000];
export type UploadStatus = 'off' | 'pending' | 'sent' | 'unavailable' | 'rejected';
interface Entry { sent?: string; rejected?: number }

const enabled = import.meta.env.PROD;
let started = false, busy = false, again = false, unavailable = false, failuresInRow = 0;
let timer: number | undefined;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach(listener => listener());
export const onUploadChange = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

const readState = (): Record<string, Entry> => { try { return JSON.parse(localStorage.getItem(STATE_KEY) ?? '{}'); } catch { return {}; } };
const writeState = (state: Record<string, Entry>) => { try { localStorage.setItem(STATE_KEY, JSON.stringify(state)); } catch { /* storage unavailable */ } };
const body = (record: StudyBRecord) => JSON.stringify({ v: 1, record: { ...record, durations: record.durations ?? null } });

async function pending() {
  const state = readState();
  const out: { record: StudyBRecord; sum: string }[] = [];
  for (const record of listRecords()) {
    const entry = state[record.session_id];
    const sum = await checksum(record);
    if (!entry?.rejected && entry?.sent !== sum) out.push({ record, sum });
  }
  return out;
}

function schedule(delay: number) {
  if (!enabled || unavailable) return;
  window.clearTimeout(timer);
  timer = window.setTimeout(() => { void flush(); }, delay);
}

async function flush() {
  if (busy) { again = true; return; }
  busy = true;
  try {
    for (const { record, sum } of await pending()) {
      const controller = new AbortController();
      const abort = window.setTimeout(() => controller.abort(), 10_000);
      let response: Response, reply = '';
      try {
        response = await fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body(record), signal: controller.signal, cache: 'no-store' });
        reply = await response.text();
      } finally { window.clearTimeout(abort); }
      const state = readState();
      if (response.ok) { state[record.session_id] = { sent: sum }; writeState(state); failuresInRow = 0; notify(); continue; }
      if (response.status === 404 || response.status === 405 || (response.status === 503 && reply.includes('not configured'))) { unavailable = true; notify(); return; }
      if ([400, 409, 413, 422].includes(response.status)) { state[record.session_id] = { rejected: response.status }; writeState(state); notify(); continue; }
      throw new Error(`upload ${response.status}`); // 429, 5xx: try again later
    }
  } catch {
    failuresInRow++;
    notify();
    schedule(BACKOFF[Math.min(failuresInRow - 1, BACKOFF.length - 1)]);
  } finally {
    busy = false;
    if (again) { again = false; schedule(0); }
  }
}

// Best effort while the page goes away; the server ignores copies older than the one it has.
function beacon() {
  if (!enabled || unavailable || typeof navigator.sendBeacon !== 'function') return;
  const state = readState();
  for (const record of listRecords()) if (!state[record.session_id]?.rejected) navigator.sendBeacon(ENDPOINT, new Blob([body(record)], { type: 'application/json' }));
}

/** Starts submission for this page and sends anything not yet sent. */
export function startUploads() {
  if (!enabled || started) return;
  started = true;
  window.addEventListener('online', () => { failuresInRow = 0; schedule(0); });
  window.addEventListener('pagehide', beacon);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') beacon(); else schedule(0); });
  schedule(0);
}

/** Call after a record is saved. */
export const queueUpload = () => schedule(300);

/** For the end page and the researcher view. */
export async function uploadStatus(record: StudyBRecord): Promise<UploadStatus> {
  if (!enabled) return 'off';
  const entry = readState()[record.session_id];
  if (entry?.rejected) return 'rejected';
  if (entry?.sent === await checksum(record)) return 'sent';
  return unavailable ? 'unavailable' : 'pending';
}
