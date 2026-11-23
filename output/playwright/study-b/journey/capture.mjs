// The complete Study B participant flow, every screen and state in order, for design review.
// QA1 = Nudge on Alex, then ChatGPT on Sam; QA2 = Nudge on Sam, then ChatGPT on Alex. Together they cover all four
// tasks. Run against the production preview so the end page shows the submitted state (the collector is stubbed
// here; nothing leaves the machine):
//   npm run build && npx vite preview --port 4177 --strictPort
//   PLAYWRIGHT_PATH=… node output/playwright/study-b/journey/capture.mjs <outDir> [baseURL] [widths]
import fs from 'node:fs';

const { chromium } = await import(process.env.PLAYWRIGHT_PATH ?? 'playwright');
const out = process.argv[2];
const base = process.argv[3] ?? 'http://127.0.0.1:4177/';
const widths = (process.argv[4] ?? '1440,1280,390').split(',').map(Number);
const heights = { 1440: 900, 1280: 800, 390: 844, 360: 780 };
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--disable-gpu', '--force-color-profile=srgb', '--disable-lcd-text'] });
const errors = [];

for (const w of widths) {
  for (const code of w > 400 ? ['QA1', 'QA2'] : ['QA1']) {
    const context = await browser.newContext({ viewport: { width: w, height: heights[w] }, reducedMotion: 'reduce', acceptDownloads: true });
    await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(base).origin });
    await context.route('**/api/study-b', route => route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }));
    const page = await context.newPage();
    page.on('pageerror', e => errors.push(`${code} ${w}: ${e.message}`));
    let n = 0;
    const button = name => page.getByRole('button', { name, exact: true });
    const stage = () => page.locator('[data-stage]').getAttribute('data-stage');
    const settle = async () => {
      await page.evaluate(() => { for (const t of document.querySelectorAll('.sb-timer span:first-child')) if (/left/.test(t.textContent)) t.textContent = t.textContent.replace(/\d+:\d\d left/, '6:00 left'); });
      await page.mouse.move(1, 1);
      await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
      await page.waitForTimeout(200);
    };
    const shot = async (name, { top = true } = {}) => {
      if (top) await page.evaluate(() => scrollTo(0, 0));
      await settle();
      await page.screenshot({ path: `${out}/${w}-${code}-${String(++n).padStart(2, '0')}-${name}.png` });
    };
    const scrollTo = async selector => { await page.evaluate(s => { const el = document.querySelector(s); if (el) scrollBy(0, el.getBoundingClientRect().top - 24); }, selector); };
    const waitStage = prev => page.waitForFunction(p => document.querySelector('[data-stage]')?.getAttribute('data-stage') !== p, prev);

    async function quiz(label, { all = false } = {}) {
      await shot(`${label}-q1`);
      for (let q = 0; q < 4; q++) {
        await page.locator('.sb-question input[value="B"]').check();
        if (q === 0 && all) await shot(`${label}-q1-answered`);
        if (q === 3 && all) await shot(`${label}-q4-answered`);
        const s = await stage();
        await (q < 3 ? button('Next question') : button('Submit answers')).click();
        if (q === 3) await waitStage(s);
      }
    }
    async function task(slot) {
      await shot(`${slot}-intro`);
      await page.getByRole('button', { name: /^Start/ }).click();
      await page.locator('.sb-task').waitFor();
      const tool = await page.locator('.sb-task').getAttribute('data-tool');
      const topic = await page.locator('.sb-task').getAttribute('data-topic');
      const tag = `${slot}-${tool}-${topic}`;
      await shot(`${tag}`);
      if (tool === 'nudge') {
        await scrollTo('.sb-compare'); await shot(`${tag}-compare`, { top: false });
        await page.locator('.option').nth(1).hover(); await page.waitForTimeout(150);
        await page.screenshot({ path: `${out}/${w}-${code}-${String(++n).padStart(2, '0')}-${tag}-hover.png` });
        await button('Explain option 2').click(); await shot(`${tag}-explain`, { top: false });
        const term = page.locator('.explain-dialog .tm').first();
        if (await term.count()) { await term.click(); await shot(`${tag}-definition`, { top: false }); await page.locator('.definition-dialog').getByRole('button', { name: 'Close definition' }).click(); }
        await button('Close explanation').click();
        await page.locator('.option').nth(1).getByRole('radio').check();
        await scrollTo('.sb-compare'); await shot(`${tag}-selected`, { top: false });
      } else {
        await scrollTo('.sb-compare'); await shot(`${tag}-steps`, { top: false });
        await button('Copy prompt').click();
        await page.getByRole('button', { name: /View full prompt/ }).click();
        await scrollTo('.sb-compare'); await shot(`${tag}-prompt-full`, { top: false });
        await page.locator('.sb-choice').first().click();
        await page.evaluate(() => scrollTo(0, document.body.scrollHeight)); await shot(`${tag}-selected`, { top: false });
      }
      await page.getByRole('button', { name: /Finish topic/ }).first().click();
      await shot(`${tag}-finish-confirm`, { top: false });
      await page.locator('.sb-confirm').getByRole('button', { name: 'Finish topic' }).click();
      await waitStage(slot);
    }

    await page.goto(`${base}study-b?p=${code}&fresh=1`, { waitUntil: 'networkidle' });
    await page.locator('h1').first().waitFor();
    await page.evaluate(() => document.fonts.ready);
    await shot('welcome');
    await page.getByRole('checkbox').check();
    await shot('welcome-consented');
    await page.getByRole('button', { name: /Begin the study/ }).click(); await waitStage('welcome');
    await quiz('baseline-1', { all: true });
    await quiz('baseline-2');
    await task('tool1');
    await quiz('post-1');
    await task('tool2');
    await quiz('post-2');
    await shot('preference');
    await page.locator('.sb-preference .sb-choice').first().click();
    await shot('preference-selected');
    await button('Submit').click(); await waitStage('preference');
    await page.waitForFunction(() => document.querySelector('.sb-handoff')?.getAttribute('data-upload') === 'sent', null, { timeout: 15000 }).catch(() => {});
    await shot('done');
    await context.close();
  }
}
await browser.close();
console.log(errors.length ? `page errors:\n${errors.join('\n')}` : `saved to ${out}, no page errors`);
