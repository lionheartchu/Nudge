// POST /api/study: stores one anonymous study session's new events (participant codes 01–20 and 999 only).
//
// Idempotent and order-independent: each event is stored once under its per-session sequence number (HSETNX), and
// the session's identity fields are write-once, so retries, page-exit beacons and late or out-of-order requests
// can only add missing events, never duplicate, reorder or overwrite them. Nothing here is publicly readable.
import { countFailure, jsonBody, overLimit, send } from './_lib/http.js';
import { key, redis, redisConfigured } from './_lib/redis.js';
import { LIMITS, validateUpload } from './_lib/validate.js';

const MAX_SESSIONS = 5000; // a ceiling on stored sessions, far above the study's needs
// The collection round a session belongs to, so its records stay distinguishable from earlier rounds' files.
// Write-once like the identity fields; set STUDY_WAVE (a short label) to start a new round.
const WAVE = /^[A-Za-z0-9_-]{1,40}$/.test(process.env.STUDY_WAVE ?? '') ? process.env.STUDY_WAVE : '2026-11-23';

export default async function handler(req, res) {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return send(res, 405, { error: 'method not allowed' }); }
  if (!redisConfigured()) return send(res, 503, { error: 'collection not configured' });
  if (Number(req.headers['content-length'] ?? 0) > LIMITS.bytes) return send(res, 413, { error: 'payload too large' });
  let body;
  try { body = jsonBody(req); } catch { return send(res, 400, { error: 'invalid JSON' }); }
  if (JSON.stringify(body ?? null).length > LIMITS.bytes) return send(res, 413, { error: 'payload too large' });
  const check = validateUpload(body);
  if (!check.ok) return send(res, check.status, { error: check.error });
  const { session, events } = check;

  try {
    if (await overLimit(req, 'ingest', 120, 60) || await overLimit(req, 'ingest-session', 60, 60, session.sessionId)) {
      return send(res, 429, { error: 'too many requests' });
    }
    const meta = key('session', session.sessionId);
    const [owner, known, total] = await redis([['HGET', meta, 'participantId'], ['SISMEMBER', key('sessions'), session.sessionId], ['SCARD', key('sessions')]]);
    // A session belongs to one participant code; a request claiming another code for it is refused, never merged.
    if (owner && owner !== session.participantId) { await countFailure(req, 'ingest-conflict', 600); return send(res, 409, { error: 'session belongs to another code' }); }
    if (!Number(known) && Number(total) >= MAX_SESSIONS) return send(res, 507, { error: 'storage limit reached' });

    const writes = [
      ['HSETNX', meta, 'participantId', session.participantId],
      ['HSETNX', meta, 'variant', session.variant],
      ['HSETNX', meta, 'assignment', session.assignment],
      ['HSETNX', meta, 'startedAt', session.startedAt],
      ['HSETNX', meta, 'collectionWave', WAVE],
      ['HSET', meta, 'syncedAt', new Date().toISOString()],
      ['SADD', key('sessions'), session.sessionId],
      ['SADD', key('participant', session.participantId), session.sessionId],
    ];
    if (session.closedAt) writes.push(['HSETNX', meta, 'closedAt', session.closedAt], ['HSETNX', meta, 'closedReason', session.closedReason]);
    for (const event of events) writes.push(['HSETNX', key('events', session.sessionId), event.seq, JSON.stringify(event)]);
    await redis(writes, { atomic: true });
    return send(res, 200, { ok: true, sessionId: session.sessionId, maxSeq: events.reduce((max, e) => Math.max(max, e.seq), 0), closed: Boolean(session.closedAt) });
  } catch {
    return send(res, 503, { error: 'storage unavailable' });
  }
}
