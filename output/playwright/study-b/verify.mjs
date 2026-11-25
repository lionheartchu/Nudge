// Study B (/study-b): Experiments 2 and 3 in one participant session (protocol v2.1).
// Usage (dev server on 127.0.0.1:4173, e.g. `npx vite --port 4173`; the private answer key must exist, see
// scripts/study-b-score.mjs --init-key):
//   PLAYWRIGHT_PATH=/path/to/playwright/index.mjs node output/playwright/study-b/verify.mjs [baseURL]
// Checks: protocol copy and math (recalculated independently), no answer key in the production bundle or on the
// network, all four sequences end to end with refresh persistence and exports scored by the offline scorer,
// stop / ineligible / bad links, the researcher view, accessibility basics, and screenshots for review.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const { chromium } = await import(process.env.PLAYWRIGHT_PATH ?? 'playwright');
const BASE = process.argv[2] ?? 'http://127.0.0.1:4173/';
const HERE = path.dirname(new URL(import.meta.url).pathname);
const ROOT = path.resolve(HERE, '../../..');
const SHOTS = path.join(HERE, 'screens');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'nudge-study-b-'));
const KEY_PATH = path.join(os.homedir(), '.config', 'nudge-study', 'study-b-answer-key.json');
const STORE = 'nudge-study-b-v1';
fs.mkdirSync(SHOTS, { recursive: true });

const checks = [];
const errors = [];
const offsite = [];
const assert = (ok, label) => { if (!ok) throw new Error(`FAILED: ${label}`); checks.push(label); console.log(`PASS  ${label}`); };
const norm = text => (text ?? '').replace(/\s+/g, ' ').trim();
const plain = text => norm(text.replace(/\\\$/g, '$').replace(/\*\*/g, ''));
const browser = await chromium.launch({ channel: 'chrome' });

// ── 1. The protocol is the source: copy, questions, prompts and keys ──
// The protocol is private (it holds the answer key) and never committed: docs/ locally, or STUDY_B_PROTOCOL=<path>.
const protocol = fs.readFileSync(process.env.STUDY_B_PROTOCOL ?? path.join(ROOT, 'docs/Nudge_Experiments_2_3_Protocol_for_Claude.md'), 'utf8');
const quoted = label => { const m = protocol.match(new RegExp(`\\*\\*${label}\\*\\* “([^”]+)”`)); if (!m) throw new Error(`protocol: no ${label}`); return plain(m[1]); };
const protocolForms = {};
for (const [id, label] of [['a_pre', 'A-PRE'], ['a_post', 'A-POST'], ['b_pre', 'B-PRE'], ['b_post', 'B-POST']]) {
  const start = protocol.indexOf(`## Form ${label} —`);
  const block = protocol.slice(start, protocol.indexOf('\n#', start + 10));
  const scenario = block.match(/\*\*Scenario displayed above all four questions:\*\* “([^”]+)”/)[1];
  const questions = [1, 2, 3, 4].map(q => {
    const m = block.match(new RegExp(`\\*\\*${label}-Q${q}\\.\\*\\* (.+)\\n\\n([\\s\\S]+?)(?=\\n\\n|$)`));
    const options = Object.fromEntries(m[2].split('\n').map(line => line.trim()).filter(Boolean).map(line => [line[0], plain(line.slice(3))]));
    return { stem: plain(m[1]), options };
  });
  protocolForms[id] = { scenario: plain(scenario), questions };
}
const protocolKey = {};
for (const m of protocol.matchAll(/^\|\s*\*\*(A-PRE|A-POST|B-PRE|B-POST)\*\*\s*\|\s*\*\*([A-D])\*\*\s*\|\s*\*\*([A-D])\*\*\s*\|\s*\*\*([A-D])\*\*\s*\|\s*\*\*([A-D])\*\*/gm)) protocolKey[m[1].toLowerCase().replace('-', '_')] = m.slice(2, 6);
const key = JSON.parse(fs.readFileSync(KEY_PATH, 'utf8')).keys;

const probe = await browser.newPage();
await probe.goto(BASE + 'study-b?p=QA1');
const app = await probe.evaluate(async () => {
  const [{ forms }, s, a] = await Promise.all([import('/src/study-b/questions.ts'), import('/src/study-b/scenarios.ts'), import('/src/study-b/allocation.ts')]);
  return { forms, topicA: s.topicA, topicB: s.topicB, contributions: [0, 120].map(s.contribution), card: [485, 280].map(s.cardOutcome), assignments: a.assignments };
});
await probe.close();
for (const id of Object.keys(protocolForms)) {
  const mine = app.forms[id], theirs = protocolForms[id];
  assert(plain(mine.scenario) === theirs.scenario && mine.questions.every((q, i) => plain(q.stem) === theirs.questions[i].stem
    && ['A', 'B', 'C', 'D'].every(l => plain(q.options[l]) === theirs.questions[i].options[l])), `${mine.label}: scenario, 4 stems and 16 options match protocol §5 word for word`);
}
assert(JSON.stringify(key) === JSON.stringify(protocolKey), 'The private key file matches the protocol §6 table (16 answers)');
// Independent recalculation of every numeric item, from the scenario numbers rather than the key.
const numeric = { a_pre: [700 - 400 - 100, 400 - 250], a_post: [850 - 500 - 200, 500 - 300], b_pre: [Math.round(3000 * 0.04), Math.round(3000 * 0.04) * 2], b_post: [Math.round(5000 * 0.02), Math.round(5000 * 0.02) * 2] };
for (const [id, [q1, q2]] of Object.entries(numeric)) {
  const letterFor = (q, value) => Object.entries(app.forms[id].questions[q].options).find(([, text]) => text === `$${value.toLocaleString('en-US')}`)?.[0];
  assert(letterFor(0, q1) === key[id][0] && letterFor(1, q2) === key[id][1], `${app.forms[id].label} Q1/Q2 recalculated ($${q1}, $${q2}) agree with the key`);
}
const instructions = [...protocol.matchAll(/\*\*Exact task instruction:\*\* “([^”]+)”/g)].map(m => plain(m[1]));
assert(instructions.length === 2 && !('instruction' in app.topicA) && !('assumptions' in app.topicA) && !('assumptions' in app.topicB), 'The protocol’s task instructions and assumptions are research specification, written into one situation rather than shown as separate blocks');
const prompts = [...protocol.matchAll(/^> (I’m helping .+)$/gm)].map(m => plain(m[1]));
assert(app.topicA.prompt === prompts[0] && app.topicB.prompt === prompts[1], 'Both ChatGPT starter prompts match protocol §3 exactly');
assert(app.card[0].afterPayment === 55 && app.card[0].projected === -5 && app.card[0].remaining === 0 && app.card[1].afterPayment === 260 && app.card[1].projected === 200 && app.card[1].remaining === 205, 'Topic A math: $485 → $55, then −$5, $0 unpaid; $280 → $260, then $200, $205 unpaid');
assert(JSON.stringify(app.contributions) === JSON.stringify([{ amount: 0, match: 0, retirement: 0, payAvailable: 4000 }, { amount: 120, match: 120, retirement: 240, payAvailable: 3880 }]), 'Topic B math: $0 → $0 match, $0 saved; $120 → $120 match, $240 saved, $120 less gross pay');
const main = app.assignments.filter(a => a.runType === 'main');
const count = (list, f) => list.reduce((acc, a) => ({ ...acc, [f(a)]: (acc[f(a)] ?? 0) + 1 }), {});
const bySeq = count(main, a => a.sequence);
assert(main.length === 20 && ['A1', 'A2', 'B1', 'B2'].every(s => bySeq[s] === 5) && count(main, a => a.baselineOrder).AB === 10 && count(main, a => a.preferenceOrder).nudge_first === 10, 'Main allocation: 20 codes, 5 per sequence, baseline order 10/10, preference order 10/10');
assert([0, 4, 8, 12, 16].every(i => new Set(main.slice(i, i + 4).map(a => a.sequence)).size === 4), 'Every block of four main codes holds all four sequences');
assert(app.assignments.filter(a => a.runType === 'pilot').length === 5 && app.assignments.filter(a => a.runType === 'qa').map(a => a.sequence).join() === 'A1,A2,B1,B2', '5 separate pilot codes; QA1–QA4 cover A1, A2, B1, B2');

// ── 2. No answer key in the production bundle ──
execFileSync('npm', ['run', 'build'], { cwd: ROOT, stdio: 'ignore' });
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const distFiles = walk(path.join(ROOT, 'dist'));
const bundle = distFiles.filter(f => /\.(js|css|html|json)$/.test(f)).map(f => fs.readFileSync(f, 'utf8')).join('\n');
const keyPatterns = Object.values(key).flatMap(k => [new RegExp(k.map(l => `["'\`]${l}["'\`]`).join('\\s*,\\s*')), new RegExp(`["'\`]${k.join('')}["'\`]`)]);
assert(!keyPatterns.some(p => p.test(bundle)) && !/answer[_-]?key|isCorrect|correctAnswer|"correct"\s*:/i.test(bundle) && !distFiles.some(f => /key|\.json$/i.test(path.basename(f))), 'The production bundle holds no answer key, key-like sequence or answer-key file');
assert(!walk(path.join(ROOT, 'public')).some(f => /key/i.test(path.basename(f))), 'No key file under public/');
assert(!fs.readdirSync(path.join(ROOT, 'src/study-b')).some(f => /key/i.test(f)) && !walk(path.join(ROOT, 'src/study-b')).some(f => keyPatterns.some(p => p.test(fs.readFileSync(f, 'utf8')))), 'The study source holds no answer key');

// ── 3. Flows ──
const button = (page, name) => page.getByRole('button', { name, exact: true });
const stored = page => page.evaluate(k => JSON.parse(localStorage.getItem(k) ?? 'null'), STORE);
const current = async (page, code) => { const s = await stored(page); return s.records[s.active[code]]; };
const stage = page => page.locator('[data-stage]').getAttribute('data-stage');
const h1 = async page => norm(await page.locator('h1').first().innerText());
async function newPage(viewport = { width: 1440, height: 900 }) {
  const context = await browser.newContext({ viewport, acceptDownloads: true, reducedMotion: 'reduce' });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(BASE).origin });
  const page = await context.newPage();
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('request', r => { const u = r.url(); if (!u.startsWith(new URL(BASE).origin) || r.method() !== 'GET' || /\.json(\?|$)/.test(u)) offsite.push(`${r.method()} ${u}`); });
  return { context, page };
}
async function go(page, query) { await page.goto(`${BASE}study-b${query}`, { waitUntil: 'networkidle' }); await page.locator('h1').first().waitFor(); await page.evaluate(() => document.fonts.ready); }
const shot = async (page, name, w) => { await page.mouse.move(1, 1); await page.waitForTimeout(150); await page.screenshot({ path: path.join(SHOTS, `${w}-${name}.png`) }); };
async function noOverflow(page, label) { assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${label}: no horizontal overflow`); }
async function targets(page, label) {
  const small = await page.evaluate(() => [...document.querySelectorAll('.study-b button, .study-b a.btn, .sb-answer, .sb-check, .sb-choice, .option-choice')]
    .filter(el => el.getClientRects().length && !el.closest('dialog:not([open])')).map(el => [el.textContent.trim().slice(0, 30), el.getBoundingClientRect().height]).filter(([, h]) => h < 43.5));
  assert(!small.length, `${label}: every control is at least 44px tall${small.length ? ` (${JSON.stringify(small)})` : ''}`);
}
const copy = {
  pre: quoted('Pre-test:'), before: quoted('Before a tool:'), after: quoted('After a tool:'), between: quoted('Between tools:'),
  thanks: quoted('Thank-you:'), preference: quoted('Preference question \\(exact\\):'), welcome: quoted('Welcome:'),
};

// The app's own participant copy (the protocol specifies the research, not the wording).
const shown = {
  pre: 'Answer on your own, using only the information shown: no AI, search or notes.',
  post: 'Answer on your own, without the tool or other help.',
  intro: topic => `Compare ${topic === 'A' ? 'Alex’s two payment' : 'Sam’s two contribution'} options and choose the one you’d recommend.`,
};
// Said once, at the start: no repeated grading, score or fictional-data statements elsewhere.
const noDisclaimers = async (page, label) => assert(!/graded|scores|fictional|not you/i.test(norm(await page.locator('main').innerText()).replace(/in this fictional example/g, '')), `${label}: no repeated grading, score or fictional-data statements`);

// Answer patterns per form (deterministic), so the scorer can be checked against expected scores.
const patterns = { a_pre: ['B', 'A', 'D', 'C'], b_pre: ['C', 'C', 'B', 'A'], a_post: ['C', 'D', 'C', 'A'], b_post: ['A', 'C', 'C', 'B'] };
const expectedScore = form => patterns[form].filter((l, i) => l === key[form][i]).length;
const sequences = { QA1: ['A1', 'AB', 'nudge_first', [['nudge', 'A'], ['chatgpt', 'B']]], QA2: ['A2', 'BA', 'chatgpt_first', [['nudge', 'B'], ['chatgpt', 'A']]],
  QA3: ['B1', 'AB', 'chatgpt_first', [['chatgpt', 'A'], ['nudge', 'B']]], QA4: ['B2', 'BA', 'nudge_first', [['chatgpt', 'B'], ['nudge', 'A']]] };
const exports = [];
const factSheets = {};

async function answerForm(page, form, { refreshAfter, onQuestion, rule = null, set = null } = {}) {
  assert(await page.locator('form[data-form]').getAttribute('data-form') === form, `${form}: the expected form is shown`);
  const eyebrow = await page.locator('.sb-quiz-head .sb-eyebrow').allTextContents();
  const label = set ?? 'After exploring';
  assert(eyebrow.length === 1 && norm(eyebrow[0]) === label, `${form}: labelled "${label}"${set ? ', so the second baseline set doesn’t look like a repeat' : ', marking the questions that follow a tool'}`);
  assert(rule ? norm(await page.locator('[data-instruction]').innerText()) === rule : await page.locator('[data-instruction]').count() === 0, `${form}: ${rule ? 'the answer-on-your-own rule opens this assessment stage' : 'no repeated instruction (said at the start of the stage)'}`);
  await noDisclaimers(page, form);
  const scenario = norm(await page.locator('.sb-scenario').innerText());
  const sticky = await page.evaluate(() => innerWidth > 960 ? getComputedStyle(document.querySelector('.sb-scenario')).position : 'sticky');
  assert(scenario.endsWith(protocolForms[form].scenario) && sticky === 'sticky', `${form}: the scenario stays beside the questions (sticky on desktop)`);
  for (let q = 0; q < 4; q++) {
    assert(Number(await page.locator('form[data-form]').getAttribute('data-index')) === q && norm(await page.locator('.sb-qprogress p').innerText()) === `Question ${q + 1} of 4` && await page.locator('.sb-question').count() === 1, `${form}: question ${q + 1} of 4 shown alone, with its progress`);
    assert(norm(await page.locator('.sb-stem').innerText()) === protocolForms[form].questions[q].stem && (q === 0 || await page.locator('[data-instruction], .sb-callout').count() === 0), `${form}: question ${q + 1} stem is the protocol's${q ? ', with no instruction repeated' : ''}`);
    const advance = q < 3 ? button(page, 'Next question') : button(page, 'Submit answers');
    if (!(await page.locator('.sb-question input:checked').count())) assert(await advance.isDisabled(), `${form}: ${q < 3 ? 'Next' : 'Submit'} waits for an answer to question ${q + 1}`);
    await page.locator(`.sb-question input[value="${patterns[form][q]}"]`).check();
    if (onQuestion) await onQuestion(q);
    if (q === refreshAfter) {
      await page.reload({ waitUntil: 'networkidle' }); await page.locator('h1').first().waitFor();
      assert(Number(await page.locator('form[data-form]').getAttribute('data-index')) === q + 1, `${form}: a refresh mid-form reopens the first unanswered question`);
      await button(page, 'Previous').click();
      assert(await page.locator(`.sb-question input[value="${patterns[form][q]}"]`).isChecked(), `${form}: answers chosen before the refresh are still selected`);
      await button(page, 'Next question').click();
      continue;
    }
    const text = norm(await page.locator('main').innerText()).toLowerCase();
    assert(!/incorrect|your score|\d ?\/ ?4\b|well done|right answer/.test(text) && await page.locator('[data-correct], .is-correct, .is-wrong').count() === 0, `${form}: no correctness, score or hint after answering question ${q + 1}`);
    if (q === 1) { await button(page, 'Previous').click(); assert(await page.locator(`.sb-question input[value="${patterns[form][0]}"]`).isChecked(), `${form}: Previous returns to question 1 with its answer kept`); await button(page, 'Next question').click(); }
    await advance.click();
  }
}

async function runTool(page, tool, topic, w, code, slot, screens) {
  const name = tool === 'nudge' ? 'Nudge' : 'ChatGPT';
  const intro = norm(await page.locator('main').innerText());
  const scenario = topic === 'A' ? app.topicA : app.topicB;
  assert(await h1(page) === `Explore with ${name}` && norm(await page.locator('[data-instruction]').innerText()) === shown.intro(topic) && norm(await page.getByRole('button', { name: /^Start/ }).innerText()) === `Start with ${name}`
    && norm(await page.locator('.sb-intro .sb-eyebrow').textContent()) === `Decision ${slot === 'tool1' ? 1 : 2} of 2`
    && norm(await page.locator('.sb-preview').innerText()) === `${scenario.title} ${scenario.decision}`
    && norm(await page.locator('.sb-meta').innerText()) === `Up to 4 minutes ${tool === 'nudge' ? 'Nudge opens on the next screen' : 'ChatGPT opens in a new tab; come back here to choose'} Then four questions without ${name}`, `${code}: the ${slot} intro names the decision (n of 2), the tool, the time, where the tool opens and what follows, then Start`);
  await noDisclaimers(page, `${code} ${slot} intro`);
  if (screens && slot === 'tool1') await shot(page, '03-tool-intro', w);
  await page.getByRole('button', { name: /^Start/ }).click();
  await page.locator('.sb-task').waitFor();
  assert(await page.locator('.sb-task').getAttribute('data-tool') === tool && await page.locator('.sb-task').getAttribute('data-topic') === topic, `${code}: ${slot} is ${name} on topic ${topic}`);
  const situation = page.locator('.sb-task > .sb-situation');
  const facts = norm(await situation.innerText());
  const rows = await situation.locator('dl > div').evaluateAll(els => els.map(el => [el.querySelector('dt').textContent, ...[...el.querySelectorAll('dd > span')].map(x => x.textContent)].join(' / ')));
  const decision = norm(await page.locator('.sb-task-head .sb-decision').textContent());
  assert(await situation.count() === 1 && norm(await situation.locator('h2').textContent()) === `${topic === 'A' ? 'Alex' : 'Sam'}’s situation` && await page.locator('.sb-task h2', { hasText: /^(Your task|Assumptions)$/i }).count() === 0
    && !/assumptions|your task|ignore fees|credit-score|investment returns|explore the two|assigned tool/i.test(facts), `${code}: one situation section for topic ${topic}: no separate task, assumptions heading or protocol boilerplate`);
  assert(topic === 'A'
    ? decision === 'Pay the full $485 statement now, or pay the $280 minimum?'
      && rows.join('|') === 'In checking today / $540|Credit-card statement / $485 / Due before payday|Required minimum payment / $280|Essential phone bill / $60 / Due before payday'
      && facts.includes('Alex is 24. A credit-card statement and an essential phone bill are both due before Alex’s next paycheck. No other money comes in or goes out until then.')
    : decision === 'Contribute $0 or $120 (3% of gross pay) to a workplace 401(k) this month?'
      && rows.join('|') === 'Monthly gross pay / $4,000 / Before taxes|Employer match / $1 for each $1 / Of what Sam contributes, up to 3% of monthly gross pay'
      && facts.includes('Sam is 25 and has short-term expenses coming up.') && facts.includes('a matching contribution, fully vested.') && !/rent|car\b|tuition|vacation|wedding|loan/i.test(facts),
    `${code}: topic ${topic} shows the decision under the title and the facts as figures${topic === 'A' ? ' ($280 is the required minimum, both bills due before payday, no other cash movements)' : ' (gross pay and the match rule, with no invented expenses)'}`);
  assert(!/leaves? less|may accrue|interest|can’t be spent|retirement savings|trade-off|flexib|buffer|in full leaves|passes up/i.test(`${decision} ${facts}`), `${code}: the shared scenario states facts and the decision only; the trade-offs are left to the tool`);
  assert(await situation.locator('.tm, button, details').count() === 0, `${code}: the situation is plain text, with no tool-specific definitions`);
  const timerText = norm(await page.locator('.sb-timer').innerText());
  assert(/^[0-4]:\d\d left$/.test(timerText) && await page.locator('.sb-timer').getAttribute('title') === 'Up to 4 minutes', `${code}: the timer is a quiet countdown pill ("${timerText}")`);
  factSheets[`${topic}-${tool}`] = `${decision} ${facts}`;
  const sessionId = (await current(page, code)).session_id;
  const timer = await page.evaluate(([k, id, s]) => JSON.parse(localStorage.getItem(k)).timers[id][s], [STORE, sessionId, slot]);
  if (tool === 'nudge') {
    const cards = await page.locator('.option').evaluateAll(els => els.map(el => el.innerText.replace(/\s+/g, ' ')));
    const want = topic === 'A' ? [['Pay $485', 'Left in checking after the phone bill −$5', 'Card statement left unpaid $0'], ['Pay $280', 'Left in checking after the phone bill $200', 'Card statement left unpaid $205', 'may accrue interest']]
      : [['Contribute $0', 'Employer match $0', 'Total added to the 401(k) $0', 'Gross pay left after contributing $4,000'], ['Contribute $120', 'Employer match $120', 'Total added to the 401(k) $240', 'Gross pay left after contributing $3,880']];
    assert(want.every((parts, i) => parts.every(p => cards[i].includes(p))), `${code}: Nudge topic ${topic} cards show the protocol's outcomes with unambiguous labels`);
    assert(!/cash before payday|gross pay available this month|new retirement savings/i.test(norm(await page.locator('main').innerText())), `${code}: the ambiguous labels are gone`);
    const hint = page.locator('.sb-compare .sb-note');
    const sample = await hint.locator('.tm.tm-sample').evaluate(el => ({ text: el.textContent, tag: el.tagName, line: getComputedStyle(el).textDecorationStyle }));
    assert(norm(await hint.innerText()) === 'Select the one you’d recommend. Dotted terms and “Explain option” open short explanations.' && sample.text === 'Dotted terms' && sample.tag === 'SPAN' && sample.line === 'dotted'
      && await page.locator('.option .rows .tm').count() >= 4, `${code}: the comparison shows what a clickable term looks like (a dotted sample, the product's pattern), and the row labels are dotted terms`);
    const difference = norm(await page.locator('.sb-difference').innerText());
    assert(difference === (topic === 'A' ? 'The difference Option 1 pays $205 more now, so it leaves $205 less in checking and $205 less of the statement unpaid.' : 'The difference Option 2 contributes $120 more, so Sam keeps $120 less gross pay this month and $240 more goes into the 401(k).'), `${code}: the comparison states the neutral difference between the options`);
    assert(await page.locator('.option input[type="radio"]:checked').count() === 0 && await page.locator('#option-b-amount, .bill-choice, input[inputmode="numeric"]').count() === 0, `${code}: nothing preselected; fixed amounts (no amount editor or bill toggle)`);
    const mainText = norm(await page.locator('.options, .learn').allInnerTexts().then(t => t.join(' '))).toLowerCase();
    assert(!/\bbest\b|recommended|correct|suggested|goal|should/.test(mainText) && await page.locator('.study-b .good').count() === 0, `${code}: the comparison is neutral (no best/suggested/goal wording, no goal colour)`);
    const lit = () => page.locator('.option .rows > div').evaluateAll(els => els.map(el => getComputedStyle(el, '::before').opacity === '1' ? 1 : 0).join(''));
    const rowCount = topic === 'A' ? 2 : 3;
    await page.locator('.option').nth(0).locator('.rows > div').nth(0).locator('dd').hover();
    await page.waitForTimeout(200);
    const hovered = await lit();
    await page.mouse.move(1, 1);
    await page.locator('.option').nth(1).locator('.rows .tm').nth(1).focus();
    await page.waitForTimeout(200);
    const focused = await lit();
    const pair = n => Array.from({ length: 2 }, () => Array.from({ length: rowCount }, (_, i) => (i === n ? 1 : 0)).join('')).join('');
    assert(hovered === pair(0) && focused === pair(1), `${code}: pointing at or focusing a row highlights the same row on both cards (${hovered}, ${focused})`);
    await page.locator('.option').nth(0).locator('.rows .tm').first().click();
    await page.locator('.definition-dialog').getByRole('button', { name: 'Close definition' }).click();
    assert(await page.locator('.option input:checked').count() === 0, `${code}: opening a term on a card doesn't choose it`);
    await page.mouse.move(1, 1);
    await button(page, 'Explain option 2').click();
    const dialog = page.locator('.explain-dialog');
    const text = norm(await dialog.innerText());
    assert(topic === 'A' ? text.startsWith('Option 2: Pay $280') && text.includes('$205') && text.includes('may accrue interest') && text.includes('The trade-off')
      : text.startsWith('Option 2: Contribute $120') && text.includes('$240') && text.includes('isn’t available for this month’s spending') && text.includes('The trade-off'), `${code}: Explain option 2 gives the outcomes and the trade-off`);
    if (screens) await shot(page, `${topic === 'A' ? '05' : '07'}-nudge-${topic}-explain`, w);
    const termName = topic === 'A' ? 'cash buffer' : 'employer match';
    await dialog.getByRole('button', { name: termName }).first().click();
    const def = norm(await page.locator('.definition-dialog').innerText());
    assert(topic === 'A' ? def.startsWith('Cash buffer') && def.includes('personal choice') : def.startsWith('Employer match') && def.includes('3% × $4,000 = $120'), `${code}: the dotted "${termName}" term opens its definition`);
    await page.locator('.definition-dialog').getByRole('button', { name: 'Close definition' }).click();
    await button(page, 'Close explanation').click();
    assert(await page.locator('.option input:checked').count() === 0, `${code}: reading an explanation doesn't select an option`);
    await page.locator('.options').scrollIntoViewIfNeeded();
    if (screens) await shot(page, `${topic === 'A' ? '04' : '06'}-nudge-${topic}`, w);
  } else {
    const prompt = norm(await page.locator('[data-prompt]').textContent());
    assert(prompt === (topic === 'A' ? prompts[0] : prompts[1]), `${code}: the ChatGPT prompt for topic ${topic} is the protocol's full text`);
    const view = page.getByRole('button', { name: 'View full prompt' });
    const clamped = await page.locator('[data-prompt]').evaluate(el => el.classList.contains('is-preview') && el.scrollHeight > el.clientHeight + 4);
    assert(clamped && await view.getAttribute('aria-expanded') === 'false', `${code}: the prompt opens as a short preview`);
    await button(page, 'Copy prompt').click();
    assert(await page.evaluate(() => navigator.clipboard.readText()) === prompt && norm(await page.locator('.sb-status').first().innerText()) === 'Prompt copied.', `${code}: Copy prompt puts the exact prompt on the clipboard`);
    await view.click();
    assert(await button(page, 'Show less').getAttribute('aria-expanded') === 'true' && await page.locator('[data-prompt]').evaluate(el => !el.classList.contains('is-preview') && el.scrollHeight <= el.clientHeight + 1), `${code}: "View full prompt" shows all of it`);
    if (screens) await shot(page, `${topic === 'A' ? '08' : '09'}-chatgpt-${topic}-full-prompt`, w);
    await button(page, 'Show less').click();
    const steps = await page.locator('.sb-steps > li .sb-step-title').allInnerTexts();
    assert(steps.length === 4 && steps[0].startsWith('Copy the prompt') && steps[1].startsWith('Open ChatGPT') && steps[2].startsWith('Explore') && steps[3].startsWith('Come back') && await page.locator('.sb-steps > li').first().evaluate(li => li.classList.contains('is-done')), `${code}: ChatGPT shows four numbered steps; copying marks step 1 done`);
    assert(await page.locator('.sb-difference, .options, .tm').count() === 0, `${code}: no Nudge comparison, difference or definitions in the ChatGPT condition`);
    const link = page.getByRole('link', { name: /Open ChatGPT/ });
    assert(await link.getAttribute('href') === 'https://chatgpt.com/' && await link.getAttribute('target') === '_blank' && (await link.getAttribute('rel')).includes('noopener'), `${code}: Open ChatGPT opens chatgpt.com in a new tab, nothing else`);
    assert(await page.locator('.sb-choice input:checked').count() === 0, `${code}: the recommendation card starts unselected`);
    if (screens) {
      await shot(page, `${topic === 'A' ? '08' : '09'}-chatgpt-${topic}`, w);
      await page.locator('.sb-choices').scrollIntoViewIfNeeded();
      await shot(page, `${topic === 'A' ? '08' : '09'}-chatgpt-${topic}-choice`, w);
    }
  }
  await page.reload({ waitUntil: 'networkidle' }); await page.locator('.sb-task').waitFor();
  const after = await page.evaluate(([k, id, s]) => JSON.parse(localStorage.getItem(k)).timers[id][s], [STORE, sessionId, slot]);
  assert(after === timer && await stage(page) === slot, `${code}: a refresh keeps the ${slot} task and its four-minute timer`);
  assert(await page.getByRole('button', { name: /Finish topic/ }).isDisabled(), `${code}: Finish topic waits for a recommendation`);
  if (tool === 'nudge') {
    await page.locator('.option').nth(1).locator('.option-pay').click();
    assert(await page.locator('.option').nth(1).getByRole('radio').isChecked() && await page.locator('.option.selected').count() === 1 && norm(await page.locator('.option.selected .sb-picked').textContent()) === 'Your choice', `${code}: a click anywhere on a card chooses it, marked "Your choice"`);
  } else await page.locator('.sb-choice').first().click();
  const pickedOption = tool === 'nudge' ? 2 : 1;
  const pickedTitle = (topic === 'A' ? app.topicA : app.topicB).options[pickedOption - 1].title;
  assert(norm(await page.locator('.sb-actionbar p').innerText()) === `Your choice: Option ${pickedOption} · ${pickedTitle}`, `${code}: the action bar names the chosen option`);
  await page.getByRole('button', { name: /Finish topic/ }).first().click();
  const confirm = page.locator('.sb-confirm');
  assert(norm(await confirm.innerText()).includes(`without ${name}`), `${code}: Finish asks for confirmation before leaving ${name}`);
  await confirm.getByRole('button', { name: 'Finish topic' }).click();
}

for (const [code, [sequence, baselineOrder, prefOrder, [p1, p2]]] of Object.entries(sequences)) {
  const screens = code === 'QA1' || code === 'QA2';
  for (const viewport of screens ? [{ width: 1440, height: 900 }, { width: 1280, height: 800 }] : [{ width: 1440, height: 900 }]) {
    const w = viewport.width;
    const { context, page } = await newPage(viewport);
    await go(page, `?p=${code}`);
    const first = await current(page, code);
    assert(first.sequence === sequence && first.baseline_topic_order === baselineOrder && first.preference_display_order === prefOrder && first.run_type === 'qa', `${code} at ${w}: assigned ${sequence}, baseline ${baselineOrder}, ${prefOrder}`);
    const welcome = norm(await page.locator('main').innerText());
    assert(welcome.includes('two fictional money decisions') && welcome.includes('Cornell Tech course project') && welcome.includes('anonymous study code') && welcome.includes('deleted within 90 days') && welcome.includes('You can stop at any time'), `${code}: the welcome gives one description and the consent essentials`);
    assert(!/good to know|we are testing the tools|I am 21–30|I don’t meet/i.test(welcome) && await page.getByRole('checkbox').count() === 1 && norm(await page.locator('.sb-consent').innerText()) === 'I agree to take part.', `${code}: no "Good to know" list or eligibility screening; one consent box`);
    if (screens) { await shot(page, '01-welcome', w); await targets(page, `${w} welcome`); }
    assert(await page.getByRole('button', { name: /Begin the study/ }).isDisabled(), `${code}: Begin waits for consent`);
    for (const box of await page.getByRole('checkbox').all()) await box.check();
    await page.getByRole('button', { name: /Begin the study/ }).click();
    await page.reload({ waitUntil: 'networkidle' }); await page.locator('h1').first().waitFor();
    const resumed = await current(page, code);
    assert(resumed.session_id === first.session_id && resumed.sequence === sequence && resumed.eligible === true && await stage(page) === 'baseline_1', `${code}: a refresh resumes the same session and assignment`);
    // Baseline, in the assigned order
    const order = baselineOrder === 'AB' ? ['a_pre', 'b_pre'] : ['b_pre', 'a_pre'];

    if (screens) { await shot(page, '02-baseline', w); await targets(page, `${w} baseline`); }
    assert(await page.evaluate(() => document.activeElement?.tagName) === 'H1', `${code}: each step focuses its heading`);
    await answerForm(page, order[0], { rule: shown.pre, set: 'Set 1 of 2', refreshAfter: code === 'QA1' ? 1 : undefined, onQuestion: async q => { if (screens && q === 2) await shot(page, '02-baseline-question-3', w); } });
    if (screens) await shot(page, '02-baseline-set-2', w);
    await answerForm(page, order[1], { set: 'Set 2 of 2' });
    // Tool 1, post-test 1, tool 2, post-test 2
    await runTool(page, p1[0], p1[1], w, code, 'tool1', screens);
    assert(await stage(page) === 'post1' && await page.locator('.sb-task, .options, [data-prompt]').count() === 0, `${code}: post-test 1 replaces the tool (no tool on screen)`);
    const post1 = norm(await page.locator('main').innerText());
    assert(post1.includes(shown.post) && post1.includes('close the ChatGPT tab') === (p1[0] === 'chatgpt'), `${code}: post-test 1 uses the condensed after-tool line${p1[0] === 'chatgpt' ? ' and asks to close ChatGPT' : ''}`);
    if (screens && p1[0] === 'nudge') await shot(page, '10-post-test', w);
    await answerForm(page, `${p1[1].toLowerCase()}_post`, { rule: shown.post });
    await runTool(page, p2[0], p2[1], w, code, 'tool2', screens);
    assert(await stage(page) === 'post2', `${code}: tool 2 leads to post-test 2`);
    if (screens && p2[0] === 'chatgpt') await shot(page, '11-post-test-after-chatgpt', w);
    await answerForm(page, `${p2[1].toLowerCase()}_post`, { rule: shown.post });
    // Preference (#12)
    assert(await h1(page) === copy.preference, `${code}: the preference question is the protocol's exact wording`);
    const labels = await page.locator('.sb-preference .sb-choice-label').allInnerTexts();
    const boxes = await page.locator('.sb-preference .sb-choice').evaluateAll(els => els.map(el => { const r = el.getBoundingClientRect(); const c = getComputedStyle(el); return `${Math.round(r.width)}x${Math.round(r.height)}/${c.backgroundColor}/${c.borderColor}/${c.fontSize}`; }));
    assert(labels.join() === (prefOrder === 'nudge_first' ? 'Nudge,ChatGPT' : 'ChatGPT,Nudge') && boxes[0] === boxes[1] && await page.locator('.sb-preference input:checked').count() === 0 && await button(page, 'Submit').isDisabled(), `${code}: "Nudge" and "ChatGPT" are equal, unselected, in the assigned order`);
    if (screens) { await shot(page, '12-preference', w); await targets(page, `${w} preference`); }
    const pick = code === 'QA3' ? 'ChatGPT' : 'Nudge';
    await page.locator('.sb-preference .sb-choice', { hasText: pick }).click();
    await button(page, 'Submit').click();
    // Done, and the participant's own file
    assert(await h1(page) === 'Thank you for participating.', `${code}: the end page thanks the participant`);
    await noDisclaimers(page, `${code} end page`);
    if (screens) await shot(page, '13-done', w);
    const handoff = norm(await page.locator('.sb-handoff').innerText());
    assert(await page.locator('.sb-handoff').getAttribute('data-upload') === 'off', `${code}: the dev server never submits (no collector), so the download handoff shows`);
    assert(handoff.includes('Last step: send your study record') && handoff.includes('saved only in this browser') && handoff.includes('Send the file to the researcher who invited you'), `${code}: the end page explains downloading and sending the record`);
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Download study record/ }).click()]);
    assert(norm(await page.locator('.sb-handoff .sb-status').innerText()) === `Saved as ${download.suggestedFilename()}`, `${code}: the page confirms the saved file name`);
    if (screens) await shot(page, '13-done-saved', w);
    const file = path.join(TMP, `${code}-${w}.json`);
    await download.saveAs(file);
    const exported = JSON.parse(fs.readFileSync(file, 'utf8'));
    const r = exported.records[0];
    const allowed = ['schema', 'participant_id', 'session_id', 'entry', 'slot', 'attempt', 'restart_reason', 'prior_baseline_seen', 'prior_exposure', 'run_type', 'sequence', 'baseline_topic_order', 'preference_display_order', 'eligible', 'stage', 'stopped', 'completed', 'replaced',
      'a_pre_answers', 'b_pre_answers', 'a_post_answers', 'b_post_answers', 'tool1_completed', 'tool2_completed', 'final_choice', 'durations', 'checksum'];
    assert(exported.records.length === 1 && Object.keys(r).sort().join() === [...allowed].sort().join(), `${code}: the export holds exactly the protocol §7 fields plus integrity fields and pilot/QA stage durations (no timestamps, clicks or chat)`);
    assert(r.schema === 'nudge-study-b/2' && r.entry === 'code' && r.slot === null && r.attempt === 1 && r.restart_reason === null && !r.prior_baseline_seen && r.prior_exposure.length === 0, `${code}: a first attempt from a code link (schema 2: entry code, attempt 1, no earlier exposure)`);
    const stagesTimed = ['welcome', 'baseline_1', 'baseline_2', 'tool1_intro', 'tool1', 'post1', 'tool2_intro', 'tool2', 'post2', 'preference'];
    assert(Object.keys(r.durations).join() === stagesTimed.join() && Object.values(r.durations).every(v => Number.isInteger(v) && v >= 0 && v < 3600), `${code}: a QA record has whole-second durations for each of the 10 stages, and no clock times`);
    assert(['a_pre', 'b_pre', 'a_post', 'b_post'].every(f => r[`${f}_answers`].join() === patterns[f].join()) && r.tool1_completed && r.tool2_completed && r.completed && r.stage === 'done' && r.final_choice === pick.toLowerCase() && r.sequence === sequence, `${code}: answers, completion flags and the final choice are exported as given`);
    const receipt = await page.locator('[data-receipt]').innerText();
    assert(receipt.length === 12 && r.checksum.startsWith(receipt), `${code}: the on-screen receipt matches the file's checksum`);
    exports.push({ file, code, sequence });
    await context.close();
  }
}

assert(['A', 'B'].every(t => factSheets[`${t}-nudge`] && factSheets[`${t}-nudge`] === factSheets[`${t}-chatgpt`]), 'Both tools show the same situation, word for word, for each topic');

// ── Stop, ineligible and bad links ──
{
  const { context, page } = await newPage();
  await go(page, '?p=P01');
  for (const box of await page.getByRole('checkbox').all()) await box.check();
  await page.getByRole('button', { name: /Begin the study/ }).click();
  await page.locator('.sb-question').first().locator('input[value="B"]').check();
  await button(page, 'Stop study').click();
  assert(norm(await page.locator('.sb-confirm p').innerText()) === 'Your answers so far are kept as an incomplete record. You can’t continue afterwards.', 'Stop: the dialog is accurate whether the record is submitted or downloaded (no "stays in this browser")');
  await page.locator('.sb-confirm').getByRole('button', { name: 'Stop the study' }).click();
  const r = await current(page, 'P01');
  assert(r.stopped && !r.completed && r.stage === 'baseline_1' && r[r.baseline_topic_order === 'AB' ? 'a_pre_answers' : 'b_pre_answers'].join() === 'B,,,' && r.final_choice === null && r.run_type === 'pilot', 'Stop: kept as stopped at baseline 1 with its one answer, and no invented preference');
  assert(r.durations && typeof r.durations === 'object', 'Pilot participants: stage durations are collected (main participants never; see release.mjs)');
  await page.reload({ waitUntil: 'networkidle' }); await page.locator('h1').first().waitFor();
  assert(await h1(page) === 'You’ve stopped the study' && await page.getByRole('button', { name: /Download study record/ }).isVisible(), 'Stop: a refresh shows the stopped page with the record download');
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Download study record/ }).click()]);
  const file = path.join(TMP, 'P01-stopped.json'); await download.saveAs(file); exports.push({ file, code: 'P01' });
  await go(page, '?p=P05');
  const p = await current(page, 'P05');
  assert(p.stage === 'welcome' && p.eligible === null && p.run_type === 'pilot', 'A pilot code opens its welcome as a pilot record; eligibility is recorded only once the participant begins');
  await go(page, '');
  assert(await h1(page) === 'Financial decisions study' && await page.getByText('Before you begin').isVisible() && !(await stored(page)).public, 'A link without a code opens the public welcome; nothing is allocated before Begin');
  await go(page, '?p=M01');
  assert(await h1(page) === 'This link is no longer used' && await page.getByRole('link', { name: 'Open the study' }).getAttribute('href') === '/', 'A retired main code (M01) points to the public link and starts nothing');
  await go(page, '?p=Z99');
  assert(await h1(page) === 'This study link can’t be used' && (await page.locator('main').innerText()).includes('isn’t recognised'), 'An unknown code starts nothing');
  assert(Object.keys((await stored(page)).records).length === 2 && !(await stored(page)).public, 'Bad and retired links create no records or allocation');
  // Researcher view: this browser's records, exports, an explicit restart
  await go(page, '?researcher=1');
  const table = norm(await page.locator('.sb-table').innerText());
  assert(table.includes('Stopped at baseline_1') && table.includes('In progress: welcome'), 'Researcher view lists every code with its local status');
  assert(norm(await page.locator('main').innerText()).includes('Before giving a code, confirm the participant is 21–30, manages at least one bank account, credit card, regular bill or retirement decision, has used ChatGPT or a similar AI tool, and is on a desktop or laptop.'), 'The eligibility criteria live in the researcher view, for screening before a code is given');
  const [csv] = await Promise.all([page.waitForEvent('download'), button(page, 'Download all (CSV)').click()]);
  const csvLines = fs.readFileSync(await csv.path(), 'utf8').trim().split('\n');
  assert(csvLines.length === 3 && csvLines[0].startsWith('participant_id,session_id,entry,slot,attempt,restart_reason,prior_baseline_seen,prior_exposure,status,run_type,sequence') && csvLines[0].includes('b_post_q4') && csvLines[0].endsWith('final_choice,seconds_welcome,seconds_baseline_1,seconds_baseline_2,seconds_tool1_intro,seconds_tool1,seconds_post1,seconds_tool2_intro,seconds_tool2,seconds_post2,seconds_preference,checksum'), 'Researcher CSV: one row per record with 16 answer columns and per-stage seconds');
  await page.locator('#sb-restart').selectOption('P01');
  await button(page, 'Restart code').click();
  await go(page, '?p=P01');
  const both = Object.values((await stored(page)).records).filter(x => x.participant_id === 'P01');
  const second = both.find(x => !x.replaced);
  assert(both.length === 2 && both.filter(x => x.replaced).length === 1 && both[0].sequence === both[1].sequence && await stage(page) === 'welcome'
    && second.attempt === 2 && second.restart_reason === 'researcher' && second.prior_baseline_seen && second.prior_exposure.length === 0, 'Restart: a new P01 session (attempt 2, a researcher restart, baseline already seen) with the same assignment; the old one stays, marked replaced');
  await go(page, '?researcher=1');
  await shot(page, '14-researcher', 1440);
  const [json] = await Promise.all([page.waitForEvent('download'), button(page, 'Download all (JSON)').click()]);
  const allFile = path.join(TMP, 'researcher-all.json'); await json.saveAs(allFile); exports.push({ file: allFile });
  await context.close();
}

// ── QA fresh mode: every load starts clean; participant codes ignore it ──
{
  const { context, page } = await newPage();
  await go(page, '?p=QA2&fresh=1');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: /Begin the study/ }).click();
  await page.locator('.sb-question input[value="B"]').check();
  const before = await current(page, 'QA2');
  await go(page, '?p=QA2&fresh=1');
  const after = await current(page, 'QA2');
  const qa2 = Object.values((await stored(page)).records).filter(r => r.participant_id === 'QA2');
  assert(await stage(page) === 'welcome' && after.session_id !== before.session_id && qa2.length === 1 && after.b_pre_answers.every(x => x === null), 'QA &fresh=1: a reload deletes that session and starts clean at the welcome (nothing kept)');
  await go(page, '?p=P03');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: /Begin the study/ }).click();
  await page.locator('.sb-question input[value="C"]').check();
  const main = await current(page, 'P03');
  await go(page, '?p=P03&fresh=1');
  const kept = await current(page, 'P03');
  assert(kept.session_id === main.session_id && await stage(page) === 'baseline_1' && kept[kept.baseline_topic_order === 'AB' ? 'a_pre_answers' : 'b_pre_answers'][0] === 'C', '&fresh=1 is ignored for participant codes: their session and answers are kept');
  await context.close();
}

// ── Switching to ChatGPT: Open ChatGPT copies the prompt; a second tab on the link stays in step ──
{
  const { context, page } = await newPage();
  await context.route('https://chatgpt.com/**', route => route.fulfill({ status: 200, contentType: 'text/html', body: '<title>stub</title>' }));
  await go(page, '?p=QA3&fresh=1');
  const other = await context.newPage();
  await other.goto(`${BASE}study-b?p=QA3`, { waitUntil: 'networkidle' }); await other.locator('h1').first().waitFor();
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: /Begin the study/ }).click();
  await other.waitForFunction(() => document.querySelector('[data-stage]')?.getAttribute('data-stage') === 'baseline_1');
  assert(await stage(other) === 'baseline_1', 'Two tabs: a second tab on the same link follows the first one’s progress');
  for (let q = 0; q < 4; q++) { await other.locator('.sb-question input[value="A"]').check(); await (q < 3 ? button(other, 'Next question') : button(other, 'Submit answers')).click(); }
  await page.waitForFunction(() => document.querySelector('[data-stage]')?.getAttribute('data-stage') === 'baseline_2');
  const both = await current(page, 'QA3');
  assert(await stage(page) === 'baseline_2' && both.a_pre_answers.join() === 'A,A,A,A', 'Two tabs: answers given in the other tab are kept; the stale tab moves on instead of overwriting them');
  await other.close();
  for (let q = 0; q < 4; q++) { await page.locator('.sb-question input[value="A"]').check(); await (q < 3 ? button(page, 'Next question') : button(page, 'Submit answers')).click(); }
  await page.getByRole('button', { name: /^Start/ }).click();
  await page.locator('[data-prompt]').waitFor();
  await page.evaluate(() => navigator.clipboard.writeText(''));
  const [popup] = await Promise.all([page.waitForEvent('popup'), page.getByRole('link', { name: /Open ChatGPT/ }).click()]);
  await page.waitForFunction(() => document.querySelector('.sb-steps > li')?.classList.contains('is-done'));
  assert(await page.evaluate(() => navigator.clipboard.readText()) === norm(await page.locator('[data-prompt]').textContent()) && new URL(popup.url()).hostname === 'chatgpt.com', 'Open ChatGPT before Copy: the prompt is copied too, so it is ready to paste');
  await popup.close();
  await context.close();
}

// ── Keyboard: no focused control ever sits behind the fixed action bar (WCAG 2.4.11), both tools, four widths ──
for (const [w, h] of [[1440, 900], [1280, 800], [390, 844], [360, 780]]) {
  for (const code of ['QA1', 'QA3']) {
    const { context, page } = await newPage({ width: w, height: h });
    await go(page, `?p=${code}&fresh=1`);
    await page.getByRole('checkbox').check(); await page.getByRole('button', { name: /Begin the study/ }).click();
    for (let n = 0; n < 8; n++) { await page.locator('.sb-question input[value="A"]').check(); await button(page, n % 4 < 3 ? 'Next question' : 'Submit answers').click(); }
    await page.getByRole('button', { name: /^Start/ }).click(); await page.locator('.sb-task').waitFor();
    const tool = await page.locator('.sb-task').getAttribute('data-tool');
    await page.locator('#sb-title').focus();
    const stops = [];
    for (let n = 0; n < 40; n++) {
      await page.keyboard.press('Tab');
      const f = await page.evaluate(() => {
        const el = document.activeElement; if (!el || el === document.body) return null;
        const bar = document.querySelector('.actionbar'); const r = el.getBoundingClientRect(), b = bar.getBoundingClientRect();
        return { header: !!el.closest('.sb-header'), inBar: bar.contains(el), covered: !bar.contains(el) && r.bottom > b.top + 1 };
      });
      if (!f) continue;
      if (f.header) break;
      stops.push(f);
    }
    assert(stops.length >= (tool === 'nudge' ? 7 : 4) && stops.every(f => !f.covered), `Keyboard at ${w}: every focused control on the ${tool} task stays clear of the fixed action bar (${stops.length} tab stops)`);
    await context.close();
  }
}

// ── States: completed progress reads apart from upcoming and current; narrow cards keep one selection signal ──
{
  const { context, page } = await newPage({ width: 1440, height: 900 });
  await go(page, '?p=QA2&fresh=1');
  await page.getByRole('checkbox').check(); await page.getByRole('button', { name: /Begin the study/ }).click();
  await page.locator('.sb-question input[value="A"]').check(); await button(page, 'Next question').click();
  await page.waitForTimeout(100); // let the colour change settle (reduced motion still runs a 0.01 ms transition)
  const colours = await page.evaluate(() => Object.fromEntries(['.sb-progress li.is-current', '.sb-progress li:not(.is-done):not(.is-current)', '.sb-qprogress li.is-done', '.sb-qprogress li.is-current', '.sb-qprogress li:not(.is-done):not(.is-current)']
    .map(sel => [sel, getComputedStyle(document.querySelector(sel)).backgroundColor])));
  const [current, upcoming, done, qCurrent, qUpcoming] = Object.values(colours);
  assert(new Set([done, current, upcoming]).size === 3 && qCurrent === current && qUpcoming === upcoming, `Progress: done, current and upcoming segments are three distinct colours (${done}, ${current}, ${upcoming})`);
  await context.close();
  const narrow = await newPage({ width: 390, height: 844 });
  await go(narrow.page, '?p=QA1&fresh=1');
  await narrow.page.getByRole('checkbox').check(); await narrow.page.getByRole('button', { name: /Begin the study/ }).click();
  for (let n = 0; n < 8; n++) { await narrow.page.locator('.sb-question input[value="A"]').check(); await button(narrow.page, n % 4 < 3 ? 'Next question' : 'Submit answers').click(); }
  await narrow.page.getByRole('button', { name: /^Start/ }).click(); await narrow.page.locator('.sb-task').waitFor();
  await narrow.page.locator('.option').nth(1).locator('.option-pay').click();
  assert(await narrow.page.locator('.option.selected').count() === 1 && !(await narrow.page.locator('.option.selected .sb-picked').isVisible()), '390: a chosen card shows its border and signature rule only (no stray check beside the rule)');
  await narrow.context.close();
}

// ── Smaller screens ──
{
  const { context, page } = await newPage({ width: 390, height: 844 });
  await go(page, '?p=QA2');
  await noOverflow(page, '390 welcome');
  for (const box of await page.getByRole('checkbox').all()) await box.check();
  await page.getByRole('button', { name: /Begin the study/ }).click();
  await noOverflow(page, '390 baseline');
  await answerForm(page, 'b_pre', { rule: shown.pre, set: 'Set 1 of 2' });
  await answerForm(page, 'a_pre', { set: 'Set 2 of 2' });
  await page.getByRole('button', { name: /^Start/ }).click();
  await page.locator('.sb-task').waitFor();
  await noOverflow(page, '390 Nudge topic B');
  await context.close();
}

// ── 4. The offline scorer reads the participant files and reproduces the expected scores ──
const scorer = path.join(ROOT, 'scripts/study-b-score.mjs');
const out = path.join(TMP, 'scored');
const report = execFileSync('node', [scorer, '--out', out, ...exports.map(e => e.file)], { encoding: 'utf8' });
const readCsv = dir => fs.readFileSync(path.join(dir, fs.readdirSync(dir).find(f => f.endsWith('.csv'))), 'utf8').trim().split('\n').map(l => l.split(','));
const [head, ...rows] = readCsv(out);
const col = name => head.indexOf(name);
const qaRows = rows.filter(r => r[col('run_type')] === 'qa');
assert(qaRows.length === 6 && qaRows.every(r => r[col('checksum_ok')] === 'true') && new Set(qaRows.map(r => r[col('session_id')])).size === 6, 'Scorer: six QA sessions (QA1 and QA2 ran in two browsers), each kept separately with a valid checksum');
for (const r of qaRows) {
  const nudgeTopic = r[col('nudge_topic')].toLowerCase();
  const gain = expectedScore(`${nudgeTopic}_post`) - expectedScore(`${nudgeTopic}_pre`);
  assert(['a_pre', 'b_pre', 'a_post', 'b_post'].every(f => Number(r[col(`${f}_score`)]) === expectedScore(f)) && Number(r[col('nudge_gain')]) === gain && r[col('nudge_first')] === String(r[col('sequence')].startsWith('A')),
    `Scorer: ${r[col('participant_id')]} (${r[col('sequence')]}) scores and Nudge gain match the key`);
}
const m01 = rows.filter(r => r[col('participant_id')] === 'P01');
assert(m01.length === 2 && m01.some(r => r[col('replaced')] === 'true' && r[col('status')] === 'superseded') && m01.every(r => r[col('a_pre_score')] === '' && r[col('b_pre_score')] === '') && !m01.some(r => r[col('duplicate')] === 'true'), 'Scorer: the stopped, unsubmitted form is unscored; the restart is not a duplicate');
assert(report.includes('PRIMARY #20 ANALYSIS: UNLOCKED') && report.includes('Candidate primary, protocol v2.1') && report.includes('Candidate primary, Card 2.2') && !/\b(holds|breaks)\b/i.test(report.replace('labelled “holds” or “breaks”', '')), 'Scorer report: both #20 denominators, marked UNLOCKED, no holds/breaks verdict');
const tampered = JSON.parse(fs.readFileSync(exports[0].file, 'utf8'));
tampered.records[0].final_choice = 'chatgpt';
fs.writeFileSync(path.join(TMP, 'tampered.json'), JSON.stringify(tampered));
execFileSync('node', [scorer, '--out', path.join(TMP, 'tampered-out'), path.join(TMP, 'tampered.json')], { encoding: 'utf8' });
const [tHead, tRow] = readCsv(path.join(TMP, 'tampered-out'));
assert(tRow[tHead.indexOf('checksum_ok')] === 'false', 'Scorer: an edited record fails its checksum');

// ── 5. Unchanged entries, and nothing left the app ──
{
  const { context, page } = await newPage({ width: 1280, height: 800 });
  await page.goto(BASE, { waitUntil: 'networkidle' });
  assert(norm(await page.locator('h1').first().innerText()) === 'Financial decisions study' && await page.getByText('Before you begin').isVisible() && await page.title() === 'Financial decisions study', '/ opens the public study link (this build serves only Study B)');
  await page.goto(`${BASE}link-test?p=999`, { waitUntil: 'networkidle' });
  assert((await page.locator('body').innerText()).includes('This page doesn’t exist') && await page.evaluate(() => localStorage.getItem('nudge-study-b-v1') === null), 'Other paths (the product, Study A) are not part of this build and touch no study storage');
  await context.close();
}
assert(errors.length === 0, `no page or console errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);
assert(offsite.length === 0, `only same-origin GETs for app files: no JSON, posts or other sites${offsite.length ? `: ${offsite.join(' | ')}` : ''}`);
await browser.close();
fs.rmSync(TMP, { recursive: true, force: true });
fs.writeFileSync(path.join(HERE, 'results.json'), JSON.stringify({ base: BASE, passed: checks.length, checks }, null, 2));
console.log(`\nPASSED ${checks.length} checks`);
