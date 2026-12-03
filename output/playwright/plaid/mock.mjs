// Smoke check of the local Plaid mock (PLAID_MOCK=1 npm run dev): Nudge's connection sheet, the stand-in for Plaid
// Link and its four simulated returns (two date orders, an old statement, an error), the reading state, the dates in
// date order, and the connected Overview with its welcome note. Real dev server, no stubs.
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
const norm = v => v.replace(/\s+/g, ' ').trim();
const text = async sel => (await page.locator(sel).first().innerText()).replace(/\s+/g, ' ').trim();
const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const openMock = async () => {
  await page.locator('.accounts-source').getByRole('button', { name: /Connect (your|other) accounts/ }).click();
  await button('Continue to Plaid').click();
  await page.locator('#plaid-mock-title').waitFor();
};

await page.goto(BASE, { waitUntil: 'networkidle' });
// The homepage's primary entry opens the same connection sheet.
await button('Connect accounts').click();
await page.locator('.plaid-dialog').waitFor();
assert((await text('.plaid-dialog')).startsWith('Connect your accounts'), 'Homepage: Connect accounts opens the connection sheet');
await button('Cancel').click();
await button('Try sample data').click();
await page.locator('.overview').waitFor();
await page.locator('.accounts-source').waitFor();
assert((await text('.accounts-source')) === 'Plaid mock · Local only Connect your accounts', 'Entry is labeled as the local mock');
await page.locator('.accounts-source').getByRole('button', { name: 'Connect your accounts' }).click();
const intro = await text('.plaid-dialog');
assert(intro.startsWith('Connect your accounts') && intro.includes('Plaid isn’t contacted') && await page.locator('.plaid-dialog .plaid-tag, .plaid-dialog .cred-box').count() === 0, 'Intro: heading first, mock copy, no pill and no test sign-in details');
assert(await page.locator('.plaid-dialog .step-dots .is-cur').evaluate(el => [...el.parentElement.children].indexOf(el)) === 0, 'Intro: first of three steps');
await shot('intro');
await button('Continue to Plaid').click();
await page.locator('#plaid-mock-title').waitFor();
const standIn = await text('[aria-labelledby="plaid-mock-title"]');
assert(standIn.startsWith('Plaid Link runs here') && /Due before payday.*Payday before due.*With a brokerage and a 401\(k\).*Old statement.*Connection error/.test(standIn) && await page.locator('.pm-card').count() === 5, 'Stand-in: “Plaid Link runs here” with the five simulated returns (including Investments)');
await shot('stand-in');

await button('← Back').click();
assert((await text('.plaid-dialog')).includes('Plaid closed before any accounts were connected.'), 'Back returns to the intro');
await button('Continue to Plaid').click();
await page.locator('.pm-card', { hasText: 'Connection error' }).click();
assert((await text('.plaid-dialog')).startsWith('Couldn’t connect Plaid didn’t finish returning account data') && await page.locator('.plaid-dialog .sheet-callout').count() === 1, 'Connection error: the error sheet with its callout');
await shot('error');
await button('Close').click();

const order = () => page.locator('.mini-tl .mtl-lbl').allInnerTexts();
await openMock();
await page.locator('.pm-card', { hasText: 'Due before payday' }).click();
await page.locator('.optical-prep').waitFor({ timeout: 5000 });
assert(norm(await page.locator('.optical-prep').innerText()).includes('Checking balance Reading… Credit card statement Reading… Recurring bills & payday Checking…'), 'Reading: the preparation shows while the accounts are read');
await shot('reading');
await page.locator('.plaid-dialog h2', { hasText: 'Accounts connected' }).waitFor({ timeout: 10000 });
assert(await page.locator('.optical-prep').count() === 0 && (await text('.plaid-dialog')).startsWith('Accounts connected First Platypus Bank (mock) Everyday Checking'), 'Accounts connected: institution under the heading, then the ledger');
assert((await order()).join(' → ') === 'Today → Card due → Next payday' && await page.locator('.dates-why').count() === 0, 'Due before payday: the card due date comes first (no “Ordered chronologically” label)');
assert(await page.getByLabel('Card due date').inputValue() === day(2) && await page.getByLabel('Next payday').inputValue() === day(17), 'Mock dates are pre-filled');
await shot('accounts-due-first');
await button('Continue').click();
await page.locator('.overview').waitFor();
assert((await text('.demo-tag')).startsWith('Mock · Local data') && (await text('.overview-heading .fine')).endsWith('First Platypus Bank (mock)') && (await text('main')).includes('$5 short'), 'Overview: the product UI on mock figures, labeled “Mock · Local data”');
assert((await text('.onboard-tip')).startsWith('First Platypus Bank (mock) connected. Click any dotted financial term') && await page.locator('.onboard-dot.is-connected').count() === 1, 'Overview: the connected welcome note');
await shot('overview');

await openMock();
await page.locator('.pm-card', { hasText: 'Payday before due' }).click();
await page.locator('.plaid-dialog h2', { hasText: 'Accounts connected' }).waitFor({ timeout: 10000 });
assert((await order()).join(' → ') === 'Today → Next payday → Card due', 'Payday before due: payday moves to the middle');
await shot('accounts-payday-first');
await page.getByLabel('Next payday').fill(await page.getByLabel('Card due date').inputValue());
assert((await text('.dates-head')).endsWith('Same day · ordered automatically'), 'Same date: noted as ordered automatically');
await page.getByLabel('Card due date').fill('');
assert((await order()).at(-1) === 'Card due' && (await text('.mini-tl .t-due .mtl-date')) === 'Add date', 'A date not yet entered waits on the right');
await button('Cancel').click();

// Investments (PR #5): shown beside checking and the card, never counted as cash for this payment.
await openMock();
await page.locator('.pm-card', { hasText: 'With a brokerage and a 401(k)' }).click();
await page.locator('.plaid-dialog h2', { hasText: 'Accounts connected' }).waitFor({ timeout: 10000 });
assert((await text('.acct-ledger')).includes('Robinhood Individual Brokerage ••6214 $1,312'), 'Investments: the brokerage account appears in the connected ledger');
await page.getByLabel('Card due date').fill(day(9));
await button('Continue').click();
await page.locator('.overview').waitFor();
const accounts = await text('.overview-accounts');
assert(accounts.includes('Robinhood Individual ••6214 VTI · AAPL · Cash sweep Brokerage balance Not used for this payment $1,312') && accounts.includes('Acme 401(k) ••0918 VLXVX · FXAIX 401(k) balance Not used for this payment $2,744') && accounts.includes('only checking counts as cash before payday'), 'Investments: listed in Accounts with their largest holdings, marked “Not used for this payment”');
assert((await text('main')).includes('$5 short'), 'Investments: the payment comparison is unchanged ($5 short on checking alone)');
await shot('overview-investments');

await openMock();
await page.locator('.pm-card', { hasText: 'Old statement' }).click();
await page.locator('.plaid-dialog h2', { hasText: 'can’t be compared' }).waitFor({ timeout: 10000 });
assert((await text('.plaid-dialog .problem-list')).includes('too old for this month’s payment'), 'Old statement: explained in the callout');
await shot('cannot-compare');
await page.locator('.plaid-dialog').getByRole('button', { name: 'Use sample data' }).click();
assert((await text('main')).includes('Alex’s demo accounts'), 'Use sample data returns to Alex');

assert(outside.length === 0, `No requests outside the dev server (${outside.join(', ') || 'none'})`);
assert(errors.length === 0, `No console or page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);
await browser.close();
console.log(`\n${checks.length} checks passed · screenshots in ${path.relative(process.cwd(), OUT)}`);
