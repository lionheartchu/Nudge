// Reading the accounts after Plaid Link closes (Plaid stubbed, the account read delayed by the test). Plaid Link
// shows its own progress, so Nudge adds no staged sequence: a quick read goes straight to Accounts connected, and a
// slow one shows one quiet progress line until the data is in. Timings come from the page (performance.now()).
//   Fast (immediate): no reading state at all; Accounts connected right after the data.
//   Slow (1.8 s): nothing for the first 300 ms, then "Reading your accounts…" with a progress line; Accounts
//   connected as soon as the data is in, with nothing held back.
//   Reduced motion: the progress line doesn't move.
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

// Records when the read returns and each state of the connection sheet, with its time.
const RECORDER = () => {
  const log = window.__log = [];
  const t = () => Math.round(performance.now());
  const original = window.fetch;
  window.fetch = async (...args) => {
    if (String(args[0]).includes('/api/plaid/exchange')) log.push({ at: 'asked', t: t() });
    const r = await original(...args);
    if (String(args[0]).includes('/api/plaid/exchange')) log.push({ at: 'data', t: t() });
    return r;
  };
  let last = null;
  new MutationObserver(() => {
    const progress = document.querySelector('.plaid-dialog .sheet-progress');
    const state = progress ? 'reading' : document.querySelector('.plaid-dialog .sheet-h2')?.textContent ?? null;
    if (!state || state === last) return;
    last = state;
    log.push({ at: state, t: t(), staged: document.querySelectorAll('.prep-row, .optical-prep').length, moving: progress ? getComputedStyle(progress.firstElementChild).animationName : null });
  }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
};

async function run(name, { delay, reducedMotion = 'no-preference' }) {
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
  if (delay > 600) { await page.locator('.sheet-progress').waitFor({ timeout: 5000 }); await page.screenshot({ path: path.join(OUT, `${name}-reading.png`) }); }
  await page.locator('.plaid-dialog h2', { hasText: 'Accounts connected' }).waitFor({ timeout: 10000 });
  await page.waitForTimeout(150);
  const log = await page.evaluate(() => window.__log);
  await context.close();
  return state => log.find(e => e.at === state);
}

// ---- Fast
{
  const at = await run('fast', { delay: 0 });
  const [data, reading, connected] = [at('data'), at('reading'), at('Accounts connected')];
  assert(data && connected && !reading && connected.t - data.t <= 100, `Fast: no reading state; Accounts connected ${connected.t - data.t} ms after the data`);
}
// ---- Slow
{
  const at = await run('slow', { delay: 1800 });
  const [asked, data, reading, connected] = [at('asked'), at('data'), at('reading'), at('Accounts connected')];
  assert(reading && reading.t - asked.t >= 250 && reading.staged === 0 && reading.moving === 'sheet-progress', `Slow: after ${reading.t - asked.t} ms, one moving progress line (no staged rows)`);
  assert(connected.t - data.t <= 100, `Slow: Accounts connected ${connected.t - data.t} ms after the data; nothing held back`);
}
// ---- Reduced motion
{
  const at = await run('reduced', { delay: 1200, reducedMotion: 'reduce' });
  const reading = at('reading');
  assert(reading && reading.moving === 'none', 'Reduced motion: the progress line stands still');
}

await browser.close();
assert(errors.length === 0, `No console or page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);
console.log(`\n${checks.length} checks passed · frames in ${path.relative(process.cwd(), OUT)}`);
