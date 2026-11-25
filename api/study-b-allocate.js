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
// In one atomic step: the request's slot if it already has one (0), otherwise the next slot claimed for it (1), or
// full (2). Two copies of one request in flight at once therefore share one slot.
const CLAIM = `local s = redis.call('HGET', KEYS[1], ARGV[1])
if s then return {0, tonumber(s)} end
local n = redis.call('INCR', KEYS[2])
if n > tonumber(ARGV[2]) then return {2, n} end
redis.call('HSET', KEYS[1], ARGV[1], n)
return {1, n}`;
async function claim(request) {
  try {
    const [result] = await redis([['EVAL', CLAIM, 2, requestsKey(), slotsKey(), request, cap()]]);
    if (Array.isArray(result) && [0, 1, 2].includes(Number(result[0])) && Number.isInteger(Number(result[1]))) return { kind: Number(result[0]), slot: Number(result[1]) };
  } catch { /* scripting unavailable: fall back below */ }
  const [slot] = await redis([['INCR', slotsKey()]]);
  if (Number(slot) > cap()) return { kind: 2, slot: Number(slot) };
  const [set] = await redis([['HSETNX', requestsKey(), request, String(slot)]]);
  if (Number(set) === 1) return { kind: 1, slot: Number(slot) };
  const [mine] = await redis([['HGET', requestsKey(), request]]);
  return { kind: 0, slot: Number(mine) };
}
// The slot's allocation record, written once: whichever copy of a request gets there first sets the anonymous ID.
async function settle(slot) {
  const assignment = allocationFor(slot);
  const candidate = { participant_id: newParticipantId(), slot, sequence: assignment.sequence, baseline_topic_order: assignment.baseline_topic_order, preference_display_order: assignment.preference_display_order };
  const [, stored] = await redis([['HSETNX', allocationsKey(), String(slot), JSON.stringify(candidate)], ['HGET', allocationsKey(), String(slot)]], { atomic: true });
  return JSON.parse(stored);
}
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
    const { kind, slot } = await claim(body.request);
    if (kind === 2) return send(res, 409, { error: 'study full' });
    // Write-once per slot: the record collector checks a public record against it.
    return reply(res, await settle(slot));
  } catch {
    return send(res, 503, { error: 'storage unavailable' });
  }
}
