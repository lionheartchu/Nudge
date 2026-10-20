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
      const overflow = [...document.querySelectorAll('main button, main input, main h1, .cash-goal, .cash-summary, .education-note, .timeline')].filter(el => {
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
  const pencilHitArea = await page.locator('.goal-edit').evaluate(el => { const area = getComputedStyle(el, '::before'); return [parseFloat(area.width), parseFloat(area.height)]; });
  assert(pencilHitArea[0] >= 44 && pencilHitArea[1] >= 44, 'Cash-goal pencil has a 44px hit area');
  assert(await page.locator('.goal-edit svg').evaluate(el => el.getBoundingClientRect().width) === 25, 'Cash-goal pencil icon stays 25px');
  await page.getByRole('button', { name: 'Review my options' }).click();
  await amountIs(340, 200, 145);
  await moneyIsTabular('Decide at $340');
  assert(await page.locator('.header-subtitle').innerText() === '$485 · Due Oct 18', 'Header subtitle reads "$485 · Due Oct 18"');
  assert(await page.locator('.payment-display p').innerText() === 'Your payment', 'Amount caption reads "Your payment"');
  assert(await page.locator('.grace-note').innerText() === 'Paying the full statement balance may avoid purchase interest when a grace period applies.', 'Decide uses the glossary grace-period sentence');
  await noteIs('Keeps your $200 cash goal', 'You’ll keep $200 in checking. The $145 still owed may accrue interest.');
  await page.getByRole('radio', { name: 'Full', exact: true }).check();
  await amountIs(485, 55, 0);
  assert((await page.locator('.education-body').innerText()).includes('below your $200 cash goal'), 'Full payment explains the cash-goal tradeoff');
  await moneyIsTabular('Decide at $485');
  await noteIs('Pays the full statement balance', 'Paying $485 clears this statement balance. You’ll keep $55, below your $200 cash goal.');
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
  assert(await page.locator('.confirm-content .education-body').innerText() === 'The $225 still owed and new purchases may accrue interest.', 'Confirm note names the amount still owed');
  assert(await page.getByRole('radio', { name: /Only this time/ }).isChecked(), 'Only this time is the default choice');
  assert((await page.locator('.save-option').nth(1).innerText()).includes('“Keep $200 until payday”'), 'Make it my rule names the cash-goal rule');
  const reminder = page.getByRole('switch');
  assert(await reminder.isChecked(), 'Reminder starts on');
  await reminder.press('Space');
  assert(!await reminder.isChecked(), 'Reminder turns off with keyboard');
  await reminder.click();
  assert(await reminder.isChecked(), 'Reminder turns on with pointer');
  assert(await page.locator('.reminder-row .prototype-tag').innerText() === 'Simulated', 'Reminder is marked as simulated');
  assert(await page.locator('.action-caption .prototype-tag').innerText() === 'Simulated', 'Schedule payment is marked as simulated');
  await moneyIsTabular('Confirm');
  await page.getByRole('button', { name: 'Schedule payment' }).click();
  assert((await page.locator('.confirm-selection .eyebrow').innerText()).replace(/\s+/g, ' ').toLowerCase() === 'scheduled simulated', 'Scheduled state is marked as simulated');
  assert(await page.locator('.pay-by').innerText() === 'Scheduled for Oct 18', 'Scheduled state names the due date');
  assert(await page.locator('.confirm-content .education-body').nth(1).innerText() === 'Saved for this time only. Nudge asks again next month.', 'Only this time saves no rule');
  assert((await page.locator('.action-caption').innerText()).includes('No money moved. Nothing was sent to Chase.'), 'Scheduled state states that no money moved');
  assert(page.url() === 'http://127.0.0.1:4173/', 'Scheduling never navigates to a bank');
  await moneyIsTabular('Confirm, scheduled');
  await page.getByRole('button', { name: 'Done' }).click();
  assert(await page.getByRole('button', { name: 'Review my options' }).isVisible(), 'Done returns to Notice');
  await page.getByRole('button', { name: 'Review my options' }).click();
  await amountIs(260, 280, 225);
  await page.getByRole('button', { name: 'Use this amount' }).click();
  assert(await page.getByRole('radio', { name: /Only this time/ }).isChecked(), 'A new confirmation starts from Only this time');
  assert(await reminder.isChecked(), 'Reminder keeps its state');
  await page.getByRole('radio', { name: /Make it my rule/ }).check();
  await page.getByRole('button', { name: 'Schedule payment' }).click();
  assert(await page.locator('.confirm-content .education-body').nth(1).innerText() === 'Saved as your rule: “Keep $200 until payday”. You can edit or delete it later.', 'Make it my rule saves the rule');
  await page.getByRole('button', { name: 'Go back' }).click();
  await amountIs(260, 280, 225);
  await page.getByRole('radio', { name: 'Full', exact: true }).check();
  await page.getByRole('button', { name: 'Use this amount' }).click();
  assert(await page.locator('.education-body').innerText() === 'Paying the full statement balance may avoid purchase interest when a grace period applies.', 'Full-payment confirmation uses the glossary grace-period sentence');
  assert((await page.locator('.save-option').nth(1).innerText()).includes('“Pay the full statement balance”'), 'Make it my rule names the full-payment rule');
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
  for (const [width, height] of [[1440, 900], [1280, 720], [390, 844], [375, 812], [320, 568], [844, 390]]) {
    await page.setViewportSize({ width, height });
    await page.reload();
    layouts.push(await layout(`Notice ${width}x${height}`));
    if (width <= 960) await pageScreenshot(`mobile-${width}-notice`);
    await page.getByRole('button', { name: 'Review my options' }).click();
    layouts.push(await layout(`Decide ${width}x${height}`));
    if (width <= 960) await pageScreenshot(`mobile-${width}-decide`);
    await page.getByRole('button', { name: 'Use this amount' }).click();
    layouts.push(await layout(`Confirm ${width}x${height}`));
    if (width <= 960) {
      await pageScreenshot(`mobile-${width}-confirm`);
      await page.getByRole('button', { name: 'Schedule payment' }).scrollIntoViewIfNeeded();
      await pageScreenshot(`mobile-${width}-confirm-bottom`);
    }
    await page.getByRole('button', { name: 'Schedule payment' }).click();
    layouts.push(await layout(`Confirm scheduled ${width}x${height}`));
    assert(await page.getByRole('button', { name: 'Done' }).isVisible(), `Scheduled state reachable at ${width}x${height}`);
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
