// POST /api/study-b-delete: deletes one participant's records on request (withdrawal), for researchers only.
//   Authorization: Bearer <EXPORT_TOKEN>   body { "participant_id": "B-…" } (or a pilot or QA code)
// Every attempt of that participant is removed from the record store. A public-link slot stays listed as
// allocated, marked deleted_on_request (no answers in it), so balance and denominators stay correct, and any
// later upload from that participant's browser is accepted and dropped.
import { countFailure, failures, jsonBody, sameSecret, send } from './_lib/http.js';
import { redis, redisConfigured } from './_lib/redis.js';
import { ASSIGNMENTS, PUBLIC_ID } from '../src/study-b/record-core.js';
import { recordsKey } from './study-b.js';
import { allocationsKey } from './study-b-allocate.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return send(res, 405, { error: 'method not allowed' }); }
  const expected = process.env.EXPORT_TOKEN;
  if (!redisConfigured() || !expected || expected.length < 24) return send(res, 503, { error: 'not configured' });
  try {
    if (await failures(req, 'export-auth') >= 10) return send(res, 429, { error: 'too many attempts' });
    const header = String(req.headers.authorization ?? '');
    if (!header.startsWith('Bearer ') || !sameSecret(header.slice(7), expected)) {
      await countFailure(req, 'export-auth', 600);
      res.setHeader('WWW-Authenticate', 'Bearer');
      return send(res, 401, { error: 'unauthorized' });
    }
    let body;
    try { body = jsonBody(req); } catch { return send(res, 400, { error: 'invalid JSON' }); }
    const id = String(body?.participant_id ?? '').trim().toUpperCase();
    if (!PUBLIC_ID.test(id) && !ASSIGNMENTS.some(row => row[0] === id)) return send(res, 422, { error: 'not a study code' });
    const flat = (await redis([['HGETALL', recordsKey()]]))[0] ?? [];
    const sessions = [];
    for (let i = 0; i < flat.length; i += 2) if (JSON.parse(flat[i + 1]).participant_id === id) sessions.push(flat[i]);
    if (sessions.length) await redis([['HDEL', recordsKey(), ...sessions]]);
    let slot = null;
    if (PUBLIC_ID.test(id)) {
      const all = (await redis([['HGETALL', allocationsKey()]]))[0] ?? [];
      for (let i = 0; i < all.length; i += 2) {
        const a = JSON.parse(all[i + 1]);
        if (a.participant_id === id) { slot = a.slot; await redis([['HSET', allocationsKey(), all[i], JSON.stringify({ ...a, deleted_on_request: true })]]); }
      }
    }
    return send(res, 200, { ok: true, participant_id: id, records_deleted: sessions.length, slot });
  } catch {
    return send(res, 503, { error: 'storage unavailable' });
  }
}
