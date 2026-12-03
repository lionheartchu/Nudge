// Compare as the Aperture Split (Mature M1): src/views/CompareSplit.tsx, the product's Compare. Alex's October
// sample data from the Card decision. Covers: the ledger (A | statement split | B) and the first-use tip; nothing
// preselected; the slider (keyboard and pointer), typing and presets moving the figures, the belt and the rail
// together; selection kept apart from inspection; the reserved error line (no layout shift) and invalid amounts;
// excluding the bill; a buffer no payment can keep; Review → simulated result; dotted terms beside inspectable
// figures; Escape; the Card decision transition both ways (none under reduced motion); ?compare=classic still
// opening the original Compare; no horizontal overflow at 1440, 1280, 390 and 360.
//   npx vite preview --port 4184 --strictPort
//   PLAYWRIGHT_PATH=… node output/playwright/compare/split.mjs [http://127.0.0.1:4184/]
import fs from 'node:fs';
import path from 'node:path';

const { chromium } = await import(process.env.PLAYWRIGHT_PATH ?? 'playwright');
const BASE = process.argv[2] ?? 'http://127.0.0.1:4184/';
const OUT = path.join(path.dirname(new URL(import.meta.url).pathname), 'split');
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--disable-gpu', '--force-color-profile=srgb'] });
const checks = [];
const errors = [];
const assert = (ok, label) => { if (!ok) throw new Error(`FAILED: ${label}`); checks.push(label); console.log(`PASS  ${label}`); };
const norm = t => (t ?? '').replace(/\s+/g, ' ').trim();

async function open(viewport, { motion = 'reduce', route = '', tip = false } = {}) {
  const context = await browser.newContext({ viewport, reducedMotion: motion });
  await context.addInitScript(keepTip => {
    localStorage.setItem('nudge_overview_welcome_dismissed', 'sample,plaid');
    if (!keepTip) localStorage.setItem('nudge_m1_tip_dismissed', '1');
  }, tip);
  const page = await context.newPage();
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(BASE + route, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Try sample data', exact: true }).first().click();
  await page.getByRole('button', { name: 'Review decision', exact: true }).click();
  await page.locator('.dash').waitFor();
  return { context, page };
}
const explore = async page => { await page.getByRole('button', { name: 'Explore my options', exact: true }).click(); await page.locator('dialog.workspace[open]').waitFor(); };
const text = async (page, sel) => norm(await page.locator(sel).first().innerText());
const wing = (page, k) => page.locator(`.wing[data-option="${k}"]`);
const value = (page, k, i) => wing(page, k).locator('.metric-value').nth(i);
const rail = page => text(page, '.calc-rail');
const status = page => text(page, '.actionbar-status');
const review = page => page.getByRole('button', { name: /^Review / });

// ---- 1440: structure, slider, presets, inspection, errors, bill, buffer, Review
{
  const { context, page } = await open({ width: 1440, height: 900 }, { tip: true });
  await explore(page);
  const [a, bridge, b] = await Promise.all([wing(page, 'A').boundingBox(), page.locator('.bridge').boundingBox(), wing(page, 'B').boundingBox()]);
  assert(a.x < bridge.x && bridge.x < b.x && Math.abs(a.y - b.y) < 1 && Math.round(bridge.width) === 228, 'Ledger: Option A | the 228px statement split | Option B, on one line');
  assert(await page.locator('.options, .option, .option-inspect, .summary').count() === 0 && (await text(page, '#workspace-title')) === 'Compare your payment', 'The original cards, Explain buttons and summary are gone; the heading is unchanged');
  assert((await text(page, '.split-tip')) === 'Type or slide Option B to adjust your payment. Click any figure below to see its math. Got it', 'First use: one quiet tip');
  assert(!(await page.getByRole('radio', { name: /Option A/ }).isChecked()) && !(await page.getByRole('radio', { name: /Option B/ }).isChecked()) && (await status(page)) === 'Select a payment to review.' && await review(page).isDisabled(), 'Nothing is preselected; Review waits for a choice');
  assert(await page.locator('#option-b-amount').inputValue() === '280' && await page.locator('.scrubber').evaluate(r => [r.min, r.max, r.value].join()) === '35,485,280' && await page.locator('.preset.is-active').innerText() === 'Keep buffer ($280)', 'Option B starts at the buffer-keeping $280; the slider runs from the $35 minimum to the $485 statement');
  assert(norm(await wing(page, 'A').locator('.wing-metrics').innerText()) === 'Projected cash before payday $5 below $0 · overdraft risk −$5 Statement left unpaid Clears the statement $0' && await value(page, 'A', 0).getAttribute('class') === 'metric-value num tone-bad', 'Option A: −$5 (shortfall), $0 unpaid');
  assert(norm(await wing(page, 'B').locator('.wing-metrics').innerText()) === 'Projected cash before payday Keeps a $200 buffer $200 Statement left unpaid Carries to next month’s statement $205' && await value(page, 'B', 0).getAttribute('class') === 'metric-value num tone-good', 'Option B: $200 (keeps the buffer), $205 unpaid');
  assert((await text(page, '.bridge')) === 'Option B · statement split 58% paid Paid now $280 Left unpaid $205 +$205 more in checking than Option A', 'The split: 58% paid, $280 now, $205 unpaid, $205 more in checking');
  // Polish: one typographic voice for both amounts; a violet fill to the thumb; a 10px belt with the cash insight
  // directly beneath it, in a neutral tone; the rail's result set apart from its terms.
  const type = sel => page.locator(sel).evaluate(el => { const c = getComputedStyle(el); return [c.fontSize, c.fontWeight, c.color].join(' '); });
  const field = await page.locator('.pay-field').evaluate(el => ({ bg: getComputedStyle(el).backgroundColor, border: getComputedStyle(el).borderTopWidth, dollar: getComputedStyle(el.firstElementChild).color }));
  assert(await type('.wing-amount') === await type('#option-b-amount') && field.bg === 'rgba(0, 0, 0, 0)' && field.border === '1px' && field.dollar === (await type('.wing-amount')).split(' ').slice(2).join(' '), `Option B’s amount matches Option A’s type (${await type('.wing-amount')}), in a hairline frame without a fill`);
  const fill = Number(await page.locator('.scrubber').evaluate(el => getComputedStyle(el).getPropertyValue('--fill')));
  assert(Math.abs(fill - (280 - 35) / 450) < 0.001, `The slider fills to the thumb (${(fill * 100).toFixed(1)}%)`);
  const [legend, insight] = [await page.locator('.belt-legend').boundingBox(), await page.locator('.bridge-insight').boundingBox()];
  assert((await page.locator('.belt').boundingBox()).height === 10 && insight.y - (legend.y + legend.height) < 20 && await page.locator('.bridge-insight strong').evaluate(el => getComputedStyle(el).color) === 'rgb(32, 35, 50)', 'The belt is 10px; “+$205 more in checking” sits right under its legend, in ink, not green');
  const sizes = await page.locator('.calc-rail').evaluate(r => ['.rail-sum', '.rail-word', '.rail-result'].map(sel => parseFloat(getComputedStyle(r.querySelector(sel)).fontSize)));
  assert(sizes[2] > sizes[0] && sizes[1] < sizes[0], `The rail: names smaller than figures, the result largest (${sizes.join(' / ')}px)`);
  const [slider, beltBox] = [await page.locator('.scrubber').boundingBox(), await page.locator('.belt').boundingBox()];
  assert(Math.abs((slider.y + slider.height / 2) - (beltBox.y + beltBox.height / 2)) < 1, 'The belt sits level with Option B’s slider');
  const belt = await page.locator('.belt-paid').evaluate(el => el.getBoundingClientRect().width / el.parentElement.getBoundingClientRect().width);
  assert(Math.abs(belt - 280 / 485) < 0.01, `The belt is $280 of $485 (${(belt * 100).toFixed(1)}%)`);
  assert((await rail(page)) === 'Option B · Projected cash before payday Keeps a $200 buffer. $540 checking − $280 payment − $60 phone bill = $200' && await page.locator('.rail-sum .tone-good').innerText() === '$200', 'The rail starts on Option B’s projected cash, with its arithmetic');
  await page.screenshot({ path: path.join(OUT, '1440-1-open.png') });

  // The slider, from the keyboard: everything follows, and Option B becomes the selection.
  await page.locator('.scrubber').focus();
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight');
  assert(await page.locator('#option-b-amount').inputValue() === '285' && (await text(page, '.bridge')).startsWith('Option B · statement split 59% paid Paid now $285 Left unpaid $200'), 'Slider (arrow keys): $285, 59% paid, $200 unpaid');
  assert((await value(page, 'B', 0).innerText()) === '$195' && await value(page, 'B', 0).getAttribute('class') === 'metric-value num tone-ink' && (await rail(page)).endsWith('$5 under a $200 buffer. $540 checking − $285 payment − $60 phone bill = $195') && await page.locator('.rail-result.tone-ink').count() === 1, 'Below the buffer but above $0: neutral ink in the figure and the rail, “$5 under a $200 buffer”');
  assert(await page.getByRole('radio', { name: /Option B/ }).isChecked() && (await status(page)) === 'Selected: Option B' && (await review(page).innerText()).includes('Review $285') && await page.locator('.split-tip').count() === 0 && await page.evaluate(() => localStorage.getItem('nudge_m1_tip_dismissed')) === '1', 'Adjusting Option B selects it; the tip goes for good');

  // The slider, by pointer: values follow the drag continuously, without the belt's easing.
  const track = await page.locator('.scrubber').boundingBox();
  const thumbX = track.x + 8 + (track.width - 16) * (285 - 35) / 450;
  await page.mouse.move(thumbX, track.y + track.height / 2);
  await page.mouse.down();
  const seen = [];
  for (let i = 1; i <= 8; i++) {
    await page.mouse.move(thumbX + i * 12, track.y + track.height / 2);
    seen.push({ amount: Number(await page.locator('#option-b-amount').inputValue()), live: await page.locator('.split.is-live').count() });
  }
  await page.mouse.up();
  assert(seen.every((s, i) => i === 0 || s.amount > seen[i - 1].amount) && seen.every(s => s.live === 1), `Slider (drag): the amount climbs with the pointer (${seen.map(s => s.amount).join(', ')}) with the belt following live`);
  await page.waitForTimeout(250);
  assert(await page.locator('.split.is-live').count() === 0, 'After the drag the belt eases again');

  // Presets: one click each; the matching one is marked.
  await page.locator('.preset', { hasText: 'Minimum ($35)' }).click();
  assert(await page.locator('#option-b-amount').inputValue() === '35' && (await value(page, 'B', 0).innerText()) === '$445' && (await value(page, 'B', 1).innerText()) === '$450' && (await text(page, '.bridge-value')) === '7% paid' && await page.locator('.preset.is-active').innerText() === 'Minimum ($35)', 'Minimum ($35): $445 before payday, $450 unpaid, 7% paid');
  await page.locator('.preset', { hasText: 'Keep buffer' }).click();
  assert(await page.locator('#option-b-amount').inputValue() === '280', 'Keep buffer ($280) returns to $280');

  // Inspection is separate from selection; terms explain, figures show their arithmetic.
  await value(page, 'A', 1).click();
  assert((await rail(page)) === 'Option A · Statement left unpaid Clears the statement. $485 statement − $485 payment = $0' && await page.getByRole('radio', { name: /Option B/ }).isChecked() && await value(page, 'A', 1).getAttribute('aria-pressed') === 'true' && await wing(page, 'A').locator('.metric.is-inspected').count() === 1, 'Clicking Option A’s unpaid figure explains it in the rail; Option B stays selected');
  await wing(page, 'A').locator('.metric-label .tm', { hasText: 'Projected cash before payday' }).click();
  assert(await page.locator('.annotation').count() === 1 && (await rail(page)).startsWith('Option A · Statement left unpaid'), 'A dotted term opens its definition and leaves the rail as it was');
  await page.keyboard.press('Escape');
  assert(await page.locator('.annotation').count() === 0 && await page.locator('dialog.workspace[open]').count() === 1, 'Escape closes the definition only');

  // Invalid amounts: a reserved line for the error, so nothing below moves.
  const before = (await wing(page, 'B').locator('.wing-metrics').boundingBox()).y;
  await page.locator('#option-b-amount').fill('20');
  const after = (await wing(page, 'B').locator('.wing-metrics').boundingBox()).y;
  assert((await text(page, '#option-b-error')) === 'At least the $35 minimum.' && await page.locator('#option-b-amount').getAttribute('aria-invalid') === 'true' && await page.locator('#option-b-amount').getAttribute('aria-describedby') === 'option-b-error' && before === after, 'Below the minimum: the error in its reserved line, no layout shift');
  assert((await value(page, 'B', 0).innerText()) === '—' && await value(page, 'B', 0).isDisabled() && (await text(page, '.bridge')).endsWith('Enter an amount to see the split.') && (await rail(page)).startsWith('Option A') && await review(page).isDisabled() && (await status(page)) === 'Enter a valid amount for your selected payment.', 'Option B shows —, the rail falls back to Option A, and Review waits');
  await page.getByRole('radio', { name: /Option A/ }).check();
  assert((await status(page)) === 'Cannot simulate: −$5 before payday. Option B keeps cash above $0.' && await review(page).isDisabled(), 'Option A stays selectable; its shortfall can be compared but not simulated');
  for (const [raw, msg] of [['500', 'No more than the $485 statement.'], ['3OO', 'Enter whole dollars, like 300.']]) {
    await page.locator('#option-b-amount').fill(raw);
    assert((await text(page, '#option-b-error')) === msg, `“${raw}”: ${msg}`);
  }
  await page.locator('#option-b-amount').fill('280');
  assert((await text(page, '#option-b-error')) === '' && await page.getByRole('radio', { name: /Option B/ }).isChecked(), 'A valid amount clears the error (and typing selects Option B)');

  // Excluding the bill: the arithmetic drops it, and the buffer-keeping payment moves to $340.
  await page.locator('.bill-choice').getByText('Exclude bill', { exact: true }).click();
  assert((await rail(page)).endsWith('$540 checking − $280 payment = $260') && (await value(page, 'A', 0).innerText()) === '$55' && await page.locator('.preset', { hasText: 'Keep buffer ($340)' }).count() === 1, 'Bill excluded: no bill in the rail, A leaves $55, Keep buffer ($340)');
  await page.locator('.bill-choice').getByText('Include bill', { exact: true }).click();

  // A buffer no payment can keep: the most cash is the minimum, and the preset says so.
  await page.locator('dialog.workspace').getByRole('button', { name: 'Change cash buffer' }).click();
  await page.locator('dialog.workspace').getByLabel('Cash buffer', { exact: true }).fill('480');
  await page.locator('dialog.workspace').getByRole('button', { name: 'Save', exact: true }).click();
  assert(norm(await page.locator('.presets').innerText()) === 'Most cash ($35)' && (await value(page, 'B', 0).innerText()) === '$200' && (await text(page, `${'.wing[data-option="B"]'} .metric-sub`)) === '$280 under your $480 buffer', 'Buffer out of reach ($480): one preset, “Most cash ($35)”; the figures say how far under');
  await page.locator('dialog.workspace').getByRole('button', { name: 'Change cash buffer' }).click();
  await page.locator('dialog.workspace').getByLabel('Cash buffer', { exact: true }).fill('200');
  await page.locator('dialog.workspace').getByRole('button', { name: 'Save', exact: true }).click();

  // Review and the simulated result are the existing flow.
  await page.getByRole('radio', { name: /Option B/ }).check();
  await page.mouse.move(1, 1);
  await page.screenshot({ path: path.join(OUT, '1440-2-selected.png') });
  const railBox = await page.locator('.calc-rail').boundingBox();
  const barBox = await page.locator('.actionbar').boundingBox();
  assert(railBox.y + railBox.height <= barBox.y, 'The rail sits clear of the action bar');
  await review(page).click();
  assert((await text(page, '.review-dialog')).includes('$280') && (await text(page, '.review-dialog')).includes('Simulation only · No money moves.'), 'Review: $280, simulation only');
  await page.getByRole('button', { name: 'Simulate payment', exact: true }).click();
  await page.getByRole('button', { name: 'Done', exact: true }).click();
  assert((await text(page, 'main')).includes('Demo payment of $280 completed') && await page.evaluate(() => JSON.parse(localStorage.getItem('nudge-decisions-v1') ?? '[]').length) === 1, 'Simulate → Done: the result and one saved decision');
  await context.close();
}

// ---- Motion: the Card decision transition, both ways; none under reduced motion
for (const motion of ['no-preference', 'reduce']) {
  const { context, page } = await open({ width: 1440, height: 900 }, { motion });
  await explore(page);
  const into = await wing(page, 'A').evaluate(el => el.getAnimations().map(a => a.effect.getTiming().duration));
  await page.keyboard.press('Escape'); // the dialog's own close
  await page.locator('dialog.workspace').waitFor({ state: 'detached' });
  const back = await page.locator('.dash .hero .h-large').evaluate(el => el.getAnimations().map(a => a.effect.getTiming().duration));
  assert(motion === 'reduce' ? into.length === 0 && back.length === 0 : into.join() === '280' && back.join() === '280', motion === 'reduce' ? 'Reduced motion: no transition either way' : 'Card decision → Compare and back: one 280 ms transition each way');
  await context.close();
}

// ---- The original Compare stays one parameter away
{
  const { context, page } = await open({ width: 1440, height: 900 }, { route: '?compare=classic' });
  await explore(page);
  assert(await page.locator('.options .option').count() === 2 && await page.getByRole('button', { name: 'Explain option A' }).count() === 1 && await page.locator('.split').count() === 0, '?compare=classic: the original two-card Compare');
  await page.keyboard.press('Escape'); // the dialog's own close
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Explore my options', exact: true }).click().catch(async () => {
    await page.getByRole('button', { name: 'Review decision', exact: true }).click();
    await page.getByRole('button', { name: 'Explore my options', exact: true }).click();
  });
  assert(await page.locator('.split').count() === 1, 'Without the parameter: the Aperture Split again');
  await context.close();
}

// ---- Widths: no horizontal overflow; narrow windows stack A, B, then the split
for (const [w, h] of [[1280, 800], [390, 844], [360, 780]]) {
  const { context, page } = await open({ width: w, height: h });
  await explore(page);
  const overflow = await page.locator('dialog.workspace').evaluate(d => d.scrollWidth - d.clientWidth);
  const boxes = await Promise.all([wing(page, 'A'), wing(page, 'B'), page.locator('.bridge')].map(l => l.boundingBox()));
  const stacked = boxes[0].y < boxes[1].y && boxes[1].y < boxes[2].y;
  assert(overflow <= 0 && (w > 960 ? !stacked : stacked) && (await page.locator('.scrubber').boundingBox()).height >= 44, `${w}: no horizontal overflow; ${w > 960 ? 'side by side' : 'A, B, then the split'}; a 44px slider`);
  await page.getByRole('radio', { name: /Option B/ }).check();
  await page.mouse.move(1, 1);
  await page.screenshot({ path: path.join(OUT, `${w}-selected.png`) });
  await context.close();
}

await browser.close();
assert(errors.length === 0, `No console or page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);
console.log(`\n${checks.length} checks passed · screenshots in ${path.relative(process.cwd(), OUT)}`);
