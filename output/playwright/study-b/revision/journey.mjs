// All four assignment sequences end to end on the production build, the way a participant runs them:
// quiz transitions, heading focus at every stage, opening ChatGPT in a new tab and coming back, choosing an option,
// finishing, the preference and the submitted record. The collector and chatgpt.com are stubbed; nothing leaves
// the machine.
//   npm run build && npx vite preview --port 4177 --strictPort
//   PLAYWRIGHT_PATH=… node output/playwright/study-b/revision/journey.mjs [http://127.0.0.1:4177/]
const { chromium } = await import(process.env.PLAYWRIGHT_PATH ?? 'playwright');
const base = process.argv[2] ?? 'http://127.0.0.1:4177/';
const browser = await chromium.launch({ channel: 'chrome' });
const checks = [];
const assert = (ok, label) => { if (!ok) throw new Error(`FAILED: ${label}`); checks.push(label); console.log(`PASS  ${label}`); };
const expected = { QA1: ['A1', [['nudge', 'A'], ['chatgpt', 'B']]], QA2: ['A2', [['nudge', 'B'], ['chatgpt', 'A']]], QA3: ['B1', [['chatgpt', 'A'], ['nudge', 'B']]], QA4: ['B2', [['chatgpt', 'B'], ['nudge', 'A']]] };

for (const [code, [sequence, tools]] of Object.entries(expected)) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(base).origin });
  const stored = new Map();
  await context.route('**/api/study-b', async route => { const { record } = route.request().postDataJSON(); stored.set(record.session_id, record); await route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }); });
  await context.route('https://chatgpt.com/**', route => route.fulfill({ status: 200, contentType: 'text/html', body: '<title>ChatGPT (stub)</title><p>stub</p>' }));
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const stage = () => page.locator('[data-stage]').getAttribute('data-stage');
  const headingFocused = () => page.evaluate(() => document.activeElement?.tagName === 'H1' || document.activeElement?.classList.contains('sb-stem'));
  const next = async prev => { await page.waitForFunction(p => document.querySelector('[data-stage]')?.getAttribute('data-stage') !== p, prev); };
  const button = name => page.getByRole('button', { name, exact: true });

  await page.goto(`${base}study-b?p=${code}&fresh=1`, { waitUntil: 'networkidle' });
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: /Begin the study/ }).click(); await next('welcome');
  const visited = [];
  for (let s = await stage(); s !== 'done'; s = await stage()) {
    visited.push(s);
    if (s !== 'welcome') assert(await headingFocused() && await page.evaluate(() => scrollY) === 0, `${code} ${s}: starts at the top with its heading focused`);
    if (/baseline|post/.test(s)) {
      for (let q = 0; q < 4; q++) {
        assert(Number(await page.locator('form[data-form]').getAttribute('data-index')) === q, `${code} ${s}: question ${q + 1} of 4`);
        await page.locator('.sb-question input[value="B"]').check();
        await (q < 3 ? button('Next question') : button('Submit answers')).click();
      }
    } else if (s.endsWith('_intro')) {
      await page.getByRole('button', { name: /^Start with/ }).click();
    } else if (s === 'tool1' || s === 'tool2') {
      const [tool, topic] = tools[s === 'tool1' ? 0 : 1];
      assert(await page.locator('.sb-task').getAttribute('data-tool') === tool && await page.locator('.sb-task').getAttribute('data-topic') === topic, `${code} ${s}: ${tool} on topic ${topic}, as ${sequence} assigns`);
      if (tool === 'chatgpt') {
        const [popup] = await Promise.all([page.waitForEvent('popup'), page.getByRole('link', { name: /Open ChatGPT/ }).click()]);
        await popup.waitForLoadState();
        const prompt = await page.evaluate(() => navigator.clipboard.readText());
        await popup.close(); // the participant comes back to the study tab
        await page.bringToFront();
        assert(await stage() === s && prompt.startsWith('I’m helping') && await page.locator('.sb-steps > li').nth(1).evaluate(li => li.classList.contains('is-done')) && /left$|Time’s up/.test(await page.locator('.sb-timer').innerText()),
          `${code} ${s}: Open ChatGPT opens a new tab with the prompt copied; back in the study tab the task, its steps and the timer are as left`);
        await page.locator('.sb-choice').nth(1).click();
      } else {
        await page.locator('.option').nth(0).locator('.option-pay').click();
      }
      assert(/^Your choice: Option \d · /.test(await page.locator('.sb-actionbar p').innerText()) && await button('Finish topic').isEnabled(), `${code} ${s}: choosing an option names it and enables Finish`);
      await page.getByRole('button', { name: /Finish topic/ }).first().click();
      await page.locator('.sb-confirm').getByRole('button', { name: 'Finish topic' }).click();
    } else if (s === 'preference') {
      await page.locator('.sb-preference .sb-choice').first().click();
      await button('Submit').click();
    }
    await next(s);
  }
  assert(visited.join() === 'baseline_1,baseline_2,tool1_intro,tool1,post1,tool2_intro,tool2,post2,preference', `${code}: every stage in order`);
  await page.waitForFunction(() => document.querySelector('.sb-handoff')?.getAttribute('data-upload') === 'sent', null, { timeout: 15000 });
  const records = [...stored.values()];
  const r = records.find(x => x.participant_id === code);
  assert(r && r.completed && r.stage === 'done' && r.sequence === sequence && r.tool1_completed && r.tool2_completed && r.final_choice
    && ['a_pre', 'b_pre', 'a_post', 'b_post'].every(f => r[`${f}_answers`].join() === 'B,B,B,B') && Object.keys(r.durations ?? {}).length === 10,
    `${code}: the submitted record is complete (sequence ${sequence}, 16 answers, both tools, preference, 10 stage durations)`);
  assert(errors.length === 0, `${code}: no page errors`);
  await context.close();
}
await browser.close();
console.log(`\nPASSED ${checks.length} journey checks across the four sequences`);
