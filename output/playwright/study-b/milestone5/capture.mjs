// Before/after captures for the Milestone 5 revision: the screens it changes, at 1440, 390 and 360.
// Usage (dev server):  PLAYWRIGHT_PATH=… node output/playwright/study-b/milestone5/capture.mjs <outDir> [baseURL]
import fs from 'node:fs';

const { chromium } = await import(process.env.PLAYWRIGHT_PATH ?? 'playwright');
const out = process.argv[2];
const base = process.argv[3] ?? 'http://127.0.0.1:4173/';
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--disable-gpu', '--force-color-profile=srgb', '--disable-lcd-text'] });
const stageOf = page => page.locator('[data-stage]').getAttribute('data-stage');
const button = (page, name) => page.getByRole('button', { name, exact: true });

async function answer(page) {
  for (let q = 0; q < 4; q++) { await page.locator('.sb-question input[value="A"]').check(); await (q < 3 ? button(page, 'Next question') : button(page, 'Submit answers')).click(); }
}
async function next(page, s) { await page.waitForFunction(prev => document.querySelector('[data-stage]')?.getAttribute('data-stage') !== prev, s); }

for (const [w, h] of [[1440, 900], [390, 844], [360, 780]]) {
  for (const code of ['QA1', 'QA3']) { // QA1: Nudge A first; QA3: ChatGPT A first
    const page = await browser.newPage({ viewport: { width: w, height: h }, reducedMotion: 'reduce' });
    const shot = async name => { await page.mouse.move(1, 1); await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))); await page.waitForTimeout(150); await page.screenshot({ path: `${out}/${w}-${name}.png` }); };
    await page.goto(`${base}study-b?p=${code}&fresh=1`, { waitUntil: 'networkidle' });
    await page.locator('h1').first().waitFor();
    await page.evaluate(() => document.fonts.ready);
    await page.getByRole('checkbox').check(); await page.getByRole('button', { name: /Begin the study/ }).click(); await next(page, 'welcome');
    await answer(page); await next(page, 'baseline_1');
    if (code === 'QA1') await shot('baseline-set-2');
    await answer(page); await next(page, 'baseline_2');
    await page.getByRole('button', { name: /^Start/ }).click(); await page.locator('.sb-task').waitFor();
    const tool = await page.locator('.sb-task').getAttribute('data-tool');
    await page.locator('.sb-situation, .sb-facts').first().scrollIntoViewIfNeeded();
    await page.evaluate(() => { const r = document.querySelector('.sb-situation, .sb-facts').getBoundingClientRect(); scrollBy(0, r.top - 16); });
    await shot(`${tool}-A-facts`);
    if (tool === 'nudge') {
      await page.evaluate(() => { const r = document.querySelector('.sb-compare').getBoundingClientRect(); scrollBy(0, r.top - 16); });
      await shot('nudge-A-compare');
    }
    if (await stageOf(page) !== 'tool1') throw new Error('expected tool1');
    await page.close();
  }
}
await browser.close();
console.log(`saved to ${out}`);
