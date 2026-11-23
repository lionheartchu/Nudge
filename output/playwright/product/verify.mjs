// The Nudge product journey end to end (Connect → Discover → Compare → Understand → Review → Resolve → Revisit),
// at 1440, 1280, 390 and 360: navigation, browser Back/Forward and refresh, the financial figures for October and
// November, the buffer setting, input errors and focus, decision records (save, reason, edit, delete, persistence,
// Reset), the November check-in, overflow and the fixed action bar. Study A sessions keep nothing.
//   PLAYWRIGHT_PATH=… node output/playwright/product/verify.mjs [http://127.0.0.1:4173/]
import fs from 'node:fs';
import path from 'node:path';

const { chromium } = await import(process.env.PLAYWRIGHT_PATH ?? 'playwright');
const BASE = process.argv[2] ?? 'http://127.0.0.1:4173/';
const HERE = path.dirname(new URL(import.meta.url).pathname);
const browser = await chromium.launch({ channel: 'chrome' });
const checks = [];
const errors = [];
const external = [];
const assert = (ok, label) => { if (!ok) throw new Error(`FAILED: ${label}`); checks.push(label); console.log(`PASS  ${label}`); };
const norm = t => (t ?? '').replace(/\s+/g, ' ').trim();

async function open(viewport, route = '') {
  const context = await browser.newContext({ viewport, reducedMotion: 'reduce' });
  const page = await context.newPage();
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('request', r => { const u = r.url(); if (!u.startsWith(BASE) && !u.startsWith('data:')) external.push(u); });
  await page.goto(BASE + route, { waitUntil: 'networkidle' });
  return { context, page };
}
const button = (page, name) => page.getByRole('button', { name, exact: true });
const nav = (page, name) => page.locator('.page-nav').getByRole('button', { name });
const text = async (page, sel = 'main') => norm(await page.locator(sel).first().innerText());
const h1 = page => text(page, 'h1');
const focusedHeading = page => page.evaluate(() => document.activeElement?.tagName === 'H1');
const overflow = page => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const stored = page => page.evaluate(() => JSON.parse(localStorage.getItem('nudge-decisions-v1') ?? '[]'));
const settle = page => page.waitForTimeout(150);

for (const viewport of [{ width: 1440, height: 900 }, { width: 1280, height: 800 }, { width: 390, height: 844 }, { width: 360, height: 780 }]) {
  const w = viewport.width;
  const desktop = w > 960;
  const { context, page } = await open(viewport);
  const noOverflow = async label => assert(await overflow(page) <= 0, `${w} ${label}: no horizontal overflow`);

  // Homepage: the proposition, the decision with real figures, one primary action; no source inventory.
  const home = norm(await page.locator('.landing').innerText());
  assert(norm(await page.locator('.lp-title').innerText()) === 'Understand your money while you decide' && await page.locator('.lp-start').count() === 2, `${w} Homepage: the proposition and the demo as the primary action (hero and close)`);
  const heroFloat = norm(await page.locator('.lp-hero-stage').innerText());
  assert(home.includes('$485') && home.includes('−$5') && home.includes('$200') && home.includes('$205') && home.includes('$760') && (desktop ? heroFloat.includes('$485') && heroFloat.includes('Oct 25') : true) && heroFloat.includes('−$5') && heroFloat.includes('$200'),
    `${w} Homepage: the bill, what each payment leaves before payday, and November, from the demo's own numbers`);
  assert(!/what the demo brings together|no bank login|connect your accounts/i.test(home) && await page.locator('.landing .source-list').count() === 0, `${w} Homepage: no account-source inventory or connection pitch`);
  assert(norm(await page.locator('.lp-fineprint').innerText()) === 'An interactive demo with sample data. No sign-up.' && norm(await page.locator('.lp-foot p').innerText()).includes('account connections and payments are simulated'), `${w} Homepage: the sample-data disclosure is short and in place`);
  const ribbon = await page.evaluate(() => { const img = document.querySelector('.lp-ribbon img'); return { src: img.currentSrc, w: img.naturalWidth }; });
  assert(/nudge-ribbon-(760|1400)\.webp$/.test(ribbon.src), `${w} Homepage: the ribbon loads as a light WebP (${ribbon.src.split('/').pop()})`);
  const hidden = await page.evaluate(() => [...document.querySelectorAll('[data-reveal]')].filter(el => getComputedStyle(el).opacity !== '1').length);
  assert(hidden === 0, `${w} Homepage: with reduced motion, every section is visible without animation`);
  await noOverflow('Homepage');
  await page.locator('.lp-how').click();
  await page.waitForTimeout(300);
  assert(await page.evaluate(() => Math.abs(document.querySelector('#how').getBoundingClientRect().top) < 120), `${w} Homepage: See how it works goes to the story`);
  await page.evaluate(() => scrollTo(0, 0));

  // Connect → Overview
  await button(page, 'Try the interactive demo').first().click();
  await button(page, 'Continue').waitFor({ timeout: 10000 });
  assert(await page.evaluate(() => document.activeElement?.textContent?.trim().startsWith('Continue')), `${w} Connect: when the demo accounts are connected, focus moves to Continue`);
  await button(page, 'Continue').click();
  await page.locator('#overview-title').waitFor();
  const overview = await text(page);
  assert(await focusedHeading(page) && overview.includes('$540') && overview.includes('$485') && overview.includes('Alex’s demo accounts'), `${w} Overview: the heading is focused; $540 checking and the $485 statement`);
  const firstSection = await page.locator('.overview > section').first().getAttribute('class');
  assert(firstSection.includes('overview-attention') && norm(await page.locator('.insight-line').innerText()) === 'Paying your card in full could leave you $5 short before payday.', `${w} Overview: the situation leads, before accounts and activity`);
  await noOverflow('Overview');
  await page.locator('.overview-upcoming').getByRole('button', { name: 'Not this month' }).click();
  assert((await text(page)).includes('a full payment would leave $55 before payday, below a $200 buffer'), `${w} Overview: excluding the phone bill recalculates to $55, below a $200 buffer (an example, not "your goal")`);
  await page.locator('.overview-upcoming').getByRole('button', { name: 'Change' }).click();
  await page.locator('.overview-upcoming').getByRole('button', { name: 'Yes, include it' }).click();
  assert((await text(page)).includes('$5 short'), `${w} Overview: including the bill restores $5 short`);

  // Card decision: buffer is a suggestion, editable, validated on Save
  await button(page, 'Review decision').click();
  await page.locator('.dash').waitFor();
  assert(await focusedHeading(page) && await h1(page) === 'Paying in full could leave you $5 short.', `${w} Card decision: the finding, heading focused`);
  const bufferRow = page.locator('.evidence .buffer-setting');
  assert(norm(await bufferRow.innerText()).includes('$200') && norm(await bufferRow.innerText()).includes('Example'), `${w} Card decision: the $200 buffer is labelled as an example`);
  await bufferRow.getByRole('button', { name: /Change cash buffer/ }).click();
  await page.getByLabel('Cash buffer until payday').fill('900');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  assert(norm(await page.locator('.evidence .field-error').innerText()) === 'No more than the $540 in checking.' && await page.getByLabel('Cash buffer until payday').getAttribute('aria-invalid') === 'true', `${w} Buffer: an amount above checking is refused beside the field`);
  await page.getByLabel('Cash buffer until payday').fill('150');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  assert(norm(await bufferRow.innerText()).includes('$150') && norm(await bufferRow.innerText()).includes('Set by you'), `${w} Buffer: saving $150 marks it Set by you`);
  await noOverflow('Card decision');

  // Compare
  await button(page, 'Explore my options').click();
  await page.locator('#workspace-title').waitFor();
  const optB = page.locator('.option[data-option="B"]');
  assert(await page.getByLabel(/Option B payment amount/).inputValue() === '330' && norm(await optB.innerText()).includes('Keeps your $150 buffer'), `${w} Compare: with a $150 buffer, Option B starts at $330 and keeps your buffer`);
  await page.locator('.workspace-settings').getByRole('button', { name: /Change cash buffer/ }).click();
  await page.getByLabel('Cash buffer', { exact: true }).fill('200');
  await page.locator('.workspace-settings').getByRole('button', { name: 'Save', exact: true }).click();
  assert(await page.getByLabel(/Option B payment amount/).inputValue() === '280', `${w} Compare: back to a $200 buffer, Option B is $280`);
  await page.getByRole('radio', { name: /Option A/ }).check();
  assert(norm(await page.locator('.actionbar p').innerText()) === 'Cannot simulate: −$5 before payday.' && norm(await page.locator('.actionbar-hint').innerText()) === 'Option B keeps cash above $0.' && await page.locator('.actionbar .btn-primary').isDisabled(),
    `${w} Compare: paying in full (−$5) cannot be simulated, and the bar says the way out`);
  await page.getByLabel(/Option B payment amount/).fill('20');
  const err = page.locator('#option-b-error');
  assert(norm(await err.innerText()) === 'At least the $35 minimum.' && (await page.getByLabel(/Option B payment amount/).getAttribute('aria-describedby')).includes('option-b-error'), `${w} Compare: an amount below the minimum shows its error beside the field, linked to it`);
  const box = await page.getByLabel(/Option B payment amount/).boundingBox(); const ebox = await err.boundingBox();
  assert(ebox.y - (box.y + box.height) < 40, `${w} Compare: the error sits right under the field (${Math.round(ebox.y - box.y - box.height)}px)`);
  await page.getByLabel(/Option B payment amount/).fill('340');
  await page.getByRole('radio', { name: /Option B/ }).check();
  const b340 = norm(await optB.innerText());
  assert(b340.includes('$140') && b340.includes('$145'), `${w} Compare: $340 gives $140 before payday and $145 unpaid`);
  await page.getByLabel(/Option B payment amount/).fill('280');
  await page.getByRole('radio', { name: /Option B/ }).check();
  const b280 = norm(await optB.innerText());
  assert(b280.includes('$200') && b280.includes('$205') && b280.includes('Keeps your $200 buffer'), `${w} Compare: $280 gives $200 before payday, $205 unpaid`);
  await noOverflow('Compare');
  // Keyboard: nothing focused hides under the fixed action bar.
  await page.locator('#workspace-title').evaluate(el => { el.tabIndex = -1; el.focus(); });
  let covered = 0;
  for (let i = 0; i < 18; i++) {
    await page.keyboard.press('Tab');
    covered += await page.evaluate(() => { const el = document.activeElement; const bar = document.querySelector('.workspace .actionbar'); if (!el || !bar || bar.contains(el) || el.closest('dialog:not(.workspace)')) return 0; const r = el.getBoundingClientRect(), b = bar.getBoundingClientRect(); return r.bottom > b.top + 1 && r.top < b.bottom ? 1 : 0; });
  }
  assert(covered === 0, `${w} Compare: no focused control sits behind the fixed action bar`);

  // Review → Simulate → record a reason
  await page.getByRole('button', { name: /^Review \$280/ }).click();
  const review = page.locator('.review-dialog');
  const reviewText = norm(await review.innerText());
  assert(reviewText.includes('Review your payment') && reviewText.includes('$280') && reviewText.includes('$200') && reviewText.includes('$205') && reviewText.includes('The trade-off') && reviewText.includes('No money moves'), `${w} Review: amount, cash before payday, statement left unpaid and the trade-off`);
  await button(page, 'Simulate payment').click();
  const done = norm(await review.innerText());
  assert(done.includes('Demo payment completed') && done.includes('$260') && done.includes('$200') && done.includes('$205') && done.includes('No money moved') && done.includes('Why this amount?'), `${w} Resolve: completed, no money moved, and an optional reason`);
  assert(await page.locator('.record-reason input[type="checkbox"]:checked').count() === 0, `${w} Resolve: no reason is preselected`);
  await page.getByRole('checkbox', { name: 'Phone bill before payday' }).check();
  await page.getByLabel('In your own words').fill('Keep cash for the phone bill');
  await button(page, 'Done').click();
  await page.locator('.hero-done').waitFor();
  assert(await focusedHeading(page) && (await h1(page)) === 'Demo payment of $280 completed', `${w} Result: the resolution, heading focused`);
  const result = await text(page);
  assert(result.includes('Saved to My decisions') && result.includes('Still open: $205') && result.includes('Phone bill before payday') && result.includes('Keep cash for the phone bill') && result.includes('No money moved'), `${w} Result: what was chosen, what's still open, and the reason`);
  const saved = await stored(page);
  assert(saved.length === 1 && saved[0].payment === 280 && saved[0].projected === 200 && saved[0].remaining === 205 && saved[0].reasons.join() === 'Phone bill before payday', `${w} Record: saved on this device with the figures and only the chosen reason`);
  await noOverflow('Result');

  // Browser Back / Forward, refresh
  await nav(page, 'Overview').click();
  await page.locator('#overview-title').waitFor();
  assert((await text(page)).includes('$205 remains unpaid'), `${w} Overview after: $205 remains unpaid`);
  await page.goBack(); await page.locator('.hero-done').waitFor();
  assert((await h1(page)).startsWith('Demo payment of $280'), `${w} Back: returns to the result`);
  await page.goForward(); await page.locator('#overview-title').waitFor();
  assert(true, `${w} Forward: returns to the Overview`);
  await nav(page, /My decisions/).click();
  await page.locator('#decisions-title').waitFor();
  await page.reload(); await page.locator('#decisions-title').waitFor();
  assert(await page.locator('.decision-record').count() === 1 && (await text(page)).includes('Paid $280 of the $485 statement'), `${w} Refresh: My decisions comes back with its record`);
  await noOverflow('My decisions');

  // Edit a reason; delete needs a confirmation
  await page.getByRole('button', { name: /Edit reason/ }).click();
  await page.getByRole('checkbox', { name: 'Keep my buffer' }).check();
  await button(page, 'Save reason').click();
  assert((await stored(page))[0].reasons.join() === 'Phone bill before payday,Keep my buffer', `${w} My decisions: editing the reason saves it`);

  // November
  await button(page, 'Try next month').click();
  await page.locator('#revisit-title').waitFor();
  assert(await focusedHeading(page) && (await text(page)).includes('Last month, $205 was left after your $280 payment'), `${w} Check-in: starts from the saved October decision`);
  assert(await page.locator('.checkin input:checked').count() === 0, `${w} Check-in: nothing preselected`);
  await page.getByRole('radio', { name: 'Yes, I paid it' }).check();
  await page.getByRole('radio', { name: 'Enough' }).check();
  await page.getByRole('radio', { name: 'Yes, same' }).check();
  await page.getByRole('radio', { name: 'Yes', exact: true }).check();
  assert(norm(await page.locator('.checkin-reveal').innerText()) === 'Yes. $760 − $500 − $60 = $200, exactly your $200 buffer.', `${w} Check-in: the prediction is revealed with November's arithmetic`);
  const compareTable = norm(await page.locator('.month-compare').innerText());
  assert(compareTable.includes('$540') && compareTable.includes('$760') && compareTable.includes('$485') && compareTable.includes('$500') && compareTable.includes('$35') && compareTable.includes('$40'), `${w} Check-in: October and November side by side`);
  await noOverflow('Check-in');
  await button(page, 'Continue to November').click();
  await page.locator('.dash').waitFor();
  assert(await focusedHeading(page) && (await h1(page)) === 'Paying in full leaves $200 before payday.' && (await text(page)).includes('In October you paid $280 of $485'), `${w} November: the decision, with last time's choice and reason`);
  await button(page, 'Explore my options').click();
  await page.locator('#workspace-title').waitFor();
  assert(norm(await optB.innerText()).includes('Same as last time') && await page.getByLabel(/Option B payment amount/).inputValue() === '280' && norm(await optB.innerText()).includes('$420') && norm(await optB.innerText()).includes('$220'), `${w} November Compare: Option B is last time's $280 (a comparison): $420 before payday, $220 unpaid`);
  await page.getByRole('radio', { name: /Option A/ }).check();
  await page.getByRole('button', { name: /^Review \$500/ }).click();
  await button(page, 'Simulate payment').click();
  await button(page, 'Done').click();
  await page.locator('.hero-done').waitFor();
  assert((await h1(page)) === 'Demo payment of $500 completed' && await page.getByRole('button', { name: 'Try next month' }).count() === 0, `${w} November result: completed; no further month`);
  await nav(page, /My decisions/).click();
  await page.locator('#decisions-title').waitFor();
  const all = await stored(page);
  assert(all.length === 2 && all[0].followUp === 'paid' && all[0].feeling === 'enough' && all[1].payment === 500 && all[1].month === 'nov', `${w} My decisions: two records; October carries the check-in answers`);
  assert(norm(await page.locator('.decision-record').first().innerText()).includes('Paid $500 of the $500 statement'), `${w} My decisions: newest first`);

  // Delete with confirmation; Reset keeps records
  await page.locator('.decision-record').first().getByRole('button', { name: /^Delete$/ }).click();
  assert((await text(page)).includes('Delete this record? The simulated payment isn’t undone.') && (await stored(page)).length === 2, `${w} Delete: asks first`);
  await page.locator('.decision-record').first().locator('.record-confirm').getByRole('button', { name: 'Delete' }).click();
  assert((await stored(page)).length === 1, `${w} Delete: removes only that record`);
  await page.getByRole('button', { name: 'Reset demo' }).click();
  assert(await page.locator('.lp-title').isVisible() && (await stored(page)).length === 1, `${w} Reset: back to the homepage; saved decisions stay`);
  await context.close();
}

// Study A's consent-variant previews keep the existing Connect entry.
{
  const { context, page } = await open({ width: 1440, height: 900 }, '?variant=B');
  assert(await button(page, 'Connect your accounts').isVisible() && await page.locator('.landing').count() === 0, 'Preview ?variant=B: the existing Connect entry, not the homepage');
  await context.close();
}

// Study A sessions keep nothing on the device.
{
  const { context, page } = await open({ width: 1440, height: 900 }, '?experiment=linking');
  const keys = await page.evaluate(() => [...Object.keys(localStorage), ...Object.keys(sessionStorage)]);
  assert(!keys.includes('nudge-decisions-v1') && !keys.includes('nudge-product-session-v1'), 'Study A session: no product memory is written');
  await context.close();
}
await browser.close();
assert(!errors.length, `No page or console errors${errors.length ? `: ${errors.slice(0, 3).join(' | ')}` : ''}`);
assert(!external.length, `No external requests${external.length ? `: ${external.slice(0, 3).join(' | ')}` : ''}`);
fs.writeFileSync(path.join(HERE, 'results.json'), JSON.stringify({ checks: checks.length, labels: checks }, null, 1));
console.log(`\nPASSED ${checks.length} product journey checks`);
