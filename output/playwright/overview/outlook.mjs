// Overview › Cash outlook (Aperture Ribbon, src/views/CashOutlook.tsx): the figures from model.ts, both paths and the
// band, the before-payday column, inspecting a day from the chart (mouse and keyboard) and from Upcoming activity,
// the include/exclude feedback, the Overview welcome note going after the first chart hover, November (one path), a draft, a simulated result, the link to
// Compare, and no horizontal overflow at 1440, 1280, 390 and 360.
//   PLAYWRIGHT_PATH=… node output/playwright/overview/outlook.mjs [http://127.0.0.1:4173/]
import fs from 'node:fs';
import path from 'node:path';

const { chromium } = await import(process.env.PLAYWRIGHT_PATH ?? 'playwright');
const BASE = process.argv[2] ?? 'http://127.0.0.1:4173/';
const HERE = path.dirname(new URL(import.meta.url).pathname);
const browser = await chromium.launch({ channel: 'chrome', args: ['--disable-gpu', '--force-color-profile=srgb'] });
const checks = [];
const errors = [];
const assert = (ok, label) => { if (!ok) throw new Error(`FAILED: ${label}`); checks.push(label); console.log(`PASS  ${label}`); };
const norm = t => (t ?? '').replace(/\s+/g, ' ').trim();
const base = { stage: 'overview', month: 'oct', bill: 'predicted', goal: 200, goalSet: false, workspace: false, choice: null, customDraft: null, paid: null, recordId: null, reminder: false, revisit: { paidRest: null, feeling: null, bill: null, prediction: null }, plaid: null };

async function open(viewport, session = null, { tip = false } = {}) {
  const context = await browser.newContext({ viewport, reducedMotion: 'no-preference' });
  await context.addInitScript(([s, keepTip]) => {
    if (s) sessionStorage.setItem('nudge-product-session-v1', JSON.stringify(s));
    if (!keepTip) localStorage.setItem('nudge_overview_welcome_dismissed', 'sample,plaid');
  }, [session, tip]);
  const page = await context.newPage();
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(BASE, { waitUntil: 'networkidle' });
  return { context, page };
}
const text = async (page, sel) => norm(await page.locator(sel).first().innerText());
const button = (page, name) => page.getByRole('button', { name, exact: true });

// ---- October from the homepage, with the welcome note
{
  const { context, page } = await open({ width: 1440, height: 900 }, null, { tip: true });
  await button(page, 'Try sample data').first().click();
  await page.locator('.cash-outlook').waitFor();
  await page.mouse.move(5, 5); // the pointer lands where the homepage button was, over Upcoming activity
  assert((await text(page, '.onboard-tip')) === 'Exploring Alex’s sample data. Click any dotted financial term to see how Nudge explains it, or inspect the cash timeline below. Got it' && await page.locator('.cash-outlook .onboard-tip').count() === 0, 'First use: one welcome note at the top of the Overview, none inside the chart');
  assert((await text(page, '.outlook-verdict')) === 'Paying $280 keeps $205 more in checking than paying in full, and leaves $205 unpaid.', 'Verdict: the buffer-keeping payment against paying in full');
  assert((await text(page, '.payday-col')) === 'Before payday · Oct 25 Keep $200 buffer $200 Pay $280 · $205 unpaid Pay in full −$5 Pay $485 · $0 unpaid', 'Before payday · Oct 25: Keep $200 buffer $200 (pay $280) and Pay in full −$5');
  assert((await text(page, '.ribbon-foot')).startsWith('Full payment: $540 − $485 − $60 bill = −$5'), 'The full-payment arithmetic under the chart');
  assert(await page.locator('.rb-path').count() === 1 && await page.locator('.rb-path-full.rb-bad').count() === 1 && await page.locator('.rb-band').count() === 1 && (await text(page, '.ribbon-box')).includes('+$205 kept'), 'Two paths (full payment in the shortfall tone) and the band between them, labelled');
  assert(await page.locator('.rb-shortfall').count() === 1, 'Below $0 is tinted (the full payment goes to −$5)');
  const svgText = sel => page.locator(sel).evaluateAll(nodes => nodes.map(n => n.textContent));
  assert((await svgText('.rb-start-label, .rb-goal-label, .rb-axis-label')).sort().join() === '$0,$200,$540' && (await svgText('.rb-date')).join() === 'Oct 20,Oct 21,Oct 22,Oct 25', 'Axis: $540, the $200 buffer and $0; dates Oct 20 · 21 · 22 · 25');
  const xs = await page.locator('.rb-tick').evaluateAll(ticks => ticks.map(t => Number(t.getAttribute('x1'))));
  assert(Math.abs((xs[1] - xs[0]) - (xs[2] - xs[1])) < 0.5 && Math.abs((xs[3] - xs[2]) - 3 * (xs[1] - xs[0])) < 0.5, 'Calendar-proportional days: 1, 1 and 3 days apart');
  assert(norm(await page.locator('.probe-readout').innerText()) === 'Daily balance · Oct 20 – Oct 25', 'Resting readout: the date range');

  await page.locator('li.agenda-phone').hover();
  assert((await text(page, '.probe-readout')) === 'On Oct 22 Phone bill Buffer path $200 Full payment −$5' && await page.locator('.rb-guide').count() === 1, 'Hovering the phone-bill row inspects Oct 22 on the chart');
  assert(await page.locator('li.agenda-phone.is-hilite').count() === 1, 'The hovered row is highlighted');
  await page.locator('li[data-day="3"]').hover();
  assert((await text(page, '.probe-readout')) === 'On Oct 23 Card due date Buffer path $200 Full payment −$5', 'Hovering the due-date row inspects Oct 23 (between dated steps)');

  await page.locator('.ribbon-box').scrollIntoViewIfNeeded();
  const box = await page.locator('.ribbon-box').boundingBox();
  const payX = await page.locator('.rb-tick').nth(1).evaluate(t => Number(t.getAttribute('x1')));
  await page.mouse.move(box.x + payX + 2, box.y + 100);
  assert((await text(page, '.probe-readout')) === 'On Oct 21 Card payment Buffer path $260 Full payment $55' && await page.locator('li.overview-payment.is-hilite').count() === 1, 'Hovering the chart at Oct 21 shows both balances and highlights the Card payment row');
  assert(await page.locator('.onboard-tip').count() === 0 && await page.evaluate(() => localStorage.getItem('nudge_overview_welcome_dismissed')) === 'sample', 'The welcome note goes after the first chart hover, and stays gone for sample data');
  await page.mouse.move(5, 5);
  assert(norm(await page.locator('.probe-readout').innerText()) === 'Daily balance · Oct 20 – Oct 25', 'Leaving the chart returns to the resting readout');

  await page.locator('.ribbon-box').focus();
  await page.keyboard.press('ArrowRight');
  assert((await text(page, '.probe-readout')).startsWith('On Oct 20 Starting balance'), 'Keyboard: the arrow keys step through the dates');
  await page.keyboard.press('End');
  assert((await text(page, '.probe-readout')) === 'On Oct 25 Before payday Buffer path $200 Full payment −$5', 'Keyboard: End jumps to payday');
  await page.keyboard.press('Escape');
  assert(norm(await page.locator('.probe-readout').innerText()).startsWith('Daily balance'), 'Keyboard: Escape stops inspecting');

  await page.getByRole('button', { name: 'Not this month' }).click();
  await page.waitForTimeout(120);
  assert(await page.locator('.ripple-ring').count() === 2, 'Excluding the bill ripples the bill and the payment nodes');
  assert((await page.locator('.po-delta.is-show').allInnerTexts()).join('|') === '+$60 payment|+$60 available cash', 'Inline change: +$60 payment (buffer path) and +$60 available cash (full payment)');
  await page.waitForTimeout(600);
  assert((await text(page, '.payday-col')).includes('Keep $200 buffer $200 Pay $340 · $145 unpaid') && (await text(page, '.payday-col')).includes('Pay in full $55'), 'After the change: keep the buffer by paying $340; paying in full leaves $55');
  assert((await text(page, '.ribbon-foot')).startsWith('Full payment: $540 − $485 = $55') && await page.locator('.rb-node-off').count() === 1, 'The excluded bill stays on the timeline as an empty node and leaves the arithmetic');
  await page.waitForTimeout(2400);
  assert(await page.locator('.po-delta.is-show').count() === 0, 'The inline change settles after about 2.6 seconds');

  await button(page, 'Adjust payment in Compare →').click();
  await page.locator('dialog.workspace[open]').waitFor();
  assert(true, 'Adjust payment in Compare opens Compare');
  await context.close();
}

// ---- Reduced motion: no ripple, no tween
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  await context.addInitScript(s => { sessionStorage.setItem('nudge-product-session-v1', JSON.stringify(s)); localStorage.setItem('nudge_overview_welcome_dismissed', 'sample,plaid'); }, base);
  const page = await context.newPage();
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Not this month' }).click();
  assert((await text(page, '.payday-col')).includes('Pay in full $55'), 'Reduced motion: the new figures appear at once');
  await context.close();
}

// ---- November (one path), a draft, a simulated result
{
  const { context, page } = await open({ width: 1440, height: 900 }, { ...base, month: 'nov' });
  assert(await page.locator('.rb-path-full').count() === 0 && await page.locator('.rb-band').count() === 0 && (await text(page, '.payday-col')) === 'Before payday · Nov 25 Pay in full $200 Pay $500 · meets buffer', 'November: paying in full meets the buffer, so one path and one figure');
  assert(await page.locator('.payday-col .po-val.is-mint').count() === 1 && (await text(page, '.outlook-verdict')) === 'Paying $500 in full meets a $200 buffer.', 'November: the figure in mint, and the verdict says it meets the buffer');
  await context.close();
}
{
  const { context, page } = await open({ width: 1440, height: 900 }, { ...base, choice: 'B', customDraft: '300' });
  assert((await text(page, '.payday-col')).startsWith('Before payday · Oct 25 Your $300 draft $180 Pay $300 · $185 unpaid') && (await text(page, '.outlook-verdict')).startsWith('Your draft of $300 keeps $185'), 'A draft from Compare: the violet path is the draft ($300 leaves $180)');
  await context.close();
}
{
  const { context, page } = await open({ width: 1440, height: 900 }, { ...base, choice: 'B', paid: 280 });
  assert((await text(page, '.payday-col')).startsWith('Before payday · Oct 25 Your $280 payment $200') && await page.getByRole('button', { name: 'Adjust payment in Compare →' }).count() === 0, 'After a simulated payment: the violet path is that payment; no link to adjust it');
  assert(await page.getByRole('button', { name: 'Not this month' }).count() === 0, 'After a simulated payment the bill can no longer change here');
  await context.close();
}

// ---- Widths
for (const viewport of [{ width: 1280, height: 800 }, { width: 390, height: 844 }, { width: 360, height: 780 }]) {
  const { context, page } = await open(viewport, base);
  await page.locator('.cash-outlook').scrollIntoViewIfNeeded();
  const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  const clipped = await page.locator('.rb-date').evaluateAll(labels => labels.some(l => { const r = l.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth; }));
  assert(over <= 0 && !clipped, `${viewport.width}: no horizontal overflow, every date label on screen`);
  await page.screenshot({ path: path.join(HERE, `outlook-${viewport.width}.png`), fullPage: true });
  await context.close();
}

await browser.close();
assert(errors.length === 0, `No console or page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);
fs.writeFileSync(path.join(HERE, 'results.json'), JSON.stringify({ base: BASE, date: new Date().toISOString(), checks }, null, 2));
console.log(`\n${checks.length} checks passed`);
