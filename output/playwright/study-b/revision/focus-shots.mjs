// Screenshots of the controls that were hidden behind the action bar before this revision, now focused by Tab.
//   PLAYWRIGHT_PATH=… node output/playwright/study-b/revision/focus-shots.mjs <outDir> [baseURL]
import fs from 'node:fs';
const { chromium } = await import(process.env.PLAYWRIGHT_PATH ?? 'playwright');
const [out, base = 'http://127.0.0.1:4173/'] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--disable-gpu', '--force-color-profile=srgb', '--disable-lcd-text'] });
// [width, height, code, tool, predicate on the focused element]
const targets = [[1440, 900, 'QA3', 'chatgpt', 'radio'], [1280, 800, 'QA1', 'nudge', 'Explain option 1'], [1280, 800, 'QA3', 'chatgpt', 'Open ChatGPT'],
  [390, 844, 'QA1', 'nudge', 'radio'], [390, 844, 'QA3', 'chatgpt', 'Copy prompt'], [360, 780, 'QA3', 'chatgpt', 'radio']];
for (const [w, h, code, tool, want] of targets) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, reducedMotion: 'reduce' });
  await page.goto(`${base}study-b?p=${code}&fresh=1`, { waitUntil: 'networkidle' });
  await page.getByRole('checkbox').check(); await page.getByRole('button', { name: /Begin the study/ }).click();
  for (let n = 0; n < 8; n++) { await page.locator('.sb-question input[value="A"]').check(); await page.getByRole('button', { name: n % 4 < 3 ? 'Next question' : 'Submit answers', exact: true }).click(); }
  await page.getByRole('button', { name: /^Start/ }).click(); await page.locator('.sb-task').waitFor();
  await page.locator('#sb-title').focus();
  for (let n = 0; n < 30; n++) {
    await page.keyboard.press('Tab');
    const hit = await page.evaluate(want => { const el = document.activeElement; return want === 'radio' ? el?.type === 'radio' : (el?.textContent ?? '').includes(want); }, want);
    if (hit) break;
  }
  await page.mouse.move(1, 1); await page.waitForTimeout(150);
  await page.screenshot({ path: `${out}/${w}-${tool}-focus.png` });
  await page.close();
}
await browser.close();
console.log(`saved to ${out}`);
