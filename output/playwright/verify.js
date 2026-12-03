async (page) => {
  // Nudge v0.2 behavior check. Run with the dev server on http://127.0.0.1:4173/ (see README).
  // Existing homepage review URLs both open the final editorial Lens.
  const variant = new URL(page.url()).searchParams.get('lens');
  if (variant === 'a' || variant === 'b') {
    await page.locator('.elens').waitFor();
    await page.getByRole('button', {name: /^Trace this estimate/}).click();
    await page.getByLabel('Include bill estimate').waitFor();
    await page.getByRole('button', {name: 'Get started', exact: true}).click();
    if (!(await page.getByRole('button', {name: 'Connect accounts', exact: true}).evaluate(el => el === document.activeElement))) throw new Error('Closing CTA did not focus the entry');
    await page.getByRole('button', {name: 'Try sample data', exact: true}).click();
    await page.locator('.overview').waitFor();
    return {variant, sampleOverview: true};
  }
  const BASE = 'http://127.0.0.1:4173/';
  const checks = [];
  const errors = [];
  const externalRequests = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('request', request => { if (!request.url().startsWith(BASE) && !request.url().startsWith('data:')) externalRequests.push(request.url()); });
  function assert(ok, message) { if (!ok) throw new Error(message); checks.push(message); }
  const norm = value => (value ?? '').replace(/\s+/g, ' ').trim();
  const text = async selector => norm(await page.locator(selector).first().innerText());
  const main = () => page.locator('main');
  const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem('nudge-demo-v0.2') ?? 'null'));
  async function settle() { await page.waitForFunction(() => document.getAnimations().every(a => a.playState !== 'running')); }
  async function fresh() {
    await page.goto(BASE);
    await page.evaluate(() => localStorage.removeItem('nudge-demo-v0.2'));
    await page.reload();
    await settle();
  }
  async function moneyIsTabular(label) {
    const missing = await page.evaluate(() => {
      const out = [];
      const walker = document.createTreeWalker(document.querySelector('main'), NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const node = walker.currentNode;
        if (/\$\d/.test(node.textContent) && !getComputedStyle(node.parentElement).fontVariantNumeric.includes('tabular-nums')) out.push(node.textContent.trim());
      }
      return out;
    });
    assert(missing.length === 0, `${label}: every money value uses tabular numerals${missing.length ? ` (missing: ${missing.join(' | ')})` : ''}`);
  }
  async function noOverflow(label) {
    const r = await page.evaluate(() => {
      const screen = document.querySelector('[data-testid="device-screen"]');
      return { doc: document.documentElement.scrollWidth, vw: innerWidth, content: screen.scrollWidth, width: screen.clientWidth };
    });
    assert(r.doc <= r.vw && r.content <= r.width, `${label}: no horizontal overflow`);
  }
  async function inView(label, locator) {
    const box = await locator.boundingBox();
    const vh = page.viewportSize().height;
    assert(box && box.y >= 0 && box.y + box.height <= vh + 1, `${label}: stays in view`);
  }
  async function wording(label) {
    const all = (await main().innerText()).toLowerCase();
    assert(!/\bbest\b|recommended/.test(all), `${label}: no option is called best or recommended`);
    assert(!/interest (of|charge|cost)[^.]*\$\d|\$\d[\d,]* (in|of) interest|late fee of \$/.test(all), `${label}: no interest or fee dollar amount is stated`);
  }
  const compareColumns = () => page.locator('.compare-head .compare-amount').allInnerTexts();
  const rowValues = async index => page.locator('.compare-row').nth(index).locator('.compare-value').allInnerTexts();

  await page.setViewportSize({ width: 390, height: 844 });
  await fresh();

  // 1. One shared calculation source (spec §3.2, §3.3, §6.2).
  const data = await page.evaluate(async () => {
    const d = await import('/src/data.ts');
    const withBill = { expected: 'confirmed', expectedAmount: 60, goal: 200 };
    const noBill = { expected: 'removed', expectedAmount: 60, goal: 200 };
    const row = (m, i, p) => { const o = d.outcome(d.months[m], i, p); return [o.cashAfterPayment, o.projected, o.billLeft, o.standing, o.canSimulate]; };
    return {
      oct: [485, 340, 280, 35].map(p => row('oct', withBill, p)),
      octNoBill: row('oct', noBill, 485),
      nov: [500, 280, 40].map(p => row('nov', withBill, p)),
      goalOct: d.goalPayment(d.months.oct, withBill), goalOctNoBill: d.goalPayment(d.months.oct, noBill), goalNov: d.goalPayment(d.months.nov, withBill),
      pairs: [d.defaultPair(d.months.oct, withBill, null), d.defaultPair(d.months.oct, noBill, null), d.defaultPair(d.months.nov, withBill, 280), d.defaultPair(d.months.nov, withBill, null)],
    };
  });
  assert(JSON.stringify(data.oct) === JSON.stringify([[55, -5, 0, 'overdraft', false], [200, 140, 145, 'below', true], [260, 200, 205, 'at', true], [505, 445, 450, 'above', true]]), 'October: cash after, projected, unpaid and standing for $485 / $340 / $280 / $35 match the spec table');
  assert(JSON.stringify(data.octNoBill) === JSON.stringify([55, 55, 0, 'below', true]), 'October without the phone bill: paying in full leaves $55 (below goal, no overdraft)');
  assert(JSON.stringify(data.nov) === JSON.stringify([[260, 200, 0, 'at', true], [480, 420, 220, 'above', true], [720, 660, 460, 'above', true]]), 'November: $500 / $280 / $40 match the spec table');
  assert(data.goalOct === 280 && data.goalOctNoBill === 340 && data.goalNov === 500, 'Goal-meeting payment: $280, $340 without the bill, $500 in November');
  assert(JSON.stringify(data.pairs) === JSON.stringify([{ left: 485, right: 280 }, { left: 485, right: 340 }, { left: 500, right: 280 }, { left: 500, right: 40 }]), 'Default pairs: $485 vs $280; $485 vs $340 without the bill; November $500 vs last time; $500 vs minimum without history');

  const click = name => page.getByRole('button', { name, exact: typeof name === 'string' }).first().click();
  const screenTop = () => page.getByTestId('device-screen').evaluate(el => el.scrollTo(0, 0));
  const choose = index => page.locator('.compare-head').nth(index).getByRole('radio').check();
  async function compactBar(label) {
    const box = await page.locator('.action-bar').boundingBox();
    assert(box.height <= 100, `${label}: action bar is at most 100px, with one primary action`);
    await inView(label, page.locator('.action-bar'));
  }
  async function startRecord() {
    await click('Compare my options'); await choose(1); await click('Review $280 payment'); await click('Simulate payment');
  }
  async function recordDetails() { await click('Record details'); }
  async function scopeEditor() { await click(/change scope/); }
  async function keyboardClear(label, count = 24) {
    let obscured = 0;
    for (let i = 0; i < count; i++) {
      await page.keyboard.press('Tab');
      obscured += await page.evaluate(() => {
        const el = document.activeElement, bar = document.querySelector('.action-bar');
        if (!el || el === document.body || !bar || bar.contains(el)) return 0;
        const b = el.getBoundingClientRect(), r = bar.getBoundingClientRect();
        return b.bottom > r.top + 1 && b.top < r.bottom ? 1 : 0;
      });
    }
    assert(obscured === 0, `${label}: Tab focus stays clear of the action bar`);
  }

  // Home: one conclusion, an early confirmation, details only on demand.
  assert(await text('h1') === 'Paying in full could leave you $5 short.', 'Home states the conditional shortfall once');
  assert(await page.locator('.focal-figure').count() === 0, 'No duplicate oversized result card');
  assert((await text('.discovery-detail')).includes('expected phone bill'), 'Unconfirmed bill is described as expected');
  const questionBox = await page.locator('.bill-context').boundingBox();
  const compareBox = await page.getByRole('button', { name: 'Compare my options' }).boundingBox();
  assert(questionBox.y < compareBox.y && compareBox.y + compareBox.height < 844, 'Bill confirmation and Compare are in the first phone viewport');
  assert(await main().locator('.primary-button').count() === 1, 'One primary action on Home');
  assert(await page.locator('.calc').isHidden(), 'Calculation and sources start closed');
  await click('Sources & calculation');
  assert(await text('.calc-total dd') === '−$5', 'Calculation opens with $540 − $485 − $60 = −$5');
  assert((await text('.calc-disclosure')).includes('projection, not a guarantee'), 'Projection limits are available');
  assert(await page.locator('.source-tag--fact').count() === 2 && await page.locator('.source-tag--inferred').count() === 2, 'Facts and inferred bill / payment habit retain their sources');
  await click('Sources & calculation');
  assert((await page.locator('.week-strip').getAttribute('aria-label')).includes('phone bill Oct 22'), 'Week strip preserves the relevant dates');
  assert(await page.locator('.status-bar').isHidden() && await page.locator('.home-indicator').isHidden(), 'No duplicate device chrome on a phone');
  await moneyIsTabular('Home'); await noOverflow('Home'); await wording('Home');

  await click('Not this month');
  assert(await text('h1') === 'Paying in full leaves $55 before payday.' && (await text('.discovery-detail')).includes('$145 below your $200 goal'), 'Removing phone bill replaces risk with the $55 / $145 goal consequence');
  assert(await page.locator('.discovery-title--alert').count() === 0, 'Removed bill clears shortfall styling');
  assert(await page.getByRole('button', { name: 'Yes', exact: true }).count() === 0 && (await text('.bill-context')).includes('Removed by you'), 'Completed confirmation replaces its question and answers');
  await click('Compare my options');
  assert(JSON.stringify(await compareColumns()) === JSON.stringify(['$485', '$340']), 'Untouched comparison updates when phone bill is removed');
  await click('Go back'); await click('Undo'); await click('Yes');
  assert((await text('.bill-context')).includes('confirmed by you') && !(await text('.bill-context')).includes('Still coming'), 'Confirmed bill becomes an editable summary');
  await click(/Edit cash goal/);
  await page.locator('#goal-input').fill('abc'); await click('Save goal');
  assert(await text('#goal-input-error') === 'Use whole dollars, like 200.', 'Goal rejects non-numbers');
  await page.locator('#goal-input').fill('600');
  assert(await text('#goal-input-error') === 'Keep it at or under your $540 checking balance.', 'Goal rejects more than checking');
  await page.locator('#goal-input').fill('250'); await click('Save goal'); await click('Compare my options');
  assert(JSON.stringify(await compareColumns()) === JSON.stringify(['$485', '$230']), 'New goal recalculates untouched defaults');
  await click('Edit comparison inputs'); await click(/Edit cash goal/); await page.locator('#goal-input').fill('200'); await click('Save goal');
  assert(JSON.stringify(await compareColumns()) === JSON.stringify(['$485', '$280']), 'Goal can be corrected directly in Compare');
  await click('Edit comparison inputs');

  // Compare: simultaneous outcomes, no default choice, optional secondary rows.
  assert(await text('.compare-when') === 'Pay on Oct 21 · before payday Oct 25', 'Columns share payment and payday dates');
  assert(JSON.stringify(await rowValues(0)) === JSON.stringify(['−$5', '$200']) && JSON.stringify(await rowValues(1)) === JSON.stringify(['$0', '$205']), 'Key outcomes are projected cash and unpaid statement');
  assert(await page.locator('.compare-row').nth(2).isHidden(), 'Immediate balance is secondary, closed by default');
  await click('More about these numbers');
  assert(JSON.stringify(await rowValues(2)) === JSON.stringify(['$55', '$260']) && JSON.stringify(await rowValues(3)) === JSON.stringify(['Yes', 'Yes']), 'Secondary cash and minimum values preserved');
  assert((await text('.tradeoff-details')).includes('terms and grace period'), 'Full interest qualification retained');
  await click('More about these numbers');
  const heads = page.locator('.compare-head');
  assert(await heads.nth(0).getByRole('radio').count() === 0 && (await heads.nth(0).innerText()).includes('Can’t simulate'), 'Overdrawn option remains comparable but cannot be selected');
  assert(await page.getByRole('button', { name: 'Review payment' }).isDisabled() && await page.locator('.compare-head.is-selected').count() === 0, 'Goal kept is not an automatic selection');
  const term = page.locator('.compare-row').first().locator('.defined-term');
  await term.hover(); assert(await page.locator('.definition').first().isHidden(), 'Definition is not hover-only');
  await term.click(); assert((await page.locator('.definition').first().innerText()).includes('not your current balance'), 'Definition opens on tap beside its values');
  await term.click(); await choose(1);
  await click('Edit comparison inputs');
  await page.locator('.bill-context').getByRole('button', { name: 'Change', exact: true }).click();
  await page.locator('#bill-amount').fill('80'); await click('Save phone bill');
  assert(JSON.stringify(await rowValues(0)) === JSON.stringify(['−$25', '$180']) && await page.getByRole('button', { name: 'Review $280 payment' }).isEnabled(), 'Editing bill recalculates both columns while preserving a valid choice');
  await page.locator('.bill-context').getByRole('button', { name: 'Change', exact: true }).click();
  await page.locator('#bill-amount').fill('300'); await click('Save phone bill');
  assert(await page.getByRole('button', { name: 'Review payment', exact: true }).isDisabled(), 'Context that invalidates the selection blocks Review');
  await page.locator('.bill-context').getByRole('button', { name: 'Change', exact: true }).click();
  await page.locator('#bill-amount').fill('60'); await click('Save phone bill'); await click('Edit comparison inputs');
  await click(/Change first option/);
  const sheet = page.locator('.option-sheet');
  assert(await sheet.isVisible() && await sheet.getByRole('radio', { name: /\$280/ }).isDisabled(), 'Sheet disables the amount already in the other column');
  await sheet.getByRole('radio', { name: /Partial payment · \$340/ }).check(); await click('Compare $340');
  assert(JSON.stringify(await compareColumns()) === JSON.stringify(['$340', '$280']) && JSON.stringify(await rowValues(0)) === JSON.stringify(['$140', '$200']), '$340 vs $280 recalculates');
  assert((await text('.tradeoff')).includes('Pay $60 more') && (await heads.nth(1).innerText()).includes('Selected'), 'Tradeoff names the difference and preserves other-column selection');
  await click(/Change first option/); await sheet.getByRole('radio', { name: 'Another amount' }).check();
  for (const [value, message] of [['20', 'Pay at least the $35 minimum.'], ['600', 'This statement is $485. Enter that or less.'], ['12.50', 'Use whole dollars, like 300.'], ['280', 'That amount is already in the other column.']]) {
    await page.locator('#amount-left').fill(value);
    assert(await text('#amount-left-error') === message && await sheet.getByRole('button', { name: 'Compare this amount' }).isDisabled(), `Invalid custom payment rejected: ${value}`);
  }
  await page.locator('#amount-left').fill('300'); await click('Compare $300');
  await click(/Change first option/); await page.keyboard.press('Escape'); await sheet.waitFor({ state: 'detached' });
  assert(await page.evaluate(() => document.activeElement?.getAttribute('aria-label')) === 'Change first option, now $300', 'Escape restores focus to the sheet trigger');
  await click('Go back'); await click('Compare my options');
  assert(JSON.stringify(await compareColumns()) === JSON.stringify(['$300', '$280']) && await page.getByRole('button', { name: 'Review $280 payment' }).isEnabled(), 'Back preserves comparison and choice');
  await moneyIsTabular('Compare'); await noOverflow('Compare'); await compactBar('Compare'); await keyboardClear('Compare'); await wording('Compare');

  // Review: no result until simulation; a double tap must produce one result only.
  await click('Review $280 payment');
  assert((await text('.review-route')) === 'Checking → Chase card · Oct 21', 'Review names source, destination and date once');
  assert((await text('.detail-list')).includes('$205') && (await text('.detail-list')).includes('$200'), 'Review preserves both key consequences');
  assert(await page.locator('.prototype-tag').count() === 1 && (await text('.sim-note')).includes('nothing is sent to a bank'), 'One explicit simulation notice');
  await compactBar('Review'); await moneyIsTabular('Review');
  await click('Back to compare'); assert((await stored()).decisions.length === 0, 'Back creates no record');
  await click('Review $280 payment'); await page.getByRole('button', { name: 'Simulate payment' }).dblclick(); await settle();
  assert((await stored()).decisions.length === 1 && (await stored()).months.oct.payment.amount === 280, 'Double tap produces exactly one payment');
  assert(await text('h1') === 'Demo payment completed' && await page.locator('.chip input:checked').count() === 0, 'Completed simulation has no inferred reason');
  assert((await text('.result .snapshot-pair')).includes('$200') && (await text('.result .snapshot-pair')).includes('$205'), 'Result keeps projected cash and unpaid amount visible');
  await click('Payment receipt'); assert((await text('.result')).includes('$260'), 'Receipt retains checking after payment'); await click('Payment receipt');
  assert(await page.locator('.scope').isHidden() && (await stored()).decisions[0].scope === 'this-decision', 'One-decision scope by default; preference is optional');
  await scopeEditor(); await page.getByRole('radio', { name: /My preference going forward/ }).check();
  assert(await page.getByRole('button', { name: 'Save to my decisions' }).isDisabled(), 'Lasting preference requires its own confirmation');
  assert((await text('.scope')).includes('doesn’t change future defaults') && (await text('.scope')).includes('pay automatically'), 'Preference copy matches implemented limits');
  await page.getByRole('radio', { name: /Just this decision/ }).check(); await scopeEditor();
  await page.getByText('Phone bill before payday', { exact: true }).click(); await click('Add your own reason'); await page.locator('#own-words').fill('Keep $20 for the train');
  await click('Preview decision record'); assert((await text('.memory-preview')).includes('Phone bill before payday · “Keep $20 for the train”'), 'Preview contains only user-chosen and written reasons');
  await moneyIsTabular('Record'); await compactBar('Record'); await noOverflow('Record');
  await click('Save to my decisions');
  assert((await text('.return-status')).includes('$205 still unpaid'), 'Return leads with the unresolved statement amount');
  assert((await text('.follow-up')).includes('Review after payday') && (await text('.decision-reason')).includes('Keep $20 for the train'), 'Next step and saved reason stay visible');
  assert(await page.locator('.prototype-tag').count() === 1 && (await text('.sim-note')).includes('no reminder will be sent'), 'Return is explicit about simulated payments and local to-dos');
  await click('Mark done'); assert((await stored()).decisions[0].nextStep.done, 'To-do changes local state'); await click('Undo');
  await page.reload(); await settle(); assert((await stored()).decisions[0].note === 'Keep $20 for the train', 'Reload restores the reason and completed payment');
  await click(/Edit decision/); await scopeEditor(); await page.getByRole('radio', { name: /My preference going forward/ }).check(); await page.getByLabel('Yes, update my preference').check(); await click('Save to my decisions');
  assert((await stored()).decisions[0].scope === 'preference', 'Confirmed preference persists');
  await recordDetails(); await click('Mark no longer applies'); assert((await stored()).decisions[0].validity === 'no-longer-applies', 'Memory validity can be corrected'); await click('Mark active again');
  await moneyIsTabular('Return');

  // November: completed questions collapse, prediction is optional, changes are editable.
  await click('Try next month'); assert((await text('.step-question')).includes('$205 unpaid'), 'Recheck asks about the actual leftover');
  await click('Not yet');
  assert(await page.getByRole('button', { name: 'Compare November options' }).isDisabled() && (await text('.unsupported-path')).includes('can’t model a carried balance'), 'Unpaid October blocks the independent November scenario');
  await click('Back to Home'); assert(await page.getByRole('button', { name: 'Start your November check-in' }).isVisible(), 'Home cannot bypass the unpaid gate');
  await click('Start your November check-in'); await click('Change leftover answer'); await click('Yes, I paid it');
  assert(!(await text('.step.is-done')).includes('Did you') && (await text('.step.is-done')).includes('confirmed by you'), 'Leftover question collapses into an editable confirmation');
  await click('Enough'); await click('Yes');
  assert(await page.locator('.step-question').count() === 0 && await page.getByRole('button', { name: 'Compare November options' }).isEnabled(), 'Completed checks collapse and comparison is available without a prediction');
  await click('Try a quick prediction (optional)'); await click('Yes');
  assert(await text('.prediction-answer') === 'Answer: Yes. $760 − $60 − $500 = $200, exactly your $200 goal.', 'Prediction reveals the correct arithmetic');
  assert(await page.locator('.step-question').count() === 0, 'Answered prediction question and choices are removed');
  assert((await text('.reuse-note')).includes('phone bill came before payday'), 'Recheck uses the saved reason');
  await click('Change phone bill answer');
  assert(await page.getByRole('button', { name: 'Compare November options' }).isDisabled() && await page.locator('.prediction-answer').count() === 0, 'Editing an earlier answer hides stale downstream results and blocks progression');
  await click('Yes'); await click('Compare November options');
  assert((await stored()).months.nov.recheck.prediction === 'skipped', 'Going straight to compare skips the optional prediction');
  assert(JSON.stringify(await compareColumns()) === JSON.stringify(['$500', '$280']) && JSON.stringify(await rowValues(0)) === JSON.stringify(['$200', '$420']) && JSON.stringify(await rowValues(1)) === JSON.stringify(['$0', '$220']), 'November recalculates full payment and the prior amount');
  assert(await page.locator('.compare-head.is-selected').count() === 0, 'November does not auto-select the previous amount');
  await choose(0); await click('Review $500 payment'); await click('Simulate payment'); await click('Not now');
  assert(await text('h1') === 'This statement is settled' && (await stored()).decisions.length === 2, 'November full-payment result and both records are preserved');

  // Look-back changes the goal and the prediction; no unexpressed reason is reused.
  await fresh(); await startRecord(); await click('Save to my decisions'); await click('Try next month'); await click('Yes, I paid it'); await click('Too tight');
  await page.locator('#new-goal').fill('250'); await click('Use this goal'); await click('Yes'); await click('Try a quick prediction (optional)'); await click('Not sure');
  assert(await text('.prediction-answer') === 'Answer: No. $760 − $60 − $500 = $200, less than your $250 goal.', 'New goal changes the prediction');
  assert((await text('.reuse-note')).includes('You didn’t save a reason'), 'No saved reason is invented');
  await click('Compare November options'); assert((await page.locator('.compare-row').first().innerText()).includes('$50 below goal'), 'Comparison uses the changed goal');

  // Memory deletion preserves payment obligations; truly fresh path does not invent history.
  await fresh(); await startRecord(); await click('Not now'); await recordDetails(); await click(/Delete decision/); await click('Delete memory');
  assert((await stored()).decisions.length === 0 && (await stored()).months.oct.payment.amount === 280, 'Deleting memory does not undo the payment');
  await click('Try next month');
  assert((await text('.step-question')).includes('$205 unpaid') && await page.locator('.last-reason').count() === 0, 'Deleted memory does not hide the known leftover or invent a reason');
  await click('Yes, I paid it'); assert(!(await main().innerText()).includes('How did it feel'), 'No look-back without memory'); await click('Yes');
  assert(await page.locator('.comparison-table').count() === 0 && await text('#changed-title') === 'Your November snapshot', 'No historical comparison without memory');
  await fresh(); await click('Try next month');
  assert(await text('h1') === 'A fresh start for November' && await page.locator('.step-question').count() === 1, 'Fresh November asks only for current context');
  assert(!(await main().innerText()).includes('Same this month') && !(await main().innerText()).includes('last time'), 'Fresh path makes no claim about past confirmations');
  await click('Change'); await page.locator('#bill-amount').fill('0'); await click('Use this amount'); await click('Compare November options');
  assert(JSON.stringify(await compareColumns()) === JSON.stringify(['$500', '$40']) && JSON.stringify(await rowValues(0)) === JSON.stringify(['$260', '$720']), 'No-history November uses current inputs and supported defaults');
  await click('Go back'); await click('Back to Home'); await click('Reset demo');
  assert((await text('.inline-confirm')).includes('clears your saved decisions'), 'Reset explains the loss of local progress');
  await page.locator('.inline-confirm').getByRole('button', { name: 'Reset demo' }).click();
  assert((await stored()).month === 'oct' && (await stored()).goal === 200 && (await stored()).decisions.length === 0, 'Reset restores the October demo');

  // Reducer-level protection cannot be bypassed by a stale UI.
  const guards = await page.evaluate(async () => {
    const { reducer, initialState } = await import('/src/state.ts');
    let s = initialState();
    const overdraft = reducer(s, { type: 'simulate', month: 'oct', amount: 485 });
    s = reducer(s, { type: 'simulate', month: 'oct', amount: 280 });
    const twice = reducer(s, { type: 'simulate', month: 'oct', amount: 280 });
    const blocked = reducer(s, { type: 'simulate', month: 'nov', amount: 500 });
    return { overdraft: overdraft.decisions.length, twice: twice.decisions.length, blocked: blocked.months.nov.payment };
  });
  assert(guards.overdraft === 0 && guards.twice === 1 && guards.blocked === null, 'Reducer prevents overdraft, duplicate simulation and unresolved November');

  // Responsive flow, expanded UI, touch targets, sheet focus and reduced motion.
  for (const [width, height] of [[390,844], [374,812], [360,780], [320,568], [844,390], [1440,900]]) {
    await page.setViewportSize({ width, height }); await fresh();
    await noOverflow(`Home ${width}`); await click('Compare my options'); await screenTop();
    await noOverflow(`Compare ${width}`); await compactBar(`Compare ${width}`);
    const tops = await page.locator('.compare-row').first().locator('.compare-cell').evaluateAll(c => c.map(e => e.getBoundingClientRect().top));
    assert(tops[0] === tops[1], `Compare ${width}: both outcomes stay aligned`);
    if (width === 390 || width === 360) {
      const unpaid = await page.locator('.compare-row').nth(1).boundingBox(), bar = await page.locator('.action-bar').boundingBox();
      assert(unpaid.y + unpaid.height <= bar.y, `Compare ${width}: both key result rows visible together`);
    }
    await click(/Change first option/);
    const bounds = await sheet.boundingBox(), phone = await page.getByTestId('device-screen').boundingBox();
    assert(bounds.x >= phone.x - 1 && bounds.x + bounds.width <= phone.x + phone.width + 1 && bounds.y >= phone.y - 1 && bounds.y + bounds.height <= phone.y + phone.height + 1, `Sheet ${width}: stays inside the phone surface`);
    await sheet.getByRole('radio', { name: 'Another amount' }).check(); await page.locator('#amount-left').fill('300'); await noOverflow(`Custom sheet ${width}`);
    await page.keyboard.press('Escape'); await sheet.waitFor({ state: 'detached' });
    await choose(1); await click('Review $280 payment'); await noOverflow(`Review ${width}`); await compactBar(`Review ${width}`);
    await click('Simulate payment'); await noOverflow(`Record ${width}`); await compactBar(`Record ${width}`);
    if (width === 390 || width === 360) {
      await scopeEditor(); await page.getByRole('radio', { name: /My preference going forward/ }).check(); await noOverflow(`Expanded scope ${width}`);
      await click('Add your own reason'); await page.locator('#own-words').fill('Travel this month'); await keyboardClear(`Record ${width}`, 14);
      const smallTargets = await page.locator('button:visible, .chip:visible, .check-row:visible, .radio-card:visible').evaluateAll(els => els.filter(el => !el.disabled).map(el => ({label: el.textContent.trim(), box: el.getBoundingClientRect()})).filter(x => x.box.width < 43.9 || x.box.height < 43.9).map(x => x.label));
      assert(smallTargets.length === 0, `Record ${width}: controls have 44px touch targets (${smallTargets.join(', ')})`);
    }
  }
  await page.emulateMedia({ reducedMotion: 'reduce' }); await page.reload();
  assert(await page.locator('.screen-container').evaluate(el => getComputedStyle(el).animationName) === 'none', 'Reduced motion disables transitions');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  assert(errors.length === 0, `No console errors or uncaught exceptions: ${errors.join(' | ')}`);
  assert(externalRequests.length === 0, 'No external network requests');
  await page.evaluate(() => localStorage.removeItem('nudge-demo-v0.2'));
  return { passed: checks.length, checks, consoleErrors: errors, externalRequests };
}
