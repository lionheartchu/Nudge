// Contextual learning in the product (src/components/Tip.tsx, src/learn.ts): dotted terms only on consequential
// concepts, the anchored note (position, emphasis, calculation, dismissal, focus), the Overview welcome note for
// sample data, and the note kept inside a phone-width window. Study sessions keep the definition dialog (covered by
// the Study A and Study B suites).
//   npx vite preview --port 4184 --strictPort
//   PLAYWRIGHT_PATH=… node output/playwright/learning/verify.mjs [http://127.0.0.1:4184/]
import fs from 'node:fs';
import path from 'node:path';

const { chromium } = await import(process.env.PLAYWRIGHT_PATH ?? 'playwright');
const BASE = process.argv[2] ?? 'http://127.0.0.1:4184/';
const OUT = path.join(path.dirname(new URL(import.meta.url).pathname), 'screens');
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--disable-gpu', '--force-color-profile=srgb'] });
const checks = [];
const errors = [];
const assert = (ok, label) => { if (!ok) throw new Error(`FAILED: ${label}`); checks.push(label); console.log(`PASS  ${label}`); };
const norm = t => (t ?? '').replace(/\s+/g, ' ').trim();

async function open(viewport) {
  const context = await browser.newContext({ viewport, reducedMotion: 'reduce' });
  const page = await context.newPage();
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Try sample data', exact: true }).first().click();
  await page.locator('.overview').waitFor();
  await page.mouse.move(5, 5);
  return { context, page };
}
const term = (page, name, scope = 'main') => page.locator(scope).locator('.tm', { hasText: name }).first();
const note = page => page.locator('.annotation');
const opened = page => page.locator('.annotation.is-open').waitFor();

// ---- Overview at 1440: which labels are dotted, the note itself, and the welcome note
{
  const { context, page } = await open({ width: 1440, height: 900 });
  const welcome = norm(await page.locator('.onboard-tip').innerText());
  assert(welcome.startsWith('Exploring Alex’s sample data. Click any dotted financial term') && await page.locator('.onboard-dot.is-connected').count() === 0, 'Overview: the sample-data welcome note (violet dot)');
  const dotted = await page.locator('main .tm').allInnerTexts();
  assert(dotted.includes('Statement amount due') && dotted.includes('Minimum payment') && !dotted.some(t => /Checking balance|Card due|Payday/.test(t)), `Overview: only consequential concepts are dotted (${dotted.join(', ')})`);
  assert(await page.locator('.demo-tag .tm').count() === 0, 'Header: the sample-data label is plain text');

  const statement = term(page, 'Statement amount due');
  await statement.click();
  await opened(page);
  const [t, n] = [await statement.boundingBox(), await note(page).boundingBox()];
  assert(Math.abs(n.y - (t.y + t.height + 8)) <= 1 && Math.abs(n.x - t.x) <= 1, 'The note opens 8px below its term, aligned with it');
  assert(await page.locator('dialog[open]').count() === 0 && await note(page).getAttribute('role') === 'dialog' && await statement.getAttribute('aria-expanded') === 'true' && await statement.getAttribute('aria-controls') === await note(page).getAttribute('id'), 'Not a modal: no dialog opens; the term is expanded and controls the note');
  assert(norm(await note(page).innerText()).startsWith('Statement balance') && norm(await page.locator('.annotation .em-violet').first().innerText()) === '$485', 'Title, then the body with the statement amount emphasised');
  assert(await page.locator('.onboard-tip').count() === 0 && await page.evaluate(() => localStorage.getItem('nudge_overview_welcome_dismissed')) === 'sample', 'The first term click dismisses the welcome note, for sample data only');
  const style = await note(page).evaluate(el => { const s = getComputedStyle(el); return `${s.width} ${s.borderRadius} ${s.boxShadow.includes('0.06')}`; });
  assert(style === '328px 10px true', `The note: 328px wide, small radius, light shadow (${style})`);
  await page.screenshot({ path: path.join(OUT, '1440-overview-statement.png') });

  await statement.click();
  assert(await note(page).count() === 0 && await statement.getAttribute('aria-expanded') === 'false', 'Clicking the term again closes the note');
  await statement.click();
  await page.mouse.click(700, 120);
  assert(await note(page).count() === 0, 'An outside click closes the note');
  await statement.click();
  await page.keyboard.press('Escape');
  assert(await note(page).count() === 0 && await page.evaluate(() => document.activeElement?.textContent) === 'Statement amount due', 'Escape closes the note and returns focus to the term');
  await statement.click();
  await page.mouse.wheel(0, 200);
  await page.waitForTimeout(100);
  assert(await note(page).count() === 0, 'Scrolling closes the note');
  await page.keyboard.press('Tab');
  await page.evaluate(() => window.scrollTo(0, 0));

  // Card decision: the timeline's dates are plain; overdraft stays dotted, with the consequence emphasised.
  await page.getByRole('button', { name: 'Review decision', exact: true }).click();
  await page.locator('.dash').waitFor();
  const decision = await page.locator('main .tm').allInnerTexts();
  assert(!decision.includes('Card due') && !decision.includes('Payday') && decision.includes('overdraft') && decision.includes('phone bill'), `Card decision: dates plain; overdraft and the predicted bill dotted (${decision.join(', ')})`);
  await term(page, 'overdraft').click();
  await opened(page);
  assert(norm(await page.locator('.annotation .em-caution').first().innerText()) === 'below $0', 'Overdraft: “below $0” in the shortfall colour');
  await page.keyboard.press('Escape');

  // Compare: the calculation line, its result in the outcome's colour.
  await page.getByRole('button', { name: 'Explore my options', exact: true }).click();
  await page.locator('.workspace').waitFor();
  await term(page, 'Projected cash before payday', '[data-option="B"]').click();
  await opened(page);
  assert(norm(await page.locator('.ann-math').innerText()) === '$540 − $280 − $60 phone bill = $200' && await page.locator('.ann-math .em-positive').innerText() === '$200', 'Compare B: the calculation, with $200 in the positive colour');
  await page.screenshot({ path: path.join(OUT, '1440-compare-projected-B.png') });
  await page.keyboard.press('Escape');
  assert(await page.locator('dialog.workspace[open]').count() === 1, 'Escape inside Compare closes only the note');
  await term(page, 'Projected cash before payday', '[data-option="A"]').click();
  await opened(page);
  assert((await page.locator('.ann-math .em-caution').innerText()) === '−$5', 'Compare A: −$5 in the shortfall colour');
  await page.keyboard.press('Escape');
  await context.close();
}

// ---- Phone widths: the note stays inside the window, and flips above a term near the bottom
for (const width of [390, 360]) {
  const { context, page } = await open({ width, height: 780 });
  const minimum = term(page, 'Minimum payment');
  await minimum.scrollIntoViewIfNeeded();
  await minimum.click();
  await opened(page);
  await page.waitForTimeout(150);
  assert(await page.locator('.onboard-tip').count() === 0 && await note(page).count() === 1, `${width}: the first term click removes the welcome note above it without closing the definition (scroll anchoring isn’t a scroll away)`);
  const n = await note(page).boundingBox();
  assert(n.x >= 12 - 0.5 && n.x + n.width <= width - 12 + 0.5, `${width}: the note stays 12px inside the window (${Math.round(n.x)}–${Math.round(n.x + n.width)})`);
  await page.screenshot({ path: path.join(OUT, `${width}-overview-minimum.png`) });
  await page.keyboard.press('Escape');
  await minimum.evaluate(el => el.scrollIntoView({ block: 'end' }));
  await page.waitForTimeout(100);
  await minimum.click();
  await opened(page);
  const [t, below] = [await minimum.boundingBox(), await note(page).boundingBox()];
  assert(below.y + below.height <= t.y - 7, `${width}: near the bottom of the window the note opens above its term`);
  await page.keyboard.press('Escape');
  await context.close();
}

assert(errors.length === 0, `No console or page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);
await browser.close();
console.log(`\n${checks.length} checks passed · screenshots in ${path.relative(process.cwd(), OUT)}`);
