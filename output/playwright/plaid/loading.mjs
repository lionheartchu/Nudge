// The reading state of “Connect your accounts” at different account-loading speeds (Plaid stubbed, the account read
// delayed by the test). Timings come from the page itself (performance.now()): when the read returns, when the
// preparation resolves, and when Accounts connected appears.
//   Slow (1.8 s): the preparation runs while the read is in flight and still says Reading… just before it returns.
//   Fast (immediate): nothing says Reading… once the data is in.
//   Both: it resolves at once when the data arrives; rows already in focus stay so, the others come into focus
//   gradually rather than snapping; the accounts sheet follows about 280 ms later and rises in.
//   Reduced motion: no light, no resolution step, review at once.
//   npx vite preview --port 4184 --strictPort
//   PLAYWRIGHT_PATH=… node output/playwright/plaid/loading.mjs [http://127.0.0.1:4184/]
import fs from 'node:fs';
import path from 'node:path';
import { plaidFixtures } from '../../../server/plaid-fixtures.js';

const { chromium } = await import(process.env.PLAYWRIGHT_PATH ?? 'playwright');
const BASE = process.argv[2] ?? 'http://127.0.0.1:4184/';
const OUT = path.join(path.dirname(new URL(import.meta.url).pathname), 'loading');
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--disable-gpu', '--force-color-profile=srgb'] });
const checks = [];
const errors = [];
const assert = (ok, label) => { if (!ok) throw new Error(`FAILED: ${label}`); checks.push(label); console.log(`PASS  ${label}`); };
const FAKE_LINK = `window.Plaid = { create(cfg) { return { open() { setTimeout(() => cfg.onSuccess('public-sandbox-test', { institution: { name: 'First Platypus Bank' } }), 50); }, destroy() {} }; } };`;

// Records each state of the connection sheet with its time, the read's return, and the rows during resolution.
const RECORDER = () => {
  const log = window.__log = [];
  const t = () => Math.round(performance.now());
  const original = window.fetch;
  window.fetch = async (...args) => { const r = await original(...args); if (String(args[0]).includes('/api/plaid/exchange')) log.push({ at: 'data', t: t() }); return r; };
  const rows = when => [...document.querySelectorAll('.prep-row')].map(r => { const s = getComputedStyle(r); return { opacity: Number(s.opacity), filter: s.filter }; });
  let last = null;
  new MutationObserver(() => {
    const prep = document.querySelector('.optical-prep');
    const state = prep ? (prep.classList.contains('is-resolved') ? 'resolved' : 'reading') : document.querySelector('.plaid-dialog .sheet-h2')?.textContent ?? null;
    if (!state || state === last) return;
    last = state;
    const entry = { at: state, t: t(), text: prep?.innerText ?? '', entering: !!document.querySelector('.sheet-body.is-entering') };
    if (state === 'resolved') { setTimeout(() => entry.early = rows(), 60); setTimeout(() => entry.late = rows(), 230); }
    if (state === 'reading') setTimeout(() => { entry.light = getComputedStyle(document.querySelector('.prep-light') ?? document.body).display; }, 0);
    log.push(entry);
  }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
};

async function run(name, { delay, reducedMotion = 'no-preference', shots = [] }) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion });
  await context.addInitScript(RECORDER);
  await context.route('**/api/plaid/status', r => r.fulfill({ json: { configured: true } }));
  await context.route('**/api/plaid/link-token', r => r.fulfill({ json: { linkToken: 'link-sandbox-test' } }));
  await context.route('**/api/plaid/exchange', async r => { await new Promise(done => setTimeout(done, delay)); return r.fulfill({ json: plaidFixtures().alex.snapshot }); });
  await context.route('https://cdn.plaid.com/**', r => r.fulfill({ contentType: 'application/javascript', body: FAKE_LINK }));
  const page = await context.newPage();
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Try sample data', exact: true }).first().click();
  await page.locator('.accounts-source').getByRole('button', { name: 'Connect your accounts' }).click();
  await page.getByRole('button', { name: 'Continue to Plaid', exact: true }).click();
  for (const [ms, label] of shots) { await page.waitForTimeout(ms); await page.screenshot({ path: path.join(OUT, `${name}-${label}.png`) }); }
  await page.locator('.plaid-dialog h2', { hasText: 'Accounts connected' }).waitFor({ timeout: 10000 });
  await page.waitForTimeout(300);
  const log = await page.evaluate(() => window.__log);
  await context.close();
  const at = state => log.find(e => e.at === state);
  return { log, at };
}

const focused = rows => rows?.length === 3 && rows.every(r => r.opacity === 1 && r.filter === 'none');

// ---- Slow: 1.8 s
{
  const { at } = await run('slow', { delay: 1800, shots: [[900, '1-reading'], [1020, '2-resolving'], [500, '3-connected']] });
  const [reading, data, resolved, connected] = [at('reading'), at('data'), at('resolved'), at('Accounts connected')];
  assert(reading && data && data.t - reading.t >= 1700 && reading.text.includes('Reading…'), `Slow: the preparation shows for the whole read (${data.t - reading.t} ms)`);
  assert(resolved && resolved.t - data.t <= 60 && !resolved.text.includes('Reading…') && !resolved.text.includes('Checking…') && resolved.text.includes('Read') && resolved.text.includes('Checked'), `Slow: it resolves as the data arrives (${resolved.t - data.t} ms after), and nothing says Reading… any more`);
  assert(focused(resolved.early) && focused(resolved.late), 'Slow: rows already in focus stay in focus through the resolution (no flicker back to blur)');
  const exit = connected.t - resolved.t;
  assert(exit >= 250 && exit <= 420 && connected.entering, `Slow: Accounts connected follows ${exit} ms later and rises in`);
}
// ---- Fast: immediate
{
  const { log, at } = await run('fast', { delay: 0 });
  const [reading, data, resolved, connected] = [at('reading'), at('data'), at('resolved'), at('Accounts connected')];
  assert(reading && data && resolved && resolved.t - data.t <= 60 && !resolved.text.includes('Reading…'), `Fast: the preparation resolves as soon as the data is in (read took ${data.t - reading.t} ms)`);
  assert(focused(resolved.late) && resolved.early.some(r => r.opacity < 1), 'Fast: rows that hadn’t started come into focus over the resolution, not in a snap');
  const exit = connected.t - resolved.t;
  assert(exit >= 250 && exit <= 420 && connected.t - data.t <= 480 && connected.entering, `Fast: Accounts connected ${connected.t - data.t} ms after the data; no processing is shown beyond that`);
  assert(log.filter(e => e.at === 'reading').length === 1, 'Fast: the preparation never returns to Reading…');
}
// ---- Reduced motion
{
  const { at } = await run('reduced', { delay: 600, reducedMotion: 'reduce' });
  const [reading, data, resolved, connected] = [at('reading'), at('data'), at('resolved'), at('Accounts connected')];
  assert(reading?.light === 'none' && !resolved && connected.t - data.t <= 80, `Reduced motion: no light and no resolution step; Accounts connected ${connected.t - data.t} ms after the data`);
}

await browser.close();
assert(errors.length === 0, `No console or page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);
console.log(`\n${checks.length} checks passed · frames in ${path.relative(process.cwd(), OUT)}`);
