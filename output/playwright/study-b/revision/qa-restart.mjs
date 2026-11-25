// QA restart (QA1–QA4 only) on the production build: after stopping, after completing and during a session (with
// a confirmation); a new session ID with the code's same assignment; refresh recovery and &fresh=1 unchanged; no
// QA restart for pilot codes (main participants use the public link, see release.mjs); nothing else in localStorage touched. Desktop, then an iPhone-sized viewport.
//   npm run build && npx vite preview --port 4177 --strictPort
//   PLAYWRIGHT_PATH=… node output/playwright/study-b/revision/qa-restart.mjs [http://127.0.0.1:4177/] [screenshot dir]
const { chromium, devices } = await import(process.env.PLAYWRIGHT_PATH ?? 'playwright');
const base = process.argv[2] ?? 'http://127.0.0.1:4177/';
const shots = process.argv[3];
const browser = await chromium.launch({ channel: 'chrome' });
const checks = [];
const assert = (ok, label) => { if (!ok) throw new Error(`FAILED: ${label}`); checks.push(label); console.log(`PASS  ${label}`); };
const STORE = 'nudge-study-b-v1';
const expected = { QA1: ['A1', [['nudge', 'A'], ['chatgpt', 'B']]], QA2: ['A2', [['nudge', 'B'], ['chatgpt', 'A']]], QA3: ['B1', [['chatgpt', 'A'], ['nudge', 'B']]], QA4: ['B2', [['chatgpt', 'B'], ['nudge', 'A']]] };
const unrelated = { 'nudge-decisions-v1': '{"decisions":[{"id":"keep"}]}', 'nudge-linking-study-v1': '{"s1":{"session":{"sessionId":"s1"}}}', 'someone-else': 'untouched' };

async function setup(options) {
  const context = await browser.newContext(options);
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(base).origin });
  await context.route('**/api/study-b', route => route.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"collection not configured"}' }));
  await context.route('https://chatgpt.com/**', route => route.fulfill({ status: 200, contentType: 'text/html', body: '<title>ChatGPT (stub)</title>' }));
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  return { context, page, errors };
}
const stage = page => page.locator('[data-stage]').getAttribute('data-stage');
const store = page => page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? 'null'), STORE);
const current = async (page, code) => { const s = await store(page); return s.records[s.active[code]]; };
const open = async (page, code, extra = '') => { await page.goto(`${base}study-b?p=${code}${extra}`, { waitUntil: 'networkidle' }); };
const next = (page, prev) => page.waitForFunction(p => document.querySelector('[data-stage]')?.getAttribute('data-stage') !== p, prev);
const fits = page => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

// From the current stage up to (not including) `until`, the way a participant does it.
async function advance(page, code, until) {
  const tools = expected[code]?.[1];
  for (let s = await stage(page); s !== until; s = await stage(page)) {
    if (s === 'welcome') { await page.getByRole('checkbox').check(); await page.getByRole('button', { name: /Begin the study/ }).click(); }
    else if (/baseline|post/.test(s)) {
      for (let q = 0; q < 4; q++) { await page.locator('.sb-question input[value="B"]').check(); await page.getByRole('button', { name: q < 3 ? 'Next question' : 'Submit answers', exact: true }).click(); }
    } else if (s.endsWith('_intro')) await page.getByRole('button', { name: /^Start with/ }).click();
    else if (s === 'tool1' || s === 'tool2') {
      const tool = await page.locator('.sb-task').getAttribute('data-tool');
      if (tools) assert(tool === tools[s === 'tool1' ? 0 : 1][0] && await page.locator('.sb-task').getAttribute('data-topic') === tools[s === 'tool1' ? 0 : 1][1], `${code} ${s}: ${tool} on its assigned topic`);
      if (tool === 'chatgpt') {
        const [popup] = await Promise.all([page.waitForEvent('popup'), page.getByRole('link', { name: /Open ChatGPT/ }).click()]);
        await popup.close(); await page.bringToFront();
        await page.locator('.sb-choice').nth(1).click();
      } else await page.locator('.option').nth(0).locator('.option-pay').click();
      await page.getByRole('button', { name: /Finish topic/ }).first().click();
      await page.locator('.sb-confirm').getByRole('button', { name: 'Finish topic' }).click();
    } else if (s === 'preference') { await page.locator('.sb-preference .sb-choice').first().click(); await page.getByRole('button', { name: 'Submit', exact: true }).click(); }
    else throw new Error(`unexpected stage ${s}`);
    await next(page, s);
  }
}
async function stop(page) {
  await page.getByRole('button', { name: 'Stop study', exact: true }).click();
  await page.locator('.sb-confirm').getByRole('button', { name: 'Stop the study' }).click();
  await page.locator('[data-stage="stopped"]').waitFor();
}
const restartedWell = async (page, code, before, label) => {
  const after = await current(page, code);
  const s = await store(page);
  assert(await stage(page) === 'welcome' && after.session_id !== before.session_id && after.stage === 'welcome' && !after.replaced
    && ['sequence', 'baseline_topic_order', 'preference_display_order', 'run_type'].every(k => after[k] === before[k]) && after.sequence === expected[code][0]
    && after.a_pre_answers.every(a => a === null) && Object.keys(after.durations).length === 0,
  `${label}: back at the welcome page with a new session ID and the same assignment (${after.sequence}, ${after.baseline_topic_order}, ${after.preference_display_order})`);
  const old = s.records[before.session_id];
  assert(old && old.replaced && old.stage === before.stage && old.stopped === before.stopped && old.completed === before.completed,
    `${label}: the previous session is kept, marked replaced, otherwise unchanged`);
  assert(after.attempt === before.attempt + 1 && after.restart_reason === 'qa' && after.prior_baseline_seen === (before.stage !== 'welcome' || before.prior_baseline_seen),
    `${label}: recorded as attempt ${after.attempt} (QA restart${after.prior_exposure.length ? `, earlier exposure ${after.prior_exposure.join(', ')}` : ''})`);
  assert(await page.evaluate(() => document.activeElement?.tagName === 'H1' && scrollY === 0), `${label}: the welcome heading has focus, at the top`);
};

// ── Desktop ─────────────────────────────────────────────────────────────────────────────────────────────────────
{
  const { context, page, errors } = await setup({ viewport: { width: 1280, height: 800 } });
  await open(page, 'P03');
  await page.evaluate(keys => { for (const [k, v] of Object.entries(keys)) localStorage.setItem(k, v); }, unrelated);
  await advance(page, 'P03', 'baseline_2');
  const m01 = await current(page, 'P03');

  // Participants (main, pilot): no restart anywhere.
  assert(await page.getByRole('button', { name: 'Stop study' }).isVisible() && await page.getByRole('button', { name: /Restart/ }).count() === 0, 'P03 (pilot) during the study: no QA restart');
  await page.reload({ waitUntil: 'networkidle' });
  assert(await stage(page) === 'baseline_2' && (await current(page, 'P03')).session_id === m01.session_id, 'P03: a refresh resumes the same session at the same step');
  await open(page, 'P01'); await advance(page, 'P01', 'baseline_2'); await stop(page);
  assert(await page.getByRole('button', { name: /Restart/ }).count() === 0 && await page.getByText('QA session').count() === 0, 'P01 (pilot) stopped page: no restart');
  await open(page, 'P02'); await advance(page, 'P02', 'done');
  await page.locator('.sb-handoff').waitFor();
  assert(await page.getByRole('button', { name: /Restart/ }).count() === 0 && await page.getByText('QA session').count() === 0, 'P02 (pilot) completed page: no restart');

  // 1. Restart after stopping (QA2).
  await open(page, 'QA2'); await advance(page, 'QA2', 'baseline_2'); await stop(page);
  let before = await current(page, 'QA2');
  assert(await page.getByRole('heading', { name: 'QA session' }).isVisible() && await page.getByRole('button', { name: 'Restart study' }).isVisible(), 'QA2 stopped page: a labeled QA restart');
  if (shots) await page.screenshot({ path: `${shots}/desktop-stopped-qa.png`, fullPage: true });
  await page.getByRole('button', { name: 'Restart study' }).click();
  await restartedWell(page, 'QA2', before, 'QA2 restart after stopping');
  await advance(page, 'QA2', 'tool2');

  // 2. Restart after completing (QA3), then the new session runs the same sequence.
  await open(page, 'QA3'); await advance(page, 'QA3', 'done');
  await page.locator('.sb-handoff').waitFor();
  before = await current(page, 'QA3');
  assert(before.completed && await page.getByRole('button', { name: 'Restart study' }).isVisible(), 'QA3 completed page: a labeled QA restart');
  if (shots) await page.screenshot({ path: `${shots}/desktop-done-qa.png`, fullPage: true });
  await page.getByRole('button', { name: 'Restart study' }).click();
  await restartedWell(page, 'QA3', before, 'QA3 restart after completing');
  await advance(page, 'QA3', 'post2');

  // 3. Restart during a session (QA1): discreet, and it asks first.
  await open(page, 'QA1'); await advance(page, 'QA1', 'tool1');
  await advance(page, 'QA1', 'post1'); await advance(page, 'QA1', 'tool2_intro');
  await page.getByRole('button', { name: /^Start with/ }).click(); await next(page, 'tool2_intro');
  before = await current(page, 'QA1');
  const restartButton = page.getByRole('button', { name: 'Restart (QA)', exact: true });
  assert(await restartButton.isVisible() && await page.getByRole('button', { name: 'Stop study' }).isVisible(), 'QA1 during the study: a discreet “Restart (QA)” beside Stop study');
  await restartButton.click();
  assert(await page.getByRole('dialog').getByRole('heading', { name: 'Restart this QA session?' }).isVisible(), 'QA1: restarting during a session asks first');
  if (shots) await page.screenshot({ path: `${shots}/desktop-active-confirm.png` });
  await page.getByRole('dialog').getByRole('button', { name: 'Keep going' }).click();
  assert(await stage(page) === 'tool2' && (await current(page, 'QA1')).session_id === before.session_id && await page.getByRole('dialog').count() === 0, 'QA1: Keep going changes nothing');
  await restartButton.click();
  await page.getByRole('dialog').getByRole('button', { name: 'Restart study' }).click();
  await restartedWell(page, 'QA1', before, 'QA1 restart during the study');
  await advance(page, 'QA1', 'tool1');
  assert(/^(4:00|3:5\d) left$/.test(await page.locator('.sb-timer').innerText()), 'QA1: the new session’s tool timer starts from four minutes');
  await advance(page, 'QA1', 'done');

  // 4. Refresh recovery for a QA code without &fresh=1 (QA4).
  await open(page, 'QA4'); await advance(page, 'QA4', 'baseline_2');
  await page.locator('.sb-question input[value="C"]').check();
  before = await current(page, 'QA4');
  await page.reload({ waitUntil: 'networkidle' });
  const resumed = await current(page, 'QA4');
  assert(await stage(page) === 'baseline_2' && resumed.session_id === before.session_id && !resumed.replaced && [...resumed.a_pre_answers, ...resumed.b_pre_answers].includes('C'), 'QA4: a refresh resumes the same session, step and answers');

  // 5. &fresh=1 still starts clean.
  await open(page, 'QA4', '&fresh=1');
  const fresh = await current(page, 'QA4');
  assert(await stage(page) === 'welcome' && fresh.session_id !== before.session_id && fresh.sequence === 'B2', 'QA4 &fresh=1: starts clean with a new session, same sequence');

  // Nothing else was touched.
  const left = await page.evaluate(keys => Object.fromEntries(Object.keys(keys).map(k => [k, localStorage.getItem(k)])), unrelated);
  const m01After = (await store(page)).records[m01.session_id];
  assert(JSON.stringify(left) === JSON.stringify(unrelated) && JSON.stringify(m01After) === JSON.stringify(m01) && (await store(page)).active.P03 === m01.session_id,
    'Other localStorage keys (product decisions, Study A) and the P03 participant record are unchanged');
  assert(errors.length === 0, `Desktop: no page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  await context.close();
}

// ── iPhone-sized viewport (Chrome with iPhone 13 emulation: 390 × 844, touch, mobile Safari user agent) ──────────
{
  const { context, page, errors } = await setup({ ...devices['iPhone 13'] });
  await open(page, 'QA1');
  const overflow = [];
  const header = async () => page.evaluate(() => {
    const box = el => el?.getBoundingClientRect();
    const [r, s] = [...document.querySelectorAll('.sb-header-actions button')].map(box);
    return { both: Boolean(r && s), apart: r && s ? r.right <= s.left + 1 : false, inside: r && s ? r.left >= 0 && s.right <= innerWidth : false, tall: r && s ? Math.min(r.height, s.height) : 0 };
  });
  let headerOk = null;
  for (let s = await stage(page); s !== 'done'; s = await stage(page)) {
    if (!(await fits(page))) overflow.push(s);
    if (s === 'tool1' && headerOk === null) {
      headerOk = await header();
      if (shots) await page.screenshot({ path: `${shots}/mobile-tool-header.png` });
    }
    await advance(page, 'QA1', s === 'welcome' ? 'baseline_1' : await (async () => { const order = ['baseline_1', 'baseline_2', 'tool1_intro', 'tool1', 'post1', 'tool2_intro', 'tool2', 'post2', 'preference', 'done']; return order[order.indexOf(s) + 1]; })());
  }
  assert(overflow.length === 0, `iPhone viewport: no horizontal scrolling on any step${overflow.length ? `: ${overflow.join(', ')}` : ''}`);
  assert(headerOk?.both && headerOk.apart && headerOk.inside && headerOk.tall >= 44, `iPhone viewport: “Restart (QA)” and “Stop study” fit side by side in the header, each at least 44 px tall (${JSON.stringify(headerOk)})`);
  await page.locator('.sb-handoff').waitFor();
  const done = page.getByRole('button', { name: 'Restart study' });
  await done.scrollIntoViewIfNeeded();
  assert(await done.isVisible() && await fits(page), 'iPhone viewport: the completed page shows the QA restart without horizontal scrolling');
  if (shots) await page.screenshot({ path: `${shots}/mobile-done-qa.png`, fullPage: true });
  let before = await current(page, 'QA1');
  await done.tap();
  await restartedWell(page, 'QA1', before, 'iPhone viewport: QA1 restart after completing');
  await advance(page, 'QA1', 'baseline_2');
  await page.getByRole('button', { name: 'Restart (QA)' }).tap();
  const dialog = await page.getByRole('dialog').boundingBox();
  assert(dialog && dialog.x >= 0 && dialog.x + dialog.width <= 390 && dialog.y >= 0 && dialog.y + dialog.height <= 844, 'iPhone viewport: the restart confirmation fits on screen');
  if (shots) await page.screenshot({ path: `${shots}/mobile-active-confirm.png` });
  before = await current(page, 'QA1');
  await page.getByRole('dialog').getByRole('button', { name: 'Restart study' }).tap();
  await restartedWell(page, 'QA1', before, 'iPhone viewport: QA1 restart during the study');
  await advance(page, 'QA1', 'baseline_2'); await stop(page);
  assert(await page.getByRole('button', { name: 'Restart study' }).isVisible() && await fits(page), 'iPhone viewport: the stopped page shows the QA restart');
  if (shots) await page.screenshot({ path: `${shots}/mobile-stopped-qa.png`, fullPage: true });
  await open(page, 'P04'); await advance(page, 'P04', 'baseline_1');
  assert(await page.getByRole('button', { name: /Restart/ }).count() === 0, 'iPhone viewport: P04 (pilot) has no QA restart');
  assert(errors.length === 0, `iPhone viewport: no page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  await context.close();
}
await browser.close();
console.log(`\nPASSED ${checks.length} QA restart checks`);
