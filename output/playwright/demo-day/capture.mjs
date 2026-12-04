// Before/after pairs for the Demo Day polish: the Overview tour (every step, 1440 × 900, 1280 × 800, 390 and 360),
// the Overview's first view (the welcome note before, none after), the Plaid reading and incompatible sheets on the
// local mock, and the homepage scroll arrow. The before build is c567dc1 (Aarushi's tour), served separately.
//   PLAYWRIGHT_PATH=… node output/playwright/demo-day/capture.mjs <before|after> <preview URL> <mock dev URL>
import fs from 'node:fs';
import path from 'node:path';

const { chromium } = await import(process.env.PLAYWRIGHT_PATH ?? 'playwright');
const [label, BASE, MOCK] = process.argv.slice(2);
const OUT = path.join(path.dirname(new URL(import.meta.url).pathname), label);
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--disable-gpu', '--force-color-profile=srgb'] });
const shot = (page, name) => page.screenshot({ path: path.join(OUT, `${name}.png`) });
const open = async (base, viewport, query = '') => {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await context.newPage();
  await page.goto(`${base}${query}`, { waitUntil: 'networkidle' });
  return { context, page };
};

for (const [w, h] of [[1440, 900], [1280, 800], [390, 844], [360, 780]]) {
  const { context, page } = await open(BASE, { width: w, height: h }, '?tour=1');
  await page.getByRole('button', { name: 'Try sample data', exact: true }).first().click();
  await page.locator('[data-testid="tour"]').waitFor();
  await page.waitForTimeout(1400);
  for (let i = 1; i <= 6; i++) {
    await shot(page, `tour-${w}-${i}`);
    if (i === 6) break;
    await page.locator('.tour-card').getByRole('button', { name: /^Next/ }).click();
    await page.waitForTimeout(1400);
  }
  await context.close();
}
{
  const { context, page } = await open(BASE, { width: 1440, height: 900 });
  await shot(page, 'home-1440');
  await page.getByRole('button', { name: 'Try sample data', exact: true }).first().click();
  await page.locator('#overview-title').waitFor();
  await page.waitForTimeout(600);
  await shot(page, 'overview-1440');
  await context.close();
}
{
  const { context, page } = await open(BASE, { width: 1280, height: 800 });
  await shot(page, 'home-1280');
  await context.close();
}
for (const [w, h] of [[1440, 640], [390, 844]]) {
  const { context, page } = await open(MOCK, { width: w, height: h });
  await page.evaluate(() => localStorage.setItem('nudge_overview_tour_done', '1'));
  await page.getByRole('button', { name: 'Try sample data', exact: true }).first().click();
  await page.locator('.accounts-source').getByRole('button', { name: 'Connect your accounts' }).click();
  await page.getByRole('button', { name: 'Continue to Plaid', exact: true }).click();
  await page.locator('.pm-card', { hasText: 'Due before payday' }).click();
  await page.waitForTimeout(900);
  await shot(page, `plaid-reading-${w}`);
  await page.locator('.plaid-dialog h2', { hasText: 'Accounts connected' }).waitFor({ timeout: 10000 });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  await page.locator('.accounts-source').getByRole('button', { name: /Connect your accounts|Connect again/ }).first().click().catch(() => {});
  await context.close();
}
// Accounts that can't be compared: the eight accounts of Plaid's user_good, with an old statement.
for (const [w, h] of [[1440, 640], [390, 844]]) {
  const { context, page } = await open(MOCK, { width: w, height: h });
  await page.evaluate(() => localStorage.setItem('nudge_overview_tour_done', '1'));
  await page.getByRole('button', { name: 'Try sample data', exact: true }).first().click();
  await page.locator('.accounts-source').getByRole('button', { name: 'Connect your accounts' }).click();
  await page.getByRole('button', { name: 'Continue to Plaid', exact: true }).click();
  await page.locator('.pm-card', { hasText: 'Old statement' }).click();
  await page.locator('.plaid-dialog h2', { hasText: 'can’t be compared' }).waitFor({ timeout: 10000 });
  await page.waitForTimeout(400);
  await shot(page, `plaid-incompatible-${w}`);
  await context.close();
}
await browser.close();
console.log(`captured into ${path.relative(process.cwd(), OUT)}`);
