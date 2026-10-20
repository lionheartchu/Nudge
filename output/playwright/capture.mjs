// Visual regression capture for every screen and state at 390 and 374px.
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
const viewports = [[390, 844], [374, 812]];
const errors = [];

for (const [width, height] of viewports) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
  const page = await context.newPage();
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(baseURL, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);

  const scroller = page.getByTestId('device-screen');
  async function shoot(name) {
    await scroller.evaluate(el => el.scrollTo(0, 0));
    await page.mouse.move(0, 0);
    await page.screenshot({ path: `${outDir}/${width}-${name}-top.png` });
    const scrolls = await scroller.evaluate(el => el.scrollHeight > el.clientHeight);
    if (scrolls) {
      await scroller.evaluate(el => el.scrollTo(0, el.scrollHeight));
      await page.screenshot({ path: `${outDir}/${width}-${name}-bottom.png` });
      await scroller.evaluate(el => el.scrollTo(0, 0));
    }
  }

  await shoot('notice');
  await page.getByRole('button', { name: 'Review my options' }).click();
  await shoot('decide-340');
  await page.getByRole('radio', { name: 'Minimum', exact: true }).check();
  await shoot('decide-35');
  await page.getByRole('radio', { name: 'Full', exact: true }).check();
  await shoot('decide-485');
  await page.getByRole('radio', { name: 'Custom', exact: true }).check();
  await page.getByRole('button', { name: 'Use this amount' }).click();
  await shoot('confirm-340');
  await page.getByRole('radio', { name: /Make it my rule/ }).check();
  await page.getByRole('button', { name: 'Schedule payment' }).click();
  await shoot('confirm-340-scheduled');
  await page.getByRole('button', { name: 'Done' }).click();
  await page.getByRole('button', { name: 'Review my options' }).click();
  const slider = page.getByRole('slider', { name: 'Payment amount' });
  await slider.press('Home');
  for (let i = 0; i < 5; i++) await slider.press('PageUp');
  await page.getByRole('button', { name: 'Use this amount' }).click();
  await shoot('confirm-260');
  await context.close();
}

await browser.close();
console.log(JSON.stringify({ files: fs.readdirSync(outDir).length, errors }));
