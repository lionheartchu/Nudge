// Central collection against a real deployment (preview or production) with real storage. QA code 999 only on
// production. Token and preview bypass are read like scripts/study-export.mjs does, and never printed.
// Usage: PLAYWRIGHT_PATH=… node output/playwright/connect-flow/central-live.mjs https://<deployment> [--second=20]
//   --second: a second code for the two-device check, allowed only off the production domain (preview data is
//   stored in its own namespace). Production uses two separate 999 sessions instead.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const args = process.argv.slice(2);
const BASE = (args.find(a => !a.startsWith('--')) ?? '').replace(/\/+$/, '') + '/';
const PRODUCTION = ['nudge-study.vercel.app', 'nudge-study-a.vercel.app'].includes(new URL(BASE).hostname);
const second = args.find(a => a.startsWith('--second='))?.split('=')[1] ?? '999';
if (PRODUCTION && second !== '999') throw new Error('Only QA code 999 may be used on production.');
const secret = (envName, file) => process.env[envName]?.trim() || (fs.existsSync(path.join(os.homedir(), '.config/nudge-study', file)) ? fs.readFileSync(path.join(os.homedir(), '.config/nudge-study', file), 'utf8').trim() : '');
const token = secret('EXPORT_TOKEN', 'export-token');
const bypass = secret('VERCEL_BYPASS', 'preview-bypass');
if (!token) throw new Error('No export token available (EXPORT_TOKEN or ~/.config/nudge-study/export-token).');
const protect = bypass ? { 'x-vercel-protection-bypass': bypass } : {};

const checks = [];
const assert = (ok, label) => { if (!ok) throw new Error(`FAILED: ${label}`); checks.push(label); console.log(`PASS  ${label}`); };
const api = (route, init = {}) => fetch(new URL(route, BASE), { ...init, cache: 'no-store', headers: { ...protect, ...(init.headers ?? {}) } });
const exportJson = async (scope = 'all') => {
  const r = await api(`api/study-export?format=json&scope=${scope}`, { headers: { Authorization: `Bearer ${token}` } });
  if (!r.ok) throw new Error(`export HTTP ${r.status}`);
  return (await r.json()).sessions;
};
const centralFor = async id => (await exportJson()).find(s => s.summary.sessionId === id);
async function waitCentral(id, predicate, label, timeout = 20000) {
  const until = Date.now() + timeout;
  for (;;) {
    const s = await centralFor(id);
    if (s && predicate(s)) return s;
    if (Date.now() > until) throw new Error(`FAILED: timed out waiting for ${label}`);
    await new Promise(r => setTimeout(r, 1000));
  }
}
const names = s => s.events.map(e => e.event);

const { chromium } = await import(process.env.PLAYWRIGHT_PATH ?? 'playwright');
const browser = await chromium.launch({ channel: 'chrome' });
async function device(code) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, acceptDownloads: true, extraHTTPHeaders: bypass ? { ...protect, 'x-vercel-set-bypass-cookie': 'true' } : {} });
  const page = await context.newPage();
  const errors = [], bodies = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('request', r => { if (r.url().endsWith('/api/study') && r.postData()) bodies.push(r.postData()); });
  await page.goto(`${BASE}link-test?p=${code}`, { waitUntil: 'networkidle' });
  return { context, page, errors, bodies };
}
const btn = (page, name) => page.getByRole('button', { name, exact: true });
const settle = page => page.waitForTimeout(700);
const local = page => page.evaluate(() => {
  const s = JSON.parse(sessionStorage.getItem('nudge-linking-session-v2') ?? 'null');
  const log = JSON.parse(localStorage.getItem('nudge-linking-study-v1') ?? '{}');
  return { session: s, events: log[s.sessionId]?.events ?? [] };
});

// 11. The endpoints refuse what they should.
assert((await api('api/study-export?format=json')).status === 401, '11. Export without a token → 401');
assert((await api('api/study-export?format=json', { headers: { Authorization: 'Bearer not-the-token-not-the-token' } })).status === 401, '11. Export with a wrong token → 401');
assert((await api(`api/study-export?token=x`)).status === 400, '11. Export with a token in the URL → 400');
const bad = { v: 1, session: { sessionId: '00000000-0000-4000-8000-000000000001', participantId: '21', variant: 'A', assignment: 'random', startedAt: new Date().toISOString() }, events: [{ seq: 1, event: 'onboarding_started', timestamp: new Date().toISOString() }] };
assert((await api('api/study', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(bad) })).status === 422, '11. Upload with an invalid participant code → 422');
assert((await api('api/study', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...bad, session: { ...bad.session, participantId: '999' }, events: [{ ...bad.events[0], event: 'password_entered' }] }) })).status === 422, '11. Upload with an unknown event → 422');
assert((await api('api/study', { method: 'GET' })).status === 405, '11. Upload endpoint accepts POST only');

// 1–6, 12. A full P999 connect path.
const a = await device('999');
let mine = await local(a.page);
let up = await waitCentral(mine.session.sessionId, s => s.events.length >= 2, 'new session');
assert(up.summary.participantId === '999' && up.summary.testSession && up.summary.variant === mine.session.variant, `1. P999 session ${mine.session.sessionId.slice(0, 8)} stored centrally with its A/B assignment (${up.summary.variant})`);
await btn(a.page, 'Get started').click(); await settle(a.page);
await btn(a.page, 'Continue').click(); await settle(a.page);
await a.page.getByRole('radio', { name: 'Combined view' }).check(); await btn(a.page, 'Continue').click(); await settle(a.page);
await waitCentral(mine.session.sessionId, s => s.summary.viewChoice === 'unified', '#19');
checks.push('2. #19 stored'); console.log('PASS  2. #19 choice stored centrally');
await a.page.getByRole('radio', { name: 'Understand & decide' }).check(); await btn(a.page, 'Continue').click(); await settle(a.page);
await waitCentral(mine.session.sessionId, s => s.summary.supportChoice === 'understand' && s.summary.reachedConnectIntro, '#10');
checks.push('3. #10 stored'); console.log('PASS  3. #10 choice stored centrally');
for (let i = 0; i < 2; i++) await a.page.reload({ waitUntil: 'networkidle' });
await a.page.waitForTimeout(1500);
mine = await local(a.page);
up = await centralFor(mine.session.sessionId);
assert(up.events.length === mine.events.length && new Set(up.events.map(e => e.seq)).size === up.events.length, '6. Two refreshes: central equals local, no duplicate events');
await btn(a.page, 'Get started').click(); await settle(a.page);
await btn(a.page, 'Choose your bank').click(); await settle(a.page);
await a.page.getByRole('radio', { name: 'Chase', exact: true }).check(); await btn(a.page, 'Continue').click(); await settle(a.page);
await btn(a.page, 'Continue to Chase sign-in').click(); await a.page.waitForTimeout(500);
// 7. The connection drops: kept locally, uploaded after reconnecting.
await a.page.route('**/api/study', route => route.abort('internetdisconnected'));
await a.page.getByRole('dialog').getByRole('button', { name: 'Continue', exact: true }).click(); await settle(a.page);
await a.page.waitForTimeout(1500);
mine = await local(a.page);
assert(names(mine).includes('prototype_reveal_shown') && !names(await centralFor(mine.session.sessionId)).includes('prototype_reveal_shown'), '7a. Offline: the reveal is recorded locally only, and the journey continues');
await a.page.unroute('**/api/study');
await a.page.evaluate(() => window.dispatchEvent(new Event('online')));
await waitCentral(mine.session.sessionId, s => names(s).includes('prototype_reveal_shown'), 'resync');
checks.push('7b'); console.log('PASS  7b. Back online: the missed events were uploaded automatically');
await btn(a.page, 'Continue with demo data').click(); await settle(a.page);
await btn(a.page, 'Review demo setup').click(); await settle(a.page);
await btn(a.page, 'Continue to overview').click();
await a.page.locator('#overview-title').waitFor();
mine = await local(a.page);
up = await waitCentral(mine.session.sessionId, s => s.events.length === mine.events.length, 'final events');
const shape = es => JSON.stringify(es.map(e => [e.seq, e.event, e.timestamp, e.step ?? null, e.metadata ?? null]));
assert(shape(up.events) === shape(mine.events) && up.summary.continuedToAuthorization && up.summary.demoSetupCompleted, `4–5. #18 CTA and the full journey stored; the server returns exactly the ${mine.events.length} recorded events`);
const unexpected = a.errors.filter(e => !e.includes('ERR_INTERNET_DISCONNECTED'));
assert(unexpected.length === 0, `12. Reached the Overview with no API or page errors${unexpected.length ? `: ${unexpected.join(' | ')}` : ''}`);
// 8. Earlier uploads replayed late change nothing.
const early = a.bodies.filter(b => JSON.parse(b).session.sessionId === mine.session.sessionId).slice(0, 2);
for (const body of early) assert((await api('api/study', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body })).status === 200, '8. A late, earlier upload is accepted harmlessly');
assert(shape((await centralFor(mine.session.sessionId)).events) === shape(mine.events), '8. …and the stored events are unchanged');
// 13. The participant's own file still downloads.
await a.page.goto(`${BASE}link-test?p=999&finish=1`, { waitUntil: 'networkidle' });
await a.page.waitForTimeout(800);
const savedText = (await a.page.locator('main').innerText()).includes('already saved');
const [file] = await Promise.all([a.page.waitForEvent('download'), a.page.getByRole('button', { name: /Download/ }).click()]);
const own = JSON.parse(fs.readFileSync(await file.path(), 'utf8'));
assert(savedText && own.sessions[0].events.length === mine.events.length, '13. End page says “already saved” and the JSON download still works');
const firstSession = mine.session.sessionId;
await a.context.close();

// 9. Abandon after #19 (a second, separate device).
const b = await device(second);
const sb = (await local(b.page)).session.sessionId;
await btn(b.page, 'Get started').click(); await settle(b.page);
await btn(b.page, 'Continue').click(); await settle(b.page);
await b.page.getByRole('radio', { name: 'Separate views' }).check(); await btn(b.page, 'Continue').click();
await b.page.waitForTimeout(1500);
await b.context.close();
const abandoned = await waitCentral(sb, s => s.summary.viewChoice === 'separate', 'abandoned session');
assert(abandoned.summary.lastEvent === 'support_study_started' && !abandoned.summary.reachedConnectIntro, '9. Abandoned after #19: choice and stopping point in the central export');
// 10. Two devices: two separate records.
assert(sb !== firstSession && abandoned.events.every(e => e.sessionId === sb) && abandoned.summary.participantId === second, `10. Two devices (codes 999 and ${second}): two separate central sessions`);
// 14. QA is excluded from the study export.
const study = await exportJson('study');
assert(!study.some(s => s.summary.participantId === '999'), '14. scope=study leaves out every P999 session');

await browser.close();
console.log(`\nPASSED ${checks.length} live checks on ${BASE}`);
