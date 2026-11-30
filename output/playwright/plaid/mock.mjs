// Smoke check of the local Plaid mock (PLAID_MOCK=1 npm run dev): the mock labels, the stand-in for Plaid Link and
// its scenarios, an error and a close without connecting, and the connected Overview. Real dev server, no stubs.
//   PLAID_MOCK=1 npx vite --port 4183 --strictPort
//   PLAYWRIGHT_PATH=… node output/playwright/plaid/mock.mjs [http://127.0.0.1:4183/]
import fs from 'node:fs';
import path from 'node:path';

const { chromium } = await import(process.env.PLAYWRIGHT_PATH ?? 'playwright');
const BASE = process.argv[2] ?? 'http://127.0.0.1:4183/';
const OUT = path.join(path.dirname(new URL(import.meta.url).pathname), 'mock');
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--disable-gpu', '--force-color-profile=srgb'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
const errors = [];
const outside = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
page.on('request', r => { if (!r.url().startsWith(BASE) && !r.url().startsWith('data:')) outside.push(r.url()); });
let n = 0;
const checks = [];
const assert = (ok, label) => { if (!ok) throw new Error(`FAILED: ${label}`); checks.push(label); console.log(`PASS  ${label}`); };
const shot = name => page.screenshot({ path: path.join(OUT, `1440-${String(++n).padStart(2, '0')}-${name}.png`) });
const button = name => page.getByRole('button', { name, exact: true });
const text = async sel => (await page.locator(sel).first().innerText()).replace(/\s+/g, ' ').trim();
const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const openMock = async () => {
  await page.locator('.accounts-source').getByRole('button', { name: /Connect (your|other) accounts/ }).click();
  await button('Continue to Plaid').click();
  await page.locator('#plaid-mock-title').waitFor();
};

await page.goto(BASE, { waitUntil: 'networkidle' });
await button('Try the interactive demo').first().click();
await button('Continue').waitFor({ timeout: 10000 });
await button('Continue').click();
await page.locator('.overview').waitFor();
await page.locator('.accounts-source').waitFor();
assert((await text('.accounts-source')) === 'Plaid mock · Local only Connect your accounts', 'Entry is labeled as the local mock');
await page.locator('.accounts-source').getByRole('button', { name: 'Connect your accounts' }).click();
const intro = await text('.plaid-dialog');
assert(intro.startsWith('Plaid mock · Local development only Connect your accounts') && intro.includes('Plaid isn’t contacted') && await page.locator('.plaid-details').count() === 0, 'Intro: mock label, no test sign-in details');
await shot('intro');
await button('Continue to Plaid').click();
await page.locator('#plaid-mock-title').waitFor();
assert(/Like the sample demo.*No recurring bill or payroll.*Cents, and a due date on the statement.*Can’t be compared/.test(await text('[aria-labelledby="plaid-mock-title"]')), 'Stand-in lists the four fixture scenarios');
await shot('stand-in');

await button('Close without connecting').click();
assert((await text('.plaid-dialog')).includes('Plaid closed before any accounts were connected.'), 'Close without connecting returns to the intro');
await button('Continue to Plaid').click();
await button('Simulate a Plaid error').click();
assert((await text('.plaid-dialog')).includes('Couldn’t connect Mock error'), 'A simulated Plaid error shows the error state');
await button('Close').click();

await openMock();
await button('Like the sample demo').click();
await page.locator('.plaid-dialog h2', { hasText: 'Accounts connected' }).waitFor({ timeout: 10000 });
assert((await text('.plaid-dialog')).startsWith('Plaid mock · Local development only Accounts connected First Platypus Bank (mock)'), 'Accounts connected: labeled mock');
await page.getByLabel('Card due date').fill(day(9));
await shot('accounts');
await button('Continue').click();
await page.locator('.overview').waitFor();
assert((await text('.demo-tag')).startsWith('Mock · Local data') && (await text('.overview-heading .fine')).endsWith('First Platypus Bank (mock)') && (await text('main')).includes('$5 short'), 'Overview: the product UI on mock figures, labeled “Mock · Local data”');
await shot('overview');

await openMock();
await button('Can’t be compared (old statement)').click();
await page.locator('.plaid-dialog h2', { hasText: 'can’t be compared' }).waitFor({ timeout: 10000 });
await shot('cannot-compare');
await page.locator('.plaid-dialog').getByRole('button', { name: 'Use sample data' }).click();
assert((await text('main')).includes('Alex’s demo accounts'), 'Use sample data returns to Alex');

assert(outside.length === 0, `No requests outside the dev server (${outside.join(', ') || 'none'})`);
assert(errors.length === 0, `No console or page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);
await browser.close();
console.log(`\n${checks.length} checks passed · screenshots in ${path.relative(process.cwd(), OUT)}`);
