import { createHash, timingSafeEqual } from 'node:crypto';
import { key, redis } from './redis.js';

/** JSON response that is never cached. */
export function send(res, status, body) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Robots-Tag', 'noindex');
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}

// The client address is used only as a short-lived, hashed rate-limit counter. It is never stored with study data.
const clientHash = req => {
  const forwarded = String(req.headers['x-forwarded-for'] ?? '').split(',')[0].trim();
  const ip = forwarded || String(req.headers['x-real-ip'] ?? req.socket?.remoteAddress ?? 'unknown');
  return createHash('sha256').update(`nudge-rate:${ip}`).digest('hex').slice(0, 24);
};

/** Fixed-window counter; returns true when the caller is over `limit` requests per `seconds`. */
export async function overLimit(req, bucket, limit, seconds, extra = '') {
  const counter = key('rate', bucket, clientHash(req) + extra);
  const [, count] = await redis([['SET', counter, 0, 'EX', seconds, 'NX'], ['INCR', counter]]);
  return Number(count) > limit;
}
export async function countFailure(req, bucket, seconds) {
  const counter = key('rate', bucket, clientHash(req));
  await redis([['SET', counter, 0, 'EX', seconds, 'NX'], ['INCR', counter]]);
}
export async function failures(req, bucket) {
  const [count] = await redis([['GET', key('rate', bucket, clientHash(req))]]);
  return Number(count ?? 0);
}

/** Constant-time comparison of a presented secret with the configured one. */
export function sameSecret(given, expected) {
  const a = createHash('sha256').update(String(given)).digest();
  const b = createHash('sha256').update(String(expected)).digest();
  return timingSafeEqual(a, b) && String(given).length === String(expected).length;
}

/** The request body as a parsed object, from Vercel's parsed body or the raw string. */
export function jsonBody(req) {
  const body = req.body;
  if (body && typeof body === 'object' && !Buffer.isBuffer(body)) return body;
  return JSON.parse(Buffer.isBuffer(body) ? body.toString('utf8') : String(body ?? ''));
}
