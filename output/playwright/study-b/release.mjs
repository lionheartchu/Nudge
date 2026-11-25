// Study B public release: the public link, allocation, recovery and central collection, without any cloud service.
// Part 1 runs the real Vercel Functions (api/study-b-allocate.js, api/study-b.js, api/study-b-export.js) against an
// in-memory emulator of the Upstash REST API. Part 2 drives the production build in Chrome with /api/* routed to the
// same handlers. Part 3 checks that no answer key or private material is reachable.
// Usage:  npm run build && npx vite preview --port 4177 --strictPort
//         PLAYWRIGHT_PATH=… node output/playwright/study-b/release.mjs [http://127.0.0.1:4177/]
// Part 3 reads the private answer key (~/.config/nudge-study/study-b-answer-key.json) if present, never prints it, and
// is skipped (and says so) without it.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const HERE = path.dirname(new URL(import.meta.url).pathname);
const ROOT = path.resolve(HERE, '../../..');
const BASE = process.argv[2] ?? 'http://127.0.0.1:4177/';
const SHOTS = path.join(HERE, 'release');
const EXPORT_TOKEN = 'test-export-token-0123456789abcdef';
const SECRET = 'test-study-b-secret-0123456789abcdefghij';
Object.assign(process.env, { UPSTASH_REDIS_REST_URL: 'https://redis.test', UPSTASH_REDIS_REST_TOKEN: 'test-redis-token', EXPORT_TOKEN, STUDY_B_SECRET: SECRET, STUDY_B_SLOTS: '40', VERCEL_ENV: 'preview' });
fs.mkdirSync(SHOTS, { recursive: true });

const checks = [];
const assert = (ok, label) => { if (!ok) throw new Error(`FAILED: ${label}`); checks.push(label); console.log(`PASS  ${label}`); };

// ---- In-memory Upstash REST emulator (only the commands the functions use) ----
const store = new Map();
let evalBroken = false;
const entry = k => { const e = store.get(k); if (e?.expires && e.expires < Date.now()) { store.delete(k); return undefined; } return e; };
const hash = k => { const e = entry(k) ?? { value: new Map() }; store.set(k, e); return e.value; };
const ops = {
  SET(k, v, ...opts) {
    const nx = opts.includes('NX'); const ex = opts.indexOf('EX');
    if (nx && entry(k)) return null;
    store.set(k, { value: String(v), expires: ex >= 0 ? Date.now() + Number(opts[ex + 1]) * 1000 : undefined });
    return 'OK';
  },
  GET: k => entry(k)?.value ?? null,
  INCR(k) { const e = entry(k) ?? { value: '0' }; e.value = String(Number(e.value) + 1); store.set(k, e); return Number(e.value); },
  HGET: (k, f) => entry(k)?.value.get(f) ?? null,
  HSET(k, ...fv) { const h = hash(k); let n = 0; for (let i = 0; i < fv.length; i += 2) { if (!h.has(fv[i])) n++; h.set(fv[i], fv[i + 1]); } return n; },
  HSETNX(k, f, v) { const h = hash(k); if (h.has(f)) return 0; h.set(f, v); return 1; },
  HLEN: k => entry(k)?.value.size ?? 0,
  HDEL(k, ...fields) { const h = entry(k)?.value; let n = 0; for (const f of fields) if (h?.delete(f)) n++; return n; },
  // The allocation's claim script (api/study-b-allocate.js CLAIM), atomic here as it is in Redis.
  EVAL(script, numkeys, requests, slots, request, cap) {
    if (evalBroken || !script.includes("redis.call('INCR'")) throw new Error('script failed');
    const s = entry(requests)?.value.get(request);
    if (s) return [0, Number(s)];
    const n = ops.INCR(slots);
    if (n > Number(cap)) return [2, n];
    hash(requests).set(request, String(n));
    return [1, n];
  },
  HGETALL: k => [...(entry(k)?.value ?? new Map())].flat(),
};
const realFetch = globalThis.fetch;
globalThis.fetch = async (input, init = {}) => {
  const url = String(input?.url ?? input);
  if (!url.startsWith('https://redis.test/')) return realFetch(input, init);
  if (init.headers?.Authorization !== 'Bearer test-redis-token') return new Response('unauthorized', { status: 401 });
  const commands = JSON.parse(init.body);
  if (!commands.every(c => c.every(x => typeof x === 'string'))) return new Response(JSON.stringify({ error: 'non-string argument' }), { status: 400 });
  return new Response(JSON.stringify(commands.map(([name, ...args]) => { try { return { result: ops[name](...args) }; } catch (e) { return { error: e.message }; } })), { status: 200 });
};

const { default: allocator } = await import(path.join(ROOT, 'api/study-b-allocate.js'));
const { default: ingest } = await import(path.join(ROOT, 'api/study-b.js'));
const { default: exporter } = await import(path.join(ROOT, 'api/study-b-export.js'));
const { default: deleter } = await import(path.join(ROOT, 'api/study-b-delete.js'));
const { signAllocation } = await import(path.join(ROOT, 'api/_lib/study-b-token.js'));
const { allocationFor, PUBLIC_ID } = await import(path.join(ROOT, 'src/study-b/record-core.js'));

async function call(handler, { method = 'POST', url = '/', headers = {}, body, ip = '10.0.0.1' } = {}) {
  const raw = body === undefined ? '' : typeof body === 'string' ? body : JSON.stringify(body);
  const req = { method, url, body, socket: { remoteAddress: ip }, headers: { 'content-type': 'application/json', 'content-length': String(Buffer.byteLength(raw)), 'x-forwarded-for': ip, ...headers } };
  const res = { statusCode: 200, headers: {}, setHeader(k, v) { this.headers[k.toLowerCase()] = v; }, end(b) { this.body = b ?? ''; } };
  await handler(req, res);
  return { status: res.statusCode, headers: res.headers, text: res.body, json: () => JSON.parse(res.body) };
}
const hex = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
const allocate = (ip, body = { v: 2, eligible: true, request: hex() }) => call(allocator, { body, ip });
const counter = () => Number(store.get('nudge:study:v1:preview:studyb:slots')?.value ?? 0);
const exportAs = (scope = 'all', token = EXPORT_TOKEN) => call(exporter, { method: 'GET', url: `/api/study-b-export?scope=${scope}`, headers: token ? { authorization: `Bearer ${token}` } : {}, ip: '10.9.0.1' });
const exported = async (scope = 'all') => (await exportAs(scope)).json();
const uuid = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const blank = () => [null, null, null, null];
const publicRecord = (a, more = {}) => ({
  schema: 'nudge-study-b/2', participant_id: a.participant_id, session_id: uuid(1), entry: 'public', slot: a.slot, attempt: 1, restart_reason: null, prior_baseline_seen: false, prior_exposure: [],
  run_type: 'main', sequence: a.sequence, baseline_topic_order: a.baseline_topic_order, preference_display_order: a.preference_display_order,
  eligible: true, stage: 'baseline_1', stopped: false, completed: false, replaced: false, a_pre_answers: ['A', null, null, null], b_pre_answers: blank(), a_post_answers: blank(), b_post_answers: blank(),
  tool1_completed: false, tool2_completed: false, final_choice: null, durations: null, ...more,
});
const upload = (record, token, ip = '10.0.0.1') => call(ingest, { body: { v: 2, record, ...(token === undefined ? {} : { token }) }, ip });

// ---- Part 1: API ----
let issued = [];
{
  delete process.env.STUDY_B_SECRET;
  assert((await allocate('10.0.0.1')).status === 503, 'Allocate: without its signing secret the public link refuses to start (503), so nothing is allocated unsigned');
  process.env.STUDY_B_SECRET = SECRET;
  assert((await call(allocator, { method: 'GET' })).status === 405 && (await allocate('10.0.0.1', { v: 2 })).status === 422 && (await allocate('10.0.0.1', { v: 2, eligible: false })).status === 422
    && (await allocate('10.0.0.1', { v: 2, eligible: true, request: hex(), age: 24 })).status === 422 && (await allocate('10.0.0.1', { v: 2, eligible: true })).status === 422
    && (await allocate('10.0.0.1', { v: 2, eligible: true, request: 'not-a-request-id' })).status === 422, 'Allocate: POST only; it takes exactly { v: 2, eligible: true, request } (a random request ID) and nothing about the visitor');
  assert(!store.has('nudge:study:v1:preview:studyb:slots'), 'Allocate: refused requests use no slot');

  // 40 visitors at once (STUDY_B_SLOTS = 40): unique slots in order, each with its balanced assignment.
  const replies = await Promise.all(Array.from({ length: 40 }, (_, i) => allocate(`10.2.${Math.floor(i / 200)}.${i + 1}`)));
  issued = replies.map(r => r.json());
  const slots = issued.map(a => a.slot).sort((a, b) => a - b);
  assert(replies.every(r => r.status === 200) && slots.join() === Array.from({ length: 40 }, (_, i) => i + 1).join(), 'Allocate: 40 simultaneous visitors get 40 different slots, 1 to 40 (atomic, none shared or skipped)');
  assert(new Set(issued.map(a => a.participant_id)).size === 40 && issued.every(a => PUBLIC_ID.test(a.participant_id)), 'Allocate: every visitor gets a different anonymous ID (B- and 8 characters), nothing personal');
  assert(issued.every(a => { const x = allocationFor(a.slot); return x.sequence === a.sequence && x.baseline_topic_order === a.baseline_topic_order && x.preference_display_order === a.preference_display_order; }), 'Allocate: each slot carries the assignment of the shared balanced list');
  const bySlot = [...issued].sort((a, b) => a.slot - b.slot);
  const blocksOk = Array.from({ length: 10 }, (_, b) => bySlot.slice(b * 4, b * 4 + 4).map(a => a.sequence).sort().join()).every(x => x === 'A1,A2,B1,B2');
  const per = q => bySlot.filter(a => a.sequence === q);
  assert(blocksOk && ['A1', 'A2', 'B1', 'B2'].every(q => per(q).length === 10 && per(q).filter(a => a.baseline_topic_order === 'AB').length === 5 && per(q).filter(a => a.preference_display_order === 'nudge_first').length === 5),
    'Allocate: every block of 4 slots holds all four sequences; after 40 slots each sequence has 10, with 5/5 baseline orders and 5/5 preference orders');
  const full = await allocate('10.3.0.1');
  assert(full.status === 409 && full.json().error === 'study full' && (await exported('study')).allocations.length === 40, 'Allocate: past the configured cap (STUDY_B_SLOTS) the study is full (409); no extra slot is recorded');
  process.env.STUDY_B_SLOTS = '200';
  const burst = [];
  for (let i = 0; i < 11; i++) burst.push((await allocate('10.4.0.1')).status);
  assert(burst.slice(0, 10).every(s => s === 200) && burst[10] === 429, 'Allocate: one address gets at most 10 slots an hour (429 after), so a script can’t drain the list');

  // Repeats never take another slot: a retry after a lost reply, a second click, or two copies in flight at once.
  const request = hex();
  const n0 = counter();
  const first = (await allocate('10.6.0.1', { v: 2, eligible: true, request })).json();
  const again = await allocate('10.6.0.2', { v: 2, eligible: true, request });
  assert(again.status === 200 && JSON.stringify(again.json()) === JSON.stringify(first) && counter() === n0 + 1, 'Allocate: the same request again (a lost reply, a retry) gets the same slot, ID and signature; no new slot is taken');
  const twin = hex();
  const n1 = counter();
  const [t1, t2] = await Promise.all([allocate('10.6.0.3', { v: 2, eligible: true, request: twin }), allocate('10.6.0.3', { v: 2, eligible: true, request: twin })]);
  assert(t1.json().participant_id === t2.json().participant_id && t1.json().slot === t2.json().slot && counter() === n1 + 1, 'Allocate: two copies of one request in flight at once share one allocation, and only one slot is used (atomic claim)');
  evalBroken = true;
  const fallback = hex();
  const f1 = (await allocate('10.6.0.6', { v: 2, eligible: true, request: fallback })).json(), f2 = (await allocate('10.6.0.7', { v: 2, eligible: true, request: fallback })).json();
  evalBroken = false;
  assert(f1.participant_id && f1.participant_id === f2.participant_id && f1.slot === f2.slot, 'Allocate: if the claim script were unavailable, the two-step fallback still allocates and repeats get the same slot');
  process.env.STUDY_B_SLOTS = String(counter());
  assert((await allocate('10.6.0.4', { v: 2, eligible: true, request })).json().participant_id === first.participant_id && (await allocate('10.6.0.5')).status === 409, 'Allocate: once the study is full, a repeat of an earlier request still gets its own slot; a new visitor is turned away');
  process.env.STUDY_B_SLOTS = '40';

  // Uploads for the public link: only allocated, signed slots with their own assignment.
  const a = issued.find(x => x.slot === 1), b = issued.find(x => x.slot === 2);
  let r = await upload(publicRecord(a), a.token);
  assert(r.status === 200, 'Upload: a public record with its allocation’s signature is stored');
  assert((await upload(publicRecord(a, { session_id: uuid(2) }))).status === 403 && (await upload(publicRecord(a, { session_id: uuid(2) }), a.token.slice(0, -2) + 'xx')).status === 403
    && (await upload(publicRecord(a, { session_id: uuid(2) }), b.token)).status === 403, 'Upload: a public record without its signature, with a tampered one or another slot’s is refused (403)');
  const other = allocationFor(2);
  assert((await upload(publicRecord(a, { session_id: uuid(2), sequence: other.sequence === a.sequence ? 'B2' : other.sequence }), a.token)).status === 422, 'Upload: a public record whose sequence isn’t its slot’s is refused (422)');
  const ghost = { participant_id: 'B-ZZZZZZZZ', slot: 150, ...(({ sequence, baseline_topic_order, preference_display_order }) => ({ sequence, baseline_topic_order, preference_display_order }))(allocationFor(150)) };
  assert((await upload(publicRecord(ghost, { session_id: uuid(3) }), signAllocation(ghost))).status === 403, 'Upload: a validly signed slot the server never handed out is refused (403)');
  const code = { schema: 'nudge-study-b/2', participant_id: 'M01', session_id: uuid(4), entry: 'code', slot: null, attempt: 1, restart_reason: null, prior_baseline_seen: false, prior_exposure: [], run_type: 'main', sequence: 'A1', baseline_topic_order: 'AB', preference_display_order: 'nudge_first', eligible: true, stage: 'baseline_1', stopped: false, completed: false, replaced: false, a_pre_answers: blank(), b_pre_answers: blank(), a_post_answers: blank(), b_post_answers: blank(), tool1_completed: false, tool2_completed: false, final_choice: null, durations: null };
  assert((await upload(code)).status === 422, 'Upload: main participants through a retired code link (M01) are refused; the public link is their only way in');
  assert((await upload({ ...code, participant_id: 'QA1', run_type: 'qa', durations: {} }, a.token)).status === 422, 'Upload: a code record carrying a signature is refused');
  const bad = [
    ['attempt 2 without a reason', { attempt: 2 }],
    ['a first attempt claiming earlier baseline', { prior_baseline_seen: true }],
    ['a start-over after exposure', { attempt: 2, restart_reason: 'before_exposure', prior_baseline_seen: true, prior_exposure: ['nudge:A'] }],
    ['a QA restart on a main record', { attempt: 2, restart_reason: 'qa', prior_baseline_seen: true }],
    ['an unknown exposure', { attempt: 2, restart_reason: 'researcher', prior_exposure: ['gemini:A'] }],
    ['durations for main', { durations: { welcome: 3 } }],
  ];
  const statuses = [];
  for (const [, more] of bad) statuses.push((await upload(publicRecord(a, { session_id: uuid(5), ...more }), a.token)).status);
  assert(statuses.every(s => s === 422), `Upload: inconsistent attempt history and main-participant durations are refused (${bad.map(([l], i) => `${l} ${statuses[i]}`).join('; ')})`);
  // Stale and duplicate copies never overwrite a more complete record; a superseded attempt is kept, marked.
  await upload(publicRecord(a, { stage: 'baseline_2', a_pre_answers: ['A', 'B', 'C', 'D'] }), a.token);
  r = await upload(publicRecord(a), a.token);
  assert(r.json().kept === 'stored' && (await exported('study')).records.find(x => x.session_id === uuid(1)).stage === 'baseline_2', 'Upload: a late, older copy of a public record never rolls it back');
  await upload(publicRecord(a, { session_id: uuid(6), attempt: 2, restart_reason: 'before_exposure', prior_baseline_seen: true, stage: 'baseline_1' }), a.token);
  await upload(publicRecord(a, { stage: 'baseline_2', a_pre_answers: ['A', 'B', 'C', 'D'], replaced: true }), a.token);
  const mine = (await exported('study')).records.filter(x => x.participant_id === a.participant_id);
  assert(mine.length === 2 && mine.find(x => x.session_id === uuid(1)).status === 'superseded' && mine.find(x => x.session_id === uuid(6)).status === 'incomplete', 'Export: both attempts are kept: the first as superseded, the second current, with the history fields');
  // QA stays apart.
  await upload({ ...code, participant_id: 'QA2', session_id: uuid(7), run_type: 'qa', sequence: 'A2', baseline_topic_order: 'BA', preference_display_order: 'chatgpt_first', durations: {} });
  const study = await exported('study'), qa = await exported('qa'), all = await exported('all');
  assert(!study.records.some(x => x.run_type === 'qa') && qa.records.every(x => x.status === 'qa') && qa.records.length === 1 && qa.allocations.length === 0
    && all.records.length === study.records.length + 1 && study.allocations.length === counter() - 2 && study.slot_cap === 40, 'Export: scope=study has no QA, scope=qa only QA (status qa), scope=all both; the study export lists every allocated slot and the cap');
  hash('nudge:study:v1:preview:studyb:allocations').set('199', JSON.stringify({ participant_id: 'B-VZAYN5RJ', slot: 199, ...(({ sequence, baseline_topic_order, preference_display_order }) => ({ sequence, baseline_topic_order, preference_display_order }))(allocationFor(199)) }));
  const marked = (await exported('study')).allocations.find(a => a.participant_id === 'B-VZAYN5RJ');
  hash('nudge:study:v1:preview:studyb:allocations').delete('199');
  assert(marked?.test === true && !(await exported('study')).allocations.some(a => a.test), 'Export: the test allocation B-VZAYN5RJ is marked test: true (and only it)');
  assert((await exportAs('study', null)).status === 401 && (await exportAs('study', 'not-the-token-not-the-token')).status === 401, 'Export: without the researcher token, nothing (401)');
  // Withdrawal: deleting a participant's records on request.
  const del = (id, token = EXPORT_TOKEN) => call(deleter, { body: { participant_id: id }, headers: token ? { authorization: `Bearer ${token}` } : {}, ip: '10.9.2.1' });
  assert((await del(a.participant_id, null)).status === 401 && (await del(a.participant_id, 'not-the-token-not-the-token')).status === 401 && (await del('alice')).status === 422, 'Delete: only with the researcher token, and only for a study code');
  const before = (await exported('all')).records.filter(x => x.participant_id === a.participant_id).length;
  const gone = await del(a.participant_id.toLowerCase());
  const after = await exported('study');
  assert(before === 2 && gone.status === 200 && gone.json().records_deleted === 2 && gone.json().slot === a.slot && !after.records.some(x => x.participant_id === a.participant_id)
    && after.allocations.find(x => x.participant_id === a.participant_id)?.deleted_on_request === true && (await exported('all')).records.some(x => x.participant_id === 'QA2'), 'Delete: both attempts of the participant are removed; the slot stays counted, marked deleted_on_request; other records stay');
  const late = await upload(publicRecord(a, { session_id: uuid(8), stage: 'baseline_2' }), a.token);
  assert(late.status === 200 && late.json().kept === 'deleted' && !(await exported('study')).records.some(x => x.participant_id === a.participant_id), 'Delete: a later upload from that participant’s browser is accepted and dropped (nothing stored)');
  assert([...store.keys()].filter(k => k.includes(':studyb:')).every(k => /^nudge:study:v1:preview:studyb:(records|slots|allocations|requests)$/.test(k)), 'Storage: the slot counter, allocations, request IDs and records live under this environment’s namespace');
}

// ---- Part 2: the participant pages (production build) ----
const { chromium, devices } = await import(process.env.PLAYWRIGHT_PATH ?? 'playwright');
const browser = await chromium.launch({ channel: 'chrome' });
process.env.STUDY_B_SLOTS = '200'; // room for the browser scenarios; the cap itself was checked in Part 1
let mode = 'ok';
const allocCalls = [];
const pageErrors = [];
const bodies = [];
let clients = 0;
async function newPage(options = { viewport: { width: 1440, height: 900 } }) {
  const ip = `10.5.0.${++clients}`;
  const context = await browser.newContext({ reducedMotion: 'reduce', ...options });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(BASE).origin });
  await context.route('https://chatgpt.com/**', route => route.fulfill({ status: 200, contentType: 'text/html', body: '<title>ChatGPT (stub)</title>' }));
  await context.route('**/api/**', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.pathname === '/api/study-b-allocate') allocCalls.push(ip);
    if (mode === '503' && url.pathname === '/api/study-b-allocate') return route.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"storage unavailable"}' });
    if (mode === 'lost' && url.pathname === '/api/study-b-allocate') {
      // The server allocates, but the reply never reaches the browser.
      await call(allocator, { method: 'POST', url: url.pathname, headers: request.headers(), body: request.postData() ?? undefined, ip });
      return route.abort('connectionreset');
    }
    const handler = { '/api/study-b': ingest, '/api/study-b-export': exporter, '/api/study-b-allocate': allocator }[url.pathname];
    if (!handler) return route.fulfill({ status: 404, body: 'not found' });
    const r = await call(handler, { method: request.method(), url: url.pathname + url.search, headers: request.headers(), body: request.postData() ?? undefined, ip });
    if (url.pathname !== '/api/study-b-export') bodies.push(r.text);
    return route.fulfill({ status: r.status, headers: r.headers, body: r.text });
  });
  const page = await context.newPage();
  page.on('pageerror', e => pageErrors.push(e.message));
  return { context, page };
}
const stageOf = page => page.locator('[data-stage]').getAttribute('data-stage');
const local = page => page.evaluate(() => JSON.parse(localStorage.getItem('nudge-study-b-v1') ?? 'null'));
const current = async page => { const s = await local(page); return s?.public ? s.records[s.active[s.public.participant_id]] : null; };
const button = (page, name) => page.getByRole('button', { name, exact: true });
const until = async (fn, label, ms = 8000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await fn()) return true; await new Promise(r => setTimeout(r, 100)); } throw new Error(`timed out: ${label}`); };
const centralOf = async id => (await exported('all')).records.filter(x => x.participant_id === id);
const shot = async (page, name) => { await page.mouse.move(1, 1); await page.waitForTimeout(150); await page.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: true }); };
async function open(page, url = BASE) { await page.goto(url, { waitUntil: 'networkidle' }); await page.locator('h1').first().waitFor(); }
async function eligible(page, answers = [true, true, true]) {
  const groups = page.locator('.sb-yesno');
  for (let i = 0; i < 3; i++) await groups.nth(i).getByRole('radio', { name: answers[i] ? 'Yes' : 'No' }).check();
}
async function begin(page) {
  await eligible(page);
  await page.getByRole('checkbox', { name: 'I agree to take part.' }).check();
  await page.getByRole('button', { name: /Begin the study/ }).click();
  await page.locator('[data-stage="baseline_1"]').waitFor();
}
async function walk(page, stop = 'done') {
  for (let s = await stageOf(page); s !== stop && s !== 'done'; s = await stageOf(page)) {
    if (/baseline|post/.test(s)) {
      // A set may reopen part-way (after a refresh): answer from the current question to the last, then submit.
      for (;;) {
        await page.locator('.sb-question input[value="A"]').check();
        if (await button(page, 'Submit answers').count()) { await button(page, 'Submit answers').click(); break; }
        await button(page, 'Next question').click();
      }
    } else if (s.endsWith('_intro')) await page.getByRole('button', { name: /^Start with/ }).click();
    else if (s === 'tool1' || s === 'tool2') {
      if (await page.locator('.sb-task').getAttribute('data-tool') === 'nudge') await page.locator('.option').first().locator('.option-pay').click(); else await page.locator('.sb-choice').first().click();
      await page.getByRole('button', { name: /Finish topic/ }).first().click();
      await page.locator('.sb-confirm').getByRole('button', { name: 'Finish topic' }).click();
    } else if (s === 'preference') { await page.locator('.sb-preference .sb-choice').first().click(); await button(page, 'Submit').click(); }
    await page.waitForFunction(prev => document.querySelector('[data-stage]')?.getAttribute('data-stage') !== prev, s);
  }
}

// A. The public link, eligibility and consent, allocation, Previous, refresh, completion and a return visit.
{
  const { context, page } = await newPage();
  await open(page);
  assert(await page.title() === 'Financial decisions study' && await page.locator('h1').first().innerText() === 'Financial decisions study' && await page.getByText('Can you take part?').isVisible(), 'Public link: one URL opens the study welcome, no code needed');
  const consentText = (await page.locator('.sb-consent-text').innerText()).replace(/\s+/g, ' ');
  assert(['A Cornell Tech course project (TECH 5900 Product Studio) by Nudge Team 621', 'sw2496@cornell.edu', 'zz944@cornell.edu', 'as4639@cornell.edu', 'not your name or your ChatGPT conversation', 'Vercel and Upstash', 'deleted within 90 days after the course ends', 'sign in to your own account', 'Voluntary and unpaid', 'email us the study code shown at the end'].every(t => consentText.includes(t))
    && !/IRB|approved|exempt/i.test(consentText), 'Consent: team and course, the three contacts, what is recorded and where, 90-day deletion, ChatGPT sign-in, voluntary and unpaid, deletion by study code; no ethics-approval claim');
  const beginButton = page.getByRole('button', { name: /Begin the study/ });
  await eligible(page);
  assert(await beginButton.isDisabled(), 'Public link: Begin stays disabled until consent is given');
  await shot(page, '1440-public-welcome');
  const before = allocCalls.length;
  await page.getByRole('checkbox', { name: 'I agree to take part.' }).check();
  await beginButton.click();
  await page.locator('[data-stage="baseline_1"]').waitFor();
  const s = await local(page);
  const r = await current(page);
  const slot = allocationFor(s.public.slot);
  assert(allocCalls.length === before + 1 && PUBLIC_ID.test(r.participant_id) && r.entry === 'public' && r.slot === s.public.slot && r.attempt === 1 && r.eligible === true && r.durations === null
    && r.sequence === slot.sequence && r.baseline_topic_order === slot.baseline_topic_order && r.preference_display_order === slot.preference_display_order, `Public link: Begin allocates once: anonymous ID, slot ${r.slot} with its assignment (${r.sequence}), eligible, no durations`);
  // Previous within an unsubmitted set
  await page.locator('.sb-question input[value="A"]').check();
  await button(page, 'Next question').click();
  await page.locator('.sb-question input[value="B"]').check();
  await button(page, 'Previous').click();
  await page.locator('.sb-question input[value="C"]').check();
  const first = r.baseline_topic_order === 'AB' ? 'a_pre_answers' : 'b_pre_answers';
  assert((await current(page))[first].join() === 'C,B,,', 'Quiz: Previous returns to an earlier question in an unsubmitted set, and the corrected answer is saved');
  await page.reload({ waitUntil: 'networkidle' });
  const again = await current(page);
  assert(await stageOf(page) === 'baseline_1' && again.session_id === r.session_id && again[first].join() === 'C,B,,' && (await local(page)).public.participant_id === r.participant_id && allocCalls.length === before + 1,
    'Refresh: the same ID, slot, session, step and answers come back; nothing is allocated again');
  await walk(page);
  await until(async () => await page.locator('.sb-handoff').getAttribute('data-upload') === 'sent', 'public submitted');
  const [stored] = await centralOf(r.participant_id);
  assert((await page.locator('[data-contact]').innerText()).includes('want your answers deleted') && (await page.locator('[data-contact] a').count()) === 3, 'End page: whom to email with the study code for questions or deletion');
  assert(stored.completed && stored.status === 'completed' && stored.final_choice && stored.entry === 'public' && stored.slot === r.slot && (await page.locator('main').innerText()).includes(`Study code ${r.participant_id}`),
    'Completion: the record reaches the collector as completed; the end page shows the anonymous code and needs no download');
  await shot(page, '1440-public-done');
  await open(page);
  assert(await page.locator('h1').first().innerText() === 'Thank you for participating.' && allocCalls.length === before + 1, 'Return visit: this browser shows the thank-you page again and never allocates a second slot (other devices can’t be detected)');
  await context.close();
}

// B. Start over before exposure, then Retry/Resume after exposure; submitted answers never reset.
{
  const { context, page } = await newPage();
  await open(page);
  await begin(page);
  const first = await current(page);
  await page.locator('.sb-question input[value="D"]').check();
  assert(await button(page, 'Start over').isVisible() && await button(page, 'Having trouble?').count() === 0, 'Before a tool: “Start over” is offered (and no retry)');
  await button(page, 'Start over').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Keep going' }).click();
  assert((await current(page)).session_id === first.session_id, 'Start over: Keep going changes nothing');
  await walk(page, 'tool1_intro');
  assert(await button(page, 'Start over').isVisible(), 'Start over: still offered on the tool introduction (no tool used yet)');
  await button(page, 'Start over').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Start over' }).click();
  await page.locator('[data-stage="baseline_1"]').waitFor();
  const second = await current(page);
  const all = (await local(page)).records;
  assert(second.session_id !== first.session_id && second.attempt === 2 && second.restart_reason === 'before_exposure' && second.prior_baseline_seen && second.prior_exposure.length === 0
    && second.participant_id === first.participant_id && second.slot === first.slot && second.sequence === first.sequence && all[first.session_id].replaced && all[first.session_id].stage === 'tool1_intro',
  'Start over: attempt 2 at the first questions with the same ID and allocation, recorded as baseline already seen; attempt 1 is kept, marked replaced');
  await until(async () => (await centralOf(first.participant_id)).length === 2, 'both attempts central');
  const central = await centralOf(first.participant_id);
  assert(central.find(x => x.attempt === 1).status === 'superseded' && central.find(x => x.attempt === 2).status === 'incomplete', 'Start over: the collector holds both attempts (superseded and current)');
  await walk(page, 'tool1');
  assert(await button(page, 'Start over').count() === 0 && await button(page, 'Having trouble?').isVisible() && await button(page, 'Stop study').isVisible(), 'After exposure: no start over; “Having trouble?” and Stop study remain');
  const timer = () => page.locator('.sb-timer').innerText();
  await page.waitForTimeout(2500);
  const shown = await timer();
  const tool = await page.locator('.sb-task').getAttribute('data-tool');
  if (tool === 'nudge') await page.locator('.option').first().locator('.option-pay').click(); else await page.locator('.sb-choice').first().click();
  await button(page, 'Having trouble?').click();
  await shot(page, '1440-trouble');
  await page.getByRole('dialog').getByRole('button', { name: 'Resume' }).click();
  assert(await stageOf(page) === 'tool1' && /^Your choice/.test(await page.locator('.sb-actionbar p').innerText()), 'Having trouble → Resume: back to the task exactly as it was');
  const pre = await current(page);
  await button(page, 'Having trouble?').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Retry current task' }).click();
  const after = await current(page);
  const secs = t => { const [m, s] = t.split(' ')[0].split(':').map(Number); return m * 60 + s; };
  assert(await stageOf(page) === 'tool1' && secs(await timer()) <= secs(shown) && JSON.stringify(after) === JSON.stringify(pre), `Having trouble → Retry: the task reloads, the timer keeps running (${shown} → ${await timer()}), the record is unchanged`);
  await page.waitForFunction(() => document.activeElement?.tagName === 'H1', null, { timeout: 2000 }).catch(() => {});
  const focused = await page.evaluate(() => `${document.activeElement?.tagName}.${document.activeElement?.className}`);
  assert(focused.startsWith('H1'), `Having trouble → Retry: focus moves to the reloaded task’s heading (${focused})`);
  await walk(page, 'post1');
  await page.locator('.sb-question input[value="B"]').check();
  await button(page, 'Next question').click();
  const quiz = await current(page);
  await button(page, 'Having trouble?').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Retry current task' }).click();
  const retried = await current(page);
  assert(JSON.stringify(retried) === JSON.stringify(quiz) && Number(await page.locator('form[data-form]').getAttribute('data-index')) === 1, 'Having trouble → Retry on a post-test: saved answers stay, it reopens at the first unanswered question');
  const submitted = ['a_pre_answers', 'b_pre_answers'].map(k => retried[k].join());
  assert(submitted.every(x => x === 'A,A,A,A'), 'Recovery never resets a submitted baseline');
  await context.close();
}

// C. Withdrawal: Stop keeps its confirmation; the record is withdrawn; a return visit shows the stopped page.
{
  const { context, page } = await newPage();
  await open(page);
  await begin(page);
  const r = await current(page);
  await button(page, 'Stop study').click();
  assert(await page.getByRole('dialog').getByRole('heading', { name: 'Stop the study?' }).isVisible(), 'Stop: still asks for confirmation');
  await page.getByRole('dialog').getByRole('button', { name: 'Stop the study' }).click();
  await until(async () => (await centralOf(r.participant_id))[0]?.status === 'withdrawn', 'withdrawn central');
  await open(page);
  assert(await page.locator('h1').first().innerText() === 'You’ve stopped the study' && await page.getByText('QA session').count() === 0, 'Withdrawal: recorded as withdrawn; a return visit shows the stopped page (no restart for participants)');
  await context.close();
}

// D. Not eligible, allocation failure, full, retired code, and phones.
{
  let { context, page } = await newPage();
  await open(page);
  const before = allocCalls.length;
  await eligible(page, [true, false, true]);
  assert(await page.locator('[data-ineligible]').isVisible() && await page.getByRole('button', { name: /Begin the study/ }).count() === 0 && allocCalls.length === before && (await local(page)) === null,
    'Not eligible: a polite end, no Begin, no allocation and nothing stored');
  await shot(page, '1440-ineligible');
  await eligible(page);
  mode = '503';
  await page.getByRole('checkbox', { name: 'I agree to take part.' }).check();
  await page.getByRole('button', { name: /Begin the study/ }).click();
  await until(async () => (await page.locator('.sb-stage-actions .sb-status').innerText()).includes('couldn’t start'), 'start failure message');
  assert((await local(page))?.public === undefined && await page.getByRole('button', { name: /Begin the study/ }).isEnabled(), 'Allocation unavailable: the page says so and lets the visitor try again; nothing is assigned locally');
  mode = 'ok';
  await page.getByRole('button', { name: /Begin the study/ }).click();
  await page.locator('[data-stage="baseline_1"]').waitFor();
  assert(Boolean((await local(page)).public), 'Allocation unavailable: trying again once it’s back starts the study');
  await context.close();

  ({ context, page } = await newPage());
  await open(page);
  await eligible(page);
  await page.getByRole('checkbox', { name: 'I agree to take part.' }).check();
  const n0 = counter();
  mode = 'lost';
  await page.getByRole('button', { name: /Begin the study/ }).click();
  await until(async () => (await page.locator('.sb-stage-actions .sb-status').innerText()).includes('couldn’t start'), 'lost reply message');
  mode = 'ok';
  await page.getByRole('button', { name: /Begin the study/ }).click();
  await page.locator('[data-stage="baseline_1"]').waitFor();
  const kept = (await local(page)).public;
  const issuedHere = (await exported('study')).allocations.filter(a => a.slot > n0);
  assert(counter() === n0 + 1 && issuedHere.length === 1 && issuedHere[0].participant_id === kept.participant_id, 'A lost reply, then Begin again: the participant gets the slot the server already gave them; only one slot is used');
  await context.close();

  ({ context, page } = await newPage());
  const issuedSoFar = (await exported('study')).allocations.length;
  process.env.STUDY_B_SLOTS = String(issuedSoFar);
  await open(page);
  await eligible(page);
  await page.getByRole('checkbox', { name: 'I agree to take part.' }).check();
  await page.getByRole('button', { name: /Begin the study/ }).click();
  await page.getByRole('heading', { name: 'This study is full' }).waitFor();
  assert(await page.locator('h1').first().innerText() === 'This study is full' && (await local(page))?.public === undefined, 'Full: at the cap the visitor sees that the study is full; nothing is assigned or stored');
  process.env.STUDY_B_SLOTS = '200';
  await open(page, `${BASE}study-b?p=M07`);
  assert(await page.locator('h1').first().innerText() === 'This link is no longer used', 'A retired main code (M07) points to the public link');
  await context.close();

  ({ context, page } = await newPage({ ...devices['iPhone 13'] }));
  const calls = allocCalls.length;
  await open(page);
  assert(await page.locator('[data-device="handheld"]').isVisible() && await page.getByText('Answer two short sets of questions').isVisible() && await page.getByRole('button', { name: /Begin the study/ }).count() === 0
    && await page.locator('.sb-yesno').count() === 0 && allocCalls.length === calls && await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Phone: the introduction is readable, then it asks for a laptop or desktop; no eligibility questions, no Begin, no allocation');
  await shot(page, '390-public-phone');
  await open(page, `${BASE}study-b?p=QA1&fresh=1`);
  assert(await page.getByRole('button', { name: /Begin the study/ }).isVisible(), 'Phone: QA codes still run on a phone');
  await context.close();
}
assert(pageErrors.length === 0, `No page errors${pageErrors.length ? `: ${pageErrors.join(' | ')}` : ''}`);
await browser.close();

// ---- Part 3: no answer key or private material is reachable ----
{
  const dist = path.join(ROOT, 'dist');
  const files = [];
  const walkDir = d => fs.readdirSync(d, { withFileTypes: true }).forEach(e => (e.isDirectory() ? walkDir(path.join(d, e.name)) : files.push(path.join(d, e.name))));
  walkDir(dist);
  assert(!files.some(f => f.endsWith('.map')), 'Build: no source maps are published');
  const text = files.filter(f => /\.(js|css|html|json|txt|md)$/.test(f)).map(f => fs.readFileSync(f, 'utf8')).join('\n');
  assert(!/Try the interactive demo|link-test|Your payment plan/.test(text), 'Build: only Study B is in the bundle (no product or Study A code)');
  const probes = ['docs/Nudge_Experiments_2_3_Protocol_for_Claude.md', 'scripts/study-b-score.mjs', 'src/study-b/record-core.js', 'api/study-b.js', '.env', 'README.md'];
  const served = [];
  for (const p of probes) { const r = await realFetch(new URL(p, BASE)); const body = await r.text(); served.push(!(r.status === 404 || body.includes('<div id="root">'))); }
  assert(served.every(x => !x), 'Preview server: the protocol, scripts, sources, API code and .env are never served (index page or 404 only)');
  const keyFile = path.join(os.homedir(), '.config', 'nudge-study', 'study-b-answer-key.json');
  if (fs.existsSync(keyFile)) {
    const keys = JSON.parse(fs.readFileSync(keyFile, 'utf8')).keys;
    const found = source => Object.entries(keys).filter(([, k]) => new RegExp(`(?<![A-Za-z])${k.join('[\'"\\s,|/·-]*')}(?![A-Za-z])`).test(source)).map(([form]) => form);
    assert(!found(text).length, 'Build: no answer-key sequence appears anywhere in the published files (letters never printed)');
    assert(!found(bodies.join('\n')).length, 'Network: no allocation or upload response contains an answer-key sequence');
  } else console.log('SKIP  answer-key scan: the private key file is not on this machine');
}

console.log(`\nPASSED ${checks.length} Study B release checks`);
