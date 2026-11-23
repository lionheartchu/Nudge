// Keyboard walk of both tool tasks: from the page heading, Tab through every control and record whether the
// focused control is hidden (fully or partly) behind the fixed action bar. Screenshots the first hidden focus.
// Usage (dev server):  PLAYWRIGHT_PATH=… node output/playwright/study-b/revision/focus.mjs <outDir> [baseURL]
import fs from 'node:fs';

const { chromium } = await import(process.env.PLAYWRIGHT_PATH ?? 'playwright');
const out = process.argv[2];
const base = process.argv[3] ?? 'http://127.0.0.1:4173/';
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
const sizes = [[1440, 900], [1280, 800], [390, 844], [360, 780]];
const results = [];

for (const [w, h] of sizes) {
  for (const code of ['QA1', 'QA3']) { // QA1 starts with Nudge (topic A), QA3 with ChatGPT (topic A)
    const page = await browser.newPage({ viewport: { width: w, height: h }, reducedMotion: 'reduce' });
    await page.goto(`${base}study-b?p=${code}&fresh=1`, { waitUntil: 'networkidle' });
    await page.getByRole('checkbox').check(); await page.getByRole('button', { name: /Begin the study/ }).click();
    for (let s = 0; s < 2; s++) for (let q = 0; q < 4; q++) {
      await page.locator('.sb-question input[value="A"]').check();
      await page.getByRole('button', { name: q < 3 ? 'Next question' : 'Submit answers', exact: true }).click();
    }
    await page.getByRole('button', { name: /^Start/ }).click();
    await page.locator('.sb-task').waitFor();
    const tool = await page.locator('.sb-task').getAttribute('data-tool');
    await page.locator('#sb-title').focus();
    const hidden = [];
    let steps = 0, shot = false;
    for (; steps < 60; steps++) {
      await page.keyboard.press('Tab');
      const f = await page.evaluate(() => {
        const el = document.activeElement;
        if (!el || el === document.body) return null;
        const bar = document.querySelector('.actionbar');
        const r = el.getBoundingClientRect(), b = bar.getBoundingClientRect();
        const inBar = bar.contains(el);
        const name = (el.getAttribute('aria-label') || el.textContent || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 40);
        const covered = !inBar && r.bottom > b.top + 1;
        const full = !inBar && r.top >= b.top;
        return { name, covered, full, top: Math.round(r.top), bottom: Math.round(r.bottom), barTop: Math.round(b.top), header: !!el.closest('.sb-header') };
      });
      if (!f) continue;
      if (f.header && steps > 0) break; // wrapped around to the header
      if (f.covered) {
        hidden.push(`${f.name} (${f.top}–${f.bottom}, bar ${f.barTop}${f.full ? ', fully hidden' : ''})`);
        if (!shot) { await page.screenshot({ path: `${out}/${w}-${tool}-focus-hidden.png` }); shot = true; }
      }
    }
    results.push({ width: w, tool, tabStops: steps, hidden });
    await page.close();
  }
}
await browser.close();
fs.writeFileSync(`${out}/focus-walk.json`, JSON.stringify(results, null, 1));
for (const r of results) console.log(`${r.width} ${r.tool}: ${r.tabStops} tab stops, ${r.hidden.length} hidden${r.hidden.length ? ` → ${r.hidden.join('; ')}` : ''}`);
