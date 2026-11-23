// GET /api/study-export: every centrally stored study session, for researchers only.
//   Authorization: Bearer <EXPORT_TOKEN>   (required on every request; never accepted in the URL)
//   ?format=json (default) | summary-csv | events-csv
//   ?scope=all (default; QA code 999 included, marked testSession) | study (participant codes 01–20 only)
// The formats match the in-app researcher exports. Responses are never cached.
import { exportCSV, exportJSON, exportSummaryCSV } from '../src/connect/study-core.js';
import { countFailure, failures, sameSecret, send } from './_lib/http.js';
import { key, redis, redisConfigured } from './_lib/redis.js';

const pairs = flat => Object.fromEntries(Array.from({ length: (flat?.length ?? 0) / 2 }, (_, i) => [flat[2 * i], flat[2 * i + 1]]));

export async function loadRecords() {
  const ids = (await redis([['SMEMBERS', key('sessions')]]))[0] ?? [];
  const records = [];
  for (let i = 0; i < ids.length; i += 50) {
    const chunk = ids.slice(i, i + 50);
    const results = await redis(chunk.flatMap(id => [['HGETALL', key('session', id)], ['HGETALL', key('events', id)]]));
    chunk.forEach((sessionId, j) => {
      const meta = pairs(results[2 * j]);
      const session = { sessionId, participantId: meta.participantId, variant: meta.variant, assignment: meta.assignment, startedAt: meta.startedAt };
      if (meta.closedAt) Object.assign(session, { closedAt: meta.closedAt, closedReason: meta.closedReason });
      if (meta.syncedAt) session.syncedAt = meta.syncedAt;
      if (meta.collectionWave) session.collectionWave = meta.collectionWave;
      const events = Object.values(pairs(results[2 * j + 1])).map(json => JSON.parse(json)).sort((a, b) => a.seq - b.seq)
        .map(e => ({ sessionId, variant: session.variant, ...e }));
      records.push({ session, events });
    });
  }
  return records.sort((a, b) => String(a.session.startedAt).localeCompare(String(b.session.startedAt)));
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
    const scope = url.searchParams.get('scope') ?? 'all';
    const format = url.searchParams.get('format') ?? 'json';
    if (!['all', 'study'].includes(scope) || !['json', 'summary-csv', 'events-csv'].includes(format)) return send(res, 400, { error: 'unknown format or scope' });
    let records = await loadRecords();
    if (scope === 'study') records = records.filter(r => r.session.participantId !== '999');
    const stamp = new Date().toISOString().slice(0, 10);
    const [body, type, ext] = format === 'json' ? [exportJSON(records), 'application/json', 'json']
      : format === 'summary-csv' ? [exportSummaryCSV(records), 'text/csv', 'summary.csv'] : [exportCSV(records), 'text/csv', 'events.csv'];
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    res.setHeader('X-Robots-Tag', 'noindex');
    res.setHeader('Content-Type', `${type}; charset=utf-8`);
    res.setHeader('Content-Disposition', `attachment; filename="nudge-central-${scope}-${stamp}.${ext}"`);
    res.statusCode = 200;
    return res.end(body);
  } catch {
    return send(res, 503, { error: 'storage unavailable' });
  }
}
