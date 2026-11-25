// GET /api/study-b-export: every centrally stored Study B record, for researchers only.
//   Authorization: Bearer <EXPORT_TOKEN>   (required on every request; never accepted in the URL)
//   ?scope=study (default; main and pilot) | qa (QA codes only) | all
// Returns the same JSON as the in-app export, with each record's SHA-256 checksum and derived status (completed,
// incomplete, withdrawn, superseded, qa), so scripts/study-b-score.mjs reads it directly. The study and all scopes
// also list the public link's allocations (slot, anonymous ID, assignment), so assigned-but-never-started slots are
// counted too. Responses are never cached.
import { createHash } from 'node:crypto';
import { countFailure, failures, sameSecret, send } from './_lib/http.js';
import { redis, redisConfigured } from './_lib/redis.js';
import { SCHEMA, TEST_ALLOCATIONS, canonical, statusOf } from '../src/study-b/record-core.js';
import { recordsKey } from './study-b.js';
import { allocationsKey, cap } from './study-b-allocate.js';

export async function loadStudyB() {
  const flat = (await redis([['HGETALL', recordsKey()]]))[0] ?? [];
  const records = [];
  for (let i = 0; i < flat.length; i += 2) records.push(JSON.parse(flat[i + 1]));
  return records.sort((a, b) => a.participant_id.localeCompare(b.participant_id) || Number(a.replaced) - Number(b.replaced));
}

export default async function handler(req, res) {
  if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); return send(res, 405, { error: 'method not allowed' }); }
  const expected = process.env.EXPORT_TOKEN;
  if (!redisConfigured() || !expected || expected.length < 24) return send(res, 503, { error: 'export not configured' });
  const url = new URL(req.url ?? '/', 'http://localhost');
  if (url.searchParams.has('token')) return send(res, 400, { error: 'send the token in the Authorization header, not the URL' });
  try {
    if (await failures(req, 'export-auth') >= 10) return send(res, 429, { error: 'too many attempts' });
    const header = String(req.headers.authorization ?? '');
    if (!header.startsWith('Bearer ') || !sameSecret(header.slice(7), expected)) {
      await countFailure(req, 'export-auth', 600);
      res.setHeader('WWW-Authenticate', 'Bearer');
      return send(res, 401, { error: 'unauthorized' });
    }
    const scope = url.searchParams.get('scope') ?? 'study';
    if (!['study', 'qa', 'all'].includes(scope)) return send(res, 400, { error: 'unknown scope' });
    const records = (await loadStudyB()).filter(r => scope === 'all' || (scope === 'qa') === (r.run_type === 'qa'))
      .map(r => ({ ...r, checksum: createHash('sha256').update(canonical(r)).digest('hex'), status: statusOf(r) }));
    const flat = scope === 'qa' ? [] : (await redis([['HGETALL', allocationsKey()]]))[0] ?? [];
    const allocations = [];
    for (let i = 0; i < flat.length; i += 2) { const a = JSON.parse(flat[i + 1]); allocations.push(TEST_ALLOCATIONS[a.participant_id] ? { ...a, test: true } : a); }
    allocations.sort((a, b) => a.slot - b.slot);
    const stamp = new Date().toISOString().slice(0, 10);
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    res.setHeader('X-Robots-Tag', 'noindex');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="nudge-study-b-central-${scope}-${stamp}.json"`);
    res.statusCode = 200;
    return res.end(JSON.stringify({ schema: SCHEMA, exported_at: new Date().toISOString(), source: 'central', scope, slot_cap: cap(), allocations, records }, null, 2));
  } catch {
    return send(res, 503, { error: 'storage unavailable' });
  }
}
