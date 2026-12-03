import { METADATA_KEYS, STUDY_EVENTS, isCentralParticipant } from '../../src/connect/study-core.js';

// Explicit allowlist for uploads: only these anonymous research fields are ever stored. Anything else (unknown
// fields, events, metadata keys, long or free-text values) rejects the whole request.
export const LIMITS = { bytes: 32 * 1024, eventsPerRequest: 100, maxSeq: 600 };
const EVENTS = new Set(STUDY_EVENTS);
const META = new Set(METADATA_KEYS);
const SESSION_ID = /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[0-9a-f]{32})$/;
const STEP = /^[a-z_]{1,32}$/;
const TOKEN = /^[A-Za-z0-9_-]{1,40}$/;
const EARLIEST = Date.parse('2026-01-01T00:00:00Z');

const fail = (error, status = 422) => ({ ok: false, status, error });
const only = (object, allowed) => object && typeof object === 'object' && !Array.isArray(object) && Object.keys(object).every(k => allowed.includes(k));
const isTime = value => typeof value === 'string' && value.length <= 32 && /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(value)
  && Date.parse(value) >= EARLIEST && Date.parse(value) <= Date.now() + 24 * 3600 * 1000;

/** @returns {{ ok: true, session: object, events: object[] } | { ok: false, status: number, error: string }} */
export function validateUpload(body) {
  if (!only(body, ['v', 'session', 'events']) || body.v !== 1) return fail('unexpected payload');
  const s = body.session;
  if (!only(s, ['sessionId', 'participantId', 'variant', 'assignment', 'startedAt', 'closedAt', 'closedReason'])) return fail('unexpected session fields');
  if (!SESSION_ID.test(String(s.sessionId))) return fail('invalid session');
  if (!isCentralParticipant(s.participantId)) return fail('invalid participant code');
  if (s.variant !== 'A' && s.variant !== 'B') return fail('invalid variant');
  if (s.assignment !== 'url' && s.assignment !== 'random') return fail('invalid assignment');
  if (!isTime(s.startedAt)) return fail('invalid start time');
  if ((s.closedAt === undefined) !== (s.closedReason === undefined)) return fail('invalid closure');
  if (s.closedAt !== undefined && (!isTime(s.closedAt) || !['restarted', 'variant_changed'].includes(s.closedReason))) return fail('invalid closure');
  if (!Array.isArray(body.events) || body.events.length > LIMITS.eventsPerRequest) return fail('invalid events');
  if (!body.events.length && s.closedAt === undefined) return fail('nothing to store');
  const seen = new Set();
  for (const e of body.events) {
    if (!only(e, ['seq', 'event', 'timestamp', 'step', 'metadata'])) return fail('unexpected event fields');
    if (!Number.isInteger(e.seq) || e.seq < 1 || e.seq > LIMITS.maxSeq || seen.has(e.seq)) return fail('invalid sequence number');
    seen.add(e.seq);
    if (!EVENTS.has(e.event)) return fail('unknown event');
    if (!isTime(e.timestamp)) return fail('invalid event time');
    if (e.step !== undefined && !STEP.test(String(e.step))) return fail('invalid step');
    if (e.metadata !== undefined) {
      if (!only(e.metadata, [...META]) || Object.keys(e.metadata).length > 6) return fail('unexpected metadata');
      for (const value of Object.values(e.metadata)) {
        const okValue = typeof value === 'boolean' || (typeof value === 'number' && Number.isFinite(value) && Math.abs(value) < 1e9) || (typeof value === 'string' && TOKEN.test(value));
        if (!okValue) return fail('invalid metadata value');
      }
    }
  }
  const session = { sessionId: s.sessionId, participantId: s.participantId, variant: s.variant, assignment: s.assignment, startedAt: s.startedAt };
  if (s.closedAt !== undefined) Object.assign(session, { closedAt: s.closedAt, closedReason: s.closedReason });
  const events = body.events.map(e => {
    const clean = { seq: e.seq, event: e.event, timestamp: e.timestamp };
    if (e.step !== undefined) clean.step = e.step;
    if (e.metadata !== undefined) clean.metadata = { ...e.metadata };
    return clean;
  });
  return { ok: true, session, events };
}
