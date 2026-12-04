// The Overview tour (src/components/Tour.tsx, steps in Overview.tsx) at 1440 × 900 and 1280 × 800: it starts on the
// first visit (?tour=1, since automated browsers otherwise start without it), each step's highlight matches its
// section exactly once the page has stopped scrolling (and nothing is highlighted while it scrolls), the card stays in
// the window and never covers its section, keyboard use (focus, Tab + Enter, Escape), Back, skip and replay, the last
// step's Done and Review decision, the copy after a simulated payment, no separate welcome note, and connected
// accounts (with a bill, without one, and with investments) on the local mock.
//   npx vite preview --port 4184 --strictPort         (sample data)
//   PLAID_MOCK=1 npx vite --port 4173 --strictPort    (connected accounts)
//   PLAYWRIGHT_PATH=… node output/playwright/overview/tour.mjs [http://127.0.0.1:4184/] [http://127.0.0.1:4173/]
import fs from 'node:fs';
import path from 'node:path';

const { chromium } = await import(process.env.PLAYWRIGHT_PATH ?? 'playwright');
const BASE = process.argv[2] ?? 'http://127.0.0.1:4184/';
const MOCK = process.argv[3] ?? 'http://127.0.0.1:4173/';
const OUT = path.join(path.dirname(new URL(import.meta.url).pathname), 'tour');
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--disable-gpu', '--force-color-profile=srgb'] });
const checks = [];
const errors = [];
const assert = (ok, label) => { if (!ok) throw new Error(`FAILED: ${label}`); checks.push(label); console.log(`PASS  ${label}`); };
const TARGETS = ['attention', 'accounts', 'terms', 'upcoming', 'outlook', 'decide'];
const PAD = 10;

async function open(base, viewport, { motion = 'no-preference', session = null } = {}) {
  const context = await browser.newContext({ viewport, reducedMotion: motion });
  if (session) await context.addInitScript(s => sessionStorage.setItem('nudge-product-session-v1', JSON.stringify(s)), session);
  const page = await context.newPage();
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`${base}?tour=1`, { waitUntil: 'networkidle' });
  return { context, page };
}
const settled = page => page.waitForFunction(() => document.querySelector('[data-testid="tour"]')?.dataset.settled === 'true', null, { timeout: 5000 });
const title = page => page.locator('#tour-title').innerText();
// Where things are once a step has settled: the highlight against its section, and the card against both.
const geometry = (page, target) => page.evaluate(([target, PAD]) => {
  const r = el => { const b = el.getBoundingClientRect(); return { top: b.top, left: b.left, right: b.right, bottom: b.bottom }; };
  const section = r(document.querySelector(`[data-tour="${target}"]`));
  const spot = r(document.querySelector('.tour-spotlight'));
  const card = r(document.querySelector('.tour-card'));
  const exact = Math.abs(spot.top - (section.top - PAD)) <= 1 && Math.abs(spot.left - (section.left - PAD)) <= 1 && Math.abs(spot.bottom - (section.bottom + PAD)) <= 1 && Math.abs(spot.right - (section.right + PAD)) <= 1;
  const covers = !(card.bottom <= section.top || card.top >= section.bottom || card.right <= section.left || card.left >= section.right);
  const inside = card.top >= 0 && card.left >= 0 && card.bottom <= innerHeight && card.right <= innerWidth;
  return { exact, covers, inside, place: document.querySelector('.tour-card').className.match(/is-(below|above|inside)/)[1] };
}, [target, PAD]);

// Steps through every step, checking each; returns the titles.
async function walk(page, w, label, shots = false) {
  const titles = [];
  for (let i = 0; i < 6; i++) {
    await settled(page);
    titles.push(await title(page));
    const count = Number((await page.locator('.tour-count').innerText()).match(/of (\d+)/)[1]);
    const g = await geometry(page, TARGETS[i]);
    assert(g.exact && !g.covers && g.inside, `${w} ${label} step ${i + 1} (${titles[i]}): the highlight matches its section; the card is ${g.place} it, in the window, not covering it`);
    if (shots) await page.screenshot({ path: path.join(OUT, `${w}-${label}-${i + 1}.png`) });
    if (i === count - 1) break;
    await page.locator('.tour-card').getByRole('button', { name: /^Next/ }).click();
    // While the page scrolls to the next section, nothing is highlighted at an old position.
    const between = await page.evaluate(() => ({ settled: document.querySelector('[data-testid="tour"]').dataset.settled, spot: document.querySelectorAll('.tour-spotlight').length }));
    if (between.settled === 'false') assert(between.spot === 0, `${w} ${label}: moving to step ${i + 2}, the page is evenly dimmed (no highlight left behind)`);
  }
  return titles;
}

for (const [w, h] of [[1440, 900], [1280, 800]]) {
  // First visit with sample data: the tour starts by itself.
  const { context, page } = await open(BASE, { width: w, height: h });
  await page.getByRole('button', { name: 'Try sample data', exact: true }).first().click();
  await page.locator('[data-testid="tour"]').waitFor();
  await settled(page);
  assert(await page.locator('.onboard-tip').count() === 0 && (await page.locator('.tour-count').innerText()) === 'Tour · 1 of 6' && await page.evaluate(() => document.activeElement?.id) === 'tour-title', `${w}: the tour starts on the first visit, focus on its first step; no separate welcome note`);
  const style = await page.locator('.tour-card').evaluate(c => { const s = getComputedStyle(c); return `${s.borderRadius} ${s.borderTopWidth} ${s.backgroundColor}`; });
  const dim = await page.locator('.tour-spotlight').evaluate(s => getComputedStyle(s).boxShadow.match(/rgba\(12, 11, 45, ([\d.]+)\) 0px 0px 0px 9999px/)?.[1]);
  assert(style.startsWith('10px 1px') && Number(dim) <= 0.1, `${w}: the card is a small-radius, hairline panel (${style}); the page is dimmed lightly (${dim})`);
  const titles = await walk(page, w, 'sample', true);
  assert(titles.join(' | ') === 'Start here | Check the numbers | Click a dotted term | Confirm the predicted bill | Hover the timeline | Compare your payment', `${w}: six short, action-first steps in the same order`);
  // The last step: Back, then Review decision leads straight into the decision.
  await page.locator('.tour-card').getByRole('button', { name: /Back/ }).click();
  await settled(page);
  assert((await title(page)) === 'Hover the timeline', `${w}: Back returns to the previous step`);
  await page.locator('.tour-card').getByRole('button', { name: /^Next/ }).click();
  await settled(page);
  assert(await page.locator('.tour-card').getByRole('button', { name: 'Done', exact: true }).count() === 1 && await page.locator('.tour-actions').getByRole('button', { name: 'Skip tour', exact: true }).count() === 0, `${w}: the last step offers Done in place of Skip`);
  await page.locator('.tour-card').getByRole('button', { name: /Review decision/ }).click();
  await page.locator('.dash').waitFor();
  assert(await page.locator('[data-testid="tour"]').count() === 0 && await page.evaluate(() => localStorage.getItem('nudge_overview_tour_done')) === '1', `${w}: Review decision ends the tour and opens the Card decision`);
  // Back on the Overview: no tour by itself; Take the tour replays it; keyboard; Escape skips.
  await page.locator('.page-nav').getByRole('button', { name: 'Overview' }).click();
  await page.locator('#overview-title').waitFor();
  await page.waitForTimeout(300);
  assert(await page.locator('[data-testid="tour"]').count() === 0, `${w}: once seen, the tour doesn't start again by itself`);
  await page.getByRole('button', { name: 'Take the tour' }).click();
  await settled(page);
  assert((await page.locator('.tour-count').innerText()) === 'Tour · 1 of 6', `${w}: Take the tour replays it from the start`);
  for (let i = 0; i < 4 && !(await page.evaluate(() => document.activeElement?.textContent?.trim().startsWith('Next'))); i++) await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await settled(page);
  assert((await page.locator('.tour-count').innerText()) === 'Tour · 2 of 6' && await page.evaluate(() => document.activeElement?.id) === 'tour-title', `${w}: keyboard: Tab to Next, Enter, and focus moves to the new step`);
  await page.keyboard.press('Escape');
  assert(await page.locator('[data-testid="tour"]').count() === 0, `${w}: Escape skips the tour`);
  await page.getByRole('button', { name: 'Take the tour' }).click();
  for (let i = 0; i < 5; i++) { await settled(page); await page.locator('.tour-card').getByRole('button', { name: /^Next/ }).click(); }
  await settled(page);
  await page.locator('.tour-card').getByRole('button', { name: 'Done', exact: true }).click();
  assert(await page.locator('[data-testid="tour"]').count() === 0 && await page.locator('#overview-title').isVisible(), `${w}: Done finishes the tour and stays on the Overview`);
  await context.close();
}

// After a simulated payment: the steps speak about the result, and the last action is View demo result.
{
  const session = { stage: 'overview', month: 'oct', bill: 'predicted', goal: 200, goalSet: false, workspace: false, choice: 'B', customDraft: '280', paid: 280, recordId: null, reminder: false, revisit: { paidRest: null, feeling: null, bill: null, prediction: null }, plaid: null };
  const { context, page } = await open(BASE, { width: 1440, height: 900 }, { session });
  await page.locator('[data-testid="tour"]').waitFor();
  await settled(page);
  assert((await title(page)) === 'Your simulated payment', 'After a simulated payment: the first step names it');
  for (let i = 0; i < 5; i++) { await page.locator('.tour-card').getByRole('button', { name: /^Next/ }).click(); await settled(page); }
  assert((await title(page)) === 'See the result' && await page.locator('.tour-card').getByRole('button', { name: /View demo result/ }).count() === 1, 'After a simulated payment: the last step leads to View demo result');
  await context.close();
}

// Reduced motion: no smooth scroll, the steps settle at once.
{
  const { context, page } = await open(BASE, { width: 1280, height: 800 }, { motion: 'reduce' });
  await page.getByRole('button', { name: 'Try sample data', exact: true }).first().click();
  await page.locator('[data-testid="tour"]').waitFor();
  await walk(page, 1280, 'reduced');
  assert(true, '1280 reduced motion: every step settles in place');
  await context.close();
}

// Connected accounts (local mock): with a bill, without one before payday, and with investments (a taller Accounts).
for (const [card, bill] of [['Due before payday', true], ['Payday before due', false], ['With a brokerage and a 401(k)', true]]) {
  const { context, page } = await open(MOCK, { width: 1280, height: 800 });
  await page.evaluate(() => localStorage.setItem('nudge_overview_tour_done', '1'));
  await page.getByRole('button', { name: 'Try sample data', exact: true }).first().click();
  await page.locator('.accounts-source').getByRole('button', { name: 'Connect your accounts' }).click();
  await page.getByRole('button', { name: 'Continue to Plaid', exact: true }).click();
  await page.locator('.pm-card', { hasText: card }).click();
  await page.locator('.plaid-dialog h2', { hasText: 'Accounts connected' }).waitFor({ timeout: 10000 });
  if (!(await page.getByLabel('Card due date').inputValue())) { const d = new Date(); d.setDate(d.getDate() + 9); await page.getByLabel('Card due date').fill(d.toISOString().slice(0, 10)); }
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.locator('#overview-title').waitFor();
  await page.getByRole('button', { name: 'Take the tour' }).click();
  const titles = await walk(page, 1280, `connected-${bill ? 'bill' : 'nobill'}${card.includes('401') ? '-invest' : ''}`);
  assert(titles[3] === (bill ? 'Confirm the predicted bill' : 'What’s due before payday'), `Connected (${card}): the upcoming step ${bill ? 'asks to confirm the bill' : 'lists the dates, since there is no bill to confirm'}`);
  await context.close();
}

await browser.close();
assert(errors.length === 0, `No console or page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);
console.log(`\n${checks.length} checks passed · screenshots in ${path.relative(process.cwd(), OUT)}`);
