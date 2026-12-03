// Product Compare (Card decision → Compare → explanations → Review), reached from / through the demo path.
// Usage (dev server on 127.0.0.1:4173, e.g. `npx vite --port 4173`):
//   PLAYWRIGHT_PATH=/path/to/playwright/index.mjs node output/playwright/compare/verify.mjs [baseURL]
// Checks the scenario numbers and copy, the explanations, the editable amount, the phone-bill choice, the
// review, that nothing is stored or sent, and that / and the Study A link still open their own entries.
// Writes results.json and screenshots next to this file.
import fs from 'node:fs';
import path from 'node:path';

const { chromium } = await import(process.env.PLAYWRIGHT_PATH ?? 'playwright');
const BASE = process.argv[2] ?? 'http://127.0.0.1:4173/';
const HERE = path.dirname(new URL(import.meta.url).pathname);
const checks = [];
const errors = [];
const external = [];
const assert = (ok, label) => { if (!ok) throw new Error(`FAILED: ${label}`); checks.push(label); };
const norm = text => (text ?? '').replace(/\s+/g, ' ').trim();
const browser = await chromium.launch({ channel: 'chrome' });

async function open(route, viewport) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('request', r => { const u = r.url(); if (!u.startsWith(BASE) && !u.startsWith('data:')) external.push(u); });
  // This suite covers the original Compare (study sessions, and ?compare=classic while the Aperture Split is reviewed).
  await page.goto(`${BASE}${route}${route.includes('?') ? '&' : '?'}compare=classic`, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  return { context, page };
}
const button = (page, name) => page.getByRole('button', { name, exact: true });
const text = async (page, selector) => norm(await page.locator(selector).first().innerText());
const storage = page => page.evaluate(() => ({ local: Object.keys(localStorage), session: Object.keys(sessionStorage) }));
const option = (page, key) => page.locator(`.option[data-option="${key}"]`);
// The demo path from the welcome to the Card decision.
async function toDecision(page) {
  await button(page, 'Try sample data').click();
  await page.locator('#overview-title').waitFor();
  await button(page, 'Review decision').click();
  await page.locator('.dash').waitFor();
}

for (const viewport of [{ width: 1440, height: 900 }, { width: 1280, height: 800 }]) {
  const w = viewport.width;
  const shot = name => path.join(HERE, `${w}-${name}.png`);
  const { context, page } = await open('', viewport);
  await toDecision(page);

  // 1. Alex's situation: the Card decision.
  assert(await text(page, 'main h1') === 'Paying in full could leave you $5 short.', `${w}: the demo path reaches the Card decision (−$5 if paid in full)`);
  const main = norm(await page.locator('main').innerText());
  assert(['$540', '$485', 'Oct 23', 'Is your $60 phone bill still expected on Oct 22?', 'Oct 25'].every(t => main.includes(t)), `${w}: checking $540, $485 statement due Oct 23, $60 phone bill Oct 22, payday Oct 25`);
  assert(main.includes('Demo') || norm(await page.locator('header').innerText()).includes('Demo · Sample data'), `${w}: sample data is labeled`);
  assert(!/connect your accounts|get started/i.test(main), `${w}: no Study A entry or connection step`);
  await page.screenshot({ path: shot('1-decision') });

  // 2–3. The two options, named by their amounts, and their consequences.
  await button(page, 'Explore my options').click();
  await page.locator('#workspace-title').waitFor();
  const amountB = page.getByLabel('Option B payment amount');
  const a = norm(await option(page, 'A').innerText());
  const b = () => option(page, 'B').innerText().then(norm);
  assert(a.includes('Pay $485') && a.includes('Projected cash before payday −$5') && a.includes('Statement left unpaid $0') && !/simulat/i.test(a), `${w}: Option A pays $485, leaves −$5 before payday and $0 unpaid; the card carries no simulation note`);
  assert(await text(page, '.workspace-context') === 'Chase credit card · $485 due Oct 23 · Payday Oct 25' && await page.locator('.workspace-head .fine').count() === 0, `${w}: one line of scenario metadata`);
  const head = norm(await page.locator('.workspace-head').innerText());
  const bills = { include: page.getByRole('radio', { name: 'Include bill' }), exclude: page.getByRole('radio', { name: 'Exclude bill' }) };
  const gap = await page.evaluate(() => { const q = document.querySelector('.bill-choice p').getBoundingClientRect(); const c = document.querySelector('.bill-choice .chip').getBoundingClientRect(); return { x: c.left - q.right, y: Math.abs((c.top + c.bottom) / 2 - (q.top + q.bottom) / 2) }; });
  assert(head.includes('Include the $60 phone bill due Oct 22?') && !head.includes('Predicted from previous transactions') && await bills.include.isChecked() && !(await bills.exclude.isChecked()) && await text(page, '.bill-choice .chip.is-on') === 'Include bill', `${w}: the phone-bill question offers Include bill / Exclude bill, with the included state selected`);
  assert(gap.x >= 0 && gap.x <= 24 && gap.y <= 4, `${w}: the choices sit right beside the question (${Math.round(gap.x)}px)`);
  const field = await page.evaluate(() => ({ svg: document.querySelectorAll('.option[data-option="B"] .option-pay svg').length, prefix: document.querySelector('.option-amount > .num')?.textContent, input: document.querySelector('#option-b-amount').value, range: getComputedStyle(document.querySelector('#option-b-range')).display }));
  assert(field.svg === 0 && field.prefix === '$' && field.input === '280' && field.range === 'none', `${w}: Option B is "$" plus a plain field holding 280, no icon, range hidden`);
  const sizes = await page.evaluate(() => [document.querySelector('.option[data-option="A"] .option-pay .num'), document.querySelector('#option-b-amount')].map(el => { const c = getComputedStyle(el); return `${c.fontSize}/${c.fontWeight}`; }));
  assert(sizes[0] === sizes[1], `${w}: the editable amount uses Option A's amount type (${sizes[0]})`);
  assert(await amountB.inputValue() === '280' && (await b()).includes('Projected cash before payday $200') && (await b()).includes('Statement left unpaid $205') && (await b()).includes('The unpaid part may accrue interest.'), `${w}: Option B starts at an editable $280: $200 before payday, $205 unpaid that may accrue interest`);
  assert(!/minimum|pay in full|keep \$200/i.test(await b()) && !/pay in full/i.test(a), `${w}: options are named "Pay $485" and "Pay $280", and $280 is not called the minimum`);
  const workspace = norm(await page.locator('.workspace').innerText()).toLowerCase();
  assert(!/\bbest\b|recommended|correct|right choice|suggested/.test(workspace), `${w}: neither option is called best, recommended, suggested or correct`);
  assert(!/\$\d[\d,]* (in|of) interest|interest (of|charge|cost)[^.]*\$\d/.test(workspace), `${w}: no interest amount is estimated`);
  assert(await button(page, 'Why this matters').count() === 0 && await button(page, 'Try a different amount').count() === 0 && await page.locator('select, details.concept-more').count() === 0, `${w}: no separate amount mode, nested explanation or concept dropdown`);
  await page.screenshot({ path: shot('2-compare') });

  // Until the bill is answered, the explanation labels it as predicted.
  await button(page, 'Explain option A').click();
  assert(norm(await page.locator('.explain-dialog').innerText()).includes('Includes the predicted $60 phone bill'), `${w}: an unanswered phone bill is labeled predicted in the explanation`);
  await button(page, 'Close explanation').click();

  // The phone-bill choice recalculates both options and shows which is selected.
  await bills.exclude.click();
  assert(norm(await option(page, 'A').innerText()).includes('Projected cash before payday $55') && await amountB.inputValue() === '340' && (await b()).includes('Projected cash before payday $200'), `${w}: Exclude bill recalculates A to $55 and B to $340`);
  assert(await bills.exclude.isChecked() && await text(page, '.bill-choice .chip.is-on') === 'Exclude bill', `${w}: Exclude bill is shown as selected`);
  await bills.include.click();
  assert(norm(await option(page, 'A').innerText()).includes('−$5') && await amountB.inputValue() === '280', `${w}: Include bill restores −$5 and $280`);

  // The summary is one sentence that follows the selection; before one it states the trade-off.
  const summary = () => text(page, '#learning-summary p');
  const oneSentence = line => line.replace(/^Option [AB] · /, '').split(/[.!?](\s|$)/).filter(part => part && part.trim()).length === 1;
  assert((await summary()) === 'Paying more now leaves less unpaid on the card, and less cash until payday.' && await page.locator('#learning-summary h3').count() === 0, `${w}: before a selection the summary is one trade-off sentence`);
  await option(page, 'A').getByRole('radio').check();
  assert((await summary()) === 'Option A · Clears the statement, but the phone bill takes checking below $0 before payday.' && oneSentence(await summary()), `${w}: selecting A updates the one-sentence summary`);
  assert(norm(await page.locator('.actionbar p').innerText()) === 'Cannot simulate: −$5 before payday.' && await page.getByRole('button', { name: /Review/ }).isDisabled(), `${w}: the simulation rule appears only once A is selected to proceed`);
  await option(page, 'B').getByRole('radio').check();
  assert((await summary()).startsWith('Option B · Keeps the cash buffer until payday') && oneSentence(await summary()) && !(await summary()).includes('interest'), `${w}: selecting B updates the summary without repeating the interest note`);

  // 4. Explain option A/B opens one short explanation; reading it never changes the selection.
  await button(page, 'Explain option A').click();
  let dialog = page.locator('.explain-dialog');
  await dialog.waitFor();
  const explainA = norm(await dialog.innerText());
  const tradeoff = () => text(page, '.explain-tradeoff p');
  const sentences = line => line.split(/[.!?](\s|$)/).filter(part => part && part.trim()).length;
  assert(explainA.startsWith('Option A: Pay $485') && ['Projected cash before payday −$5', 'Includes the $60 phone bill', 'Statement left unpaid $0', 'Statement cleared', 'The trade-off'].every(t => explainA.includes(t)) && await dialog.locator('.outcomes > div').count() === 2, `${w}: Explain option A shows the payment, its two outcomes and the trade-off`);
  assert(await dialog.locator('.outcomes dd').first().getAttribute('class') === 'num bad', `${w}: A's −$5 uses the shortfall color`);
  assert((await tradeoff()) === 'Paying the full statement usually avoids interest. But after the phone bill, checking would fall below $0 before payday, which can mean a declined payment or an overdraft fee.' && sentences(await tradeoff()) <= 2, `${w}: A's trade-off is two sentences covering interest and the shortfall`);
  assert(await option(page, 'B').getByRole('radio').isChecked(), `${w}: explaining A leaves B selected`);
  await dialog.getByRole('button', { name: 'overdraft' }).click();
  const definition = page.locator('.annotation');
  assert(norm(await definition.innerText()).startsWith('Overdraft') && await page.locator('.definition-dialog').count() === 0, `${w}: a term inside the explanation opens its short definition beside it, not a dialog`);
  await page.screenshot({ path: shot('3-explain-A-term') });
  await definition.getByRole('button', { name: 'Close definition' }).click();
  await button(page, 'Close explanation').click();
  await button(page, 'Explain option B').click();
  dialog = page.locator('.explain-dialog');
  await dialog.waitFor();
  const explainB = norm(await dialog.innerText());
  assert(explainB.startsWith('Option B: Pay $280') && ['Projected cash before payday $200', 'Statement left unpaid $205', 'Carries to next month’s statement', 'The trade-off'].every(t => explainB.includes(t)) && await dialog.locator('.outcomes dd').first().getAttribute('class') === 'num good', `${w}: Explain option B shows $200 (goal color) and $205 due Oct 23`);
  assert((await tradeoff()) === 'You keep a $200 cash buffer until payday, but the unpaid part may accrue interest.', `${w}: B's trade-off is one sentence`);
  await dialog.getByRole('button', { name: 'cash buffer' }).click();
  assert(norm(await page.locator('.annotation').innerText()).startsWith('Cash buffer'), `${w}: cash buffer opens its definition`);
  await page.keyboard.press('Escape');
  assert(await page.locator('.annotation').count() === 0 && await dialog.isVisible() && await page.evaluate(() => document.activeElement?.textContent) === 'cash buffer', `${w}: Escape closes only the definition and returns focus to the term`);
  await page.screenshot({ path: shot('3-explain-B') });
  await button(page, 'Close explanation').click();
  assert(await page.evaluate(() => document.activeElement?.textContent) === 'Explain option B', `${w}: closing the explanation returns focus to its button`);

  // Inline definitions on the Compare rows use that option's numbers.
  await option(page, 'B').getByRole('button', { name: 'Statement left unpaid' }).click();
  assert(norm(await page.locator('.annotation').innerText()).includes('$485 − $280 = $205'), `${w}: the underlined row label opens a definition with Option B's numbers`);
  await page.locator('.annotation').getByRole('button', { name: 'Close definition' }).click();

  // Option B's amount is edited in place, with the existing limits.
  await amountB.fill('340');
  assert((await b()).includes('Projected cash before payday $140') && (await b()).includes('Statement left unpaid $145') && await page.getByRole('button', { name: 'Review $340' }).isEnabled(), `${w}: typing $340 updates B to $140 before payday and $145 unpaid at once`);
  await page.screenshot({ path: shot('4-compare-340') });
  await button(page, 'Explain option B').click();
  const explain340 = norm(await page.locator('.explain-dialog').innerText());
  assert(explain340.startsWith('Option B: Pay $340') && explain340.includes('$140') && explain340.includes('$145') && (await tradeoff()).startsWith('You keep less than a $200 cash buffer'), `${w}: the explanation follows the edited amount ($340: $140 and $145)`);
  await button(page, 'Close explanation').click();
  await amountB.focus();
  assert(await page.locator('#option-b-range').isVisible(), `${w}: the $35–$485 range shows while editing`);
  await amountB.fill('20');
  await amountB.blur();
  assert((await b()).includes('At least the $35 minimum.') && (await b()).includes('Projected cash before payday —') && await button(page, 'Explain option B').isDisabled() && await page.locator('#option-b-range').isVisible(), `${w}: an amount under the $35 minimum is rejected, and the range stays visible`);
  await amountB.fill('500');
  assert((await b()).includes('No more than the $485 statement.'), `${w}: an amount over the $485 statement is rejected`);
  await amountB.fill('280');
  await amountB.blur();
  assert(!(await page.locator('#option-b-range').isVisible()), `${w}: a valid amount hides the range again`);

  // Practice choice and review.
  await page.getByRole('button', { name: 'Review $280' }).click();
  const review = norm(await page.locator('.review-dialog').innerText());
  assert(review.includes('Simulation only · No money moves.') && review.includes('$280'), `${w}: review states that nothing moves`);
  await page.screenshot({ path: shot('5-review') });

  // Outside a study, only the session's view is kept (no decision before a simulated payment), and Reset demo returns to the welcome.
  const kept = await storage(page);
  assert(kept.local.length === 0 && kept.session.join() === 'nudge-product-session-v1', `${w}: no decision is stored before a simulation; the session keeps only its view for a refresh`);
  await button(page, 'Back').click();
  await page.locator('.workspace').getByRole('button', { name: 'Reset demo' }).click();
  assert(await button(page, 'Try sample data').first().isVisible(), `${w}: Reset demo returns to the homepage`);
  await context.close();
}

// The other entries are unchanged.
{
  const { context, page } = await open('', { width: 1280, height: 800 });
  assert(norm(await page.locator('main h1').innerText()) === 'Understand your money while you decide.' && await button(page, 'Try sample data').count() === 1, '/ opens the homepage with its sample entry');
  await context.close();
}
{
  const { context, page } = await open('link-test?p=999', { width: 1280, height: 800 });
  assert(await button(page, 'Get started').count() === 1 && (await storage(page)).session.includes('nudge-linking-session-v2'), 'Study A link still opens the study welcome and starts its own session');
  await context.close();
}

assert(errors.length === 0, `no page or console errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);
assert(external.length === 0, `no requests outside the app${external.length ? `: ${external.join(' | ')}` : ''}`);
await browser.close();
fs.writeFileSync(path.join(HERE, 'results.json'), JSON.stringify({ base: BASE, passed: checks.length, checks }, null, 2));
console.log(checks.map(c => `PASS  ${c}`).join('\n'));
console.log(`\nPASSED ${checks.length} checks`);
