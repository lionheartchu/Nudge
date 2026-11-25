// POST /api/study-b-allocate: the public link's allocation. After consent and the eligibility questions, the browser
// asks once for a slot; the server takes the next one atomically (Redis INCR), so concurrent visitors never share a
// slot, and returns an anonymous participant ID with the slot's balanced assignment (record-core.js allocationFor),
// signed. Nothing about the visitor is stored. Slots are never recycled. The recruitment cap is STUDY_B_SLOTS
// (default 20, at most MAX_SLOTS) until the team sets the stopping rule.
// Idempotent: each browser sends one random request ID. A repeat of the same request (a lost reply, a retry, a second
// tab) gets the same slot, ID and signature back instead of a new slot.
import { countFailure, jsonBody, overLimit, send } from './_lib/http.js';
import { key, redis, redisConfigured } from './_lib/redis.js';
import { newParticipantId, signAllocation, tokenConfigured } from './_lib/study-b-token.js';
import { MAX_SLOTS, allocationFor } from '../src/study-b/record-core.js';

export const slotsKey = () => key('studyb', 'slots');
export const allocationsKey = () => key('studyb', 'allocations');
export const requestsKey = () => key('studyb', 'requests');
const REQUEST = /^[0-9a-f]{32}$/;
const reply = (res, allocation) => send(res, 200, { ...allocation, token: signAllocation(allocation) });
async function issued(request) {
  const [slot] = await redis([['HGET', requestsKey(), request]]);
  if (!slot) return null;
  const [stored] = await redis([['HGET', allocationsKey(), String(slot)]]);
  return stored ? JSON.parse(stored) : null;
}
export const cap = () => Math.min(MAX_SLOTS, Math.max(1, Number.parseInt(process.env.STUDY_B_SLOTS ?? '20', 10) || 20));

export default async function handler(req, res) {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return send(res, 405, { error: 'method not allowed' }); }
  if (!redisConfigured() || !tokenConfigured()) return send(res, 503, { error: 'collection not configured' });
  let body;
  try { body = jsonBody(req); } catch { return send(res, 400, { error: 'invalid JSON' }); }
  if (!body || typeof body !== 'object' || Object.keys(body).sort().join() !== 'eligible,request,v' || body.v !== 2 || body.eligible !== true || !REQUEST.test(String(body.request))) return send(res, 422, { error: 'unexpected payload' });
  try {
    // A request already served gets its own allocation again, whatever the cap is now.
    const earlier = await issued(body.request);
    if (earlier) return reply(res, earlier);
    if (await overLimit(req, 'studyb-allocate', 10, 3600)) { await countFailure(req, 'studyb-allocate-limited', 3600); return send(res, 429, { error: 'too many requests' }); }
    const [slot] = await redis([['INCR', slotsKey()]]);
    if (Number(slot) > cap()) return send(res, 409, { error: 'study full' });
    const assignment = allocationFor(Number(slot));
    const allocation = { participant_id: newParticipantId(), slot: Number(slot), sequence: assignment.sequence, baseline_topic_order: assignment.baseline_topic_order, preference_display_order: assignment.preference_display_order };
    // Write-once per slot (the record collector checks a public record against it) and per request. If the same
    // request was served meanwhile (two copies in flight at once), that allocation wins; this slot stays listed as
    // allocated and unused.
    const [, claimed] = await redis([['HSETNX', allocationsKey(), String(allocation.slot), JSON.stringify(allocation)], ['HSETNX', requestsKey(), body.request, String(allocation.slot)]], { atomic: true });
    if (Number(claimed) === 0) return reply(res, (await issued(body.request)) ?? allocation);
    return reply(res, allocation);
  } catch {
    return send(res, 503, { error: 'storage unavailable' });
  }
}
