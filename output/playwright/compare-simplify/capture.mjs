// Before/after captures for the Compare and explanation simplification (1440 × 900 and 1280 × 800).
// Usage (dev server on 127.0.0.1:4173):
//   PLAYWRIGHT_PATH=/path/to/playwright/index.mjs node output/playwright/compare-simplify/capture.mjs <outDir> [baseURL]
// Works on both versions: the old summary + "Why this matters" dialog and "Try a different amount" mode (before),
// and the per-option explanation dialog and in-place Option B amount (after).
import fs from 'node:fs';

const { chromium } = await import(process.env.PLAYWRIGHT_PATH ?? 'playwright');
const out = process.argv[2];
const base = process.argv[3] ?? 'http://127.0.0.1:4173/';
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--disable-gpu', '--force-color-profile=srgb', '--disable-lcd-text'] });
const errors = [];
const still = async page => { await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))); await page.waitForTimeout(150); };

for (const [w, h] of [[1440, 900], [1280, 800]]) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, reducedMotion: 'reduce' });
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  const shot = async name => { await page.mouse.move(1, 1); await still(page); await page.screenshot({ path: `${out}/${w}-${name}.png` }); };
  const button = name => page.getByRole('button', { name, exact: true });
  const radio = index => page.locator('.option').nth(index).getByRole('radio');

  // The product's demo path to the Card decision (the /study-b preview this used to open is now Study B).
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.getByRole('button', { name: 'Try the interactive demo', exact: true }).first().click();
  await button('Continue').waitFor({ timeout: 10000 });
  await button('Continue').click();
  await page.locator('#overview-title').waitFor();
  await button('Review decision').click();
  await page.locator('.dash').waitFor();
  await shot('1-decision');
  await button('Explore my options').click();
  await page.locator('#workspace-title').waitFor();
  await shot('2-compare');
  await radio(0).check();
  await shot('3-compare-selected-485');
  await radio(1).check();
  await shot('4-compare-selected-280');
  const before = await button('Why this matters').count() > 0;
  // Before: Explain option B fills the summary, then Why this matters opens the dialog. After: it opens the dialog.
  await button('Explain option B').click();
  if (before) await button('Why this matters').click();
  await page.getByRole('dialog').last().waitFor();
  await shot('5-explanation-B');
  await page.keyboard.press('Escape');
  await button('Explain option A').click();
  if (before) await button('Why this matters').click();
  await page.getByRole('dialog').last().waitFor();
  await shot('5-explanation-A');
  await page.keyboard.press('Escape');
  if (before) await button('Try a different amount').click();
  await page.getByLabel(/Payment amount/i).fill('340');
  await shot('6-compare-custom-340');
  if (before) await button('Use suggested $280').click();
  else await page.getByLabel(/Payment amount/i).fill('280');
  await radio(1).check();
  await page.getByRole('button', { name: 'Review $280' }).click();
  await page.locator('.review-dialog').waitFor();
  await shot('7-review');
  await page.close();
}
await browser.close();
console.log(errors.length ? `errors: ${errors.join(' | ')}` : 'captured, no page errors');
