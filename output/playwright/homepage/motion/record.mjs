// A recording of the homepage motion polish at 1440 × 900: the hero entrance, scrolling through Compare (the sheen),
// the Context Lens (hover $200, open and close the calculation), the Undertow chapter under the dark nav, and the
// Growth bars with the legend.
//   npx vite preview --port 4184 --strictPort
//   PLAYWRIGHT_PATH=… node output/playwright/homepage/motion/record.mjs [http://127.0.0.1:4184/]
//   then ffmpeg converts the WebM in motion/video/ to motion/homepage-motion.mp4
import fs from 'node:fs';
import path from 'node:path';

const { chromium } = await import(process.env.PLAYWRIGHT_PATH ?? 'playwright');
const BASE = process.argv[2] ?? 'http://127.0.0.1:4184/';
const DIR = path.join(path.dirname(new URL(import.meta.url).pathname), 'video');
fs.rmSync(DIR, { recursive: true, force: true });
const size = { width: 1440, height: 900 };
const browser = await chromium.launch({ channel: 'chrome', args: ['--force-color-profile=srgb'] });
const context = await browser.newContext({ viewport: size, recordVideo: { dir: DIR, size } });
const page = await context.newPage();
const pause = ms => page.waitForTimeout(ms);
// Wheel scrolling in small steps, like a trackpad, until the element's top reaches a share of the window.
async function glide(selector, share = 0, step = 60) {
  for (let i = 0; i < 400; i++) {
    const gap = await page.evaluate(([s, share]) => document.querySelector(s).getBoundingClientRect().top - innerHeight * share, [selector, share]);
    if (Math.abs(gap) < step) break;
    await page.mouse.wheel(0, Math.sign(gap) * step);
    await pause(16);
  }
  await pause(300);
}

await page.goto(BASE, { waitUntil: 'networkidle' });
await page.mouse.move(1300, 120);
await pause(2600);
await glide('#how', 0.02);
await pause(900);
await glide('.v4-track', -0.9, 40);
await glide('#feature', 0.12);
await pause(1600);
const label = page.locator('.elens-total label');
const box = await label.boundingBox();
await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 12 });
await pause(1300);
await label.click();
await pause(1800);
await page.getByLabel('Include bill estimate').uncheck();
await pause(900);
await page.getByLabel('Include bill estimate').check();
await pause(900);
await page.getByRole('button', { name: /Close calculation/ }).click();
await pause(1200);
await page.mouse.move(1300, 120, { steps: 8 });
await glide('#optical-field', 0, 50);
await pause(1800);
await glide('.v4-graph', 0.25, 50);
await pause(1800);
const legend = page.locator('.v4-legend-btn');
for (const i of [0, 1, 2]) { await legend.nth(i).hover(); await pause(900); }
await page.mouse.move(1300, 120, { steps: 8 });
await pause(800);
await glide('.v4-close', 0.4);
await pause(1200);
await context.close();
await browser.close();
const [file] = fs.readdirSync(DIR).filter(f => f.endsWith('.webm'));
console.log(path.join(DIR, file));
