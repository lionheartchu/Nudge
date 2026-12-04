// A short recording of the final Overview tour and the connection flow, on the local mock (PLAID_MOCK=1, so Plaid
// isn't contacted): Try sample data → the six tour steps → Review decision → back to the Overview → Connect your
// accounts → the mock's Plaid stand-in → Reading your accounts… → Accounts connected → the connected Overview.
//   PLAID_MOCK=1 npx vite --port 4173 --strictPort
//   PLAYWRIGHT_PATH=… node output/playwright/demo-day/record.mjs [http://127.0.0.1:4173/]
//   then ffmpeg converts the WebM in demo-day/video/ to demo-day/tour-and-connection.mp4
import fs from 'node:fs';
import path from 'node:path';

const { chromium } = await import(process.env.PLAYWRIGHT_PATH ?? 'playwright');
const BASE = process.argv[2] ?? 'http://127.0.0.1:4173/';
const DIR = path.join(path.dirname(new URL(import.meta.url).pathname), 'video');
fs.rmSync(DIR, { recursive: true, force: true });
const size = { width: 1440, height: 900 };
const browser = await chromium.launch({ channel: 'chrome', args: ['--force-color-profile=srgb'] });
const context = await browser.newContext({ viewport: size, recordVideo: { dir: DIR, size } });
const page = await context.newPage();
const pause = ms => page.waitForTimeout(ms);
const settled = () => page.waitForFunction(() => document.querySelector('[data-testid="tour"]')?.dataset.settled === 'true');
const card = name => page.locator('.tour-card').getByRole('button', { name });

await page.goto(`${BASE}?tour=1`, { waitUntil: 'networkidle' });
await pause(1200);
await page.getByRole('button', { name: 'Try sample data', exact: true }).first().click();
await settled();
await pause(2200);
for (let i = 0; i < 5; i++) { await card(/^Next/).click(); await settled(); await pause(2000); }
await card(/Review decision/).click();
await page.locator('.dash').waitFor();
await pause(2000);
await page.locator('.page-nav').getByRole('button', { name: 'Overview' }).click();
await page.locator('#overview-title').waitFor();
await pause(1000);
await page.locator('.accounts-source').getByRole('button', { name: 'Connect your accounts' }).scrollIntoViewIfNeeded();
await pause(600);
await page.locator('.accounts-source').getByRole('button', { name: 'Connect your accounts' }).click();
await pause(1600);
await page.getByRole('button', { name: 'Continue to Plaid', exact: true }).click();
await pause(1400);
await page.locator('.pm-card', { hasText: 'Due before payday' }).click();
await page.locator('.plaid-dialog h2', { hasText: 'Accounts connected' }).waitFor({ timeout: 10000 });
await pause(2400);
await page.getByRole('button', { name: 'Continue', exact: true }).click();
await page.locator('#overview-title').waitFor();
await pause(2400);
await context.close();
await browser.close();
const [file] = fs.readdirSync(DIR).filter(f => f.endsWith('.webm'));
console.log(path.join(DIR, file));
