async (page) => {
  // Nudge v0.2 behavior check. Run with the dev server on http://127.0.0.1:4173/ (see README).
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
    await page.evaluate(() => localStorage.clear());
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

  // 2. Home: one conditional discovery, compact evidence below.
  assert(await text('h1') === 'Paying in full could leave you short before payday', 'Home headline names the conditional risk');
  assert((await text('.focal-eyebrow')).toLowerCase() === 'if you pay in full', 'Focal: IF YOU PAY IN FULL');
  assert(await text('.focal-figure') === '$5 short', 'Focal: $5 short');
  assert(await text('.focal-caption') === 'Projected before payday · Oct 25', 'Focal: projected before payday, Oct 25');
  assert(await text('.focal-clarifier') === 'Not your current balance: checking is $540 today.', 'Focal says it is not the current balance');
  assert(await text('.discovery-detail') === 'You usually pay your card in full. This time, paying $485 on Oct 21 would leave about −$5 after your phone bill on Oct 22, before payday on Oct 25.', 'Discovery uses the spec sentence');
  assert(await page.locator('.focal--alert').count() === 1, 'Shortfall uses the alert state');
  assert(await main().locator('.primary-button').count() === 1 && await main().locator('.primary-button').innerText() === 'Compare my options', 'Home has one primary action: Compare my options');
  assert(await page.getByRole('button', { name: /Edit cash goal/ }).count() === 1 && await page.locator('#goal-input').count() === 0, 'The editable $200 goal appears once');
  assert(await page.locator('.calc-disclosure').count() === 1, 'One calculation and source detail entry');
  const calcToggle = page.getByRole('button', { name: 'How this is calculated' });
  assert(await calcToggle.getAttribute('aria-expanded') === 'false' && !(await page.locator('.calc').isVisible()), 'Calculation detail is closed by default');
  await calcToggle.click();
  assert(await calcToggle.getAttribute('aria-expanded') === 'true' && await text('.calc-total dd') === '−$5', 'Calculation opens on tap and shows $540 − $485 − $60 = −$5');
  assert((await text('.calc-disclosure .disclosure-body')).includes('projection, not a guarantee'), 'Calculation states what the projection leaves out');
  await calcToggle.click();
  assert(await page.locator('.source-tag--inferred').count() === 2 && await page.locator('.source-tag--confirmed').count() === 1 && await page.locator('.source-tag--fact').count() === 2 && await page.locator('.source-tag--setting').count() === 1, 'Evidence separates facts, inferences, confirmations and settings');
  assert(await page.locator('.week-strip').getAttribute('aria-label') === 'Oct 20 to 26: payment Oct 21, phone bill Oct 22, card due Oct 23, payday Oct 25.', 'Week strip summary');
  assert(await page.locator('.sheet-handle').count() === 0, 'No nonfunctional drag handle');
  assert(await page.locator('.status-bar').isHidden() && await page.locator('.home-indicator').isHidden(), 'Real phone width: no nested device chrome');
  await moneyIsTabular('Home');
  await noOverflow('Home 390');
  await wording('Home');

  // 3. Inferred vs confirmed: removing this month's phone bill recalculates everything.
  await page.getByRole('button', { name: 'Not this month' }).click();
  assert(await text('.focal-figure') === '$55 left', 'Without the phone bill: $55 left');
  assert(await page.locator('.focal--alert').count() === 0 && await page.locator('.discovery-risk').count() === 0, 'Without the phone bill: the shortfall alert is gone');
  assert(await text('.focal-standing') === '$145 below your $200 goal', 'Without the phone bill: the below-goal state appears');
  assert(await text('h1') === 'Paying in full would leave you under your cash goal', 'Without the phone bill: headline becomes a goal reminder');
  assert(!(await page.locator('.week-strip').getAttribute('aria-label')).includes('phone bill'), 'Without the phone bill: the week strip drops it');
  await page.getByRole('button', { name: 'Compare my options' }).click();
  assert(JSON.stringify(await compareColumns()) === JSON.stringify(['$485', '$340']), 'Without the phone bill: Compare defaults to $485 vs $340 (the goal amount)');
  assert(JSON.stringify(await rowValues(0)) === JSON.stringify(['$55', '$200']), 'Without the phone bill: projected $55 vs $200');
  await page.getByRole('button', { name: 'Go back' }).click();
  await page.getByRole('button', { name: 'Undo' }).click();
  assert(await text('.focal-figure') === '$5 short', 'Undo brings the inferred bill back: $5 short');
  await page.getByRole('button', { name: 'Yes', exact: true }).click();
  assert((await text('.evidence-list')).includes('Confirmed by you'), 'Yes confirms the phone bill');

  // 4. The goal is edited in one place and validated.
  await page.getByRole('button', { name: /Edit cash goal/ }).click();
  await page.locator('#goal-input').fill('abc');
  await page.getByRole('button', { name: 'Save goal' }).click();
  assert(await text('#goal-input-error') === 'Use whole dollars, like 200.', 'Goal rejects non-numbers');
  await page.locator('#goal-input').fill('600');
  assert(await text('#goal-input-error') === 'Keep it at or under your $540 checking balance.', 'Goal cannot exceed checking');
  await page.locator('#goal-input').fill('250');
  await page.getByRole('button', { name: 'Save goal' }).click();
  await page.getByRole('button', { name: 'Compare my options' }).click();
  assert(JSON.stringify(await compareColumns()) === JSON.stringify(['$485', '$230']), 'A $250 goal moves the goal amount to $230');
  await page.getByRole('button', { name: 'Go back' }).click();
  await page.getByRole('button', { name: /Edit cash goal/ }).click();
  await page.locator('#goal-input').fill('200');
  await page.getByRole('button', { name: 'Save goal' }).click();

  // 5. Compare: side by side, aligned rows, shared date, tap-to-open definitions.
  await page.getByRole('button', { name: 'Compare my options' }).click();
  assert(JSON.stringify(await compareColumns()) === JSON.stringify(['$485', '$280']), 'Compare defaults to $485 vs $280');
  assert(await text('.compare-when') === 'Both options pay on Oct 21. Phone bill around Oct 22, payday Oct 25.', 'One payment date shared above both columns');
  assert(JSON.stringify(await rowValues(0)) === JSON.stringify(['−$5', '$200']), 'Projected cash before payday: −$5 vs $200');
  assert(JSON.stringify(await rowValues(1)) === JSON.stringify(['$0', '$205']), 'Bill left unpaid: $0 vs $205');
  assert(JSON.stringify(await rowValues(2)) === JSON.stringify(['$55', '$260']), 'Balance right after paying: $55 vs $260');
  assert(JSON.stringify(await rowValues(3)) === JSON.stringify(['Yes', 'Yes']), 'Minimum met: Yes vs Yes');
  const cellTops = await page.locator('.compare-row').first().locator('.compare-cell').evaluateAll(cells => cells.map(c => Math.round(c.getBoundingClientRect().top)));
  assert(cellTops[0] === cellTops[1], 'Same metrics are aligned on one row');
  const heads = page.locator('.compare-head');
  assert(await heads.nth(0).locator('.compare-blocked').innerText() === 'Not enough before payday' && await heads.nth(0).locator('input').count() === 0, '$485 can be compared but not chosen for simulation');
  assert((await heads.nth(1).innerText()).includes('At your goal') && !(await heads.nth(1).innerText()).includes('Selected'), '$280 is tagged At your goal but not selected for the user');
  assert(await page.getByRole('button', { name: 'Review payment' }).isDisabled(), 'Nothing is reviewable until the user chooses');
  const term = page.locator('.compare-row').first().locator('.defined-term');
  assert(await term.getAttribute('aria-expanded') === 'false' && await page.locator('.compare-row').first().locator('.definition').isHidden(), 'Definition hidden before tap');
  await term.hover();
  assert(await page.locator('.compare-row').first().locator('.definition').isHidden(), 'Hover does not open the definition');
  await term.click();
  assert(await term.getAttribute('aria-expanded') === 'true' && (await page.locator('.compare-row').first().locator('.definition').innerText()).includes('not your current balance'), 'Tap opens the definition');
  const trade = await text('.tradeoff');
  assert(trade.includes('Paying in full clears the bill, but your phone bill posts before payday, so you’d be about $5 short.') && trade.includes('Paying $280 keeps your $200 goal and leaves $205 of this statement unpaid.'), 'Tradeoff explains $485 vs $280');
  assert(trade.includes('may accrue interest, depending on your card’s terms and grace period. Nudge doesn’t estimate interest.'), 'Interest is conditional and not estimated');
  assert(!trade.includes('Pay $60 more'), '"Pay $60 more. Keep $60 less." is not shown for $485 vs $280');
  await heads.nth(1).getByRole('radio').check();
  assert((await heads.nth(1).innerText()).includes('Selected') && await heads.nth(1).evaluate(el => el.classList.contains('is-selected')), 'Selected state is its own marker');
  assert(await page.getByRole('button', { name: 'Review $280 payment' }).isEnabled(), 'Review becomes available for the chosen $280');
  await moneyIsTabular('Compare');
  await noOverflow('Compare 390');
  await inView('Compare action bar', page.getByRole('button', { name: 'Review $280 payment' }));
  let obscured = 0;
  for (let i = 0; i < 30; i++) {
    await page.keyboard.press('Tab');
    obscured += await page.evaluate(() => {
      const el = document.activeElement; const bar = document.querySelector('.action-bar');
      if (!el || el === document.body || !bar || bar.contains(el)) return 0;
      const b = el.getBoundingClientRect(); const r = bar.getBoundingClientRect();
      return b.bottom <= r.top + 1 || b.top >= r.bottom ? 0 : 1;
    });
  }
  assert(obscured === 0, 'Keyboard focus is never hidden behind the sticky action bar');
  await wording('Compare');

  // Swap an option: $340 into the first column.
  await page.getByRole('button', { name: /Change first option/ }).click();
  const sheet = page.locator('.option-sheet');
  assert(await sheet.isVisible() && await sheet.getByRole('radio', { name: /\$280/ }).isDisabled(), 'Option sheet opens; the amount in the other column is disabled');
  await sheet.getByRole('radio', { name: /Partial payment · \$340/ }).check();
  await sheet.getByRole('button', { name: 'Compare $340' }).click();
  assert(JSON.stringify(await compareColumns()) === JSON.stringify(['$340', '$280']), 'Swapped: $340 vs $280');
  assert(await text('.tradeoff li') === 'Pay $60 more. Keep $60 less.', '"Pay $60 more. Keep $60 less." leads the $340 vs $280 tradeoff');
  assert((await text('.tradeoff')).includes('With $340, your balance right after paying is $200, but your $60 phone bill takes it to $140 before payday.'), 'Balance-vs-projection explanation for $340');
  assert((await heads.nth(1).innerText()).includes('Selected'), 'Swapping the other column keeps the $280 selection');

  // Change an amount: validation, then $300.
  await page.getByRole('button', { name: /Change first option/ }).click();
  await sheet.getByRole('radio', { name: 'Another amount' }).check();
  for (const [value, message] of [['20', 'Pay at least the $35 minimum.'], ['600', 'This statement is $485. Enter that or less.'], ['12.50', 'Use whole dollars, like 300.'], ['280', 'That amount is already in the other column.']]) {
    await page.locator('#amount-left').fill(value);
    assert(await text('#amount-left-error') === message && await sheet.getByRole('button', { name: 'Compare this amount' }).isDisabled(), `Custom amount ${value} is rejected: ${message}`);
  }
  await page.locator('#amount-left').fill('300');
  await sheet.getByRole('button', { name: 'Compare $300' }).click();
  assert(JSON.stringify(await compareColumns()) === JSON.stringify(['$300', '$280']), 'Custom $300 compared with $280');
  assert(!(await text('.tradeoff')).includes('Pay $60 more'), '"Pay $60 more" is only for the $280/$340 pair');
  await page.getByRole('button', { name: /Change first option/ }).click();
  await page.waitForFunction(() => document.querySelector('.option-sheet')?.open);
  await page.keyboard.press('Escape');
  await sheet.waitFor({ state: 'detached' });
  assert(await page.evaluate(() => document.activeElement?.getAttribute('aria-label')) === 'Change first option, now $300', 'Escape closes the option sheet and returns focus to Change');

  // Back navigation preserves the comparison and selection.
  await page.getByRole('button', { name: 'Go back' }).click();
  await page.getByRole('button', { name: 'Compare my options' }).click();
  assert(JSON.stringify(await compareColumns()) === JSON.stringify(['$300', '$280']) && (await page.locator('.compare-head').nth(1).innerText()).includes('Selected'), 'Back and return keep the columns and the selection');

  // 6. Review is separate from success; cancel or back records nothing.
  await page.getByRole('button', { name: 'Review $280 payment' }).click();
  assert(await text('.review-amount') === '$280 card payment on Oct 21' && (await text('.detail-list')).includes('Checking') && (await text('.detail-list')).includes('Chase card'), 'Review shows amount, source and target accounts');
  assert((await main().innerText()).includes('Projected cash before payday') && (await main().innerText()).includes('$205'), 'Review shows the consequences, including $205 unpaid');
  assert(await page.getByRole('button', { name: 'Simulate payment' }).count() === 1 && await page.locator('.prototype-tag').count() === 1, 'One "Simulate payment" action and one PrototypeTag');
  await moneyIsTabular('Review');
  await page.locator('.action-bar').getByRole('button', { name: 'Back to compare' }).click();
  assert(await page.locator('.compare').count() === 1 && (await stored())?.decisions.length === 0 && (await stored())?.months.oct.payment === null, '"Back to compare" records nothing');
  await page.getByRole('button', { name: 'Review $280 payment' }).click();
  await page.getByRole('button', { name: 'Back to compare' }).first().click();
  assert((await stored()).decisions.length === 0, 'Header back records nothing');

  // 7. Simulate once, then record an editable memory.
  await page.getByRole('button', { name: 'Review $280 payment' }).click();
  await page.getByRole('button', { name: 'Simulate payment' }).dblclick();
  await settle();
  assert((await stored()).decisions.length === 1 && (await stored()).months.oct.payment.amount === 280, 'A double tap produces exactly one simulated payment');
  assert(await text('h1') === 'Demo payment completed', 'Success state: Demo payment completed');
  const resultText = norm(await main().innerText());
  assert(resultText.includes('Still unpaid on this statement') && resultText.includes('$205') && resultText.includes('$260') && resultText.includes('$200'), 'Success shows $205 unpaid, $260 checking, $200 before payday');
  assert(await page.locator('.chip input:checked').count() === 0, 'No reason is preselected or inferred');
  assert(await page.getByRole('radio', { name: /Just this decision/ }).isChecked(), 'Scope defaults to Just this decision');
  assert(resultText.includes('Neither option lets Nudge pay automatically.'), 'No automatic-payment consent');
  await page.getByRole('radio', { name: /My preference going forward/ }).check();
  assert(await page.getByRole('button', { name: 'Save to my decisions' }).isDisabled(), 'A lasting preference needs its own confirmation');
  await page.getByRole('radio', { name: /Just this decision/ }).check();
  await page.getByText('Phone bill before payday', { exact: true }).click();
  await page.locator('#own-words').fill('Rent is the same week');
  assert((await text('.memory-preview')).includes('Phone bill before payday · “Rent is the same week”'), 'The drafted memory shows only what the user picked and wrote');
  await page.getByRole('button', { name: 'Save to my decisions' }).click();
  assert(await text('h1') === 'Demo payment done. $205 is still unpaid.', 'Return state keeps the unpaid $205 in the headline');
  assert((await text('.follow-up')).includes('Review after payday · Oct 25'), 'Follow-up is visible');
  const card = norm(await page.locator('.decision-card').innerText());
  assert(card.includes('Paid $280 · Oct 21') && card.includes('Phone bill before payday · “Rent is the same week”') && card.includes('Just this decision') && card.includes('Review after payday · Oct 25'), 'Memory shows choice, user-confirmed reason, scope and next step');
  assert(await page.locator('.prototype-tag').count() === 1 && (await text('.sim-note')).includes('no reminder will be sent'), 'One simulated sentence covers payment and reminder');
  await moneyIsTabular('Return');
  await noOverflow('Return 390');

  // 8. Persistence across reload; editing the memory.
  await page.reload();
  await settle();
  assert(await text('h1') === 'Demo payment done. $205 is still unpaid.' && await page.locator('.decision-card').count() === 1, 'Reload restores the payment and the memory');
  await page.getByRole('button', { name: /Edit decision/ }).click();
  assert(await text('h1') === 'Edit what Nudge remembers' && await page.locator('.chip.is-on').count() === 1, 'Editor opens with the saved reason');
  await page.getByRole('radio', { name: /My preference going forward/ }).check();
  await page.getByLabel('Yes, update my preference').check();
  await page.getByRole('button', { name: 'Save to my decisions' }).click();
  assert(norm(await page.locator('.decision-card').innerText()).includes('My preference going forward'), 'Scope change saved after confirmation');
  await page.getByRole('button', { name: 'Mark no longer applies' }).click();
  assert(norm(await page.locator('.decision-card').innerText()).includes('No longer applies'), 'Memory can be marked as no longer applying');
  await page.getByRole('button', { name: 'Mark active again' }).click();
  await page.getByRole('button', { name: /Edit decision/ }).click();
  await page.getByRole('radio', { name: /Just this decision/ }).check();
  await page.getByRole('button', { name: 'Save to my decisions' }).click();

  // 9. Try next month: confirm the leftover, look back, reuse confirmed info, predict, recompute.
  await page.getByRole('button', { name: 'Try next month' }).click();
  assert(await text('.step-question') === 'Last month, $205 was left after your $280 payment. Did you pay it after payday?', 'Recheck asks about last month’s $205');
  await page.getByRole('button', { name: 'Yes, I paid it' }).click();
  assert((await text('.step.is-done')).includes('Nudge didn’t make that payment'), 'Nudge does not claim it made the leftover payment');
  assert((await page.locator('.step').nth(1).innerText()).includes('Last month you kept $200 before payday. How did it feel?'), 'Outcome look-back');
  await page.getByRole('button', { name: 'Enough' }).click();
  assert((await page.locator('.step').nth(2).innerText()).includes('Phone bill, about $60 around Nov 22. Same as last month?'), 'Confirmed phone bill offered for one-tap reuse');
  await page.getByRole('button', { name: 'Yes', exact: true }).click();
  assert((await page.locator('.step').nth(3).innerText()).includes('Before you look: can you pay this statement in full and still keep $200?'), 'Optional prediction');
  await page.getByRole('button', { name: 'Yes', exact: true }).click();
  assert((await text('.prediction-answer')) === 'Answer: Yes. $760 − $60 − $500 = $200, exactly your $200 goal.', 'Prediction reveal with the arithmetic');
  assert(await text('.reuse-note') === 'Last time you kept $200 because your phone bill came before payday. This month the same reason still applies, and paying in full still keeps $200.', 'Reuses the saved reason (spec sentence)');
  const conditions = await page.locator('.comparison-table tbody tr').evaluateAll(rows => rows.map(r => [...r.children].map(c => c.textContent.trim())));
  assert(JSON.stringify(conditions.find(r => r[0] === 'Paying in full leaves')) === JSON.stringify(['Paying in full leaves', '−$5', '$200']) && JSON.stringify(conditions.find(r => r[0] === 'Your payment')) === JSON.stringify(['Your payment', '$280', 'Not chosen']), 'Old vs new conditions side by side; this month’s payment not pre-chosen');
  await moneyIsTabular('Recheck');
  await page.getByRole('button', { name: 'Compare November options' }).click();
  assert(JSON.stringify(await compareColumns()) === JSON.stringify(['$500', '$280']), 'November compares $500 with last time’s $280');
  assert(JSON.stringify(await rowValues(0)) === JSON.stringify(['$200', '$420']) && JSON.stringify(await rowValues(1)) === JSON.stringify(['$0', '$220']), '$280 is recalculated for November ($420 / $220), not reused');
  assert(await page.locator('.compare-head.is-selected').count() === 0 && (await page.locator('.compare-head').nth(0).innerText()).includes('At your goal'), 'Nothing preselected; full payment is at the goal this month');
  await page.locator('.compare-head').nth(0).getByRole('radio').check();
  await page.getByRole('button', { name: 'Review $500 payment' }).click();
  await page.getByRole('button', { name: 'Simulate payment' }).click();
  await page.getByRole('button', { name: 'Not now' }).click();
  assert(await text('h1') === 'Demo payment done. This statement is paid.', 'November: full payment simulated');
  assert(await page.locator('.decision-card').count() === 2, 'Both months are in My decisions');

  // 10. Too tight: a new goal recalculates the prediction and comparison.
  await fresh();
  await page.getByRole('button', { name: 'Compare my options' }).click();
  await page.locator('.compare-head').nth(1).getByRole('radio').check();
  await page.getByRole('button', { name: 'Review $280 payment' }).click();
  await page.getByRole('button', { name: 'Simulate payment' }).click();
  await page.getByRole('button', { name: 'Save to my decisions' }).click();
  await page.getByRole('button', { name: 'Try next month' }).click();
  await page.getByRole('button', { name: 'Not yet' }).click();
  await page.getByRole('button', { name: 'Too tight' }).click();
  await page.locator('#new-goal').fill('250');
  await page.getByRole('button', { name: 'Use this goal' }).click();
  await page.getByRole('button', { name: 'Yes', exact: true }).click();
  assert((await page.locator('.step').nth(3).innerText()).includes('still keep $250?'), 'Too tight: the prediction uses the new $250 goal');
  await page.getByRole('button', { name: 'Not sure' }).click();
  assert(await text('.prediction-answer') === 'Answer: No. $760 − $60 − $500 = $200, less than your $250 goal.', 'Too tight: the answer recalculates to No');
  assert((await text('.reuse-note')).includes('You didn’t save a reason'), 'Without a saved reason nothing is reused or invented');
  await page.getByRole('button', { name: 'Compare November options' }).click();
  assert((await page.locator('.compare-row').first().innerText()).includes('$50 below goal'), 'November comparison uses the $250 goal');

  // 11. Deleting the memory: the payment stays; history is not invented.
  await fresh();
  await page.getByRole('button', { name: 'Compare my options' }).click();
  await page.locator('.compare-head').nth(1).getByRole('radio').check();
  await page.getByRole('button', { name: 'Review $280 payment' }).click();
  await page.getByRole('button', { name: 'Simulate payment' }).click();
  await page.getByRole('button', { name: 'Not now' }).click();
  assert(norm(await page.locator('.decision-card').innerText()).includes('No reason saved yet'), 'Skipping keeps the completed record without a reason');
  await page.getByRole('button', { name: /Delete decision/ }).click();
  assert((await text('.inline-confirm')).includes('The demo payment stays'), 'Delete explains that the payment stays');
  await page.getByRole('button', { name: 'Delete memory' }).click();
  assert(await page.locator('.decision-card').count() === 0 && await text('.empty-note') === 'No saved decisions yet.' && await text('h1') === 'Demo payment done. $205 is still unpaid.', 'Memory deleted; payment and unpaid $205 remain');
  await page.getByRole('button', { name: 'Try next month' }).click();
  assert(await text('.flow-lead') === 'No saved decisions yet, so there’s nothing from last time to look back on.' && await page.locator('.step').count() === 1, 'No history: no leftover or look-back questions');
  await page.getByRole('button', { name: 'Yes', exact: true }).click();
  await page.getByRole('button', { name: 'Skip' }).click();
  assert(await text('.reuse-note') === 'No saved decisions yet. This compares this month’s numbers only.' && await page.locator('.comparison-table').count() === 0, 'No invented history');
  await page.getByRole('button', { name: 'Compare November options' }).click();
  assert(JSON.stringify(await compareColumns()) === JSON.stringify(['$500', '$40']), 'No history: $500 vs the $40 minimum');

  // 12. Reset demo.
  await page.getByRole('button', { name: 'Go back' }).click();
  await page.getByRole('button', { name: 'Back to Home' }).click();
  await page.getByRole('button', { name: 'Reset demo' }).click();
  assert((await text('.demo-controls .inline-confirm')).includes('clears your saved decisions, confirmations, goal changes and demo payments'), 'Reset explains what it clears');
  await page.locator('.demo-controls .inline-confirm').getByRole('button', { name: 'Reset demo' }).click();
  assert(await text('.focal-figure') === '$5 short' && (await stored()).decisions.length === 0 && (await stored()).month === 'oct', 'Reset returns to October with nothing saved');

  // 13. Real phone widths and the desktop frame.
  for (const [width, height] of [[390, 844], [374, 812], [360, 780], [320, 568]]) {
    await page.setViewportSize({ width, height });
    await page.reload();
    await settle();
    await noOverflow(`Home ${width}`);
    await page.getByRole('button', { name: 'Compare my options' }).click();
    await noOverflow(`Compare ${width}`);
    await inView(`Compare ${width} action bar`, page.locator('.action-bar'));
    const tops = await page.locator('.compare-row').first().locator('.compare-cell').evaluateAll(cells => cells.map(c => Math.round(c.getBoundingClientRect().top)));
    assert(tops[0] === tops[1], `Compare ${width}: rows stay aligned`);
    await page.getByRole('button', { name: 'Go back' }).click();
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.reload();
  await settle();
  assert(await page.locator('.status-bar').isVisible() && await page.locator('[data-testid="phone-frame"]').isVisible(), 'Desktop keeps the phone frame for presentation');
  const frame = await page.locator('[data-testid="phone-frame"]').boundingBox();
  assert(frame.y >= 0 && frame.y + frame.height <= 901, 'Desktop: the whole phone fits');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  assert(await page.locator('.screen-container').evaluate(el => getComputedStyle(el).animationName) === 'none', 'Reduced motion disables transitions');
  await page.emulateMedia({ reducedMotion: 'no-preference' });

  assert(errors.length === 0, `No console errors or uncaught exceptions${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  assert(externalRequests.length === 0, `No external network requests${externalRequests.length ? `: ${externalRequests.join(' | ')}` : ''}`);
  await page.evaluate(() => localStorage.clear());
  return { passed: checks.length, checks, consoleErrors: errors, externalRequests };
}
