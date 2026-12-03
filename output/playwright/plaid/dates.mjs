// Connected-account dates: the edge cases, at the form and the scenario-model levels.
//   Model (Node, src/ bundled with esbuild, fixed day December 3, 2026): checkDay for typed and picked dates; the
//   statement's own due date when it has passed, is today or is far away; the payday estimate never counting pay
//   due today; build() refusing what the form refuses; payday before, after and on the due date; the order check
//   in model.ts and the reducer refusing a scenario whose dates are out of order.
//   Form (browser, Plaid stubbed as in verify.mjs, dates typed on the keyboard): inline errors when a field is left,
//   on Continue, the mini-timeline showing only valid dates, the same-day note, “Ordered chronologically” gone,
//   payday before the due date through Overview, Card decision and Compare, and a statement due date that has passed.
//   npx vite preview --port 4184 --strictPort
//   PLAYWRIGHT_PATH=… node output/playwright/plaid/dates.mjs [http://127.0.0.1:4184/]
import path from 'node:path';
import { build } from 'esbuild';
import { plaidFixtures } from '../../../server/plaid-fixtures.js';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../..');
const BASE = process.argv[2] ?? 'http://127.0.0.1:4184/';
const checks = [];
const assert = (ok, label) => { if (!ok) throw new Error(`FAILED: ${label}`); checks.push(label); console.log(`PASS  ${label}`); };
const throws = fn => { try { fn(); return null; } catch (e) { return e.message; } };

// ---------------------------------------------------------------- Model level
const bundle = await build({
  stdin: { contents: "export * from './src/plaid/adapter.ts'; export { plaidDatesProblem, dayOffsets, outcome } from './src/model.ts'; export { reducer, initial } from './src/flow.ts';", resolveDir: ROOT, loader: 'ts' },
  bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent', loader: { '.png': 'empty', '.svg': 'empty', '.css': 'empty' },
});
const m = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`);
const now = new Date(2026, 11, 3, 9);
const fx = plaidFixtures(now);
const day = n => { const d = new Date(2026, 11, 3 + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const read = snap => m.readSnapshot(snap, 'Test Bank', now);
const twoDates = read(fx.noBill.snapshot); // no due date, no payroll: both entered
assert(twoDates.today === '2026-12-03' && twoDates.firstDay === '2026-12-04' && !twoDates.bankDue && !twoDates.estimatedPayday, 'Model: today Dec 3, payment Dec 4; both dates to enter');

const payday = v => m.checkDay(v, twoDates, 'payday');
const due = v => m.checkDay(v, twoDates, 'due');
assert(payday(day(-1)) === 'Dec 2 has passed. Enter your next payday.' && payday('1999-12-31') === 'Dec 31 has passed. Enter your next payday.', 'Payday: a past date (yesterday, or a typed year long ago) is refused as passed');
assert(payday(day(0)) === 'Pay due today is already in your balance. Enter the payday after it.', 'Payday today: refused, so the pay isn’t counted twice');
assert(payday(day(1)) === 'Choose a date after Dec 4, the payment date.' && payday(day(2)) === null, 'Payday on the payment date is refused; the day after is accepted');
assert(due(day(-1)) === 'Dec 2 has passed. Enter the next due date.' && due(day(0)) === 'That’s today, before the payment date. Choose Dec 4 or later.' && due(day(1)) === null, 'Due date: past refused, today refused (before the payment), the payment date accepted');
assert(payday('2026-02-30') === 'Enter your next payday.' && due('') === 'Enter the due date from the card statement.' && payday('20266-01-01') === 'Enter your next payday.', 'A date that doesn’t exist, an empty field or a malformed year is asked for again');
assert(payday(day(62)) === null && payday(day(63)) === 'Choose a date before Feb 3.', 'About two months out is the limit');

const passedDue = read({ ...fx.alex.snapshot, credit: [{ accountId: 'card', statement: 485, minimum: 35, dueDate: day(-3), issueDate: day(-25) }] });
assert(passedDue.problems.length === 1 && passedDue.problems[0] === 'Student Rewards Card ••7392’s payment was due November 30, 2026. Nudge compares a payment before an upcoming due date.', 'Statement due date passed: stated, and the accounts can’t be compared (not replaced by a future date)');
const dueToday = read({ ...fx.alex.snapshot, credit: [{ accountId: 'card', statement: 485, minimum: 35, dueDate: day(0), issueDate: day(-22) }] });
assert(dueToday.problems[0] === 'Student Rewards Card ••7392’s payment is due today, before the payment date Nudge uses (Dec 4).', 'Statement due today: stated');
assert(read(fx.stale.snapshot).problems.length === 1, 'A statement from years ago gets one explanation, not a second one about its due date');
const far = read({ ...fx.alex.snapshot, credit: [{ accountId: 'card', statement: 485, minimum: 35, dueDate: day(70), issueDate: day(-10) }] });
assert(far.problems.length === 0 && far.bankDue === null && far.dueNote === 'The statement shows Feb 11, more than two months away.', 'Statement due date months away: the user enters it, and the hint says why');

const pay = (...days) => ({ ...fx.noBill.snapshot, transactions: days.map(n => ({ accountId: 'chk', date: day(n), name: 'ACME PAYROLL', amount: -900 })) });
assert(read(pay(-14, -28)).estimatedPayday === day(14), 'Estimate: pay expected today (every two weeks, last Nov 19) isn’t used; the next payday is Dec 17');
assert(read(pay(0, -14)).estimatedPayday === day(14), 'Estimate: pay that posted today is in the balance; the next payday is Dec 17');
assert(read(pay(-13, -27)).estimatedPayday === day(15), 'Estimate: pay expected tomorrow, the payment date, isn’t used either');

assert(throws(() => twoDates.build(day(10), day(0))) === 'Pay due today is already in your balance. Enter the payday after it.' && throws(() => twoDates.build(day(-2), day(10))) === 'Dec 1 has passed. Enter the next due date.', 'build() refuses what the form refuses (scenario-model level)');
const dueFirst = read(fx.dueFirst.snapshot).build(day(2), day(17));
const paydayFirst = read(fx.paydayFirst.snapshot).build(day(12), day(3));
const sameDay = read(fx.dueFirst.snapshot).build(day(9), day(9));
const offsets = m.dayOffsets(paydayFirst);
assert(paydayFirst.plaid.dates.payday < paydayFirst.plaid.dates.due && offsets.payday === 3 && offsets.due === 12 && offsets.payment === 1, 'Payday before the due date: valid, with its own day offsets');
assert(dueFirst.phoneBill === 60 && paydayFirst.phoneBill === 0 && m.outcome(485, 'predicted', dueFirst).projected === -5 && m.outcome(485, 'predicted', paydayFirst).projected === 55, 'Only a bill before payday counts: due first $540 − $485 − $60 = −$5; payday first (bill after payday) $55');
assert(sameDay.plaid.dates.due === sameDay.plaid.dates.payday && m.plaidDatesProblem(sameDay.plaid.dates) === null, 'Due date and payday on the same day: valid');

const dates = dueFirst.plaid.dates;
assert(m.plaidDatesProblem(dates) === null && m.plaidDatesProblem({ ...dates, payday: dates.payment }) === 'Payday has to come after the payment date.' && m.plaidDatesProblem({ ...dates, due: dates.today }) === 'The due date has to be on or after the payment date.'
  && m.plaidDatesProblem({ ...dates, bill: day(20) }) === 'A bill must fall between the payment and payday.' && m.plaidDatesProblem({ ...dates, due: '2026-02-30' }) === 'A date is missing or isn’t a real date.', 'Model order check (plaidDatesProblem): payday after the payment, due on or after it, a bill before payday, real dates');
const session = scenario => ({ id: 't', scenario, decisions: [] });
const welcome = { ...m.initial, stage: 'welcome' };
assert(m.reducer(welcome, { type: 'plaid-connect', session: session(dueFirst) }).plaid?.id === 't' && m.reducer(welcome, { type: 'plaid-connect', session: session({ ...dueFirst, plaid: { ...dates && dueFirst.plaid, dates: { ...dates, payday: dates.today } } }) }).plaid === null, 'Reducer: a valid connection is entered; one with payday on the snapshot day is refused');

// ---------------------------------------------------------------- Form level, typed dates
const { chromium } = await import(process.env.PLAYWRIGHT_PATH ?? 'playwright');
const browser = await chromium.launch({ channel: 'chrome', args: ['--disable-gpu'] });
const errors = [];
const at = n => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return d; };
const live = n => { const d = at(n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const short = n => at(n).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const keys = n => { const [y, mo, d] = live(n).split('-'); return `${mo}${d}${y}`; }; // what a person types into Chrome's mm/dd/yyyy field
const FAKE_LINK = `window.Plaid = { create(cfg) { return { open() { setTimeout(() => cfg.onSuccess('public-sandbox-test', { institution: { name: 'First Platypus Bank' } }), 50); }, destroy() {} }; } };`;
const liveFx = plaidFixtures();

async function connectWith(snapshot) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  await context.route('**/api/plaid/status', r => r.fulfill({ json: { configured: true } }));
  await context.route('**/api/plaid/link-token', r => r.fulfill({ json: { linkToken: 'link-sandbox-test' } }));
  await context.route('**/api/plaid/exchange', r => r.fulfill({ json: snapshot }));
  await context.route('https://cdn.plaid.com/**', r => r.fulfill({ contentType: 'application/javascript', body: FAKE_LINK }));
  const page = await context.newPage();
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Try sample data', exact: true }).first().click();
  await page.locator('.accounts-source').getByRole('button', { name: 'Connect your accounts' }).click();
  await page.getByRole('button', { name: 'Continue to Plaid', exact: true }).click();
  await page.locator('.plaid-dialog h2').filter({ hasText: /Accounts connected|can’t be compared/ }).waitFor({ timeout: 10000 });
  return { context, page };
}
const norm = t => (t ?? '').replace(/\s+/g, ' ').trim();
const typeInto = async (page, label, n) => { const f = page.getByLabel(label); await f.focus(); await page.keyboard.type(keys(n)); }; // focus lands on the month segment
const leave = page => page.locator('.plaid-dialog .dates-title').click(); // moves focus out of the date field
const fieldError = (page, label) => page.locator('.df', { has: page.getByLabel(label) }).locator('.df-err');
const order = page => page.locator('.mini-tl .mtl-lbl').allInnerTexts().then(l => l.join(' → '));

{
  const { context, page } = await connectWith(liveFx.noBill.snapshot);
  assert(await page.locator('.dates-why').count() === 0, 'Form: no “Ordered chronologically” label');
  await typeInto(page, 'Next payday', -1);
  const typed = await page.getByLabel('Next payday').inputValue();
  assert(typed === live(-1) && await fieldError(page, 'Next payday').count() === 0, `Form: a typed past payday is held (${typed}), with no error while still in the field`);
  await leave(page);
  assert(norm(await fieldError(page, 'Next payday').innerText()) === `${short(-1)} has passed. Enter your next payday.` && await page.getByLabel('Next payday').getAttribute('aria-invalid') === 'true', 'Form: leaving the field shows the inline error for a typed past payday');
  assert((await page.locator('.mini-tl .t-payday .mtl-date').innerText()) === 'Add date', 'Form: a refused date stays off the mini-timeline');
  await typeInto(page, 'Next payday', 0);
  await leave(page);
  assert(norm(await fieldError(page, 'Next payday').innerText()) === 'Pay due today is already in your balance. Enter the payday after it.', 'Form: a typed payday of today is refused (no double-counted pay)');
  await typeInto(page, 'Card due date', -2);
  await leave(page);
  assert(norm(await fieldError(page, 'Card due date').innerText()) === `${short(-2)} has passed. Enter the next due date.`, 'Form: a typed past due date is refused as passed');
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  assert(await page.locator('.plaid-dialog h2', { hasText: 'Accounts connected' }).count() === 1 && await page.locator('.overview .onboard-tip.is-connected, .demo-tag:has-text("Sandbox")').count() === 0, 'Form: Continue is refused while a date is wrong');
  await typeInto(page, 'Card due date', 9);
  await typeInto(page, 'Next payday', 9);
  await leave(page);
  assert(await page.locator('.df-err').count() === 0 && norm(await page.locator('.dates-why').innerText()) === 'Same day · ordered automatically', 'Form: the same day for both is accepted and noted');
  await typeInto(page, 'Next payday', 4);
  await leave(page);
  assert(await order(page) === 'Today → Next payday → Card due', 'Form: payday before the due date is accepted, in date order');
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.locator('.overview').waitFor();
  const overview = norm(await page.locator('main').innerText());
  const agenda = await page.locator('.overview-agenda .agenda-date').allInnerTexts();
  assert(agenda.join() === [short(1), short(4), short(9)].join() && overview.includes('Paying your card in full would leave $55 before payday'), `Overview: payment, payday, then the due date (${agenda.join(', ')}); the comparison runs to payday`);
  await page.locator('li.agenda-row', { hasText: 'Credit card due date' }).hover();
  assert(await page.locator('.ribbon-box').count() === 1, 'Overview: hovering the due date after payday keeps the chart intact');
  await page.getByRole('button', { name: 'Review decision', exact: true }).click();
  const timeline = await page.locator('.timeline .tl').allInnerTexts();
  assert(norm(timeline.join(' | ')).includes(`${short(4)} Payday | ${short(9)} Card due`), 'Card decision: payday shown before the due date');
  await page.getByRole('button', { name: 'Explore my options', exact: true }).click();
  assert((await page.locator('.workspace').innerText()).includes('Projected cash before payday'), 'Compare opens on these dates');
  await context.close();
}
{
  const { context, page } = await connectWith({ ...liveFx.alex.snapshot, credit: [{ accountId: 'card', statement: 485, minimum: 35, dueDate: live(-3), issueDate: live(-25) }] });
  assert(norm(await page.locator('.plaid-dialog .problem-list').innerText()).includes('’s payment was due') && await page.getByLabel('Card due date').count() === 0, 'Form: a statement due date that has passed is explained; no date is asked for in its place');
  await context.close();
}
await browser.close();
assert(errors.length === 0, `No console or page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);
console.log(`\n${checks.length} checks passed`);
