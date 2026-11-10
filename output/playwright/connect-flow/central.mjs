// Central collection: API and end-to-end checks without any cloud service.
// Part 1 runs the real Vercel Function code (api/study.js, api/study-export.js) against an in-memory emulator of
// the Upstash REST API. Part 2 drives the production build (vite preview) in Chrome with /api/* routed to those same
// handlers, so the client sync engine, the server validation and the export are tested together.
// Usage:  npm run build && npx vite preview --port 4176 --strictPort
//         PLAYWRIGHT_PATH=… node output/playwright/connect-flow/central.mjs [http://127.0.0.1:4176/]
import fs from 'node:fs';
import path from 'node:path';

const HERE = path.dirname(new URL(import.meta.url).pathname);
const ROOT = path.resolve(HERE, '../../..');
const BASE = process.argv[2] ?? 'http://127.0.0.1:4176/';
const EXPORT_TOKEN = 'test-export-token-0123456789abcdef';
Object.assign(process.env, { UPSTASH_REDIS_REST_URL: 'https://redis.test', UPSTASH_REDIS_REST_TOKEN: 'test-redis-token', EXPORT_TOKEN, VERCEL_ENV: 'preview' });

const checks = [];
const assert = (ok, label) => { if (!ok) throw new Error(`FAILED: ${label}`); checks.push(label); };

// ---- In-memory Upstash REST emulator (only the commands the functions use) ----
const store = new Map();
let redisDown = false;
const entry = k => { const e = store.get(k); if (e?.expires && e.expires < Date.now()) { store.delete(k); return undefined; } return e; };
const ops = {
  SET(k, v, ...opts) {
    const nx = opts.includes('NX'); const ex = opts.indexOf('EX');
    if (nx && entry(k)) return null;
    store.set(k, { type: 'string', value: String(v), expires: ex >= 0 ? Date.now() + Number(opts[ex + 1]) * 1000 : undefined });
    return 'OK';
  },
  GET: k => entry(k)?.value ?? null,
  INCR(k) { const e = entry(k) ?? { type: 'string', value: '0' }; e.value = String(Number(e.value) + 1); store.set(k, e); return Number(e.value); },
  HGET: (k, f) => entry(k)?.value.get(f) ?? null,
  HSET(k, ...fv) { const e = entry(k) ?? { type: 'hash', value: new Map() }; let n = 0; for (let i = 0; i < fv.length; i += 2) { if (!e.value.has(fv[i])) n++; e.value.set(fv[i], fv[i + 1]); } store.set(k, e); return n; },
  HSETNX(k, f, v) { const e = entry(k) ?? { type: 'hash', value: new Map() }; if (e.value.has(f)) return 0; e.value.set(f, v); store.set(k, e); return 1; },
  HGETALL: k => [...(entry(k)?.value ?? new Map())].flat(),
  SADD(k, ...m) { const e = entry(k) ?? { type: 'set', value: new Set() }; let n = 0; for (const x of m) if (!e.value.has(x)) { e.value.add(x); n++; } store.set(k, e); return n; },
  SISMEMBER: (k, m) => (entry(k)?.value.has(m) ? 1 : 0),
  SCARD: k => entry(k)?.value.size ?? 0,
  SMEMBERS: k => [...(entry(k)?.value ?? [])],
};
let redisCalls = 0;
const realFetch = globalThis.fetch;
globalThis.fetch = async (input, init = {}) => {
  const url = String(input?.url ?? input);
  if (!url.startsWith('https://redis.test/')) return realFetch(input, init);
  redisCalls++;
  if (redisDown) return new Response('down', { status: 503 });
  if (init.headers?.Authorization !== 'Bearer test-redis-token') return new Response('unauthorized', { status: 401 });
  const commands = JSON.parse(init.body);
  if (!commands.every(c => c.every(x => typeof x === 'string'))) return new Response(JSON.stringify({ error: 'non-string argument' }), { status: 400 });
  return new Response(JSON.stringify(commands.map(([name, ...args]) => ({ result: ops[name](...args) }))), { status: 200 });
};

const { default: ingest } = await import(path.join(ROOT, 'api/study.js'));
const { default: exporter, loadRecords } = await import(path.join(ROOT, 'api/study-export.js'));

// Calls a function handler with a minimal Node-style request and response, like Vercel does.
async function call(handler, { method = 'POST', url = '/', headers = {}, body, ip = '10.0.0.1' } = {}) {
  const raw = body === undefined ? '' : typeof body === 'string' ? body : JSON.stringify(body);
  const req = { method, url, body, socket: { remoteAddress: ip }, headers: { 'content-type': 'application/json', 'content-length': String(Buffer.byteLength(raw)), 'x-forwarded-for': ip, ...headers } };
  const res = { statusCode: 200, headers: {}, setHeader(k, v) { this.headers[k.toLowerCase()] = v; }, end(b) { this.body = b ?? ''; } };
  await handler(req, res);
  return { status: res.statusCode, headers: res.headers, text: res.body, json: () => JSON.parse(res.body) };
}
const exportAs = (query = '', token = EXPORT_TOKEN, ip = '10.9.0.1') => call(exporter, { method: 'GET', url: `/api/study-export${query}`, headers: token ? { authorization: `Bearer ${token}` } : {}, ip });
const central = async () => (await loadRecords());
const centralFor = async sessionId => (await central()).find(r => r.session.sessionId === sessionId);
const uuid = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const now = () => new Date().toISOString();
const upload = (sessionId, participantId, events, extra = {}) => ({ v: 1, session: { sessionId, participantId, variant: 'A', assignment: 'random', startedAt: now(), ...extra }, events });
const ev = (seq, event, more = {}) => ({ seq, event, timestamp: now(), ...more });

// ---- Part 1: API ----
{
  let r = await call(ingest, { body: upload(uuid(1), '999', [ev(1, 'onboarding_started', { step: 'entry' }), ev(2, 'consent_variant_assigned', { step: 'entry', metadata: { assignment: 'random' } })]) });
  assert(r.status === 200 && r.json().maxSeq === 2 && r.headers['cache-control'].includes('no-store'), 'API: a valid upload is stored (no-store response)');
  r = await call(ingest, { body: upload(uuid(1), '999', [ev(1, 'onboarding_started', { step: 'entry' }), ev(2, 'consent_variant_assigned', { step: 'entry', metadata: { assignment: 'random' } })]) });
  assert(r.status === 200 && (await centralFor(uuid(1))).events.length === 2, 'API: a retried upload adds nothing (idempotent by sequence number)');
  const late = ev(5, 'view_study_started', { step: 'view_choice', metadata: { order: 'unified-separate' } });
  await call(ingest, { body: upload(uuid(1), '999', [late, ev(6, 'unified_view_selected', { step: 'view_choice', metadata: { position: 'left', changes: 0, ms: 1200, order: 'unified-separate' } })]) });
  await call(ingest, { body: upload(uuid(1), '999', [ev(3, 'get_started_selected', { step: 'entry' }), ev(4, 'choice_intro_continued', { step: 'choice_intro' })]) });
  await call(ingest, { body: upload(uuid(1), '999', [ev(3, 'get_started_selected', { step: 'entry' }), ev(5, 'view_study_skipped', { step: 'view_choice' })]) });
  const r1 = await centralFor(uuid(1));
  assert(r1.events.map(e => e.seq).join() === '1,2,3,4,5,6' && r1.events[4].event === 'view_study_started' && r1.events.every(e => e.sessionId === uuid(1) && e.variant === 'A'), 'API: out-of-order and stale uploads never reorder, duplicate or overwrite stored events');
  r = await call(ingest, { body: upload(uuid(1), '07', [ev(7, 'support_study_started')]) });
  assert(r.status === 409, 'API: a session cannot be claimed by another participant code (409, never merged)');
  await call(ingest, { body: upload(uuid(1), '999', [], { variant: 'B', closedAt: now(), closedReason: 'restarted' }) });
  await call(ingest, { body: upload(uuid(1), '999', [], { closedAt: now(), closedReason: 'variant_changed' }) });
  const closedMeta = (await centralFor(uuid(1))).session;
  assert(closedMeta.variant === 'A' && closedMeta.closedReason === 'restarted', 'API: identity fields and closure are write-once (variant kept, first closure kept)');

  const bad = [
    ['participant 21', upload(uuid(2), '21', [ev(1, 'onboarding_started')])],
    ['participant 00', upload(uuid(2), '00', [ev(1, 'onboarding_started')])],
    ['participant P01', upload(uuid(2), 'P01', [ev(1, 'onboarding_started')])],
    ['a name as code', upload(uuid(2), 'alice', [ev(1, 'onboarding_started')])],
    ['unknown event', upload(uuid(2), '05', [ev(1, 'bank_password_entered')])],
    ['extra top-level field', { ...upload(uuid(2), '05', [ev(1, 'onboarding_started')]), localStorage: { anything: 1 } }],
    ['extra session field', upload(uuid(2), '05', [ev(1, 'onboarding_started')], { institution: 'chase' })],
    ['extra event field', upload(uuid(2), '05', [{ ...ev(1, 'onboarding_started'), balance: 540 }])],
    ['institution metadata key', upload(uuid(2), '05', [ev(1, 'provider_selected', { metadata: { institution: 'chase' } })])],
    ['free-text metadata value', upload(uuid(2), '05', [ev(1, 'consent_abandoned', { metadata: { via: 'Chase Bank login' } })])],
    ['sequence 0', upload(uuid(2), '05', [ev(0, 'onboarding_started')])],
    ['duplicate sequence', upload(uuid(2), '05', [ev(1, 'onboarding_started'), ev(1, 'consent_variant_assigned')])],
    ['bad timestamp', upload(uuid(2), '05', [{ seq: 1, event: 'onboarding_started', timestamp: 'yesterday' }])],
    ['bad session id', upload('not-a-session', '05', [ev(1, 'onboarding_started')])],
    ['bad variant', upload(uuid(2), '05', [ev(1, 'onboarding_started')], { variant: 'C' })],
    ['nothing to store', upload(uuid(2), '05', [])],
    ['too many events', upload(uuid(2), '05', Array.from({ length: 101 }, (_, i) => ev(i + 1, 'step_back')))],
  ];
  const results = [];
  for (const [label, body] of bad) results.push([label, (await call(ingest, { body, ip: '10.0.1.1' })).status]);
  assert(results.every(([, status]) => status === 422) && !(await centralFor(uuid(2))), `API: invalid payloads rejected and nothing stored (${results.map(([l, s]) => `${l} ${s}`).join(', ')})`);
  assert((await call(ingest, { body: '{"v":1,', ip: '10.0.1.2' })).status === 400, 'API: malformed JSON → 400');
  assert((await call(ingest, { body: upload(uuid(3), '05', [ev(1, 'onboarding_started')]), headers: { 'content-length': '40000' }, ip: '10.0.1.3' })).status === 413, 'API: oversized request → 413');
  assert((await call(ingest, { method: 'GET', ip: '10.0.1.4' })).status === 405, 'API: only POST is accepted on /api/study');
  let limited = 0;
  for (let i = 1; i <= 125; i++) if ((await call(ingest, { body: upload(uuid(1000 + i), '05', [ev(1, 'onboarding_started')]), ip: '10.0.2.1' })).status === 429) limited++;
  assert(limited === 5, `API: rate limit per client (${limited} of 125 rapid requests refused with 429)`);
  redisDown = true;
  assert((await call(ingest, { body: upload(uuid(4), '05', [ev(1, 'onboarding_started')]), ip: '10.0.1.5' })).status === 503, 'API: storage outage → 503 (the client keeps the events and retries)');
  redisDown = false;
  delete process.env.UPSTASH_REDIS_REST_URL;
  assert((await call(ingest, { body: upload(uuid(4), '05', [ev(1, 'onboarding_started')]), ip: '10.0.1.6' })).status === 503, 'API: without storage configured → 503');
  process.env.UPSTASH_REDIS_REST_URL = 'https://redis.test';
  assert([...store.keys()].every(k => k.startsWith('nudge:study:v1:preview:')), 'API: every key is namespaced per Vercel environment (preview never mixes with production)');
  assert(![...store.keys()].some(k => /10\.0\./.test(k)) && ![...store.values()].some(e => e.type !== 'string' && JSON.stringify([...e.value]).includes('10.0.')), 'API: client addresses are never stored (only hashed, expiring rate-limit counters)');

  // Export.
  assert((await exportAs('', null)).status === 401, 'Export: no token → 401');
  assert((await exportAs('', 'wrong-token-wrong-token-wrong')).status === 401, 'Export: wrong token → 401');
  assert((await call(exporter, { method: 'GET', url: `/api/study-export?token=${EXPORT_TOKEN}`, ip: '10.9.0.2' })).status === 400, 'Export: a token in the URL is refused');
  for (let i = 0; i < 10; i++) await exportAs('', 'guess-guess-guess-guess-guess', '10.9.0.3');
  assert((await exportAs('', EXPORT_TOKEN, '10.9.0.3')).status === 429, 'Export: repeated wrong tokens are locked out (429), even with the right one');
  const json = await exportAs();
  const data = json.json();
  const s1 = data.sessions.find(x => x.summary.sessionId === uuid(1));
  assert(json.status === 200 && json.headers['cache-control'].includes('no-store') && json.headers['content-disposition'].includes('attachment') && data.schema === 'nudge-linking-study/v1', 'Export JSON: authorized, attachment, never cached, same schema as the in-app export');
  assert(s1.summary.participantId === '999' && s1.summary.testSession && s1.summary.closedReason === 'restarted' && s1.summary.viewChoice === 'unified' && s1.summary.syncedAt && s1.events.length === 6, 'Export JSON: summary includes code, QA flag, replacement status, choices and upload time');
  const sumCsv = (await exportAs('?format=summary-csv')).text.split('\n');
  assert(['participantId', 'sessionId', 'variant', 'testSession', 'closedReason', 'viewChoice', 'supportChoice', 'reachedConnectIntro', 'viewedConsent', 'continuedToAuthorization', 'declinedAt', 'lastEvent', 'missingEvents', 'syncedAt'].every(k => sumCsv[0].split(',').includes(k)) && sumCsv.length - 1 === data.sessions.length, 'Export Summary CSV: one row per session with every analysis column');
  assert((await exportAs('?format=events-csv')).text.startsWith('sessionId,participantId,variant,event,timestamp,step,metadata'), 'Export Events CSV: the in-app events format');
  const studyOnly = (await exportAs('?scope=study')).json();
  assert(!studyOnly.sessions.some(x => x.summary.participantId === '999') && studyOnly.sessions.length === data.sessions.length - data.sessions.filter(x => x.summary.participantId === '999').length, 'Export: scope=study leaves out QA code 999');
  assert((await exportAs('?format=xml')).status === 400, 'Export: unknown format → 400');
  delete process.env.EXPORT_TOKEN;
  assert((await exportAs()).status === 503, 'Export: without EXPORT_TOKEN configured → 503, never open');
  process.env.EXPORT_TOKEN = EXPORT_TOKEN;
}

// Reset storage for the browser part.
store.clear();

// ---- Part 2: the production build in Chrome, /api/* served by the handlers above ----
const { chromium } = await import(process.env.PLAYWRIGHT_PATH ?? 'playwright');
const browser = await chromium.launch({ channel: 'chrome' });
let mode = 'up'; // 'up' | 'network' (connection fails) | '503'
let ipCount = 0;
const captured = [];
async function device(query, { console: watchConsole = true } = {}) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, acceptDownloads: true });
  const ip = `10.1.0.${++ipCount}`;
  const errors = [];
  await context.route('**/api/**', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (mode === 'network') return route.abort('internetdisconnected');
    if (mode === '503') return route.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"storage unavailable"}' });
    const body = request.postData() ?? undefined;
    if (url.pathname === '/api/study' && body) captured.push(body);
    const handler = url.pathname === '/api/study' ? ingest : url.pathname === '/api/study-export' ? exporter : null;
    if (!handler) return route.fulfill({ status: 404, body: 'not found' });
    const r = await call(handler, { method: request.method(), url: url.pathname + url.search, headers: { ...await request.allHeaders(), 'content-length': String(Buffer.byteLength(body ?? '')) }, body, ip });
    return route.fulfill({ status: r.status, headers: r.headers, body: r.text });
  });
  const page = await context.newPage();
  page.on('pageerror', e => errors.push(e.message));
  if (watchConsole) page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  if (query !== null) await page.goto(BASE + query, { waitUntil: 'networkidle' });
  return { context, page, errors };
}
const btn = (page, name) => page.getByRole('button', { name, exact: true });
const settle = page => page.waitForTimeout(650);
const local = page => page.evaluate(() => {
  const s = JSON.parse(sessionStorage.getItem('nudge-linking-session-v2') ?? 'null');
  const log = JSON.parse(localStorage.getItem('nudge-linking-study-v1') ?? '{}');
  return s ? { session: s, events: log[s.sessionId]?.events ?? [] } : null;
});
async function waitCentral(sessionId, predicate, label, timeout = 15000) {
  const until = Date.now() + timeout;
  for (;;) {
    const record = await centralFor(sessionId);
    if (record && predicate(record)) return record;
    if (Date.now() > until) throw new Error(`FAILED: timed out waiting for ${label}`);
    await new Promise(r => setTimeout(r, 200));
  }
}
const names = record => record.events.map(e => e.event);
const same = (a, b) => JSON.stringify(a.events.map(e => [e.seq, e.event, e.timestamp, e.step ?? null, e.metadata ?? null])) === JSON.stringify(b.events.map((e, i) => [e.seq ?? i + 1, e.event, e.timestamp, e.step ?? null, e.metadata ?? null]));

{
  // Historical local logs (from before sync) are never uploaded; old sessions stay local.
  const { context, page, errors } = await device('');
  await page.evaluate(() => localStorage.setItem('nudge-linking-study-v1', JSON.stringify({ 'old-demo-session': { session: { sessionId: '00000000-0000-4000-8000-00000000dead', participantId: '01', variant: 'A', assignment: 'random', startedAt: '2026-11-08T10:00:00.000Z' }, events: [{ sessionId: '00000000-0000-4000-8000-00000000dead', variant: 'A', event: 'onboarding_started', timestamp: '2026-11-08T10:00:00.000Z' }] } })));

  // 1. P999 starts a new session, uploaded immediately (creation and A/B assignment).
  await page.goto(BASE + 'link-test?p=999', { waitUntil: 'networkidle' });
  let mine = await local(page);
  let up = await waitCentral(mine.session.sessionId, r => r.events.length === 2, 'session creation');
  assert(up.session.participantId === '999' && up.session.variant === mine.session.variant && names(up).join() === 'onboarding_started,consent_variant_assigned', '1. P999: a new session and its A/B assignment are stored centrally at once');
  assert(!(await centralFor('00000000-0000-4000-8000-00000000dead')), 'Old local logs from before sync are never uploaded (no backfill)');

  // 2–3. #19 and #10 choices.
  await btn(page, 'Get started').click(); await settle(page);
  await btn(page, 'Continue').click(); await settle(page);
  await page.getByRole('radio', { name: 'Combined view' }).check(); await btn(page, 'Continue').click(); await settle(page);
  up = await waitCentral(mine.session.sessionId, r => names(r).includes('unified_view_selected'), '#19');
  assert(up.events.find(e => e.event === 'unified_view_selected').metadata.order, '2. #19 choice stored centrally, with its order and position');
  await page.getByRole('radio', { name: 'Understand & decide' }).check(); await btn(page, 'Continue').click(); await settle(page);
  await waitCentral(mine.session.sessionId, r => names(r).includes('understand_support_selected'), '#10');
  checks.push('3. #10 choice stored centrally');

  // 6. Refreshing never duplicates.
  for (let i = 0; i < 3; i++) await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  mine = await local(page);
  up = await centralFor(mine.session.sessionId);
  assert(up.events.length === mine.events.length && new Set(up.events.map(e => e.seq)).size === up.events.length, '6. Three refreshes: central events equal the local log, no duplicates');

  // 4. #18: the Connect intro, the bank step (no bank name), consent and the CTA.
  await btn(page, 'Get started').click(); await settle(page);
  await btn(page, 'Choose your bank').click(); await settle(page);
  await page.getByRole('radio', { name: 'Chase', exact: true }).check(); await btn(page, 'Continue').click(); await settle(page);
  await btn(page, 'Continue to Chase sign-in').click(); await page.waitForTimeout(500);
  up = await waitCentral(mine.session.sessionId, r => names(r).includes('continue_to_authorization_clicked'), '#18 CTA');
  assert(['intro_continued', 'provider_selected', 'consent_viewed', 'continue_to_authorization_clicked', 'authorization_handoff_shown'].every(n => names(up).includes(n)) && !JSON.stringify(up).toLowerCase().includes('chase'), '4. #18 funnel and the primary CTA stored centrally; no institution name anywhere');

  // 7. A temporary network failure: kept locally, uploaded when the connection returns.
  mode = 'network';
  await page.getByRole('dialog').getByRole('button', { name: 'Continue', exact: true }).click(); await settle(page);
  await page.waitForTimeout(1500);
  mine = await local(page);
  up = await centralFor(mine.session.sessionId);
  assert(names(mine).includes('prototype_reveal_shown') && !names(up).includes('prototype_reveal_shown'), '7a. Offline: the reveal is recorded locally, not yet centrally, and the journey continues');
  await btn(page, 'Continue with demo data').click(); await settle(page);
  mode = 'up';
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  up = await waitCentral(mine.session.sessionId, r => names(r).includes('demo_continue_selected'), 'resync after reconnect');
  assert(names(up).includes('prototype_reveal_shown') && names(up).includes('authorization_handoff_continued'), '7b. Back online: the missed events are uploaded automatically');

  // 12 (part). Finish the journey; the server copy matches the device exactly.
  await btn(page, 'Review demo setup').click(); await settle(page);
  await btn(page, 'Continue to overview').click();
  await page.locator('#overview-title').waitFor();
  mine = await local(page);
  up = await waitCentral(mine.session.sessionId, r => r.events.length === mine.events.length, 'final events');
  assert(same(up, mine) && (await exportAs()).json().sessions.find(x => x.summary.sessionId === mine.session.sessionId).summary.demoSetupCompleted, '5. The server returns exactly the recorded events (sequence, name, time, step, metadata)');

  // 8. Replaying an earlier upload (out of order, as a late request would) changes nothing.
  const early = captured.filter(body => JSON.parse(body).session.sessionId === mine.session.sessionId).slice(0, 3);
  for (const body of early) assert((await call(ingest, { body, ip: '10.2.0.1' })).status === 200, '8. A late, earlier snapshot is accepted harmlessly');
  const after = await centralFor(mine.session.sessionId);
  assert(early.length === 3 && same(after, mine), '8. Replaying the three earliest uploads after the final one leaves the stored events exactly as recorded');

  // 13. The participant end page: already saved, with the file as an optional copy.
  await page.goto(BASE + 'link-test?p=999&finish=1', { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  assert((await page.locator('main').innerText()).includes('already saved for the research team'), '13a. End page: says the responses are already saved');
  const [file] = await Promise.all([page.waitForEvent('download'), btn(page, 'Download a copy').click()]);
  const own = JSON.parse(fs.readFileSync(await file.path(), 'utf8'));
  assert(own.sessions.length === 1 && own.sessions[0].summary.participantId === '999' && own.sessions[0].events.length === mine.events.length, '13b. The participant JSON download still works');

  // Researcher restart: the replaced session is kept centrally, marked restarted.
  await page.goto(BASE + 'link-test?p=999&researcher=1', { waitUntil: 'networkidle' });
  assert((await page.getByRole('dialog').innerText()).includes('Uploaded'), 'Researcher panel shows this session as uploaded');
  await Promise.all([page.waitForURL(/link-test\?p=999$/), btn(page, 'Restart participant 999').click()]);
  await page.waitForLoadState('networkidle');
  const fresh = await local(page);
  await waitCentral(mine.session.sessionId, r => r.session.closedReason === 'restarted', 'restart closure');
  await waitCentral(fresh.session.sessionId, r => r.events.length === 2, 'restarted session');
  checks.push('Restart: the old session is kept centrally with closedReason restarted; the new one is separate');
  // The only expected errors are the browser's own notes about the requests failed on purpose in step 7.
  const unexpected = errors.filter(e => !e.includes('ERR_INTERNET_DISCONNECTED'));
  assert(unexpected.length === 0, `No other console or page errors${unexpected.length ? `: ${unexpected.join(' | ')}` : ''}`);
  await context.close();
}
{
  // 9. Abandonment after #19: what was recorded stays in the central export.
  const { context, page } = await device('link-test?p=05');
  const s = (await local(page)).session.sessionId;
  await btn(page, 'Get started').click(); await settle(page);
  await btn(page, 'Continue').click(); await settle(page);
  await page.getByRole('radio', { name: 'Separate views' }).check(); await btn(page, 'Continue').click();
  await page.waitForTimeout(1500); // sees #10, then closes the browser
  await context.close();
  await waitCentral(s, r => names(r).includes('separate_view_selected'), 'abandoned session');
  const row = (await exportAs()).json().sessions.find(x => x.summary.sessionId === s).summary;
  assert(row.viewChoice === 'separate' && !row.reachedConnectIntro && row.lastEvent === 'support_study_started' && row.participantId === '05', '9a. Abandoned after #19: the choice and the stopping point are in the central export');
}
{
  // 9b. Leaving within the 400 ms upload delay: the exit beacon delivers the last event (best effort).
  // Chrome sends the beacon when the tab is hidden, which happens before a tab closes or the browser is left;
  // Playwright cannot observe requests sent after a page is destroyed, so the hidden-tab path is what is tested.
  const { context, page } = await device('link-test?p=09');
  const s = (await local(page)).session.sessionId;
  await btn(page, 'Get started').click(); await settle(page);
  await btn(page, 'Continue').click(); await settle(page);
  await page.getByRole('radio', { name: 'Combined view' }).check();
  await btn(page, 'Continue').click();
  await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForTimeout(250);
  await context.close(); // gone before the regular upload would run
  const r = await waitCentral(s, x => names(x).includes('unified_view_selected'), 'exit beacon', 8000).catch(() => null);
  assert(r !== null, '9b. Leaving 250 ms after a choice: the exit beacon delivered it before the page closed');
}
{
  // 10. Two devices with different codes: separate records.
  const a = await device('link-test?p=03');
  const b = await device('link-test?p=04');
  const [sa, sb] = [(await local(a.page)).session.sessionId, (await local(b.page)).session.sessionId];
  for (const d of [a, b]) { await btn(d.page, 'Get started').click(); await settle(d.page); }
  const [ra, rb] = [await waitCentral(sa, r => names(r).includes('get_started_selected'), 'device A'), await waitCentral(sb, r => names(r).includes('get_started_selected'), 'device B')];
  assert(sa !== sb && ra.session.participantId === '03' && rb.session.participantId === '04' && ra.events.every(e => e.sessionId === sa) && rb.events.every(e => e.sessionId === sb), '10. Two devices, two codes: two separate central sessions, nothing mixed');
  // A second code in the same browser tab also stays separate.
  await a.page.goto(BASE + 'link-test?p=06', { waitUntil: 'networkidle' });
  const s6 = (await local(a.page)).session.sessionId;
  const r6 = await waitCentral(s6, r => r.events.length === 2, 'second code, same browser');
  assert(r6.session.participantId === '06' && s6 !== sa && (await centralFor(sa)).session.participantId === '03', '10. A second code in the same browser: its own central session');
  await a.context.close(); await b.context.close();
}
{
  // 11. Internal sessions and non-study codes are never uploaded.
  const before = captured.length;
  const { context, page } = await device('?experiment=linking');
  await btn(page, 'Get started').click(); await settle(page);
  await page.goto(BASE + 'link-test?p=P07', { waitUntil: 'networkidle' });
  await btn(page, 'Get started').click(); await settle(page);
  await page.waitForTimeout(800);
  assert(captured.length === before, '11. Internal sessions and codes outside 01–20/999 are never sent');
  await context.close();
}
{
  // 12. The collector is down for the whole visit: the study still reaches the Overview, nothing blocks.
  mode = '503';
  const { context, page, errors } = await device('link-test?p=08', { console: false });
  const s = (await local(page)).session.sessionId;
  await btn(page, 'Get started').click(); await settle(page);
  await btn(page, 'Continue').click(); await settle(page);
  await btn(page, 'Skip').click(); await settle(page);
  await btn(page, 'Skip').click(); await settle(page);
  await btn(page, 'Explore without connecting').click();
  await btn(page, 'Continue').waitFor({ timeout: 15000 }); await btn(page, 'Continue').click();
  await page.locator('#overview-title').waitFor();
  assert(errors.length === 0 && !(await centralFor(s)), '12. Collector down: the journey still reaches the Overview with no page errors; data waits locally');
  await page.goto(BASE + 'link-test?p=08&finish=1', { waitUntil: 'networkidle' });
  assert((await page.locator('main').innerText()).includes('Please download your study file'), '12. …and the end page then offers the download fallback');
  mode = 'up';
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  const localCount = await page.evaluate(id => JSON.parse(localStorage.getItem('nudge-linking-study-v1'))[id].events.length, s);
  const r = await waitCentral(s, x => x.events.length === localCount, 'recovery from the end page');
  assert(names(r).includes('demo_option_selected') && r.events.length === localCount, `12. Once the collector is back, the end page uploads all ${localCount} events`);
  await context.close();
}
{
  // 14. QA records are excluded from the study export.
  const all = (await exportAs()).json().sessions;
  const studyOnly = (await exportAs('?scope=study')).json().sessions;
  assert(all.some(x => x.summary.participantId === '999') && !studyOnly.some(x => x.summary.participantId === '999') && all.filter(x => x.summary.participantId === '999').every(x => x.summary.testSession), '14. P999 sessions are flagged testSession and left out of the study export');
}

await browser.close();
fs.writeFileSync(path.join(HERE, 'central-results.json'), JSON.stringify({ date: new Date().toISOString(), base: BASE, passed: checks.length, checks }, null, 2));
console.log(`PASSED ${checks.length} checks (${redisCalls} storage calls)`);
