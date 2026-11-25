// POST /api/study-b: stores one anonymous Study B record (protocol v2.1 fields; see src/study-b/record-core.js).
//
// The browser sends the whole record after every save. The server keeps the furthest-along copy of each session
// (a session only moves forward), so retries, page-exit beacons and late requests never roll a record back. A
// session belongs to one participant. A public-link record must carry the signature of its allocation and match the
// slot the server handed out. Nothing here is publicly readable; researchers use /api/study-b-export.
import { countFailure, jsonBody, overLimit, send } from './_lib/http.js';
import { key, redis, redisConfigured } from './_lib/redis.js';
import { tokenConfigured, validToken } from './_lib/study-b-token.js';
import { progress, validateRecord } from '../src/study-b/record-core.js';
import { allocationsKey } from './study-b-allocate.js';

const MAX_BYTES = 8 * 1024;
const MAX_RECORDS = 2000; // a ceiling far above the study's needs
export const recordsKey = () => key('studyb', 'records');

export default async function handler(req, res) {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return send(res, 405, { error: 'method not allowed' }); }
  if (!redisConfigured()) return send(res, 503, { error: 'collection not configured' });
  if (Number(req.headers['content-length'] ?? 0) > MAX_BYTES) return send(res, 413, { error: 'payload too large' });
  let body;
  try { body = jsonBody(req); } catch { return send(res, 400, { error: 'invalid JSON' }); }
  if (JSON.stringify(body ?? null).length > MAX_BYTES) return send(res, 413, { error: 'payload too large' });
  if (!body || typeof body !== 'object' || Object.keys(body).some(k => !['v', 'record', 'token'].includes(k)) || body.v !== 2) return send(res, 422, { error: 'unexpected payload' });
  const check = validateRecord(body.record);
  if (!check.ok) return send(res, check.status, { error: check.error });
  const record = check.record;
  if (record.entry === 'public') {
    if (!tokenConfigured()) return send(res, 503, { error: 'collection not configured' });
    if (!validToken(record, body.token)) { await countFailure(req, 'studyb-token', 600); return send(res, 403, { error: 'invalid allocation' }); }
  } else if (body.token !== undefined && body.token !== null) return send(res, 422, { error: 'unexpected token' });

  try {
    if (await overLimit(req, 'studyb-ingest', 120, 60)) return send(res, 429, { error: 'too many requests' });
    if (record.entry === 'public') {
      const [issued] = await redis([['HGET', allocationsKey(), String(record.slot)]]);
      if (!issued || JSON.parse(issued).participant_id !== record.participant_id) return send(res, 403, { error: 'invalid allocation' });
      // Deleted on the participant's request: accept the upload so the browser stops retrying, but store nothing.
      if (JSON.parse(issued).deleted_on_request) return send(res, 200, { ok: true, kept: 'deleted' });
    }
    const [stored, count] = await redis([['HGET', recordsKey(), record.session_id], ['HLEN', recordsKey()]]);
    if (stored) {
      const previous = JSON.parse(stored);
      if (previous.participant_id !== record.participant_id) { await countFailure(req, 'studyb-conflict', 600); return send(res, 409, { error: 'session belongs to another code' }); }
      if (progress(previous) > progress(record)) return send(res, 200, { ok: true, kept: 'stored' });
    } else if (Number(count) >= MAX_RECORDS) return send(res, 507, { error: 'storage limit reached' });
    await redis([['HSET', recordsKey(), record.session_id, JSON.stringify(record)]]);
    return send(res, 200, { ok: true, kept: 'received' });
  } catch {
    return send(res, 503, { error: 'storage unavailable' });
  }
}
