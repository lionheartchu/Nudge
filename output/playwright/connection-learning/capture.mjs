// node cl-capture.mjs <base> <outDir> <before|after>
import fs from 'node:fs';
const { chromium } = await import(process.env.PLAYWRIGHT_PATH);
const [BASE, OUT, which] = process.argv.slice(2);
fs.mkdirSync(OUT, { recursive: true });
const after = which === 'after';
const b = await chromium.launch({ channel: 'chrome', args: ['--disable-gpu', '--force-color-profile=srgb'] });
const sizes = [[1440, 900], [390, 844], [360, 780]];
for (const [w, h] of sizes) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce' });
  // Same accounts on both sides: Alex's month, one date to add.
  if (after) await ctx.route('**/api/plaid/exchange', r => /dueFirst/.test(r.request().postData() ?? '') ? r.continue({ postData: JSON.stringify({ publicToken: 'public-mock-alex' }) }) : r.continue());
  const p = await ctx.newPage();
  const shot = n => p.screenshot({ path: `${OUT}/${w}-${n}.png` });
  const btn = n => p.getByRole('button', { name: n, exact: true });
  await p.goto(BASE, { waitUntil: 'networkidle' });
  await p.getByRole('button', { name: /^(Explore with sample data|Try sample data)$/ }).first().click();
  await p.locator('.overview').waitFor(); await p.mouse.move(1, 1); await p.waitForTimeout(250);
  await shot('01-overview-top');
  const st = p.locator('main .tm', { hasText: 'Statement amount due' }).first();
  await st.scrollIntoViewIfNeeded(); await st.click(); await p.waitForTimeout(250); await shot('02-overview-term');
  await p.keyboard.press('Escape'); await p.evaluate(() => scrollTo(0, 0));
  // Connection sheet
  const connect = () => p.locator('.accounts-source').getByRole('button', { name: /Connect (your|other) accounts/ }).click();
  await connect(); await p.locator('.plaid-dialog').waitFor(); await p.waitForTimeout(200); await shot('03-connect-intro');
  await btn('Continue to Plaid').click(); await p.locator('#plaid-mock-title').waitFor(); await p.waitForTimeout(150); await shot('04-plaid-link-stand-in');
  await (after ? p.locator('.pm-card', { hasText: 'Due before payday' }) : btn('Like the sample demo')).click();
  await p.locator('.plaid-dialog h2', { hasText: 'Accounts connected' }).waitFor({ timeout: 10000 }); await p.waitForTimeout(200); await shot('05-connect-accounts');
  await p.getByLabel('Card due date').fill((() => { const d = new Date(); d.setDate(d.getDate() + 9); return d.toISOString().slice(0, 10); })());
  await btn('Continue').click(); await p.locator('.overview').waitFor(); await p.mouse.move(1, 1); await p.waitForTimeout(250); await shot('06-overview-connected');
  await connect(); await btn('Continue to Plaid').click(); await p.locator('#plaid-mock-title').waitFor();
  await (after ? p.locator('.pm-card', { hasText: 'Old statement' }) : btn('Can’t be compared (old statement)')).click();
  await p.locator('.plaid-dialog h2', { hasText: 'can’t be compared' }).waitFor({ timeout: 10000 }); await p.waitForTimeout(200); await shot('07-connect-cannot-compare');
  await btn('Try other accounts').click(); await p.locator('#plaid-mock-title').waitFor();
  await (after ? p.locator('.pm-card', { hasText: 'Connection error' }) : btn('Simulate a Plaid error')).click();
  await p.locator('.plaid-dialog h2', { hasText: 'Couldn’t connect' }).waitFor(); await p.waitForTimeout(200); await shot('08-connect-error');
  await btn('Close').click();
  await p.locator('.accounts-source').getByRole('button', { name: 'Use sample data' }).click().catch(() => {});
  await p.waitForTimeout(200);
  // Card decision, Compare definition, Review
  await btn('Review decision').click(); await p.locator('.dash').waitFor(); await p.mouse.move(1, 1); await p.waitForTimeout(250); await shot('09-card-decision');
  await btn('Explore my options').click(); await p.locator('.workspace').waitFor();
  const proj = p.locator('.option[data-option="B"] .tm', { hasText: 'Projected cash before payday' });
  await proj.scrollIntoViewIfNeeded(); await proj.click(); await p.waitForTimeout(250); await shot('10-compare-term');
  await p.keyboard.press('Escape');
  await p.getByRole('radio', { name: /Option B/ }).check(); await p.getByRole('button', { name: /^Review \$/ }).click();
  await p.locator('.review-dialog').waitFor(); await p.waitForTimeout(250); await shot('11-review');
  await ctx.close();
}
await b.close();
console.log(which, fs.readdirSync(OUT).length, 'shots');
