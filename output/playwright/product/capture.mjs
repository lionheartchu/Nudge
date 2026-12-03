// The complete Nudge product journey, every screen and state in order, for before/after review.
// Steps that don't exist in a build are skipped, so the same script captures before and after.
//   PLAYWRIGHT_PATH=… node output/playwright/product/capture.mjs <outDir> [baseURL] [widths]
import fs from 'node:fs';

const { chromium } = await import(process.env.PLAYWRIGHT_PATH ?? 'playwright');
const out = process.argv[2];
const base = process.argv[3] ?? 'http://127.0.0.1:4173/';
const widths = (process.argv[4] ?? '1440,1280,390,360').split(',').map(Number);
const heights = { 1440: 900, 1280: 800, 390: 844, 360: 780 };
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--disable-gpu', '--force-color-profile=srgb', '--disable-lcd-text'] });
const errors = [];

for (const w of widths) {
  const context = await browser.newContext({ viewport: { width: w, height: heights[w] }, reducedMotion: 'reduce' });
  const page = await context.newPage();
  page.on('pageerror', e => errors.push(`${w}: ${e.message}`));
  let n = 0;
  const button = name => page.getByRole('button', { name, exact: true });
  const has = async name => (await button(name).count()) > 0 && await button(name).first().isVisible();
  const settle = async () => { await page.mouse.move(1, 1); await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))); await page.waitForTimeout(250); };
  const shot = async (name, { top = true } = {}) => {
    if (top) await page.evaluate(() => { scrollTo(0, 0); document.querySelector('.workspace')?.scrollTo(0, 0); });
    await settle();
    await page.screenshot({ path: `${out}/${w}-${String(++n).padStart(2, '0')}-${name}.png` });
  };
  const overflow = async label => { const x = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (x > 0) errors.push(`${w} ${label}: ${x}px horizontal overflow`); };

  await page.goto(base, { waitUntil: 'networkidle' });
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await shot('entry');
  await button('Try the interactive demo').first().click();
  await button('Continue').waitFor({ timeout: 10000 });
  await shot('connected');
  await button('Continue').click();
  await page.locator('#overview-title').waitFor();
  await shot('overview'); await overflow('overview');
  await button('Review decision').click();
  await page.locator('.dash').waitFor();
  await shot('decision'); await overflow('decision');
  await button('Explore my options').click();
  await page.locator('#workspace-title').waitFor();
  await shot('compare'); await overflow('compare');
  await page.getByRole('radio', { name: /Option A/ }).check();
  await shot('compare-full-blocked', { top: false });
  await page.getByLabel(/Option B payment amount/).fill('20');
  await page.getByLabel(/Option B payment amount/).blur();
  await shot('compare-invalid', { top: false });
  await page.getByLabel(/Option B payment amount/).fill('280');
  await page.getByRole('radio', { name: /Option B/ }).check();
  await shot('compare-selected', { top: false });
  await button('Explain option B').click();
  await shot('explain-B', { top: false });
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: /^Review \$280/ }).click();
  await page.locator('.review-dialog').waitFor();
  await shot('review', { top: false });
  await button('Simulate payment').click();
  await shot('completed', { top: false });
  const reason = page.getByRole('checkbox', { name: 'Phone bill before payday' });
  if (await reason.count()) { await reason.check(); await shot('completed-reason', { top: false }); }
  await button(await has('Save decision') ? 'Save decision' : 'Done').click();
  await page.waitForTimeout(300);
  await shot('result'); await overflow('result');
  await page.locator('.page-nav').getByRole('button', { name: 'Overview' }).click();
  await page.locator('#overview-title').waitFor();
  await shot('overview-after'); await overflow('overview-after');
  if (await page.locator('.page-nav').getByRole('button', { name: /My decisions/ }).count()) {
    await page.locator('.page-nav').getByRole('button', { name: /My decisions/ }).click();
    await page.locator('#decisions-title').waitFor();
    await shot('decisions'); await overflow('decisions');
    await button('Try next month').click();
    await page.locator('#revisit-title').waitFor();
    await shot('revisit'); await overflow('revisit');
    await page.getByRole('radio', { name: 'Yes, I paid it' }).check();
    await page.getByRole('radio', { name: 'Enough' }).check();
    await page.getByRole('radio', { name: 'Yes, same' }).check();
    await page.getByRole('radio', { name: 'Yes', exact: true }).check();
    await shot('revisit-answered');
    await button('Continue to November').click();
    await page.locator('.dash').waitFor();
    await shot('november-decision'); await overflow('november-decision');
    await button('Explore my options').click();
    await page.locator('#workspace-title').waitFor();
    await page.getByRole('radio', { name: /Option A/ }).check();
    await shot('november-compare'); await overflow('november-compare');
    await page.getByRole('button', { name: /^Review \$500/ }).click();
    await button('Simulate payment').click();
    await button('Done').click();
    await page.waitForTimeout(300);
    await shot('november-result');
    await page.locator('.page-nav').getByRole('button', { name: /My decisions/ }).click();
    await page.locator('#decisions-title').waitFor();
    await shot('decisions-two'); await overflow('decisions-two');
  }
  await context.close();
}
await browser.close();
console.log(errors.length ? `issues:\n${errors.join('\n')}` : `saved to ${out}, no page errors or overflow`);
