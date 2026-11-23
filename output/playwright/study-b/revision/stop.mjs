// The Stop dialog and the stopped page (dev server: the local-file fallback), at 1440 and 390.
//   PLAYWRIGHT_PATH=… node output/playwright/study-b/revision/stop.mjs <outDir> [baseURL]
import fs from 'node:fs';
const { chromium } = await import(process.env.PLAYWRIGHT_PATH ?? 'playwright');
const [out, base = 'http://127.0.0.1:4173/'] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--disable-gpu', '--force-color-profile=srgb', '--disable-lcd-text'] });
for (const [w, h] of [[1440, 900], [390, 844]]) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, reducedMotion: 'reduce' });
  await page.goto(`${base}study-b?p=QA4&fresh=1`, { waitUntil: 'networkidle' });
  await page.getByRole('checkbox').check(); await page.getByRole('button', { name: /Begin the study/ }).click();
  await page.locator('.sb-question input[value="A"]').check();
  await page.getByRole('button', { name: 'Stop study', exact: true }).click();
  await page.mouse.move(1, 1); await page.waitForTimeout(200);
  await page.screenshot({ path: `${out}/${w}-QA4-stop-dialog.png` });
  await page.locator('.sb-confirm').getByRole('button', { name: 'Stop the study' }).click();
  await page.locator('h1').first().waitFor(); await page.mouse.move(1, 1); await page.waitForTimeout(200);
  await page.screenshot({ path: `${out}/${w}-QA4-stopped.png` });
  await page.close();
}
await browser.close();
console.log(`saved to ${out}`);
