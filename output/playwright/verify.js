async (page) => {
  const checks = [];
  const errors = [];
  const externalRequests = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('request', request => { if (!request.url().startsWith('http://127.0.0.1:4173/') && !request.url().startsWith('data:')) externalRequests.push(request.url()); });
  function assert(ok, message) { if (!ok) throw new Error(message); checks.push(message); }
  async function amountIs(payment, cash, owed) {
    assert(await page.locator('.payment-display .financial-amount').innerText() === `$${payment}`, `Payment is $${payment}`);
    assert(await page.locator('.cash-kept .financial-amount').innerText() === `$${cash}`, `Cash kept is $${cash}`);
    assert(await page.locator('.still-owed .financial-amount').innerText() === `$${owed}`, `Still owed is $${owed}`);
  }
  async function noteIs(title, body) {
    assert(await page.locator('.decision-content .education-title').innerText() === title, `Education title is "${title}"`);
    assert(await page.locator('.decision-content .education-body').innerText() === body, `Education body is "${body}"`);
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
  async function actionInView(label, name) {
    const box = await page.getByRole('button', { name }).boundingBox();
    const screen = await page.getByTestId('device-screen').boundingBox();
    assert(box.y >= screen.y && box.y + box.height <= Math.min(screen.y + screen.height, page.viewportSize().height) + 1, `${label}: "${name}" stays in view in the action bar`);
  }
  async function cashKeptIs(state) {
    const cell = page.locator('.cash-kept');
    assert(await cell.evaluate((el, cls) => el.classList.contains(cls), state === 'kept' ? 'is-goal-kept' : 'is-below-goal'), `Cash kept uses the ${state === 'kept' ? 'mint' : 'neutral'} fill`);
    assert((await cell.locator('.cash-summary-label').innerText()) === 'Cash kept', 'Cash kept cell has no extra caption');
  }
  async function settle() {
    await page.waitForFunction(() => document.getAnimations().every(animation => animation.playState !== 'running'));
  }
  async function screenshot(name) {
    await settle();
    await page.getByTestId('device-screen').screenshot({ path: `output/playwright/${name}.png` });
  }
  async function pageScreenshot(name) {
    await settle();
    await page.screenshot({ path: `output/playwright/${name}.png` });
  }
  async function layout(label) {
    const result = await page.evaluate(() => {
      const screen = document.querySelector('[data-testid="device-screen"]');
      const frame = document.querySelector('[data-testid="phone-frame"]');
      const bounds = screen.getBoundingClientRect();
      const overflow = [...document.querySelectorAll('main button, main input, main h1, .cash-goal, .cash-summary, .education-note, .week-strip')].filter(el => {
        const box = el.getBoundingClientRect();
        return box.width > 2 && (box.left < bounds.left - 1 || box.right > bounds.right + 1);
      }).map(el => el.className || el.tagName);
      return { viewport: { width: innerWidth, height: innerHeight }, documentWidth: document.documentElement.scrollWidth, screenWidth: screen.clientWidth, contentWidth: screen.scrollWidth, scrollHeight: screen.scrollHeight, clientHeight: screen.clientHeight, frame: frame.getBoundingClientRect().toJSON(), overflow };
    });
    assert(result.documentWidth <= result.viewport.width, `${label}: no page horizontal overflow`);
    assert(result.contentWidth <= result.screenWidth, `${label}: no phone horizontal overflow`);
    assert(result.overflow.length === 0, `${label}: controls stay within the phone`);
    if (result.viewport.width > 480) assert(result.frame.y >= 0 && result.frame.bottom <= result.viewport.height + 1, `${label}: whole phone fits vertically`);
    return result;
  }

  await page.setViewportSize({ width: 1440, height: 1100 });
  await page.reload();
  await moneyIsTabular('Notice');
  assert(await page.locator('.status-badge').count() === 0, 'Notice has no due-date badge; the timeline carries the date');
  assert(await page.locator('.statement-account .bank-mark').evaluate(el => el.getBoundingClientRect().width) === 46, 'Chase mark is a small IconCircle inline with the card name');
  const edges = await page.evaluate(() => ['.notice-content > .eyebrow', '.statement .financial-amount', '.statement-caption'].map(sel => {
    const el = document.querySelector(sel); return el.getBoundingClientRect().left + parseFloat(getComputedStyle(el).paddingLeft);
  }));
  assert(edges.every(x => Math.abs(x - edges[0]) < 1), 'Statement amount and caption align with the content edge');
  assert(await page.locator('.checking-row').evaluate(el => getComputedStyle(el).borderTopStyle) === 'none', 'Notice groups by spacing, without a divider above Checking');
  const strip = page.locator('.week-strip');
  assert(await strip.getAttribute('aria-label') === 'Bill due Oct 18, two days before payday Oct 20', 'Week strip has an accessible summary');
  assert(await strip.getAttribute('role') === 'img' && await page.getByRole('slider').count() === 0, 'Week strip is not interactive');
  assert(JSON.stringify(await strip.locator('.week-date').allInnerTexts()) === JSON.stringify(['15', '16', '17', '18', '19', '20', '21']), 'Week strip shows Oct 15 to 21');
  assert(JSON.stringify(await strip.locator('.week-day:has(.week-marker)').evaluateAll(days => days.map(d => [d.querySelector('.week-date').textContent, d.querySelector('.week-marker').textContent, d.className.split('--')[1]]))) ===
    JSON.stringify([['15', 'Today', 'today'], ['18', 'Due', 'due'], ['20', 'Payday', 'payday']]), 'Week strip marks Today, Due and Payday only');
  const data = await page.evaluate(async () => {
    const m = await import('/src/data.ts');
    return {
      month1: m.defaultPayment(m.scenarios.month1), month2: m.defaultPayment(m.scenarios.month2),
      month2NoRule: m.defaultPayment({ ...m.scenarios.month2, savedRule: null }),
      rules: [35, 260, 340, 341, 485].map(a => { const r = m.ruleFor(a); return [r.label, r.changesGoal]; }),
      descriptions: [35, 260, 485].map(a => m.ruleFor(a).description),
      month2Week: m.weekFor(m.scenarios.month2),
    };
  });
  assert(data.month1 === 340, 'Month 1 default payment is $340');
  assert(JSON.stringify(data.descriptions) === JSON.stringify(['Pay the minimum payment, every month.', 'Keep $280 until payday, every month.', 'Pay the full statement balance, every month.']), 'Make it my rule descriptions end with "every month"');
  assert(data.month2Week.days[0] === 15 && data.month2Week.label === 'Bill due Nov 18, two days before payday Nov 20', 'Month 2 reuses the week strip with its own dates');
  assert(data.month2 === 360, 'Month 2 default payment comes from the saved rule ($560 − $200)');
  assert(data.month2NoRule === 360, 'Month 2 without a rule falls back to the current goal ($560 − $200)');
  assert(JSON.stringify(data.rules) === JSON.stringify([
    ['Pay the minimum payment', null],
    ['Keep $280 in checking until payday', 'Changes your $200 goal'],
    ['Keep $200 in checking until payday', null],
    ['Keep $199 in checking until payday', 'Changes your $200 goal'],
    ['Pay the full statement balance', null],
  ]), 'Saved rules are goal-based, never a fixed dollar payment');
  const pencilHitArea = await page.locator('.goal-edit').evaluate(el => { const area = getComputedStyle(el, '::before'); return [parseFloat(area.width), parseFloat(area.height)]; });
  assert(pencilHitArea[0] >= 44 && pencilHitArea[1] >= 44, 'Cash-goal pencil has a 44px hit area');
  assert(await page.locator('.goal-edit svg').evaluate(el => el.getBoundingClientRect().width) === 25, 'Cash-goal pencil icon stays 25px');
  await page.getByRole('button', { name: 'Review my options' }).click();
  await amountIs(340, 200, 145);
  await moneyIsTabular('Decide at $340');
  await cashKeptIs('kept');
  await actionInView('Decide', 'Use this amount');
  assert(await page.locator('.header-subtitle').innerText() === '$485 · Due Oct 18', 'Header subtitle reads "$485 · Due Oct 18"');
  assert(await page.locator('.payment-display p').innerText() === 'Your payment', 'Amount caption reads "Your payment"');
  assert(await page.locator('.grace-note').innerText() === 'Paying the full statement balance may avoid purchase interest when a grace period applies.', 'Decide uses the glossary grace-period sentence');
  await noteIs('Keeps your $200 cash goal', 'You’ll keep $200 in checking. The $145 still owed may accrue interest.');
  await page.getByRole('radio', { name: 'Full', exact: true }).check();
  await amountIs(485, 55, 0);
  assert((await page.locator('.education-body').innerText()).includes('below your $200 cash goal'), 'Full payment explains the cash-goal tradeoff');
  await moneyIsTabular('Decide at $485');
  await cashKeptIs('below');
  await noteIs('Pays the full statement balance', 'You’ll keep $55, below your $200 cash goal.');
  await page.getByRole('radio', { name: 'Full', exact: true }).press('ArrowRight');
  await amountIs(35, 505, 450);
  await page.getByRole('radio', { name: 'Minimum', exact: true }).press('ArrowRight');
  await amountIs(340, 200, 145);
  await page.getByRole('radio', { name: 'Minimum', exact: true }).check();
  await amountIs(35, 505, 450);
  await noteIs('Minimum doesn’t mean interest-free', 'Paying the $35 minimum payment on time generally avoids a late fee. The $450 still owed may accrue interest.');
  await moneyIsTabular('Decide at $35');
  await page.getByRole('radio', { name: 'Custom', exact: true }).check();
  await amountIs(340, 200, 145);
  const slider = page.getByRole('slider', { name: 'Payment amount' });
  await slider.press('ArrowRight');
  await amountIs(341, 199, 144);
  await noteIs('Below your $200 cash goal', 'You’ll keep $199, below your $200 goal. The $144 still owed may accrue interest.');
  await slider.press('ArrowLeft');
  await slider.press('Home');
  await amountIs(35, 505, 450);
  await slider.press('ArrowRight');
  await amountIs(36, 504, 449);
  await noteIs('Keeps your $200 cash goal', 'You’ll keep $504 in checking. The $449 still owed may accrue interest.');
  await slider.press('End');
  await amountIs(485, 55, 0);
  await slider.press('ArrowLeft');
  await amountIs(484, 56, 1);
  await noteIs('Below your $200 cash goal', 'You’ll keep $56, below your $200 goal. The $1 still owed may accrue interest.');
  await slider.press('End');
  await slider.press('Home');
  for (let i = 0; i < 5; i++) await slider.press('PageUp');
  await amountIs(260, 280, 225);
  await slider.press('ArrowRight');
  await amountIs(261, 279, 224);
  await slider.press('ArrowLeft');
  await page.getByRole('radio', { name: 'Minimum', exact: true }).check();
  await page.getByRole('radio', { name: 'Custom', exact: true }).check();
  await amountIs(260, 280, 225);
  await page.getByRole('button', { name: 'Go back' }).click();
  await page.getByRole('button', { name: 'Review my options' }).click();
  await amountIs(260, 280, 225);
  await page.getByRole('button', { name: 'Use this amount' }).click();
  assert(await page.locator('.confirm-selection .financial-amount').innerText() === '$260', 'Confirm saves the chosen $260');
  assert(await page.locator('.cash-kept .financial-amount').innerText() === '$280', 'Confirm keeps the same cash calculation');
  assert(await page.locator('.still-owed .financial-amount').innerText() === '$225', 'Confirm keeps the same Still owed amount');
  await cashKeptIs('kept');
  assert(await page.locator('.confirm-card-icon').count() === 0, 'No card icon tile before scheduling');
  assert(await page.locator('.pay-by').innerText() === 'Pay by Oct 18', 'Before scheduling: "Pay by Oct 18"');
  assert(await page.locator('.confirm-content .education-body').innerText() === 'The $225 still owed and new purchases may accrue interest.', 'Confirm note names the amount still owed');
  assert(await page.getByRole('switch').count() === 0, 'Review after payday appears only after scheduling');
  assert(await page.getByRole('radio', { name: /Only this time/ }).isChecked(), 'Only this time is the default choice');
  const ruleOption = await page.locator('.save-option').nth(1).innerText();
  assert(ruleOption.includes('Keep $280 until payday, every month.') && !ruleOption.includes('edit or delete'), 'Make it my rule describes a goal-based rule');
  assert(await page.locator('.save-option .save-option-tag').innerText() === 'Changes your $200 goal', 'Goal change is a small tag');
  assert(await page.locator('.prototype-tag').count() === 1, 'Confirm has one PrototypeTag');
  assert((await page.locator('.action-bar .action-caption').innerText()).replace(/\s+/g, ' ') === 'Simulated Scheduling won’t move any money.', 'Scheduling is marked as simulated in the action bar');
  await actionInView('Confirm', 'Schedule payment');
  await moneyIsTabular('Confirm');
  await page.getByRole('button', { name: 'Schedule payment' }).click();
  assert((await page.locator('.confirm-selection .eyebrow').innerText()).toLowerCase() === 'scheduled', 'Scheduled state eyebrow');
  assert(await page.locator('.pay-by').innerText() === 'Pay on Oct 18', 'Scheduled subtitle reads "Pay on Oct 18"');
  assert(await page.locator('.confirm-card-icon').count() === 1, 'Scheduled state shows the calendar tile');
  assert(await page.locator('.confirm-content .education-note').count() === 1, 'Scheduled state has one merged note');
  assert(await page.locator('.confirm-content .education-body').innerText() === 'The $225 still owed and new purchases may accrue interest. Saved for this time only. Nudge asks again next month.', 'Only this time saves no rule');
  assert(await page.locator('.prototype-tag').count() === 1, 'Scheduled state has one PrototypeTag');
  assert((await page.locator('.action-bar .action-caption').innerText()).replace(/\s+/g, ' ') === 'Simulated No money moved and no reminder will be sent.', 'One sentence covers every simulated action');
  assert(page.url() === 'http://127.0.0.1:4173/', 'Scheduling never navigates to a bank');
  const reminder = page.getByRole('switch');
  assert(await reminder.isChecked(), 'Reminder starts on');
  await reminder.press('Space');
  assert(!await reminder.isChecked(), 'Reminder turns off with keyboard');
  await reminder.click();
  assert(await reminder.isChecked(), 'Reminder turns on with pointer');
  await actionInView('Confirm, scheduled', 'Done');
  await moneyIsTabular('Confirm, scheduled');
  await page.getByRole('button', { name: 'Done' }).click();
  assert(await page.getByRole('button', { name: 'Review my options' }).isVisible(), 'Done returns to Notice');
  await page.getByRole('button', { name: 'Review my options' }).click();
  await amountIs(260, 280, 225);
  await page.getByRole('button', { name: 'Use this amount' }).click();
  assert(await page.getByRole('radio', { name: /Only this time/ }).isChecked(), 'A new confirmation starts from Only this time');
  await page.getByRole('radio', { name: /Make it my rule/ }).check();
  await page.getByRole('button', { name: 'Schedule payment' }).click();
  assert(await reminder.isChecked(), 'Reminder keeps its state');
  assert(await page.locator('.confirm-content .education-body').innerText() === 'The $225 still owed and new purchases may accrue interest. Saved as your rule: “Keep $280 in checking until payday”. Changes your $200 goal. You can edit or delete it later.', 'Make it my rule saves the rule');
  await page.getByRole('button', { name: 'Go back' }).click();
  await amountIs(260, 280, 225);
  await page.getByRole('radio', { name: 'Full', exact: true }).check();
  await page.getByRole('button', { name: 'Use this amount' }).click();
  assert(await page.locator('.education-body').innerText() === 'Below your $200 cash goal. Paying the full statement balance may avoid purchase interest when a grace period applies.', 'Full-payment confirmation states the goal in text and uses the grace-period sentence');
  assert(await page.locator('.save-option-tag').count() === 0, 'No goal-change tag when the rule does not change the goal');
  assert((await page.locator('.save-option').nth(1).innerText()).includes('Pay the full statement balance, every month.'), 'Make it my rule names the full-payment rule');
  await cashKeptIs('below');
  await page.getByRole('button', { name: 'Go back' }).click();
  await slider.press('Home');
  const rangeBox = await slider.boundingBox();
  await slider.click({ position: { x: rangeBox.width / 2, y: rangeBox.height / 2 } });
  await amountIs(260, 280, 225);
  assert(await page.getByRole('radio', { name: 'Custom', exact: true }).isChecked(), 'Pointer interaction with the slider selects Custom');

  await page.reload();
  await screenshot('notice');
  await pageScreenshot('desktop');
  await page.getByRole('button', { name: 'Review my options' }).click();
  await screenshot('decide');
  await page.getByRole('button', { name: 'Use this amount' }).click();
  await screenshot('confirm');
  await page.getByRole('button', { name: 'Schedule payment' }).click();
  await screenshot('confirm-scheduled');

  const layouts = [];
  for (const [width, height] of [[1440, 900], [1280, 720], [390, 844], [375, 812], [374, 812], [320, 568], [844, 390]]) {
    await page.setViewportSize({ width, height });
    await page.reload();
    layouts.push(await layout(`Notice ${width}x${height}`));
    if (width <= 960) await pageScreenshot(`mobile-${width}-notice`);
    await page.getByRole('button', { name: 'Review my options' }).click();
    layouts.push(await layout(`Decide ${width}x${height}`));
    if (width === 374 || width === 320) {
      await page.getByRole('radio', { name: 'Full', exact: true }).check();
      const heights = await page.locator('.cash-summary--columns > div').evaluateAll(cells => cells.map(c => c.getBoundingClientRect().height));
      assert(heights[0] === heights[1], `Decide ${width}x${height}: Cash kept and Still owed cells have equal height`);
      await page.getByRole('radio', { name: 'Custom', exact: true }).check();
    }
    if (width <= 960) await pageScreenshot(`mobile-${width}-decide`);
    await page.getByRole('button', { name: 'Use this amount' }).click();
    layouts.push(await layout(`Confirm ${width}x${height}`));
    if (width <= 480) await actionInView(`Confirm ${width}x${height}`, 'Schedule payment');
    if (width <= 960) {
      await pageScreenshot(`mobile-${width}-confirm`);
      await page.getByRole('button', { name: 'Schedule payment' }).scrollIntoViewIfNeeded();
      await pageScreenshot(`mobile-${width}-confirm-bottom`);
    }
    await page.getByRole('button', { name: 'Schedule payment' }).click();
    layouts.push(await layout(`Confirm scheduled ${width}x${height}`));
    assert(await page.getByRole('button', { name: 'Done' }).isVisible(), `Scheduled state reachable at ${width}x${height}`);
    if (width <= 480) await actionInView(`Confirm scheduled ${width}x${height}`, 'Done');
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  await page.getByRole('button', { name: 'Review my options' }).click();
  assert(await page.locator('.screen-container').evaluate(el => getComputedStyle(el).animationName) === 'none', 'Reduced motion disables screen transitions');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  assert(errors.length === 0, 'No browser console errors or uncaught exceptions');
  assert(externalRequests.length === 0, 'No external network requests or financial transactions');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.reload();
  return { passed: checks.length, checks, layouts, consoleErrors: errors, externalRequests };
}
