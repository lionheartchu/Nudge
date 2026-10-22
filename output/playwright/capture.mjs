// Screenshot capture for every v0.2 screen and state at real phone widths, plus the desktop frame.
// Usage: npm i --no-save playwright pngjs pixelmatch@5
//        npm run dev   (in another terminal)
//        node output/playwright/capture.mjs <outDir> [baseURL]
// Chrome runs with software rendering: with GPU raster, gradient dithering differs between identical runs.
import { chromium } from 'playwright';
import fs from 'node:fs';

const outDir = process.argv[2];
const baseURL = process.argv[3] ?? 'http://127.0.0.1:4173/';
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({ channel: 'chrome', args: ['--disable-gpu', '--disable-gpu-rasterization', '--force-color-profile=srgb', '--disable-lcd-text'] });
const errors = [];

async function run(width, height) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
  const page = await context.newPage();
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(baseURL, { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.removeItem('nudge-demo-v0.2'));
  await page.reload({ waitUntil: 'networkidle' });
  const scroller = page.getByTestId('device-screen');
  async function shoot(name, { bottom = true } = {}) {
    await scroller.evaluate(el => el.scrollTo(0, 0));
    await page.mouse.move(0, 0);
    await page.screenshot({ path: `${outDir}/${width}-${name}-top.png` });
    if (bottom && await scroller.evaluate(el => el.scrollHeight > el.clientHeight)) {
      await scroller.evaluate(el => el.scrollTo(0, el.scrollHeight));
      await page.screenshot({ path: `${outDir}/${width}-${name}-bottom.png` });
      await scroller.evaluate(el => el.scrollTo(0, 0));
    }
  }
  const click = (name, opts = {}) => page.getByRole('button', { name, ...opts }).first().click();

  await shoot('01-home');
  await click('Not this month');
  await shoot('02-home-no-phone-bill', { bottom: false });
  await click('Undo');
  await click('Yes', { exact: true });
  await shoot('02b-home-confirmed');
  await click('Compare my options');
  await shoot('03-compare-485-280');
  await page.locator('.compare-head').nth(1).getByRole('radio').check();
  await page.locator('.compare-row').first().locator('.defined-term').click();
  await shoot('04-compare-selected-definition', { bottom: false });
  await page.getByRole('button', { name: /Change first option/ }).click();
  await page.waitForFunction(() => document.querySelector('.option-sheet')?.open);
  await page.mouse.move(0, 0);
  await page.screenshot({ path: `${outDir}/${width}-05-option-sheet.png` });
  await page.getByRole('radio', { name: /Partial payment · \$340/ }).check();
  await click('Compare $340');
  await page.locator('.option-sheet').waitFor({ state: 'detached' });
  await page.locator('.compare-row').first().locator('.defined-term').click();
  await shoot('06-compare-340-280');
  await click('Edit comparison inputs');
  await shoot('06b-context-editor');
  await click('Edit comparison inputs');
  await click(/Review \$280/);
  await shoot('07-review-280');
  await click('Simulate payment');
  await page.getByText('Phone bill before payday', { exact: true }).click();
  await shoot('08-record-saved-reason');
  await click('Save to my decisions');
  await shoot('09-home-return');
  await click('Try next month');
  await shoot('09b-recheck-start');
  await click('Not yet');
  await shoot('09c-recheck-unpaid');
  await click('Change leftover answer');
  await click('Yes, I paid it');
  await click('Enough');
  await page.getByRole('button', { name: 'Yes', exact: true }).click();
  await shoot('09d-recheck-ready');
  await click('Try a quick prediction (optional)');
  await shoot('09e-prediction');
  await page.getByRole('button', { name: 'Yes', exact: true }).click();
  await shoot('10-recheck-november');
  await click('Full snapshot & assumptions');
  await shoot('10b-recheck-details');
  await click('Compare November options');
  await shoot('11-compare-november');
  await page.evaluate(() => localStorage.removeItem('nudge-demo-v0.2'));
  await page.reload({ waitUntil: 'networkidle' });
  await click('Try next month');
  await shoot('12-recheck-no-history');
  await click('Yes', { exact: true });
  await shoot('13-no-history-ready');
  await click('Compare November options');
  await shoot('14-no-history-compare');
  await context.close();
}

await run(390, 844);
await run(360, 780);

await run(1440, 900);

await browser.close();
console.log(JSON.stringify({ files: fs.readdirSync(outDir).length, errors }));
