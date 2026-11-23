// Before/after captures for the scenario presentation: each task's first screen and the whole situation section,
// for both topics and both tools, at 1440, 390 and 360.
// Usage (dev server):  PLAYWRIGHT_PATH=… node output/playwright/study-b/situation/capture.mjs <outDir> [baseURL]
import fs from 'node:fs';

const { chromium } = await import(process.env.PLAYWRIGHT_PATH ?? 'playwright');
const out = process.argv[2];
const base = process.argv[3] ?? 'http://127.0.0.1:4173/';
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--disable-gpu', '--force-color-profile=srgb', '--disable-lcd-text'] });
const button = (page, name) => page.getByRole('button', { name, exact: true });
const next = (page, s) => page.waitForFunction(prev => document.querySelector('[data-stage]')?.getAttribute('data-stage') !== prev, s);

// QA1 Nudge A, QA2 Nudge B, QA3 ChatGPT A, QA4 ChatGPT B (each code's first tool).
for (const [w, h] of [[1440, 900], [390, 844], [360, 780]]) {
  for (const code of ['QA1', 'QA2', 'QA3', 'QA4']) {
    const page = await browser.newPage({ viewport: { width: w, height: h }, reducedMotion: 'reduce' });
    const still = async () => { await page.mouse.move(1, 1); await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))); await page.waitForTimeout(150); };
    await page.goto(`${base}study-b?p=${code}&fresh=1`, { waitUntil: 'networkidle' });
    await page.locator('h1').first().waitFor();
    await page.evaluate(() => document.fonts.ready);
    await page.getByRole('checkbox').check(); await page.getByRole('button', { name: /Begin the study/ }).click(); await next(page, 'welcome');
    for (const stage of ['baseline_1', 'baseline_2']) {
      for (let q = 0; q < 4; q++) { await page.locator('.sb-question input[value="A"]').check(); await (q < 3 ? button(page, 'Next question') : button(page, 'Submit answers')).click(); }
      await next(page, stage);
    }
    await page.getByRole('button', { name: /^Start/ }).click(); await page.locator('.sb-task').waitFor();
    const name = `${await page.locator('.sb-task').getAttribute('data-tool')}-${await page.locator('.sb-task').getAttribute('data-topic')}`;
    await page.evaluate(() => { const t = document.querySelector('.sb-timer span'); if (t) t.textContent = 'About 6 minutes · 6:00 left'; });
    await still();
    await page.screenshot({ path: `${out}/${w}-${name}-top.png` });
    await page.addStyleTag({ content: '.sb-actionbar { visibility: hidden; }' }); // the section shot only, so the fixed bar doesn't cover it
    const section = page.locator('.sb-situation, .sb-brief');
    await section.scrollIntoViewIfNeeded();
    await still();
    await section.screenshot({ path: `${out}/${w}-${name}-situation.png` });
    await page.close();
  }
}
await browser.close();
console.log(`saved to ${out}`);
