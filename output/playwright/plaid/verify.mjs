// "Connect your accounts" (Plaid Sandbox) end to end, with Plaid stubbed: /api/plaid/* answer from fixtures and Plaid
// Link is replaced by a labeled stand-in that reports success (or exit). No keys, no network calls to Plaid.
// Checks: hidden without configuration and in Study A; entry → intro (test sign-in details on demand) → Link →
// accounts connected (only the dates the comparison needs) → Overview, Card decision, Compare, Review, simulated
// result and My decisions on the connected figures, with concise source notes; accounts with no recurring bill and
// no payroll deposits (the user enters payday); calculations on a rounded fixture; accounts that can't be compared;
// Plaid exit; isolation of connected decisions from Alex's (refresh, Use sample data, a new connection, Reset);
// "Checking after payment" for simulated balances; no console errors.
// Saves screenshots at 1440 and 1280 and a recording of the 1440 journey.
//   PLAYWRIGHT_PATH=… node output/playwright/plaid/verify.mjs [http://127.0.0.1:4173/]
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { plaidFixtures } from '../../../server/plaid-fixtures.js';

const { chromium } = await import(process.env.PLAYWRIGHT_PATH ?? 'playwright');
const BASE = process.argv[2] ?? 'http://127.0.0.1:4173/';
const HERE = path.dirname(new URL(import.meta.url).pathname);
const SHOTS = path.join(HERE, 'screens');
const VIDEO = path.join(HERE, 'video');
fs.rmSync(SHOTS, { recursive: true, force: true });
fs.rmSync(VIDEO, { recursive: true, force: true });
fs.mkdirSync(SHOTS, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--disable-gpu', '--force-color-profile=srgb', '--disable-lcd-text'] });
const checks = [];
const errors = [];
const assert = (ok, label) => { if (!ok) throw new Error(`FAILED: ${label}`); checks.push(label); console.log(`PASS  ${label}`); };
const norm = t => (t ?? '').replace(/\s+/g, ' ').trim();

// Dates relative to today, as Plaid's roll_dates_forward does for docs/plaid-custom-user-alex.json.
const at = n => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return d; };
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const day = n => iso(at(n));
const short = n => at(n).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

// The shared test snapshots, also used by the local mock mode (PLAID_MOCK=1 npm run dev).
const fixtures = plaidFixtures();
const custom = fixtures.alex.snapshot;
const noBill = fixtures.noBill.snapshot;
const rounded = fixtures.rounded.snapshot;
const stale = fixtures.stale.snapshot;
// Plaid's user_good as Sandbox returns it: eight accounts (cash, card, investments, a loan) and a 2019 statement.
const userGood = {
  ...stale,
  accounts: [
    { id: 'c1', name: 'Plaid Checking', mask: '0000', type: 'depository', subtype: 'checking', available: 100, current: 110, currency: 'USD' },
    { id: 's1', name: 'Plaid Saving', mask: '1111', type: 'depository', subtype: 'savings', available: 200, current: 210, currency: 'USD' },
    { id: 'cd', name: 'Plaid CD', mask: '2222', type: 'depository', subtype: 'cd', available: null, current: 1000, currency: 'USD' },
    { id: 'cc', name: 'Plaid Credit Card', mask: '3333', type: 'credit', subtype: 'credit card', available: null, current: 410, currency: 'USD' },
    { id: 'mm', name: 'Plaid Money Market', mask: '4444', type: 'depository', subtype: 'money market', available: 43200, current: 43200, currency: 'USD' },
    { id: 'ira', name: 'Plaid IRA', mask: '5555', type: 'investment', subtype: 'ira', available: null, current: 320.76, currency: 'USD' },
    { id: 'k', name: 'Plaid 401k', mask: '6666', type: 'investment', subtype: '401k', available: null, current: 23631.98, currency: 'USD' },
    { id: 'sl', name: 'Plaid Student Loan', mask: '7777', type: 'loan', subtype: 'student', available: null, current: 65262, currency: 'USD' },
  ],
};

// A labeled stand-in for Plaid Link: it shows for a moment, then reports success (or exit).
const FAKE_LINK = `window.Plaid = { create(cfg) { return {
  open() {
    const el = document.createElement('div');
    el.id = 'plaid-stub';
    el.setAttribute('style', 'position:fixed;inset:0;z-index:99999;display:grid;place-items:center;background:rgba(17,17,40,.55);font:16px system-ui;color:#111');
    el.innerHTML = '<div style="background:#fff;padding:28px 32px;border-radius:12px;max-width:360px;text-align:center"><strong>Plaid Link (test stand-in)</strong><p style="margin-top:8px;color:#555">First Platypus Bank · user_nudge<br>Real Plaid Link opens here with Sandbox keys.</p></div>';
    document.body.appendChild(el);
    setTimeout(() => { el.remove(); window.__plaidExit ? cfg.onExit(null) : cfg.onSuccess('public-sandbox-test-0001', { institution: { name: 'First Platypus Bank' } }); }, window.__plaidDelay ?? 400);
  }, destroy() {} }; } };`;

async function open(viewport, { configured = true, video = false, route = '' } = {}) {
  const context = await browser.newContext({ viewport, reducedMotion: 'reduce', ...(video ? { recordVideo: { dir: VIDEO, size: viewport } } : {}) });
  const state = { fixture: custom, statusCalls: 0, external: [] };
  await context.route('**/api/plaid/status', r => { state.statusCalls++; return r.fulfill({ json: { configured } }); });
  await context.route('**/api/plaid/link-token', r => r.fulfill({ json: { linkToken: 'link-sandbox-test' } }));
  await context.route('**/api/plaid/exchange', r => r.fulfill({ json: state.fixture }));
  await context.route('https://cdn.plaid.com/**', r => r.fulfill({ contentType: 'application/javascript', body: FAKE_LINK }));
  const page = await context.newPage();
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('request', r => { const u = r.url(); if (!u.startsWith(BASE) && !u.startsWith('data:') && !u.startsWith('https://cdn.plaid.com/')) state.external.push(u); });
  await page.goto(BASE + route, { waitUntil: 'networkidle' });
  return { context, page, state };
}
const button = (page, name) => page.getByRole('button', { name, exact: true });
const text = async (page, sel = 'main') => norm(await page.locator(sel).first().innerText());
const settle = page => page.waitForTimeout(200);
const overflow = page => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const stored = page => page.evaluate(() => JSON.parse(localStorage.getItem('nudge-decisions-v1') ?? '[]'));
let shotNo = 0;
const shot = async (page, w, name) => {
  await page.mouse.move(1, 1);
  await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
  await page.screenshot({ path: path.join(SHOTS, `${w}-${String(++shotNo).padStart(2, '0')}-${name}.png`) });
};

async function startDemo(page) {
  await button(page, 'Try sample data').first().click();
  await page.locator('.overview').waitFor();
}
async function simulateB(page, { reason } = {}) {
  await button(page, 'Review decision').click();
  await button(page, 'Explore my options').click();
  await page.getByRole('radio', { name: /Option B/ }).check();
  await page.getByRole('button', { name: /^Review \$/ }).click();
  await button(page, 'Simulate payment').click();
  if (reason) await page.locator('.review-dialog').getByText(reason, { exact: true }).click();
  await button(page, 'Done').click();
}
const entry = page => page.locator('.accounts-source').getByRole('button', { name: /Connect (your|other) accounts/ });
async function connect(page, state, fixture, { due = null, payday = null } = {}) {
  state.fixture = fixture;
  await entry(page).click();
  await page.locator('.plaid-dialog').waitFor();
  await button(page, 'Continue to Plaid').click();
  await page.locator('.plaid-dialog h2').filter({ hasText: /Accounts connected|can’t be compared/ }).waitFor({ timeout: 10000 });
  if (due) await page.getByLabel('Card due date').fill(due);
  if (payday) await page.getByLabel('Next payday').fill(payday);
}

// ---------------------------------------------------------------- Not configured, and Study A
{
  const { context, page, state } = await open({ width: 1440, height: 900 }, { configured: false });
  assert(state.statusCalls === 0, 'Homepage: the Plaid status isn’t requested');
  await startDemo(page);
  assert(state.statusCalls >= 1, 'Product views: the app asks /api/plaid/status');
  assert(await page.locator('.accounts-source').count() === 0 && await page.locator('.overview-accounts > h2#accounts-title').count() === 1, 'Not configured: no Connect option; the Accounts heading is unchanged');
  await context.close();
}
{
  const { context, page, state } = await open({ width: 1440, height: 900 }, { route: '?experiment=linking' });
  await page.waitForTimeout(500);
  assert(state.statusCalls === 0, 'Study A session: the Plaid status is never requested');
  await context.close();
}

// ---------------------------------------------------------------- The recorded journey at 1440
const w = 1440;
const { context, page, state } = await open({ width: 1440, height: 900 }, { video: true });
const beat = () => page.waitForTimeout(700);
await startDemo(page);
await beat();
assert(norm(await page.locator('.accounts-source').innerText()) === 'Plaid Sandbox Connect your accounts', 'Entry: “Connect your accounts”, marked Plaid Sandbox');
await shot(page, w, 'overview-entry');

// An Alex decision first, to check that it stays apart, and the corrected label for simulated balances.
await button(page, 'Review decision').click();
await button(page, 'Explore my options').click();
await page.getByRole('radio', { name: /Option B/ }).check();
await page.getByRole('button', { name: /^Review \$/ }).click();
await button(page, 'Simulate payment').click();
const alexDone = await text(page, '.review-dialog');
assert(alexDone.includes('Demo payment completed') && alexDone.includes('Checking after payment $260') && !alexDone.includes('Checking balance now'), 'Alex: the completed dialog says “Checking after payment”, not “Checking balance now”');
await page.locator('.review-dialog').getByText('Keep my buffer', { exact: true }).click();
await button(page, 'Done').click();
const alexResult = await text(page);
assert(alexResult.includes('Demo payment of $280 completed') && alexResult.includes('Checking after payment $260') && !/Checking now/.test(alexResult), 'Alex: the result says “Checking after payment”; his demo wording is otherwise unchanged');
let alex = await stored(page);
assert(alex.length === 1 && alex[0].payment === 280 && !alex[0].source, 'Alex: one demo decision saved ($280)');
await button(page, 'Overview').click();
assert(norm(await page.locator('.account-context').first().innerText()) === 'Checking after payment If paid Oct 21', 'Alex Overview after the payment: “Checking after payment · If paid Oct 21”');
await beat();

// Intro → stand-in Link → accounts connected.
state.fixture = custom;
await entry(page).click();
await page.locator('.plaid-dialog').waitFor();
const intro = await text(page, '.plaid-dialog');
assert(intro.startsWith('Connect your accounts Connect a checking account and a credit card through Plaid Sandbox') && intro.includes('not a real bank login') && await page.locator('.plaid-dialog .plaid-tag').count() === 0, 'Intro: the heading first, then Sandbox and test sign-ins in the sentence (no pill label)');
assert(await page.locator('.cred-box').evaluate(d => !d.open) && !(await page.locator('.plaid-dialog').innerText()).includes('user_good'), 'Intro: test sign-in details are collapsed');
await shot(page, w, 'plaid-intro');
await page.locator('.cred-box summary').click();
assert((await text(page, '.cred-box')).includes('user_nudge') && (await text(page, '.cred-box')).includes('user_good'), 'Intro: test sign-in details open on demand');
await beat();
await button(page, 'Continue to Plaid').click();
await page.locator('#plaid-stub').waitFor();
assert(await page.locator('dialog[open]').count() === 0, 'Nudge’s dialog steps aside while Plaid Link is open');
await shot(page, w, 'plaid-link-stand-in');
await page.locator('.plaid-dialog h2', { hasText: 'Accounts connected' }).waitFor({ timeout: 10000 });
const review = await text(page, '.plaid-dialog');
assert(review.includes('Everyday Checking Checking ••4821 $540') && review.includes('Student Rewards Card Credit card ••7392 $485 owed'), 'Accounts connected: accounts with their balances (a card shows what’s owed)');
assert(review.includes('One date to add') && await page.getByLabel('Card due date').count() === 1 && await page.getByLabel('Next payday').count() === 0, 'Accounts connected: asks only for the due date, which the accounts don’t include');
assert(!/Inferred|Test bank data|Assumption|What Nudge will use/.test(review), 'Accounts connected: no provenance audit before entering the product');
const order = () => page.locator('.mini-tl .mtl-lbl').allInnerTexts().then(l => l.join(' → '));
assert(review.startsWith('Accounts connected First Platypus Bank') && await order() === 'Today → Next payday → Card due' && (await text(page, '.mini-tl .t-due')).endsWith('Add date'), 'Accounts connected: the bank under the heading; the date to add waits at the end of the timeline');
await button(page, 'Continue').click();
assert(norm(await page.locator('.df-err').innerText()).startsWith('Enter the due date'), 'Continuing without the due date says what’s needed');
await page.getByLabel('Card due date').fill(day(-1));
assert(norm(await page.locator('.df-err').innerText()) === `${short(-1)} has passed. Enter the next due date.`, 'A due date that has passed is refused as passed');
await page.getByLabel('Card due date').fill(day(9));
await settle(page);
assert(await page.locator('.df-err').count() === 0 && await order() === 'Today → Card due → Next payday', 'A valid due date clears the error and takes its place in date order');
await shot(page, w, 'plaid-accounts');
await beat();
await button(page, 'Continue').click();
await page.locator('.overview').waitFor();
await beat();

// Overview on the connected figures, with concise sources.
const overview = await text(page);
assert(norm(await page.locator('.demo-tag').first().innerText()).startsWith('Sandbox · Test data'), 'Header: “Sandbox · Test data” identifies the source once');
assert(norm(await page.locator('.overview-heading .fine').innerText()).endsWith('· First Platypus Bank · Take the tour') && !/Alex|Chase|Plaid Sandbox test accounts|\(Sandbox\)/.test(overview), 'Overview: the bank once in the heading (then the tour replay); no Alex, Chase or repeated Sandbox wording');
assert(overview.includes('Everyday Checking ••4821 From First Platypus Bank Checking balance Available balance $540') && overview.includes('Student Rewards Card ••7392 From the card statement'), 'Overview: accounts with short source notes');
assert(overview.includes('$5 short') && overview.includes(`Due ${short(9)}`) && overview.includes('Entered by you') && overview.includes('Estimated from payroll deposits'), 'Overview: the shortfall; the due date you entered; payday estimated');
assert(norm(await page.locator('.accounts-source').innerText()) === 'Use sample data Connect other accounts', 'Overview: Use sample data and Connect other accounts');
assert(await page.locator('.nav-count').count() === 0, 'Overview: Alex’s saved decision isn’t counted here');
const agendaDates = await page.locator('.overview-agenda .agenda-date').allInnerTexts();
assert(agendaDates.slice(0, 3).join() === [short(1), short(9), short(12)].join(), `Overview: activity in date order (${agendaDates.join(', ')})`);
assert(await overflow(page) <= 0, '1440 Overview: no horizontal overflow');
await shot(page, w, 'plaid-overview');

// Card decision.
await button(page, 'Review decision').click();
await page.locator('.dash').waitFor();
await beat();
const decision = await text(page);
assert(decision.includes('Paying in full could leave you $5 short.') && decision.includes('From First Platypus Bank') && decision.includes('From the card statement'), 'Card decision: the finding and its starting values with sources');
await page.locator('.calculation-context summary').click();
assert(await page.locator('.calculation-context .src-confirmed', { hasText: 'Entered by you' }).count() === 1 && await page.locator('.calculation-context .src-predicted', { hasText: 'Estimated from payroll deposits' }).count() === 1 && await page.locator('.calculation-context .src-derived').count() === 1,
  'Sources & calculation: entered, estimated and calculated figures each have their own look');
await shot(page, w, 'plaid-decision');
await page.locator('.calculation-context summary').click();

// Compare → Review → simulated result.
await button(page, 'Explore my options').click();
await page.locator('.workspace').waitFor();
await beat();
assert(norm(await page.locator('[data-option="A"] .wing-pay').innerText()).includes('$485') && await page.locator('#option-b-amount').inputValue() === '280', 'Compare: A pays $485; B starts at $280');
await page.getByRole('radio', { name: /Option B/ }).check();
await settle(page);
await shot(page, w, 'plaid-compare');
await beat();
await page.getByRole('button', { name: /^Review \$/ }).click();
const reviewDialog = await text(page, '.review-dialog');
assert(reviewDialog.includes('From Everyday Checking ••4821') && reviewDialog.includes('To Student Rewards Card ••7392') && reviewDialog.includes('Simulation only · No money moves.'), 'Review: the accounts, and the simulation disclosure at the action');
await shot(page, w, 'plaid-review');
await beat();
await button(page, 'Simulate payment').click();
const completed = await text(page, '.review-dialog');
assert(completed.includes('Payment simulated') && completed.includes('Simulation complete · No money moved.') && completed.includes('Checking after payment $260'), 'Completed: “Payment simulated”, no money moved, “Checking after payment”');
await page.locator('.review-dialog').getByText('Phone bill before payday', { exact: true }).click();
await shot(page, w, 'plaid-review-completed');
await beat();
await button(page, 'Done').click();
const result = await text(page);
assert(result.includes('Payment of $280 simulated') && result.includes('No money moved') && result.includes('Checking after payment $260') && await button(page, 'Try next month').count() === 0, 'Result: simulated, “Checking after payment”, no “Try next month”');
assert(norm(await page.locator('.page-nav').innerText()).includes('Result') && !norm(await page.locator('.page-nav').innerText()).includes('Demo result'), 'Navigation: “Result”, not “Demo result”');
await shot(page, w, 'plaid-result');
await beat();

// My decisions: only this connection's.
await page.locator('.page-nav').getByRole('button', { name: /My decisions/ }).click();
await page.locator('.decisions').waitFor();
const mine = await text(page);
assert(await page.locator('.decision-record').count() === 1 && mine.includes('Paid $280 of the $485 statement') && mine.includes('Phone bill before payday') && mine.includes('First Platypus Bank · Kept for this connection only'), 'My decisions: only the connected decision, with its reason');
assert(!mine.includes('Keep my buffer') && await button(page, 'Try next month').count() === 0, 'My decisions: Alex’s decision isn’t shown; no next month');
alex = await stored(page);
assert(alex.length === 1 && alex.every(r => !r.source), 'Stored history: still only Alex’s decision');
await shot(page, w, 'plaid-decisions');
await beat();

await page.reload({ waitUntil: 'networkidle' });
assert(await page.locator('.decision-record').count() === 1 && (await text(page)).includes('Kept for this connection only'), 'Refresh: the connection and its decision stay in this tab');

await page.locator('.page-nav').getByRole('button', { name: 'Overview' }).click();
const after = await text(page);
assert(after.includes('Result') && after.includes('View result') && after.includes(`Checking after payment If paid ${short(1)}`) && after.includes('After simulated payment'), 'Overview after the payment: Result, View result, Checking after payment');
await button(page, 'Use sample data').click();
await page.locator('.overview').waitFor();
const back = await text(page);
assert(back.includes('Alex’s demo accounts') && back.includes('From Chase checking') && norm(await page.locator('.demo-tag').first().innerText()).startsWith('Demo · Sample data'), 'Use sample data: Alex’s accounts and the demo tag return');
await page.locator('.page-nav').getByRole('button', { name: /My decisions/ }).click();
const alexView = await text(page);
assert(await page.locator('.decision-record').count() === 1 && alexView.includes('Keep my buffer') && !alexView.includes('Phone bill before payday'), 'Alex’s My decisions: his decision only; the connected one ended with the connection');
await beat();
await page.locator('.page-nav').getByRole('button', { name: 'Overview' }).click();
await context.close();
const webm = fs.readdirSync(VIDEO).find(f => f.endsWith('.webm'));
fs.renameSync(path.join(VIDEO, webm), path.join(VIDEO, 'plaid-journey.webm'));
try {
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', path.join(VIDEO, 'plaid-journey.webm'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', path.join(VIDEO, 'plaid-journey.mp4')]);
} catch { console.log('note: ffmpeg not available, the recording stays .webm'); }

// ---------------------------------------------------------------- No recurring bill and no payroll
{
  const { context, page, state } = await open({ width: 1440, height: 900 });
  await startDemo(page);
  await connect(page, state, noBill);
  const dialog = await text(page, '.plaid-dialog');
  assert(dialog.includes('Two dates to add') && dialog.includes('No regular payroll deposits found.'), 'No payroll: the user is asked for the next payday (no guess)');
  await button(page, 'Continue').click();
  assert((await page.locator('.df-err').allInnerTexts()).length === 2, 'Both missing dates are asked for');
  await page.getByLabel('Card due date').fill(day(6));
  await page.getByLabel('Next payday').fill(day(1));
  await button(page, 'Continue').click();
  assert(/Choose a date after/.test(await text(page, '.plaid-dialog')), 'Payday on the payment date is refused');
  await page.getByLabel('Next payday').fill(day(12));
  await shot(page, 1440, 'nobill-accounts');
  await button(page, 'Continue').click();
  const o = await text(page);
  assert(!o.includes('Phone bill') && o.includes('No recurring bills were found before payday. Other spending isn’t included.'), 'No bill: no phone bill row; the Overview says no recurring bills were found');
  await page.locator('.outlook-source summary').click();
  const how = await text(page, '.outlook-source');
  assert(o.includes('Paying your card in full would leave $55 before payday, below a $200 buffer.') && how.includes('No recurring bills were found before payday.') && (await text(page, '.ribbon-foot')).includes('Full payment: $540 − $485 = $55'), 'No bill: the comparison works on checking and the statement ($540 − $485 = $55)');
  assert(await page.locator('.ribbon-svg .rb-date').count() === 3 && !(await text(page, '.ribbon-box')).includes('Phone'), 'No bill: the Cash outlook plots today, the card payment and payday only');
  await page.locator('.outlook-source summary').click();
  assert(o.includes('Entered by you') && (await page.locator('.overview-agenda .agenda-row').count()) === 3, 'No bill: payday entered by you; three dated rows');
  await shot(page, 1440, 'nobill-overview');
  await button(page, 'Review decision').click();
  const d = await text(page);
  assert(d.includes('Paying in full leaves $55 before payday.') && d.includes('That is below a $200 cash buffer. No recurring bills were found before payday.') && await page.locator('.timeline .tl').count() === 3, 'No bill: Card decision states the limit; no phone-bill confirmation; three dates');
  await shot(page, 1440, 'nobill-decision');
  await button(page, 'Explore my options').click();
  assert(await page.locator('.bill-choice').count() === 0 && await page.locator('#option-b-amount').inputValue() === '340', 'No bill: Compare has no bill choice; B starts at $340 ($540 − $200)');
  await page.getByRole('radio', { name: /Option B/ }).check();
  await page.getByRole('button', { name: /^Review \$/ }).click();
  await button(page, 'Simulate payment').click();
  assert(await page.locator('.review-dialog').getByText('Phone bill before payday', { exact: true }).count() === 0, 'No bill: the “Phone bill before payday” reason isn’t offered');
  await button(page, 'Done').click();
  await page.locator('.page-nav').getByRole('button', { name: /My decisions/ }).click();
  assert((await text(page)).includes('None found before payday'), 'No bill: the record says no bill was found');
  await context.close();
}

// ---------------------------------------------------------------- Calculations, new connection, Reset, limits, exit
{
  const { context, page, state } = await open({ width: 1440, height: 900 });
  await startDemo(page);
  await simulateB(page, { reason: 'Keep my buffer' });
  await button(page, 'Overview').click();
  await connect(page, state, custom, { due: day(9) });
  await button(page, 'Continue').click();
  await simulateB(page);
  await button(page, 'Overview').click();

  // A new connection replaces the earlier one and its decisions; due date and payday come from the accounts.
  await connect(page, state, rounded);
  const dialog = await text(page, '.plaid-dialog');
  assert(await page.locator('.df, .dates-block').count() === 0 && dialog.includes('This replaces the accounts in view and their saved decisions.'), 'Due date and payday from the accounts: nothing to add; replacing is stated');
  await button(page, 'Continue').click();
  const o = await text(page);
  assert(o.includes('$812') && o.includes('$641') && o.includes('Paying your card in full would leave $98 before payday, below a $200 buffer.'), 'Calculations: $812 − $641 − $73 = $98, below the $200 buffer');
  await page.locator('.outlook-source summary').click();
  assert((await text(page, '.outlook-source')).includes('Amounts are rounded to whole dollars.') && o.includes(`Due ${short(10)}`) && o.includes('From the card statement'), 'Rounding is stated on demand; the statement’s due date is used');
  assert(await page.locator('.nav-count').count() === 0, 'A new connection starts with no decisions');
  await button(page, 'Review decision').click();
  await button(page, 'Explore my options').click();
  assert(await page.locator('#option-b-amount').inputValue() === '539', 'Compare: Option B starts at $539 ($812 − $73 − $200)');
  await page.locator('#option-b-amount').fill('20');
  assert(/At least the \$40 minimum/.test(await text(page, '.workspace')), 'Compare: the statement minimum ($40) bounds Option B');
  await page.keyboard.press('Escape');

  await button(page, 'Reset demo').click();
  await page.getByRole('button', { name: 'Try sample data' }).first().waitFor();
  await startDemo(page);
  assert((await text(page)).includes('Alex’s demo accounts') && (await stored(page)).length === 1 && norm(await page.locator('.nav-count').innerText()) === '1', 'Reset: Alex’s sample demo with his one decision; no connected decisions remain');

  await connect(page, state, stale);
  const limits = await text(page, '.plaid-dialog');
  assert(limits.includes('These accounts can’t be compared yet') && limits.includes('too old for this month’s payment') && await button(page, 'Use sample data').count() === 1, 'A statement from years ago: explained, with sample data offered');
  await shot(page, 1440, 'plaid-cannot-compare');
  await button(page, 'Use sample data').click();
  assert(await page.locator('dialog[open]').count() === 0 && (await text(page)).includes('Alex’s demo accounts'), 'Use sample data: back on Alex’s Overview');

  // Many accounts (like Plaid's user_good: eight, with a 2019 statement, outside Sandbox's date allowance): the reason
  // comes first, then only the checking account and the card, and both actions stay in view without scrolling.
  await page.setViewportSize({ width: 1440, height: 640 }); // a shorter window, as with a browser banner or a laptop screen
  await connect(page, state, userGood);
  const sheetText = await text(page, '.plaid-dialog');
  const ledger = await page.locator('.plaid-dialog .acct-ledger li').allInnerTexts();
  assert(sheetText.indexOf('too old for this month’s payment') < sheetText.indexOf('Plaid Checking') && ledger.length === 2 && sheetText.includes('6 other accounts aren’t used for this comparison.'), 'Eight accounts: the reason first, then only checking and the card, with the rest counted');
  const actions = await page.locator('.plaid-dialog .sheet-actions').boundingBox();
  assert(await page.locator('dialog.plaid-dialog').evaluate(d => d.scrollTop === 0) && actions.y + actions.height <= 640, 'Eight accounts: both actions are in view without scrolling');
  await button(page, 'Use sample data').click();
  assert(await page.locator('dialog[open]').count() === 0 && (await text(page)).includes('Alex’s demo accounts'), 'Eight accounts: Use sample data is reachable and works');
  await page.setViewportSize({ width: 1440, height: 900 });

  await connect(page, state, { ...custom, credit: [] });
  assert((await text(page, '.plaid-dialog')).includes('has no statement balance. Nudge doesn’t use the current card balance instead.'), 'No statement balance: the current card balance is not substituted');
  await page.keyboard.press('Escape');

  await page.evaluate(() => { window.__plaidExit = true; });
  await entry(page).click();
  await button(page, 'Continue to Plaid').click();
  await page.locator('.plaid-dialog .sheet-note[role="status"]').waitFor({ timeout: 10000 });
  assert(/Plaid closed before any accounts were connected/.test(await text(page, '.plaid-dialog')), 'Plaid exit: back to the intro with a plain note');
  await page.keyboard.press('Escape');
  assert(state.external.length === 0, `No requests outside the app and Plaid’s script (${state.external.join(', ') || 'none'})`);
  await context.close();
}

// ---------------------------------------------------------------- 1280: the modified screens
{
  shotNo = 0;
  const { context, page, state } = await open({ width: 1280, height: 800 });
  await startDemo(page);
  await shot(page, 1280, 'overview-entry');
  await entry(page).click();
  await shot(page, 1280, 'plaid-intro');
  await page.keyboard.press('Escape');
  await connect(page, state, custom, { due: day(9) });
  await shot(page, 1280, 'plaid-accounts');
  await button(page, 'Continue').click();
  assert(await overflow(page) <= 0, '1280 Overview: no horizontal overflow');
  await shot(page, 1280, 'plaid-overview');
  await button(page, 'Review decision').click();
  await shot(page, 1280, 'plaid-decision');
  await button(page, 'Explore my options').click();
  await page.getByRole('radio', { name: /Option B/ }).check();
  await shot(page, 1280, 'plaid-compare');
  await page.getByRole('button', { name: /^Review \$/ }).click();
  await shot(page, 1280, 'plaid-review');
  await button(page, 'Simulate payment').click();
  await shot(page, 1280, 'plaid-review-completed');
  await button(page, 'Done').click();
  await shot(page, 1280, 'plaid-result');
  await page.locator('.page-nav').getByRole('button', { name: /My decisions/ }).click();
  await shot(page, 1280, 'plaid-decisions');
  await context.close();
}

await browser.close();
const unexpected = errors.filter(e => !/favicon/.test(e));
assert(unexpected.length === 0, `No console or page errors${unexpected.length ? `: ${unexpected.join(' | ')}` : ''}`);
fs.writeFileSync(path.join(HERE, 'results.json'), JSON.stringify({ base: BASE, date: new Date().toISOString(), checks }, null, 2));
console.log(`\n${checks.length} checks passed · screenshots in ${path.relative(process.cwd(), SHOTS)} · recording in ${path.relative(process.cwd(), VIDEO)}`);
