// Before/after frames for the homepage motion polish, at 1440 × 900, 1280 × 800, 390 × 844 and 360 × 780:
// - reduced: prefers-reduced-motion, the hero film paused, every chapter at rest. All new motion is off here, so
//   before and after should match except the sticky nav once the page has scrolled.
// - motion: the same stops with motion on, after each chapter's entrance has finished (for review, not diffing).
//   PLAYWRIGHT_PATH=… node output/playwright/homepage/motion/capture.mjs <before|after> [http://127.0.0.1:4184/]
import fs from 'node:fs';
import path from 'node:path';

const { chromium } = await import(process.env.PLAYWRIGHT_PATH ?? 'playwright');
const [label = 'after', BASE = 'http://127.0.0.1:4184/'] = process.argv.slice(2);
const OUT = path.join(path.dirname(new URL(import.meta.url).pathname), label);
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--disable-gpu', '--force-color-profile=srgb'] });
// Where each frame is taken: an element's top, less an offset, as a share of the window height.
const STOPS = [
  ['hero', null, 0],
  ['overview', '#how', 0],
  ['lens', '#feature', 0.12],
  ['undertow', '#optical-field', 0],
  ['growth', '.v4-growth', 0],
  ['close', '.v4-close', 0.4],
];
for (const motion of ['reduce', 'no-preference']) {
  for (const [w, h] of [[1440, 900], [1280, 800], [390, 844], [360, 780]]) {
    const context = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: motion, deviceScaleFactor: 1 });
    const page = await context.newPage();
    await page.goto(BASE, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.querySelectorAll('video').forEach(v => { v.pause(); v.currentTime = 0; }));
    await page.waitForTimeout(1500);
    for (const [name, selector, share] of STOPS) {
      await page.evaluate(([selector, share]) => {
        const top = selector ? document.querySelector(selector).getBoundingClientRect().top + scrollY - innerHeight * share : 0;
        window.scrollTo({ top: Math.max(0, Math.round(top)), behavior: 'instant' });
      }, [selector, share]);
      await page.waitForTimeout(motion === 'reduce' ? 500 : 1700);
      await page.screenshot({ path: path.join(OUT, `${motion === 'reduce' ? 'reduced' : 'motion'}-${w}-${name}.png`) });
    }
    await context.close();
  }
}
await browser.close();
console.log(`captured into ${path.relative(process.cwd(), OUT)}`);
