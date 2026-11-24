// Study B central submission: API and end-to-end checks without any cloud service.
// Part 1 runs the real Vercel Functions (api/study-b.js, api/study-b-export.js) against an in-memory emulator of the
// Upstash REST API. Part 2 drives the production build (vite preview) in Chrome with /api/* routed to those same
// handlers: automatic submission, the end-page states and fallback, retries, timing, researcher retrieval, scoring.
// Usage:  npm run build && npx vite preview --port 4177 --strictPort
//         PLAYWRIGHT_PATH=… node output/playwright/study-b/central.mjs [http://127.0.0.1:4177/]
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const HERE = path.dirname(new URL(import.meta.url).pathname);
const ROOT = path.resolve(HERE, '../../..');
const BASE = process.argv[2] ?? 'http://127.0.0.1:4177/';
const SHOTS = path.join(HERE, 'central');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'nudge-study-b-central-'));
const EXPORT_TOKEN = 'test-export-token-0123456789abcdef';
Object.assign(process.env, { UPSTASH_REDIS_REST_URL: 'https://redis.test', UPSTASH_REDIS_REST_TOKEN: 'test-redis-token', EXPORT_TOKEN, VERCEL_ENV: 'preview' });
fs.mkdirSync(SHOTS, { recursive: true });

const checks = [];
const assert = (ok, label) => { if (!ok) throw new Error(`FAILED: ${label}`); checks.push(label); console.log(`PASS  ${label}`); };
const norm = text => (text ?? '').replace(/\s+/g, ' ').trim();

// ---- In-memory Upstash REST emulator (only the commands the functions use) ----
const store = new Map();
let redisDown = false;
const entry = k => { const e = store.get(k); if (e?.expires && e.expires < Date.now()) { store.delete(k); return undefined; } return e; };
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
  HSET(k, ...fv) { const e = entry(k) ?? { value: new Map() }; let n = 0; for (let i = 0; i < fv.length; i += 2) { if (!e.value.has(fv[i])) n++; e.value.set(fv[i], fv[i + 1]); } store.set(k, e); return n; },
  HLEN: k => entry(k)?.value.size ?? 0,
  HGETALL: k => [...(entry(k)?.value ?? new Map())].flat(),
};
const realFetch = globalThis.fetch;
globalThis.fetch = async (input, init = {}) => {
  const url = String(input?.url ?? input);
  if (!url.startsWith('https://redis.test/')) return realFetch(input, init);
  if (redisDown) return new Response('down', { status: 503 });
  if (init.headers?.Authorization !== 'Bearer test-redis-token') return new Response('unauthorized', { status: 401 });
  const commands = JSON.parse(init.body);
  if (!commands.every(c => c.every(x => typeof x === 'string'))) return new Response(JSON.stringify({ error: 'non-string argument' }), { status: 400 });
  return new Response(JSON.stringify(commands.map(([name, ...args]) => ({ result: ops[name](...args) }))), { status: 200 });
};

const { default: ingest } = await import(path.join(ROOT, 'api/study-b.js'));
const { default: exporter } = await import(path.join(ROOT, 'api/study-b-export.js'));
const { canonical } = await import(path.join(ROOT, 'src/study-b/record-core.js'));

async function call(handler, { method = 'POST', url = '/', headers = {}, body, ip = '10.0.0.1' } = {}) {
  const raw = body === undefined ? '' : typeof body === 'string' ? body : JSON.stringify(body);
  const req = { method, url, body, socket: { remoteAddress: ip }, headers: { 'content-type': 'application/json', 'content-length': String(Buffer.byteLength(raw)), 'x-forwarded-for': ip, ...headers } };
  const res = { statusCode: 200, headers: {}, setHeader(k, v) { this.headers[k.toLowerCase()] = v; }, end(b) { this.body = b ?? ''; } };
  await handler(req, res);
  return { status: res.statusCode, headers: res.headers, text: res.body, json: () => JSON.parse(res.body) };
}
const exportAs = (query = '', token = EXPORT_TOKEN, ip = '10.9.0.1') => call(exporter, { method: 'GET', url: `/api/study-b-export${query}`, headers: token ? { authorization: `Bearer ${token}` } : {}, ip });
const exported = async (scope = 'all') => (await exportAs(`?scope=${scope}`)).json().records;
const sha = record => createHash('sha256').update(canonical(record)).digest('hex');
const uuid = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const blank = () => [null, null, null, null];
const rec = (more = {}) => ({
  schema: 'nudge-study-b/2', participant_id: 'QA1', session_id: uuid(1), entry: 'code', slot: null, attempt: 1, restart_reason: null, prior_baseline_seen: false, prior_exposure: [], run_type: 'qa', sequence: 'A1', baseline_topic_order: 'AB', preference_display_order: 'nudge_first',
  eligible: true, stage: 'baseline_1', stopped: false, completed: false, replaced: false, a_pre_answers: ['A', null, null, null], b_pre_answers: blank(), a_post_answers: blank(), b_post_answers: blank(),
  tool1_completed: false, tool2_completed: false, final_choice: null, durations: { welcome: 12 }, ...more,
});
const post = (record, ip = '10.0.0.1') => call(ingest, { body: { v: 2, record }, ip });

// ---- Part 1: API ----
{
  let r = await post(rec());
  assert(r.status === 200 && r.json().kept === 'received' && r.headers['cache-control'].includes('no-store'), 'API: a valid record is stored (no-store response)');
  r = await post(rec());
  assert(r.status === 200 && (await exported()).length === 1, 'API: a repeated upload stores nothing new (one record per session)');
  await post(rec({ stage: 'tool1', a_pre_answers: ['A', 'B', 'C', 'D'], b_pre_answers: ['A', 'B', 'C', 'D'], durations: { welcome: 12, baseline_1: 90, baseline_2: 80, tool1_intro: 5 } }));
  r = await post(rec());
  const kept = (await exported())[0];
  assert(r.status === 200 && r.json().kept === 'stored' && kept.stage === 'tool1' && kept.b_pre_answers.join() === 'A,B,C,D', 'API: a late, older copy never rolls a session back (the furthest-along copy is kept)');
  assert((await post(rec({ participant_id: 'QA2', sequence: 'A2', baseline_topic_order: 'BA', preference_display_order: 'chatgpt_first' }))).status === 409, 'API: a session cannot be claimed by another code (409, never merged)');
  const stopped = rec({ session_id: uuid(2), participant_id: 'P02', run_type: 'pilot', sequence: 'B1', baseline_topic_order: 'BA', preference_display_order: 'nudge_first', durations: null, stopped: true });
  assert((await post(stopped)).status === 200 && (await exported('study')).some(x => x.participant_id === 'P02' && x.stopped && x.status === 'withdrawn'), 'API: a stopped record is stored and exported as withdrawn');

  const { durations: _drop, ...withoutDurations } = rec({ session_id: uuid(3) });
  assert((await post(withoutDurations)).status === 200 && (await exported()).find(x => x.session_id === uuid(3)).durations === null, 'API: a record saved before durations existed is stored with durations null');

  const bad = [
    ['extra field', rec({ session_id: uuid(9), institution: 'chase' })],
    ['missing field', (({ final_choice, ...x }) => x)(rec({ session_id: uuid(9) }))],
    ['schema', rec({ session_id: uuid(9), schema: 'nudge-study-b/1' })],
    ['unknown code', rec({ session_id: uuid(9), participant_id: 'M21' })],
    ['a name as code', rec({ session_id: uuid(9), participant_id: 'alice' })],
    ['forged sequence', rec({ session_id: uuid(9), sequence: 'B2' })],
    ['forged run type', rec({ session_id: uuid(9), run_type: 'main' })],
    ['forged preference order', rec({ session_id: uuid(9), preference_display_order: 'chatgpt_first' })],
    ['durations for main', rec({ session_id: uuid(9), participant_id: 'M01', run_type: 'main' })],
    ['unknown duration stage', rec({ session_id: uuid(9), durations: { chat: 30 } })],
    ['negative duration', rec({ session_id: uuid(9), durations: { welcome: -1 } })],
    ['fractional duration', rec({ session_id: uuid(9), durations: { welcome: 1.5 } })],
    ['clock time as duration', rec({ session_id: uuid(9), durations: { welcome: Date.now() } })],
    ['answer letter', rec({ session_id: uuid(9), a_pre_answers: ['E', null, null, null] })],
    ['free text answer', rec({ session_id: uuid(9), a_pre_answers: ['I think B', null, null, null] })],
    ['answer count', rec({ session_id: uuid(9), a_pre_answers: ['A'] })],
    ['stage', rec({ session_id: uuid(9), stage: 'chat' })],
    ['flag type', rec({ session_id: uuid(9), stopped: 'yes' })],
    ['preference value', rec({ session_id: uuid(9), final_choice: 'other_genai' })],
    ['completed before done', rec({ session_id: uuid(9), completed: true })],
    ['session id', rec({ session_id: 'not-a-session' })],
  ];
  const results = [];
  for (const [label, record] of bad) results.push([label, (await post(record, '10.0.1.1')).status]);
  results.push(['top-level field', (await call(ingest, { body: { v: 2, record: rec({ session_id: uuid(9) }), localStorage: {} }, ip: '10.0.1.1' })).status]);
  results.push(['version', (await call(ingest, { body: { v: 1, record: rec({ session_id: uuid(9) }) }, ip: '10.0.1.1' })).status]);
  assert(results.every(([, s]) => s === 422) && !(await exported()).some(x => x.session_id === uuid(9) || x.session_id === 'not-a-session'), `API: invalid records refused and nothing stored (${results.map(([l, s]) => `${l} ${s}`).join(', ')})`);
  assert((await call(ingest, { body: '{"v":1,', ip: '10.0.1.2' })).status === 400, 'API: malformed JSON → 400');
  assert((await call(ingest, { body: { v: 2, record: rec() }, headers: { 'content-length': '9000' }, ip: '10.0.1.3' })).status === 413, 'API: oversized request → 413');
  assert((await call(ingest, { method: 'GET', ip: '10.0.1.4' })).status === 405, 'API: only POST is accepted on /api/study-b');
  let limited = 0;
  for (let i = 0; i < 125; i++) if ((await post(rec(), '10.0.2.1')).status === 429) limited++;
  assert(limited === 5, `API: rate limit per client (${limited} of 125 rapid requests refused with 429)`);
  redisDown = true;
  r = await post(rec(), '10.0.1.5');
  redisDown = false;
  assert(r.status === 503 && r.json().error === 'storage unavailable', 'API: storage outage → 503 (the browser retries)');
  const saved = { ...process.env };
  delete process.env.UPSTASH_REDIS_REST_URL;
  r = await post(rec(), '10.0.1.6');
  const notConfiguredExport = await exportAs('', EXPORT_TOKEN, '10.9.9.9');
  Object.assign(process.env, saved);
  assert(r.status === 503 && r.json().error === 'collection not configured' && notConfiguredExport.status === 503, 'API: without storage configured, ingest and export answer 503 "not configured" (the browser falls back to the download)');
  assert([...store.keys()].filter(k => k.includes(':studyb:')).every(k => k === 'nudge:study:v1:preview:studyb:records'), 'API: records live in one hash, namespaced per Vercel environment and apart from Study A');

  // Export
  assert((await exportAs('', null, '10.9.1.1')).status === 401, 'Export: no token → 401');
  assert((await exportAs('', 'wrong-token-wrong-token-wrong', '10.9.1.2')).status === 401, 'Export: wrong token → 401');
  assert((await call(exporter, { method: 'GET', url: `/api/study-b-export?token=${EXPORT_TOKEN}`, ip: '10.9.1.3' })).status === 400, 'Export: a token in the URL is refused');
  assert((await call(exporter, { method: 'POST', ip: '10.9.1.4' })).status === 405, 'Export: only GET');
  for (let i = 0; i < 10; i++) await exportAs('', 'wrong-token-wrong-token-wrong', '10.9.2.1');
  assert((await exportAs('', EXPORT_TOKEN, '10.9.2.1')).status === 429, 'Export: 10 failed attempts lock the client out (429), even with the right token');
  r = await exportAs('?scope=study');
  const body = r.json();
  assert(r.status === 200 && r.headers['cache-control'].includes('no-store') && r.headers['content-disposition'].startsWith('attachment; filename="nudge-study-b-central-study-') && body.schema === 'nudge-study-b/2' && body.source === 'central', 'Export: JSON attachment, never cached');
  assert(body.records.every(x => x.run_type !== 'qa') && (await exported('all')).some(x => x.run_type === 'qa'), 'Export: scope=study (default) leaves out QA codes; scope=all includes them');
  assert(body.records.every(({ checksum, status, ...x }) => checksum === sha(x) && status), 'Export: every record carries its SHA-256 checksum over the canonical record, and its derived status');
  assert((await exportAs('?scope=everything')).status === 400, 'Export: an unknown scope → 400');
  store.clear();
}

// ---- Part 2: the production build in Chrome ----
const { chromium } = await import(process.env.PLAYWRIGHT_PATH ?? 'playwright');
const browser = await chromium.launch({ channel: 'chrome' });
let mode = 'ok';
const posted = [];
const offsite = [];
const pageErrors = [];
let clients = 0;
async function newPage(viewport = { width: 1440, height: 900 }) {
  const ip = `10.1.0.${++clients}`; // one client address per participant, as in the field
  const context = await browser.newContext({ viewport, acceptDownloads: true, reducedMotion: 'reduce' });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(BASE).origin });
  await context.route('**/api/**', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (mode === 'network') return route.abort('internetdisconnected');
    if (mode === '404') return route.fulfill({ status: 404, body: 'not found' });
    if (mode === '503') return route.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"storage unavailable"}' });
    const handler = { '/api/study-b': ingest, '/api/study-b-export': exporter }[url.pathname];
    if (!handler) return route.fulfill({ status: 404, body: 'not found' });
    if (request.method() === 'POST') posted.push(request.postDataJSON());
    const r = await call(handler, { method: request.method(), url: url.pathname + url.search, headers: request.headers(), body: request.postData() ?? undefined, ip });
    return route.fulfill({ status: r.status, headers: r.headers, body: r.text });
  });
  const page = await context.newPage();
  page.on('pageerror', e => pageErrors.push(e.message));
  page.on('request', r => { if (!r.url().startsWith(new URL(BASE).origin)) offsite.push(r.url()); });
  return { context, page };
}
const go = async (page, query) => { await page.goto(`${BASE}study-b${query}`, { waitUntil: 'networkidle' }); await page.locator('h1').first().waitFor(); };
const stageOf = page => page.locator('[data-stage]').getAttribute('data-stage');
const local = (page, code) => page.evaluate(c => { const s = JSON.parse(localStorage.getItem('nudge-study-b-v1')); return s.records[s.active[c]]; }, code);
const button = (page, name) => page.getByRole('button', { name, exact: true });
const shot = async (page, name) => { await page.mouse.move(1, 1); await page.waitForTimeout(150); await page.screenshot({ path: path.join(SHOTS, `${name}.png`) }); };
const central = async code => (await exported()).filter(x => x.participant_id === code && !x.replaced);
const until = async (fn, label, ms = 8000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await fn()) return true; await new Promise(r => setTimeout(r, 100)); } throw new Error(`timed out: ${label}`); };

// Walks the participant flow (answer A everywhere), optionally stopping before a stage, with a hook per stage.
async function walk(page, { until: stop = 'done', onStage } = {}) {
  for (let s = await stageOf(page); s !== stop && s !== 'done'; s = await stageOf(page)) {
    if (onStage) await onStage(s);
    if (s === 'welcome') { await page.getByRole('checkbox').check(); await page.getByRole('button', { name: /Begin the study/ }).click(); }
    else if (/baseline|post/.test(s)) {
      for (let q = 0; q < 4; q++) { await page.locator('.sb-question input[value="A"]').check(); await (q < 3 ? button(page, 'Next question') : button(page, 'Submit answers')).click(); }
    } else if (s.endsWith('_intro')) await page.getByRole('button', { name: /^Start with/ }).click();
    else if (s === 'tool1' || s === 'tool2') {
      if (await page.locator('.sb-task').getAttribute('data-tool') === 'nudge') await page.locator('.option').first().getByRole('radio').check(); else await page.locator('.sb-choice').first().click();
      await page.getByRole('button', { name: /Finish topic/ }).first().click();
      await page.locator('.sb-confirm').getByRole('button', { name: 'Finish topic' }).click();
    } else if (s === 'preference') { await page.locator('.sb-preference .sb-choice').first().click(); await button(page, 'Submit').click(); }
    await page.waitForFunction(prev => document.querySelector('[data-stage]')?.getAttribute('data-stage') !== prev, s);
  }
}

// A. Pilot P01 (B2) end to end: automatic submission, timing, the submitted end page, researcher retrieval.
{
  const { context, page } = await newPage();
  await page.clock.install();
  await go(page, '?p=P01');
  await walk(page, { onStage: async s => { if (s === 'tool1') await page.clock.fastForward('05:00'); if (s === 'baseline_1') await page.clock.fastForward('02:00'); } });
  assert(await page.locator('h1').first().innerText() === 'Thank you for participating.', 'P01: the participant reaches the end page');
  await until(async () => await page.locator('.sb-handoff').getAttribute('data-upload') === 'sent', 'P01 submitted');
  const end = norm(await page.locator('.sb-handoff').innerText());
  assert(end.startsWith('Your answers have been submitted. You can close this tab.') && !end.includes('Last step') && await page.getByRole('button', { name: /Download a copy/ }).isVisible(), 'P01: the end page confirms submission; the download stays available as a copy');
  await shot(page, '1440-done-submitted');
  const mine = await local(page, 'P01');
  const [stored] = await central('P01');
  const { checksum, status: _status, ...storedRecord } = stored;
  assert(canonical(storedRecord) === canonical(mine) && stored.completed && stored.final_choice && checksum.startsWith(await page.locator('[data-receipt]').innerText()), 'P01: the researcher export holds exactly the browser record, completed, and its checksum matches the on-screen receipt');
  assert(Object.keys(stored.durations).length === 10 && stored.durations.tool1 >= 300 && stored.durations.baseline_1 >= 120 && Object.values(stored.durations).every(Number.isInteger), `P01: stage durations measure time spent (tool 1 ${stored.durations.tool1}s after 5 minutes, baseline 1 ${stored.durations.baseline_1}s after 2)`);
  const keys = new Set(posted.flatMap(b => Object.keys(b)));
  const recordKeys = new Set(posted.flatMap(b => Object.keys(b.record)));
  assert([...keys].join() === 'v,record,token' && posted.every(b => b.v === 2 && b.token === null) && !recordKeys.has('timers') && !recordKeys.has('checksum') && recordKeys.size === 26,
    'Uploads carry only { v: 2, record, token } (no token for a code link) with the 26 schema-2 record fields (no timers, clock times or chat)');
  assert(posted.length < 60, `Uploads are coalesced (${posted.length} requests for a whole session)`);
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Download a copy/ }).click()]);
  const copyFile = path.join(TMP, 'P01-copy.json'); await download.saveAs(copyFile);
  assert(JSON.parse(fs.readFileSync(copyFile, 'utf8')).records[0].checksum === checksum, 'P01: the downloaded copy is the same record as the submitted one');
  await go(page, '?researcher=1');
  const row = norm(await page.locator('.sb-table tr', { hasText: 'P01' }).innerText());
  assert(row.includes('Completed · submitted'), 'Researcher view: the record is marked submitted');
  await shot(page, '1440-researcher');
  await context.close();
}

// B. Pilot P04, stopped mid-study: submitted as stopped. (Main codes are retired on the public release; public-link
// participants, who never have durations, are covered by release.mjs.)
{
  const { context, page } = await newPage();
  await go(page, '?p=P04');
  await walk(page, { until: 'tool1' });
  await button(page, 'Stop study').click();
  await page.locator('.sb-confirm').getByRole('button', { name: 'Stop the study' }).click();
  await until(async () => await page.locator('.sb-handoff').getAttribute('data-upload') === 'sent', 'P04 submitted');
  const [m02] = await central('P04');
  assert(m02.stopped && !m02.completed && m02.stage === 'tool1' && Number.isInteger(m02.durations?.baseline_1) && m02.a_pre_answers.join() === 'A,A,A,A', 'P04: a stopped pilot session is submitted with its answers, stage and stage durations');
  assert(norm(await page.locator('h1').first().innerText()) === 'You’ve stopped the study' && norm(await page.locator('.sb-handoff').innerText()).startsWith('Your answers have been submitted.'), 'P04: the stopped page confirms submission too');
  await context.close();
}

// C. A dropped connection mid-study and a closed tab: everything arrives on the next visit.
{
  const { context, page } = await newPage();
  mode = 'network';
  await go(page, '?p=P05');
  await walk(page, { until: 'tool1_intro' });
  assert(!(await central('P05')).length, 'P05: offline, nothing reaches the collector');
  mode = 'ok';
  await page.goto('about:blank');
  await go(page, '?p=P05');
  await until(async () => (await central('P05'))[0]?.stage === 'tool1_intro', 'P05 resent');
  const [m03] = await central('P05');
  assert(m03.b_pre_answers.join() === 'A,A,A,A' && m03.a_pre_answers.join() === 'A,A,A,A', 'P05: reopening the link sends the progress made offline');
  await context.close();
}

// D. Storage outage at the end: "Submitting…", then the download fallback, then submitted once it recovers.
{
  const { context, page } = await newPage();
  await page.clock.install();
  await go(page, '?p=QA3&fresh=1');
  await walk(page, { until: 'preference' });
  mode = '503';
  await walk(page);
  assert(await page.locator('.sb-handoff').getAttribute('data-upload') === 'pending' && norm(await page.locator('.sb-handoff').innerText()) === 'Submitting your answers…', 'QA3: while the collector is down, the end page first says it is submitting');
  await shot(page, '1440-done-submitting');
  await page.clock.fastForward('00:09');
  await page.locator('.sb-handoff h2').waitFor();
  const fallback = norm(await page.locator('.sb-handoff').innerText());
  assert(fallback.includes('Last step: send your study record') && fallback.includes('couldn’t be submitted yet') && await page.getByRole('button', { name: /Download study record/ }).isVisible(), 'QA3: after 8 seconds without success, the download fallback appears (and it keeps trying)');
  await shot(page, '1440-done-retrying');
  mode = 'ok';
  await page.clock.fastForward('01:00');
  await until(async () => await page.locator('.sb-handoff').getAttribute('data-upload') === 'sent', 'QA3 submitted after recovery', 15000);
  assert((await central('QA3'))[0]?.completed === true, 'QA3: once the collector recovers, the retry submits the record and the page says so');
  await context.close();
}

// E. No collector (404, like the current production site): the download handoff, as before.
{
  mode = '404';
  const { context, page } = await newPage();
  await go(page, '?p=QA4&fresh=1');
  await walk(page);
  await page.locator('.sb-handoff h2').waitFor();
  assert(await page.locator('.sb-handoff').getAttribute('data-upload') === 'unavailable' && norm(await page.locator('.sb-handoff').innerText()).includes('Your answers are saved only in this browser.'), 'QA4: without a collector the end page shows the download-and-send handoff');
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Download study record/ }).click()]);
  const fallbackFile = path.join(TMP, 'QA4.json'); await download.saveAs(fallbackFile);
  assert(JSON.parse(fs.readFileSync(fallbackFile, 'utf8')).records[0].completed, 'QA4: the fallback file holds the completed record');
  await shot(page, '1440-done-no-collector');
  await context.close();
  mode = 'ok';
}

// F. 390 px end page.
{
  const { context, page } = await newPage({ width: 390, height: 844 });
  await go(page, '?p=QA1&fresh=1');
  await walk(page);
  await until(async () => await page.locator('.sb-handoff').getAttribute('data-upload') === 'sent', 'QA1 submitted');
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), '390: the submitted end page has no horizontal overflow');
  await shot(page, '390-done-submitted');
  await context.close();
}
assert(!pageErrors.length, `No page errors (${pageErrors.join(' | ') || 'none'})`);
assert(!offsite.length, `The participant pages contact nothing but this site (${offsite.join(', ') || 'none'})`);
await browser.close();

// ---- Part 3: researcher retrieval feeds the offline scorer ----
{
  const file = path.join(TMP, 'central-all.json');
  fs.writeFileSync(file, (await exportAs('?scope=all')).text);
  const out = path.join(TMP, 'scored');
  const report = execFileSync('node', [path.join(ROOT, 'scripts/study-b-score.mjs'), '--out', out, file, path.join(TMP, 'P01-copy.json')], { encoding: 'utf8' });
  assert(report.includes('Checksum mismatches: 0') && !report.includes('differs between'), 'Scorer: the central export verifies (no checksum mismatches) and merges with the participant’s copy');
  const timing = report.split('### Pilot timing')[1] ?? '';
  assert(/- P01: \d+(\.\d)? min in total, \d+(\.\d)? min with the tools/.test(timing) && timing.includes('Completed sessions: 1'), 'Scorer: the report lists the pilot session’s total and tool minutes');
  const csv = fs.readFileSync(path.join(out, fs.readdirSync(out).find(f => f.endsWith('.csv'))), 'utf8').split('\n');
  assert(csv[0].includes('minutes_total') && csv[0].includes('minutes_tools'), 'Scorer CSV: minutes per session');
}

console.log(`\nPASSED ${checks.length} Study B central-submission checks`);
