// Full homepage screenshots (and the first viewport) at 1440, 1280, 390 and 360.
//   PLAYWRIGHT_PATH=… node output/playwright/homepage/capture.mjs <outDir> [url] [widths]
import fs from 'node:fs';
const { chromium } = await import(process.env.PLAYWRIGHT_PATH ?? 'playwright');
const [out, url = 'http://127.0.0.1:4173/', list = '1440,1280,390,360'] = process.argv.slice(2);
const heights = { 1440: 900, 1280: 800, 390: 844, 360: 780 };
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--disable-gpu', '--force-color-profile=srgb', '--disable-lcd-text'] });
const issues = [];
for (const w of list.split(',').map(Number)) {
  const page = await browser.newPage({ viewport: { width: w, height: heights[w] ?? 900 }, reducedMotion: 'reduce' });
  page.on('pageerror', e => issues.push(`${w}: ${e.message}`));
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  // Reveal anything that animates in on scroll before the full-page shot.
  await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 400) { scrollTo(0, y); await new Promise(r => setTimeout(r, 60)); } scrollTo(0, 0); });
  await page.waitForTimeout(400);
  const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  if (over > 0) issues.push(`${w}: ${over}px horizontal overflow`);
  await page.screenshot({ path: `${out}/${w}-hero.png` });
  await page.screenshot({ path: `${out}/${w}-full.png`, fullPage: true });
  await page.close();
}
await browser.close();
console.log(issues.length ? issues.join('\n') : `saved to ${out}`);
