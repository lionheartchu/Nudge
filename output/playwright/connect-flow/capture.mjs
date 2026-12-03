// Desktop before/after captures for the Connect flow review (1440 × 900 and 1280 × 800 only).
// Usage (dev server on 127.0.0.1:4173):
//   npm i --no-save playwright         (or set PLAYWRIGHT_PATH to an existing playwright/index.mjs)
//   node output/playwright/connect-flow/capture.mjs output/playwright/connect-flow/after [baseURL]
// Existing screens (connect, connected, overview, decision, compare) are captured the same way as the
// "before" set, so unchanged screens can be pixel-diffed. New Connect flow screens are captured when present.
import fs from 'node:fs';

const { chromium } = await import(process.env.PLAYWRIGHT_PATH ?? 'playwright');
const out = process.argv[2];
const base = process.argv[3] ?? 'http://127.0.0.1:4173/';
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--disable-gpu', '--force-color-profile=srgb', '--disable-lcd-text'] });
const errors = [];
const settle = page => page.waitForTimeout(600); // the flow ignores clicks for 500ms after a step change
// Let style and paint catch up with the DOM before a screenshot; an immediate capture can show a stale frame.
const still = async page => { await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))); await page.waitForTimeout(150); };

for (const [w, h] of [[1440, 900], [1280, 800]]) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, reducedMotion: 'reduce' });
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  const shot = async name => { await page.mouse.move(1, 1); await still(page); await page.screenshot({ path: `${out}/${w}-${name}.png` }); };
  const plain = async name => { await still(page); await page.screenshot({ path: `${out}/${w}-${name}.png` }); };

  // Existing demo path. The entry button was "Connect demo accounts" before this work.
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await shot('connect');
  const demo = page.getByRole('button', { name: 'Explore with demo data' });
  await ((await demo.count()) ? demo : page.getByRole('button', { name: 'Connect demo accounts' })).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).waitFor({ timeout: 10000 });
  await shot('connected');
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.locator('#overview-title').waitFor();
  await plain('overview');
  await page.getByRole('button', { name: 'Review decision' }).click();
  await page.getByRole('button', { name: 'Explore my options' }).waitFor();
  await plain('decision');
  await page.getByRole('button', { name: 'Explore my options' }).click();
  await page.locator('#workspace-title').waitFor();
  await plain('compare');

  // Connect flow as participants see it (study mode: variant A, then consent B), when this build has it.
  for (const variant of ['A', 'B']) {
    await page.goto(`${base}?experiment=linking&variant=${variant}`, { waitUntil: 'networkidle' }); // participant view
    if (!(await page.getByRole('button', { name: 'Connect your accounts' }).count())) break;
    await page.getByRole('button', { name: 'Connect your accounts' }).click();
    await settle(page);
    if (variant === 'A') await shot('link-1-intro');
    await page.getByRole('button', { name: 'Choose your bank' }).click();
    await settle(page);
    if (variant === 'A') {
      await shot('link-2-picker');
      await page.getByLabel('Search institutions').fill('zzz');
      await shot('link-3-picker-no-results');
      await page.getByLabel('Search institutions').fill('ci');
      await shot('link-3-picker-search');
      await page.getByRole('button', { name: 'Clear search' }).count() && await page.getByRole('button', { name: 'Clear search' }).click();
      await page.getByLabel('Search institutions').fill('');
    }
    await page.getByRole('radio', { name: 'Chase', exact: true }).check();
    if (variant === 'A') await shot('link-3-picker-selected');
    await page.getByRole('button', { name: 'Continue', exact: true }).click();
    await settle(page);
    await shot(`link-4-consent-${variant}`);
    if (variant === 'B') break;
    await page.getByText('Details: what each item includes and why').click();
    await shot('link-4-consent-A-details');
    await page.getByText('Details: what each item includes and why').click();
    await page.getByRole('button', { name: 'Continue to Chase sign-in' }).click();
    await settle(page);
    await shot('link-5-handoff');
    await page.getByRole('button', { name: 'Continue with demo data' }).click();
    await settle(page);
    await shot('link-6-demo-accounts');
    await page.getByRole('button', { name: 'Review demo setup' }).click();
    await settle(page);
    await shot('link-7-demo-review');
  }
  await page.close();
}
console.log(JSON.stringify({ out, errors }));
await browser.close();
