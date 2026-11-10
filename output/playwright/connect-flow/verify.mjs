// Connect flow: behavior, study-event and regression checks for the desktop web prototype (1440 and 1280).
// Usage (dev server on 127.0.0.1:4173, e.g. `npx vite --port 4173`):
//   npm i --no-save playwright         (or set PLAYWRIGHT_PATH to an existing playwright/index.mjs)
//   node output/playwright/connect-flow/verify.mjs [baseURL]
// Writes results.json next to this file. When before/ and after/ captures exist (capture.mjs), it also
// pixel-diffs the screens this change must leave untouched.
import fs from 'node:fs';
import path from 'node:path';

const { chromium } = await import(process.env.PLAYWRIGHT_PATH ?? 'playwright');
const BASE = process.argv[2] ?? 'http://127.0.0.1:4173/';
const HERE = path.dirname(new URL(import.meta.url).pathname);
const LOG_KEY = 'nudge-linking-study-v1';
const SESSION_KEY = 'nudge-linking-session-v2';
const INSTITUTIONS = ['American Express', 'Amex', 'Bank of America', 'Capital One', 'Charles Schwab', 'Schwab', 'Chase', 'Citi', 'Discover', 'Fidelity', 'PNC', 'Wells Fargo'];
const EVENT_NAMES = new Set(['onboarding_started', 'consent_variant_assigned', 'get_started_selected', 'choice_intro_continued', 'connect_option_selected', 'demo_option_selected', 'intro_continued', 'provider_selected', 'consent_viewed', 'continue_to_authorization_clicked', 'continue_to_authorization_repeated', 'consent_abandoned', 'connection_skipped', 'step_back', 'prototype_reveal_shown', 'demo_continue_selected', 'demo_account_selected', 'demo_setup_completed', 'authorization_handoff_shown', 'authorization_handoff_continued', 'authorization_handoff_cancelled', 'view_study_started', 'separate_view_selected', 'unified_view_selected', 'view_study_skipped', 'support_study_started', 'understand_support_selected', 'automate_support_selected', 'support_study_skipped']);
const PREFACE_TITLE = 'Before we begin…';
const PREFACE_BODY = 'Two quick choices about how you’d use Nudge. Pick what feels most useful, or skip if you’re unsure.';
const VIEW_TITLE = 'Choose how you’d like to view your finances';
const SUPPORT_TITLE = 'How would you like Nudge to help?';

const checks = [];
const errors = [];
const external = [];
const assert = (ok, label) => { if (!ok) throw new Error(`FAILED: ${label}`); checks.push(label); };
const norm = text => (text ?? '').replace(/\s+/g, ' ').trim();
const browser = await chromium.launch({ channel: 'chrome' });

async function open(query = '', viewport = { width: 1280, height: 800 }) {
  const context = await browser.newContext({ viewport, acceptDownloads: true });
  const page = await context.newPage();
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('request', r => { const u = r.url(); if (!u.startsWith(BASE) && !u.startsWith('data:') && !u.startsWith('blob:')) external.push(u); });
  await page.goto(BASE + query, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  return { context, page };
}
const button = (page, name) => page.getByRole('button', { name, exact: true });
const settle = page => page.waitForTimeout(600); // the flow ignores clicks for 500ms after each step change
const h1 = async page => norm(await page.locator('main h1').first().innerText());
const focusedIsH1 = page => page.evaluate(() => document.activeElement?.tagName === 'H1');
const study = page => page.evaluate(([logKey, sessionKey]) => {
  const session = JSON.parse(sessionStorage.getItem(sessionKey) ?? 'null');
  const log = JSON.parse(localStorage.getItem(logKey) ?? 'null');
  return { session, log, events: session && log ? log[session.sessionId]?.events ?? [] : [] };
}, [LOG_KEY, SESSION_KEY]);
const named = (events, name) => events.filter(e => e.event === name);
const box = locator => locator.boundingBox();
async function pageText(page) { return norm(await page.locator('body').innerText()); }
async function noOverflow(page, label) {
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${label}: no horizontal page overflow`);
}
async function inViewport(page, locator, label) {
  const b = await box(locator);
  const vp = page.viewportSize();
  assert(b && b.y >= 0 && b.y + b.height <= vp.height + 1 && b.x >= 0 && b.x + b.width <= vp.width + 1, `${label}: visible without scrolling`);
}
async function targets(page, label) {
  const small = await page.evaluate(() => [...document.querySelectorAll('.link-page button, .link-page .provider, .link-page summary')]
    .filter(el => el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden')
    .map(el => ({ text: el.textContent.trim().slice(0, 30), h: el.getBoundingClientRect().height }))
    .filter(t => t.h < 44));
  assert(small.length === 0, `${label}: every control has a 44px target${small.length ? ` (${JSON.stringify(small)})` : ''}`);
}
// Rendered text contrast (WCAG AA 4.5:1) for every text node in the flow, against its painted background.
async function contrast(page, label) {
  // Wait for finite transitions (e.g. a button enabling); the intro's looping connector animation never ends.
  await page.waitForFunction(() => document.getAnimations().every(a => a.playState !== 'running' || a.effect?.getTiming().iterations === Infinity));
  const low = await page.evaluate(() => {
    const parse = value => {
      const n = value.match(/[\d.]+/g)?.map(Number) ?? [];
      if (value.startsWith('color(srgb')) return { r: n[0] * 255, g: n[1] * 255, b: n[2] * 255, a: n[3] ?? 1 };
      return { r: n[0], g: n[1], b: n[2], a: n[3] ?? 1 };
    };
    const lum = ({ r, g, b }) => [r, g, b].map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
    const background = el => {
      for (let node = el; node; node = node.parentElement) {
        const c = parse(getComputedStyle(node).backgroundColor);
        if (c.a > 0.5) return c;
      }
      return { r: 255, g: 255, b: 255 };
    };
    const out = [];
    const walker = document.createTreeWalker(document.querySelector('.link-page'), NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const el = walker.currentNode.parentElement;
      if (!walker.currentNode.textContent.trim() || !el.getClientRects().length || el.closest('.sr-only, [aria-hidden="true"]')) continue;
      const style = getComputedStyle(el);
      if (style.visibility === 'hidden' || Number(style.opacity) === 0) continue;
      const [a, b] = [lum(parse(style.color)), lum(background(el))];
      const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      if (ratio < 4.5) out.push(`${walker.currentNode.textContent.trim().slice(0, 24)} ${ratio.toFixed(2)}`);
    }
    return out;
  });
  assert(low.length === 0, `${label}: text contrast at least 4.5:1${low.length ? ` (${low.join(' | ')})` : ''}`);
}
// At the default state the content fits the card: the footer sits on the card's bottom edge, not stuck over content.
async function cardFits(page, label) {
  const fits = await page.evaluate(() => {
    const card = document.querySelector('.link-card').getBoundingClientRect();
    const foot = document.querySelector('.link-card-foot').getBoundingClientRect();
    const body = document.querySelector('.link-card-body');
    return card.bottom - foot.bottom <= 1.5 && card.bottom <= innerHeight + 1 // 1px card border below the footer
      && body.scrollHeight <= body.clientHeight + 1; // nothing hidden in the body at default
  });
  assert(fits, `${label}: content fits the card and the footer is in view`);
}
// The header's "Demo · Sample data" label: hidden before the reveal in study sessions only.
const demoTag = page => page.evaluate(() => { const tag = document.querySelector('.topbar .demo-tag'); return !!tag && getComputedStyle(tag).display !== 'none'; });
// Expanded Details is fully readable inside the card's scrolling body, and the footer does not move.
async function detailsReadable(page, label) {
  const foot = async () => page.locator('.link-card-foot').boundingBox();
  const before = await foot();
  await page.getByText('Details: why each item is needed').click();
  await page.waitForTimeout(300);
  const r = await page.evaluate(() => {
    const body = document.querySelector('.link-card-body');
    body.scrollTo(0, body.scrollHeight);
    const last = document.querySelector('.link-details > p').getBoundingClientRect();
    return { last: last.bottom, body: body.getBoundingClientRect().bottom, foot: document.querySelector('.link-card-foot').getBoundingClientRect().top };
  });
  const after = await foot();
  assert(r.last <= r.body && r.last <= r.foot - 8 && Math.abs(before.y - after.y) < 1 && Math.abs(before.height - after.height) < 1, `${label}: expanded Details readable above a stable footer`);
  await page.getByText('Details: why each item is needed').click();
  await page.evaluate(() => document.querySelector('.link-card-body').scrollTo(0, 0));
}
// Study sessions read like the product until the authorization decision: no demo, sample or prototype wording.
const PRE_DECISION_WORDS = /\bdemo\b|sample|prototype|fictional/i;
async function productCopy(page, label) {
  const text = await page.locator('body').innerText();
  const hit = text.match(PRE_DECISION_WORDS);
  assert(!hit && !(await demoTag(page)), `${label}: no demo, sample or prototype wording${hit ? ` (found “${text.slice(Math.max(0, hit.index - 30), hit.index + 20)}”)` : ''}`);
}
const handoffDialog = page => page.getByRole('dialog', { name: /^Continue to / });
async function continueHandoff(page) {
  await page.waitForTimeout(450);
  await handoffDialog(page).getByRole('button', { name: 'Continue', exact: true }).click();
  await page.locator('main h1', { hasText: 'end of the simulated connection flow' }).waitFor();
  await settle(page);
}
// Study sessions: Get started, the preface and #19 and #10 (each shown only until done), then the Connect intro.
async function throughChoices(page, view = 'Combined view', support = 'Understand & decide') {
  await button(page, 'Get started').click();
  await settle(page);
  if (await h1(page) === PREFACE_TITLE) { await button(page, 'Continue').click(); await settle(page); }
  for (const [title, option] of [[VIEW_TITLE, view], [SUPPORT_TITLE, support]]) {
    if (await h1(page) !== title) continue;
    if (option) { await page.getByRole('radio', { name: option }).check(); await button(page, 'Continue').click(); } else await button(page, 'Skip').click();
    await settle(page);
  }
}
async function truthful(page, label) {
  const text = (await pageText(page)).toLowerCase();
  assert(!/account (is|was|has been) connected|connected successfully|successfully linked|bank-level|encrypt|secured by|plaid/.test(text), `${label}: no false connection or security claims`);
}
async function noCredentialFields(page, label) {
  const n = await page.locator('input[type=password], input[type=email], input[autocomplete*=password], input[name*=user i], input[name*=pass i]').count();
  assert(n === 0, `${label}: no credential fields`);
}

// 1. Existing demo path, financial logic and Connect entry (no study).
{
  const { context, page } = await open();
  assert(norm(await page.locator('h1').innerText()) === 'Understand your money while you decide', 'Entry: headline unchanged');
  assert(norm(await page.locator('.connect-intro .lede').innerText()) === 'See your accounts together, notice what’s coming up, and compare your choices before you pay.', 'Entry: lede says why aggregation matters');
  await inViewport(page, button(page, 'Connect your accounts'), 'Entry: Connect your accounts');
  await inViewport(page, button(page, 'Explore with demo data'), 'Entry: Explore with demo data');
  assert(await page.evaluate(() => getComputedStyle(document.querySelector('.connect-choices .btn-primary')).backgroundColor) === 'rgb(91, 76, 181)', 'Entry: primary action keeps the Connect violet');
  assert(norm(await page.locator('.consent').innerText()) === 'Demo data uses sample accounts for Alex, a fictional person. No bank login required.', 'Entry: demo disclosure');
  assert(await page.locator('.source-list li').count() === 4, 'Entry: four demo sources retained');
  await button(page, 'Explore with demo data').click();
  assert(await page.getByRole('button', { name: /Connecting \d of 4/ }).isDisabled(), 'Demo path: existing source-by-source connection runs');
  await button(page, 'Continue').waitFor({ timeout: 10000 });
  assert((await h1(page)).includes('Your demo accounts are connected'), 'Demo path: existing connected state');
  await button(page, 'Continue').click();
  await page.locator('#overview-title').waitFor();
  const overview = await pageText(page);
  assert(overview.includes('$540') && overview.includes('$485') && overview.includes('$5 short'), 'Overview: $540 checking, $485 statement, $5 short');
  assert(await page.evaluate(() => localStorage.getItem('nudge-linking-study-v1') === null && sessionStorage.getItem('nudge-linking-session-v2') === null), 'Outside a study nothing is recorded');
  await button(page, 'Not this month').click();
  assert((await pageText(page)).includes('a full payment would leave $55 before payday'), 'Overview: excluding the phone bill recalculates to $55');
  await page.locator('.overview-upcoming').getByRole('button', { name: 'Change' }).click();
  await page.locator('.overview-upcoming').getByRole('button', { name: 'Yes, include it' }).click();
  assert((await pageText(page)).includes('$5 short'), 'Overview: confirming the bill restores $5 short');
  await button(page, 'Review decision').click();
  await button(page, 'Explore my options').click();
  await page.locator('#workspace-title').waitFor();
  await page.getByRole('radio', { name: /Option A/ }).check();
  assert(await page.locator('.actionbar .btn-primary').isDisabled(), 'Compare: paying in full (−$5) cannot be simulated');
  assert(norm(await page.locator('.actionbar p').innerText()) === 'Cannot simulate: −$5 before payday.', 'Compare: below-zero guard message');
  await button(page, 'Try a different amount').click();
  await page.getByLabel('Payment amount').fill('20');
  assert((await pageText(page)).includes('At least the $35 minimum.'), 'Compare: custom amount below the minimum is rejected');
  await page.getByLabel('Payment amount').fill('340');
  await page.getByRole('radio', { name: /Option B/ }).check();
  const b340 = norm(await page.locator('.option').nth(1).innerText());
  assert(b340.includes('$140') && b340.includes('$145'), 'Compare: $340 gives $140 before payday and $145 unpaid');
  await button(page, 'Use suggested $280').click();
  await page.getByRole('radio', { name: /Option B/ }).check();
  await button(page, 'Review $280').click();
  await button(page, 'Simulate payment').click();
  const done = norm(await page.locator('.review-dialog').innerText());
  assert(done.includes('Demo payment completed') && done.includes('$260') && done.includes('$200') && done.includes('$205') && done.includes('No money moved'), 'Completion: $280 leaves $260 now, $200 before payday, $205 unpaid; no money moved');
  await button(page, 'Done').click();
  await page.locator('.page-nav').getByRole('button', { name: 'Overview' }).click();
  assert((await pageText(page)).includes('$205 remains unpaid'), 'Overview after simulation: $205 remains unpaid');
  await page.getByRole('button', { name: 'Reset demo' }).click();
  assert(await button(page, 'Connect your accounts').isVisible(), 'Reset returns to the Connect entry');
  await context.close();
}

// 2. Study, variant A: welcome → #19 → #10 → intro → picker → consent → reveal → demo setup → Overview.
let consentEssentialsA = '';
let introTextA = '';
let studyPage = null;
let ctaStudyA = null;
const essentials = async page => norm(await page.locator('.access-grid').innerText()) + ' | ' + norm(await page.locator('.access-permissions').innerText()) + ' | ' + norm(await page.locator('.link-details').textContent());
const rows = page => page.locator('.provider-list .provider-text strong').allInnerTexts();
const startFlow = async page => {
  if (await button(page, 'Get started').count()) await throughChoices(page);
  else { await button(page, 'Connect your accounts').click(); await settle(page); }
  await button(page, 'Choose your bank').click(); await settle(page);
};
{
  const { page } = await open('?experiment=linking&variant=A');
  studyPage = page;
  await productCopy(page, 'Study entry');
  assert(norm(await page.locator('h1').innerText()) === 'Understand your money while you decide' && norm(await page.locator('.connect-intro .lede').innerText()) === 'Know what’s coming up before payday, and how a card payment fits in.', 'Study welcome: the core proposition and one neutral sentence');
  assert(await button(page, 'Get started').isVisible() && await button(page, 'Connect your accounts').count() === 0 && await button(page, 'Explore without connecting').count() === 0 && await button(page, 'Skip').count() === 0 && await page.locator('.consent').count() === 0, 'Study welcome: Get started only; no connection request, Skip or demo disclosure');
  const worksWith = await page.locator('.source-list .source-text').allInnerTexts();
  assert(norm(await page.locator('.connect-sources h2').innerText()) === 'What Nudge works with' && JSON.stringify(worksWith.map(norm)) === JSON.stringify(['Checking accounts Balances and activity', 'Credit cards Statements and due dates', 'Bills Upcoming expenses', 'Paychecks Income timing']), 'Study welcome: “What Nudge works with” panel, four plain rows');
  assert(!/together|combined|connect/i.test(norm(await page.locator('.connect--warm').innerText())), 'Study welcome: no “together”, combined-view or connection wording');
  let s = await study(page);
  assert(s.session?.variant === 'A' && s.session.assignment === 'url', 'Study A: variant fixed by link');
  assert(s.events.map(e => e.event).join() === 'onboarding_started,consent_variant_assigned', 'Study A: session start recorded once');

  // The preface, once, then #19.
  await button(page, 'Get started').click();
  await settle(page);
  assert(await h1(page) === PREFACE_TITLE && await focusedIsH1(page) && norm(await page.locator('.link-lede').innerText()) === PREFACE_BODY, 'Get started leads to “Before we begin”: heading and one sentence, focused');
  assert(JSON.stringify(await page.locator('main button').allInnerTexts().then(t => t.map(norm).filter(Boolean))) === '["Continue"]' && await page.locator('.link-card').count() === 1 && await button(page, 'Continue').isEnabled(), 'Preface: one card and one Continue, active at once (no waiting, no auto-advance)');
  const prefaceArt = await page.locator('.preface-art').evaluate(art => ({ hidden: art.getAttribute('aria-hidden'), cards: art.querySelectorAll('.preface-card').length, loops: art.getAnimations({ subtree: true }).filter(a => a.effect.getTiming().iterations === Infinity && a.playState === 'running').length, text: art.innerText.trim() }));
  assert(prefaceArt.hidden === 'true' && prefaceArt.cards === 2 && prefaceArt.loops === 2 && prefaceArt.text === '', 'Preface: a small decorative loop (two cards around the Nudge fold), hidden from assistive tech, no text');
  assert(!(await demoTag(page)), 'Preface: header demo label hidden');
  await productCopy(page, 'Preface');
  await targets(page, 'Preface'); await contrast(page, 'Preface');
  await button(page, 'Continue').click();
  await settle(page);
  assert(named((await study(page)).events, 'choice_intro_continued').length === 1, 'Event: choice_intro_continued');
  assert(await h1(page) === VIEW_TITLE && await focusedIsH1(page) && norm(await page.locator('.link-lede').innerText()) === 'Before making an upcoming payment, which view would you prefer?', '#19 follows Get started: title and one context sentence, focused');
  assert(!(await demoTag(page)), '#19: header demo label hidden');
  await productCopy(page, '#19');
  s = await study(page);
  const started19 = named(s.events, 'view_study_started');
  const titles19 = await page.locator('.choice-text strong').allInnerTexts();
  assert(named(s.events, 'get_started_selected').length === 1 && started19.length === 1 && started19[0].metadata.order === titles19.map(t => (t === 'Combined view' ? 'unified' : 'separate')).join('-'), '#19: Get started and #19 start recorded, with the left/right order');
  assert(titles19.length === 2 && titles19.includes('Combined view') && titles19.includes('Separate views') && norm(await page.locator('.choice-options').innerText()).includes('See your accounts together.') && norm(await page.locator('.choice-options').innerText()).includes('View one account at a time.'), '#19: two options, one short sentence each');
  const previews19 = await page.locator('.choice-option').evaluateAll(cards => cards.map(card => {
    const preview = card.querySelector('.choice-preview');
    const amounts = [...preview.innerText.matchAll(/\$\d+|Oct \d+/g)].map(m => m[0]).sort();
    return { title: card.querySelector('.choice-text strong').textContent, hidden: preview.getAttribute('aria-hidden'), example: preview.innerText.startsWith('Example'), amounts, bill: preview.innerText.includes('about $60'),
      windows: [...preview.querySelectorAll('.vp-window')].map(w => w.querySelector('.vp-bar').textContent.trim()), sections: preview.querySelectorAll('.vp-section').length,
      h: Math.round(preview.getBoundingClientRect().height), frame: Math.round(preview.querySelector('.vp').getBoundingClientRect().height) };
  }));
  const combined = previews19.find(p => p.title === 'Combined view'), separate = previews19.find(p => p.title === 'Separate views');
  assert(previews19.every(p => p.hidden === 'true' && p.example && p.bill && JSON.stringify(p.amounts) === '["$485","$540","$60","Oct 23"]'), '#19: both previews show exactly the same facts (checking $540, statement $485, phone bill about $60, due Oct 23), marked as an example');
  assert(JSON.stringify(combined.windows) === '["All accounts"]' && combined.sections === 3, '#19 Combined: one dashboard under one heading, with checking, credit card and upcoming sections');
  assert(JSON.stringify(separate.windows) === '["Checking","Credit card"]' && separate.sections === 4 && !separate.windows.includes('All accounts'), '#19 Separate: one screen per account, no unified heading');
  assert(combined.h === separate.h && combined.frame === separate.frame, '#19: previews the same size');
  const [card0, card1] = await Promise.all([0, 1].map(i => page.locator('.choice-option').nth(i).boundingBox()));
  assert(Math.abs(card0.width - card1.width) < 1 && Math.abs(card0.height - card1.height) < 1 && Math.abs(card0.y - card1.y) < 1, '#19: the two cards are the same size and aligned');
  assert(await button(page, 'Continue').isDisabled() && await button(page, 'Skip').isVisible(), '#19: Continue needs a choice; Skip is available');
  await page.locator('.choice-option', { hasText: 'Separate views' }).locator('.choice-preview').click();
  assert(await page.getByRole('radio', { name: 'Separate views' }).isChecked() && await page.locator('.choice-option.is-selected').count() === 1, '#19: the whole card selects, with a selected state');
  await page.locator('.choice-option', { hasText: 'Combined view' }).click();
  assert(named((await study(page)).events, 'unified_view_selected').length === 0, '#19: nothing recorded before Continue');
  await targets(page, '#19'); await contrast(page, '#19 with a selection');
  await button(page, 'Continue').dblclick();
  await page.waitForTimeout(300);
  s = await study(page);
  const choice19 = named(s.events, 'unified_view_selected');
  assert(choice19.length === 1 && choice19[0].step === 'view_choice' && choice19[0].metadata.position === (titles19[0] === 'Combined view' ? 'left' : 'right') && choice19[0].metadata.changes === 1 && choice19[0].metadata.ms > 0 && choice19[0].metadata.order === started19[0].metadata.order, '#19: one choice event with position, order, changes and time');

  // #10: the decision-support choice.
  assert(await h1(page) === SUPPORT_TITLE && norm(await page.locator('.link-lede').innerText()) === 'Your credit card payment is due before your next paycheck. How would you like to handle it?', '#10 follows #19 (a double-click on Continue does not skip it)');
  await settle(page);
  assert(!(await demoTag(page)), '#10: header demo label hidden');
  await productCopy(page, '#10');
  s = await study(page);
  const started10 = named(s.events, 'support_study_started');
  const titles10 = await page.locator('.choice-text strong').allInnerTexts();
  assert(started10.length === 1 && started10[0].metadata.order === titles10.map(t => (t === 'Understand & decide' ? 'understand' : 'automate')).join('-'), '#10: start recorded with the left/right order');
  assert(titles10.length === 2 && titles10.includes('Understand & decide') && titles10.includes('Automate for me') && norm(await page.locator('.choice-options').innerText()).includes('Explore the options and make the decision yourself.') && norm(await page.locator('.choice-options').innerText()).includes('Let Nudge handle the decision based on your preferences.'), '#10: two options, one short sentence each');
  assert(await button(page, 'Continue').isDisabled(), '#10: Continue needs a choice');
  // Two interaction models: Nudge explains and the user decides, or Nudge acts on earlier rules and reports back.
  const previews10 = await page.locator('.choice-option').evaluateAll(cards => cards.map(card => {
    const preview = card.querySelector('.choice-preview');
    const text = card.querySelector('.choice-text').getBoundingClientRect(), box = preview.getBoundingClientRect();
    const loops = [...new Set(preview.getAnimations({ subtree: true }).filter(a => a.effect.getTiming().iterations === Infinity).map(a => a.effect.getTiming().duration))];
    return { title: card.querySelector('.choice-text strong').textContent, textAbove: text.bottom <= box.top, size: `${Math.round(box.width)}x${Math.round(box.height)}`,
      card: `${Math.round(card.getBoundingClientRect().width)}x${Math.round(card.getBoundingClientRect().height)}`, overflow: getComputedStyle(preview).overflow,
      text: preview.innerText.replace(/\s+/g, ' ').trim(), loops };
  }));
  const understand = previews10.find(c => c.title === 'Understand & decide'), automate = previews10.find(c => c.title === 'Automate for me');
  assert(previews10.every(c => c.textAbove && c.overflow === 'hidden') && understand.size === automate.size && understand.card === automate.card, '#10: titles and descriptions above the previews; previews and cards the same size; animation contained');
  assert(previews10.every(c => c.loops.length === 1 && c.loops[0] >= 5000 && c.loops[0] <= 7000), `#10: both previews loop subtly, 5–7 s per cycle (${previews10.map(c => c.loops.join('/')).join(', ')} ms)`);
  assert(['Compare your options', 'Pay in full $485', 'Cash left: −$5', 'Pay partially $280', 'Keep a cash buffer', 'Why this matters Paying more now leaves less cash before payday.', 'You make the final choice'].every(t => understand.text.includes(t)), '#10 Understand: two options with their cash-flow effect, a term, why it matters, and the user’s choice');
  assert(['Nudge Agent', 'Payment due soon', 'Card balance: $485', 'Checking your rules', 'Preserve a $200 cash buffer', 'Payment sent', '$280 paid automatically', 'No manual action needed'].every(t => automate.text.includes(t)), '#10 Automate: detects the payment, checks the $200 buffer rule, pays $280 and reports it sent');
  assert(!/review|approve|confirm|choose|decide|plan ready|scheduled/i.test(automate.text), '#10 Automate: no review, approve, confirm or choose step between detection and execution');
  const term = page.locator('.sp-term');
  const tip = page.locator('.sp-tip');
  const tipShown = () => tip.evaluate(el => Number(getComputedStyle(el).opacity) === 1);
  assert(await term.evaluate(el => getComputedStyle(el).textDecorationStyle === 'dotted') && await term.getAttribute('aria-describedby') === 'sp-term-tip' && await tip.getAttribute('role') === 'tooltip' && norm(await tip.textContent()) === 'Money you keep aside so bills before payday are covered.', '#10 Understand: “cash buffer” is a dotted term described by a real tooltip');
  await term.hover();
  await page.waitForTimeout(150);
  assert(await tipShown(), '#10: hovering the term shows the explanation');
  await page.mouse.move(0, 0);
  await term.focus();
  await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Tab');
  await page.waitForTimeout(150);
  assert(await page.evaluate(() => document.activeElement?.classList.contains('sp-term')) && await tipShown(), '#10: keyboard focus on the term shows the explanation');
  await page.keyboard.press('Escape');
  await page.locator('.choice-option', { hasText: 'Automate for me' }).locator('.choice-preview').click();
  assert(await page.getByRole('radio', { name: 'Automate for me' }).isChecked() && named((await study(page)).events, 'automate_support_selected').length === 0, '#10: the whole card, preview included, selects; nothing recorded before Continue');
  await page.locator('.choice-option', { hasText: 'Understand & decide' }).locator('.sp-term').click();
  assert(await page.getByRole('radio', { name: 'Understand & decide' }).isChecked(), '#10: clicking the term inside the card still selects that card');
  const shift = await page.locator('.choice-option').evaluateAll(async cards => {
    const at = () => cards.map(c => { const r = c.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round).join(','); }).join('|');
    const first = at(); await new Promise(r => setTimeout(r, 1700)); return first === at();
  });
  assert(shift, '#10: the animations never move the cards');
  await page.getByRole('radio', { name: 'Automate for me' }).focus();
  await page.keyboard.press('Space');
  await page.keyboard.press(titles10[0] === 'Automate for me' ? 'ArrowRight' : 'ArrowLeft');
  assert(await page.getByRole('radio', { name: 'Understand & decide' }).isChecked(), '#10: keyboard selects and moves the choice');
  await targets(page, '#10'); await contrast(page, '#10 with a selection');
  await button(page, 'Continue').click();
  await settle(page);
  s = await study(page);
  const choice10 = named(s.events, 'understand_support_selected');
  assert(choice10.length === 1 && choice10[0].step === 'support_choice' && choice10[0].metadata.position === (titles10[0] === 'Understand & decide' ? 'left' : 'right') && choice10[0].metadata.order === started10[0].metadata.order && named(s.events, 'automate_support_selected').length === 0, '#10: one choice event with position and order');

  assert(await h1(page) === 'Bring your accounts together' && await focusedIsH1(page), 'Intro (#18) follows #10: heading shown and focused');
  introTextA = norm(await page.locator('.link-card').innerText());
  assert(!(await demoTag(page)), 'Study intro: header demo label hidden before the reveal');
  assert(JSON.stringify(await page.locator('.link-intro-steps strong').allInnerTexts()) === JSON.stringify(['Choose your bank', 'Review access', 'Sign in with your bank']), 'Intro: three-step explanation');
  await productCopy(page, 'Study intro');
  assert(!introTextA.includes('Connecting is optional'), 'Intro: no separate “optional” note; the secondary action carries it');
  const introCard = await page.locator('.link-card').boundingBox();
  assert(introCard.height >= 580 && introCard.height <= 660, `Intro: card sized by its content (${Math.round(introCard.height)}px)`);
  await cardFits(page, 'Intro');
  assert(await page.locator('.link-card-wide .link-illustration-stage .link-illustration').count() === 1, 'Intro: wider card, illustration on its own stage');
  assert(await page.locator('.link-illustration').getAttribute('aria-hidden') === 'true', 'Intro: illustration is decorative');
  assert(await button(page, 'Choose your bank').isVisible() && await button(page, 'Explore without connecting').isVisible() && await button(page, 'Back').isVisible(), 'Intro: primary, explore and back actions');
  assert(named((await study(page)).events, 'connect_option_selected').length === 0, 'Study: no connection was asked for before the intro');
  await button(page, 'Choose your bank').click();
  await settle(page);
  assert(await h1(page) === 'Choose your bank' && await focusedIsH1(page), 'Picker: heading shown and focused');
  assert(Math.abs((await page.locator('.link-card').boundingBox()).y - introCard.y) < 1, 'Intro and picker cards share the same top edge');
  await productCopy(page, 'Study picker');
  assert(!(await demoTag(page)), 'Study picker: header demo label hidden');
  assert(named((await study(page)).events, 'intro_continued').length === 1, 'Event: intro_continued');
  assert(JSON.stringify(await rows(page)) === JSON.stringify(['American Express', 'Bank of America', 'Capital One', 'Chase', 'Wells Fargo']), 'Picker: only five popular institutions before searching');
  assert(norm(await page.locator('.link-caption').innerText()) === 'POPULAR', 'Picker: popular list labeled');
  const logos = await page.locator('.provider').evaluateAll(rows => rows.map(row => { const logo = row.querySelector('.institution-logo'); const img = logo?.querySelector('img'); return { hidden: logo?.getAttribute('aria-hidden'), size: Math.round(logo?.getBoundingClientRect().width ?? 0), src: img ? new URL(img.src).pathname : null, loaded: img ? img.complete && img.naturalWidth > 0 : null, fallback: !!logo?.querySelector('svg') }; }));
  assert(logos.length === 5 && logos.every(l => l.hidden === 'true' && l.size === 44)
    && JSON.stringify(logos.map(l => l.src)) === JSON.stringify(['/assets/institutions/american-express.svg', '/assets/institutions/bank-of-america.svg', null, '/assets/institutions/chase.svg', '/assets/institutions/wells-fargo.svg'])
    && logos.every(l => l.src ? l.loaded : l.fallback), 'Picker: local logos load for four popular institutions; Capital One keeps the generic icon; all 44 px and decorative');
  assert(await page.locator('main input[type=checkbox]').count() === 0 && await page.locator('.link-aside, aside').count() === 0, 'Picker: no account-type checkboxes or sidebar');
  assert(await button(page, 'Continue').isDisabled(), 'Picker: Continue needs a choice');
  const pickerText = async () => (await pageText(page)).toLowerCase();
  assert(await page.locator('.link-card-note').count() === 0 && !/prototype|partnership|selected/.test(await pickerText()), 'Picker: no status note, disclaimer or prototype label');
  await page.getByLabel('Search institutions').fill('amex');
  assert(JSON.stringify(await rows(page)) === '["American Express"]', 'Search: alias “amex” finds American Express');
  await page.getByLabel('Search institutions').fill('SCHWAB');
  assert(JSON.stringify(await rows(page)) === '["Charles Schwab"]', 'Search: case-insensitive, beyond the popular list');
  assert(await page.locator('.provider .institution-logo svg').count() === 1 && await page.locator('.provider .institution-logo img').count() === 0, 'Search: an institution without a logo shows the generic icon');
  await page.getByLabel('Search institutions').fill('discover');
  assert(await page.locator('.provider .institution-logo img').evaluate(img => img.complete && img.naturalWidth > 0 && new URL(img.src).pathname === '/assets/institutions/discover.svg'), 'Search: searchable institutions show their logo too');
  await page.getByLabel('Search institutions').fill('zzz');
  assert((await pageText(page)).includes('No matches for “zzz”.') && await button(page, 'Clear search').isVisible() && !/prototype/.test(await pickerText()), 'Search: no-results state with Clear search, no prototype label');
  await button(page, 'Clear search').click();
  assert((await rows(page)).length === 5 && await page.evaluate(() => document.activeElement?.id === 'provider-search'), 'Clear search restores the popular list and focuses search');
  await page.getByRole('radio', { name: 'Chase', exact: true }).check();
  assert(await page.locator('.provider.is-selected').count() === 1 && await button(page, 'Continue').isEnabled() && await page.locator('.link-card-note').count() === 0, 'Picker: radio and Continue show the choice, no status text');
  await page.getByLabel('Search institutions').fill('pnc');
  await page.getByRole('radio', { name: 'PNC', exact: true }).check();
  assert(await page.getByRole('radio', { name: 'PNC', exact: true }).isChecked() && await page.locator('main input[type=radio]:checked').count() === 1, 'Picker: one institution at a time; a new choice replaces the old');
  await page.getByLabel('Search institutions').fill('');
  assert(await page.locator('main input[type=radio]:checked').count() === 0, 'Picker: no stale selection in the popular list');
  await page.getByRole('radio', { name: 'Capital One', exact: true }).focus();
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowDown');
  assert(await page.getByRole('radio', { name: 'Chase', exact: true }).isChecked(), 'Keyboard: arrow keys move the choice');
  s = await study(page);
  const providerEvents = s.events.filter(e => e.event.startsWith('provider_'));
  assert(providerEvents.length === 4 && providerEvents.every(e => JSON.stringify(e.metadata) === '{"selectedCount":1}'), 'Provider events carry no institution, one per change');

  // Double-click guard: the second click must not land on the consent CTA.
  await button(page, 'Continue').dblclick();
  await page.waitForTimeout(300);
  assert(await h1(page) === 'Review access for Chase', 'Consent: “Review access for {Institution}”');
  const accent = await page.locator('.link-title-accent').evaluate(el => ({ text: el.textContent, color: getComputedStyle(el).color, weight: getComputedStyle(el).fontWeight, size: getComputedStyle(el.parentElement).fontSize }));
  assert(accent.text === 'Chase' && accent.color === 'rgb(91, 76, 181)' && accent.weight === '600' && accent.size === '26px', 'Consent: 26px title, only the institution name in violet and heavier');
  assert(await page.locator('.consent-head .institution-logo img').evaluate(img => img.complete && img.naturalWidth > 0 && new URL(img.src).pathname === '/assets/institutions/chase.svg'), 'Consent: the chosen institution’s logo beside the title');
  assert(named((await study(page)).events, 'continue_to_authorization_clicked').length === 0, 'Double-click on Continue does not trigger the consent CTA');
  await settle(page);
  assert(await page.locator('.link-card').getAttribute('data-variant') === 'A', 'Consent: variant A rendered');
  assert(await page.getByRole('heading', { name: 'How access would work' }).count() === 0, 'Consent A: no additional trust section');
  const grid = await page.locator('.access-grid strong').allInnerTexts();
  assert(JSON.stringify(grid) === JSON.stringify(['Account balances', 'Recent transactions', 'Credit card details', 'Account names and types']), 'Consent: compact summary of four data classes');
  assert(norm(await page.locator('.link-lede').innerText()).startsWith('Nudge would use this to show') && norm(await page.locator('.access-permissions').innerText()).startsWith('Planned: view-only access.'), 'Consent: why and planned permissions in the main view');
  assert(!(await page.locator('.link-details dl').isVisible()), 'Consent: per-item details collapsed by default');
  await page.getByText('Details: why each item is needed').click();
  assert(await page.locator('.link-details dl').isVisible() && (await page.locator('.link-details dd').count()) === 4, 'Consent: details expand on request');
  await page.getByText('Details: why each item is needed').click();
  consentEssentialsA = await essentials(page);
  assert(await page.locator('.link-card-note').count() === 0, 'Study consent: no prototype note');
  await page.getByText('Details: why each item is needed').click();
  await productCopy(page, 'Study consent A with Details open');
  await page.getByText('Details: why each item is needed').click();
  assert(await page.locator('.access-grid .access-icon').count() === 4, 'Consent: summary icons on lavender circles');
  const cta = button(page, 'Continue to Chase sign-in');
  ctaStudyA = await box(cta);
  await detailsReadable(page, 'Study consent A');
  await inViewport(page, cta, 'Consent A CTA');
  await noCredentialFields(page, 'Consent');
  await truthful(page, 'Consent A');

  await button(page, 'Back').click();
  await settle(page);
  assert(await page.getByRole('radio', { name: 'Chase', exact: true }).isChecked(), 'Back keeps the chosen institution');
  assert(named((await study(page)).events, 'consent_abandoned').at(-1)?.metadata?.via === 'back', 'Event: consent_abandoned via back');
  await button(page, 'Continue').click();
  await settle(page);

  // PRIMARY: stored at the consent CTA, before the handoff dialog and before any reveal.
  const urlBefore = page.url();
  await cta.click();
  const handoff = handoffDialog(page);
  assert(await handoff.isVisible() && norm(await handoff.getByRole('heading').innerText()) === 'Continue to Chase', 'Handoff dialog opens after the consent CTA');
  s = await study(page);
  assert(named(s.events, 'continue_to_authorization_clicked').length === 1 && named(s.events, 'authorization_handoff_shown').length === 1 && named(s.events, 'prototype_reveal_shown').length === 0, 'PRIMARY stored at the CTA; dialog logged; no reveal yet');
  const dialogText = norm(await handoff.innerText());
  assert(dialogText === 'Account connection nudge Chase Continue to Chase You would now review and authorize account access directly with Chase. Nudge wouldn’t see your sign-in details. Cancel Continue', 'Handoff dialog: header, Nudge → institution, one sentence, one privacy line, two actions');
  assert(await handoff.locator('.handoff-party-institution .institution-logo img').evaluate(img => img.complete && img.naturalWidth > 0 && new URL(img.src).pathname === '/assets/institutions/chase.svg') && await handoff.locator('.handoff-parties').getAttribute('aria-hidden') === 'true', 'Handoff dialog: the chosen institution’s logo and name (decorative; the heading names it)');
  assert(await handoff.locator('input, select, textarea, ul, li, [role=progressbar], progress').count() === 0 && !/secure connection|prototype|demo|connected|password/i.test(dialogText) && !(await demoTag(page)), 'Handoff dialog: no fields, bullets, loaders, claims or labels before the reveal');
  await targets(page, 'Handoff dialog');
  const focused = () => page.evaluate(() => document.activeElement?.id || document.activeElement?.textContent?.trim());
  const tabOrder = [await focused()];
  for (let i = 0; i < 3; i++) { await page.keyboard.press('Tab'); tabOrder.push(await focused()); }
  assert(JSON.stringify(tabOrder) === JSON.stringify(['handoff-title', 'Cancel', 'Continue', 'Cancel']), 'Handoff dialog keyboard: focus starts on the heading; Tab moves Cancel → Continue and stays in the dialog');
  await handoff.getByRole('button', { name: 'Cancel', exact: true }).click();
  assert(!(await handoff.isVisible()) && await h1(page) === 'Review access for Chase' && await page.evaluate(() => document.activeElement?.textContent?.includes('Continue to Chase sign-in')), 'Cancel returns to consent, focus on the CTA');
  await cta.click();
  await page.keyboard.press('Escape');
  assert(!(await handoff.isVisible()), 'Escape cancels the dialog too');
  s = await study(page);
  assert(named(s.events, 'authorization_handoff_cancelled').length === 2 && named(s.events, 'prototype_reveal_shown').length === 0 && named(s.events, 'continue_to_authorization_clicked').length === 1 && named(s.events, 'continue_to_authorization_repeated').length === 1, 'Cancel logged; no reveal; retries are repeats, not conversions');
  // The reveal event is written only once the reveal is in the DOM: check at the moment of the storage write.
  await page.evaluate(([logKey]) => {
    window.__revealInDomAtRecord = null;
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === logKey && window.__revealInDomAtRecord === null && value.includes('prototype_reveal_shown')) {
        window.__revealInDomAtRecord = !!document.querySelector('main h1')?.textContent.includes('end of the simulated connection flow');
      }
      return setItem.call(this, key, value);
    };
  }, [LOG_KEY]);
  await cta.click();
  await continueHandoff(page);
  assert(await page.evaluate(() => window.__revealInDomAtRecord) === true, 'prototype_reveal_shown is written only after the reveal is in the DOM');
  assert(await h1(page) === 'You’ve reached the end of the simulated connection flow.' && await focusedIsH1(page), 'Reveal: truthful heading, focused');
  assert(await demoTag(page), 'Study reveal: header demo label back');
  assert((await pageText(page)).includes('No bank account was linked and no credentials were collected.') && (await pageText(page)).includes('Chase’s own page'), 'Reveal: nothing linked, no credentials collected');
  assert(page.url() === urlBefore, 'Reveal: no redirect');
  assert(await page.locator('main input').count() === 0, 'Reveal: no form fields at all');
  await truthful(page, 'Reveal');
  s = await study(page);
  const primary = named(s.events, 'continue_to_authorization_clicked');
  assert(primary.length === 1 && JSON.stringify(primary[0].metadata) === '{"providerCount":1}' && primary[0].step === 'consent', 'PRIMARY: one event, institution count only');
  assert(s.events.findIndex(e => e.event === 'continue_to_authorization_clicked') < s.events.findIndex(e => e.event === 'authorization_handoff_continued')
    && s.events.findIndex(e => e.event === 'authorization_handoff_continued') < s.events.findIndex(e => e.event === 'prototype_reveal_shown')
    && named(s.events, 'prototype_reveal_shown').length === 1, 'Order: PRIMARY → dialog Continue → one reveal event');
  assert(await button(page, 'Continue with demo data').isVisible() && await button(page, 'Back to account selection').isVisible(), 'Reveal: demo continuation and back');
  await settle(page);

  await button(page, 'Back to account selection').click();
  await settle(page);
  assert(await h1(page) === 'Choose your bank' && await page.getByRole('radio', { name: 'Chase', exact: true }).isChecked(), 'Back to account selection keeps Chase');
  await button(page, 'Continue').click();
  await settle(page);
  await button(page, 'Continue to Chase sign-in').click();
  await continueHandoff(page);
  s = await study(page);
  assert(named(s.events, 'continue_to_authorization_clicked').length === 1 && named(s.events, 'continue_to_authorization_repeated').length === 3, 'PRIMARY: retries are logged as repeats, never a second conversion');

  await button(page, 'Continue with demo data').click();
  await settle(page);
  assert(await h1(page) === 'Choose sample accounts' && (await pageText(page)).includes('Sample data') && (await pageText(page)).includes('Alex, a fictional person') && await demoTag(page), 'Demo accounts: clearly fictional, header demo label shown');
  const checking = page.getByRole('checkbox', { name: 'Checking ending in 4821' });
  const savings = page.getByRole('checkbox', { name: 'Savings ending in 1975' });
  assert(await checking.isChecked() && await checking.isDisabled() && await page.getByRole('checkbox', { name: 'Credit card ending in 0832' }).isChecked(), 'Demo accounts: scenario accounts always included');
  assert(!(await savings.isChecked()) && !(await page.getByRole('checkbox', { name: 'Brokerage ending in 6214' }).isChecked()), 'Demo accounts: optional accounts start unselected');
  await savings.check();
  assert(norm(await page.locator('.link-card-note').innerText()) === '3 accounts selected', 'Demo accounts: selected count');
  const notes = await page.locator('ul.provider-list .provider-text > span').allInnerTexts();
  assert(notes.filter(n => n === 'Required for the card-payment scenario').length === 2 && !notes.some(n => /chase|demo/i.test(n)), 'Demo accounts: neutral notes, no institution or “demo” wording');
  assert(named((await study(page)).events, 'demo_account_selected').at(-1)?.metadata?.accountId === 'demo-savings-1975', 'Event: demo_account_selected with a fixture ID');
  await button(page, 'Back').click();
  await settle(page);
  assert(await h1(page) === 'You’ve reached the end of the simulated connection flow.', 'Back from demo accounts returns to the reveal');
  await button(page, 'Continue with demo data').click();
  await settle(page);
  assert(await savings.isChecked(), 'Demo account choice persists');
  await button(page, 'Review demo setup').click();
  await settle(page);
  const review = await pageText(page);
  assert(await h1(page) === 'Review your demo setup' && review.includes('Institution you chose Edit Chase') && review.includes('Not connected. This prototype doesn’t link real accounts.') && review.includes('3 demo accounts added') && await demoTag(page), 'Review: institution, fictional accounts, truthful status, demo label');
  await page.getByRole('button', { name: 'Edit sample accounts' }).click();
  await settle(page);
  assert(await h1(page) === 'Choose sample accounts', 'Review: Edit returns to sample accounts');
  await button(page, 'Review demo setup').click();
  await settle(page);
  await truthful(page, 'Review');
  await button(page, 'Continue to overview').click();
  await settle(page);
  // The old post-setup #19 task is gone: demo setup goes straight to the Overview.
  await page.locator('#overview-title').waitFor();
  s = await study(page);
  assert(named(s.events, 'view_study_started').length === 1 && named(s.events, 'support_study_started').length === 1, 'After demo setup: straight to the Overview, no second #19 or #10');
  const after = await pageText(page);
  assert(after.includes('$540') && after.includes('$485') && after.includes('$5 short') && after.includes('Alex’s demo accounts'), 'Overview after demo setup: financial values unchanged');
  s = await study(page);
  assert(named(s.events, 'demo_setup_completed')[0]?.metadata?.demoAccountCount === 3, 'Event: demo_setup_completed');
  const json = JSON.stringify(s.log).toLowerCase();
  assert(INSTITUTIONS.every(name => !json.includes(name.toLowerCase())) && !json.includes('zzz'), 'Privacy: no institution names or search text stored');
  assert(s.events.every(e => e.sessionId === s.session.sessionId && e.variant === 'A' && EVENT_NAMES.has(e.event) && !Number.isNaN(Date.parse(e.timestamp))), 'Events follow the schema');
}

// 3. Study, variant B: both choices skipped, identical intro, same essentials, planned-trust panel; Not now.
{
  const { context, page } = await open('?experiment=linking&variant=B');
  await throughChoices(page, null, null);
  let s = await study(page);
  assert(named(s.events, 'view_study_skipped').length === 1 && named(s.events, 'support_study_skipped').length === 1 && named(s.events, 'separate_view_selected').length + named(s.events, 'unified_view_selected').length === 0 && s.events.findIndex(e => e.event === 'view_study_skipped') < s.events.findIndex(e => e.event === 'support_study_started'), 'Skipping #19 and #10 is recorded and continues in order');
  assert(await h1(page) === 'Bring your accounts together', 'After skipping both choices: the Connect intro');
  assert(norm(await page.locator('.link-card').innerText()) === introTextA, 'Intro: identical in variants A and B');
  await button(page, 'Choose your bank').click();
  await settle(page);
  await page.getByRole('radio', { name: 'Chase', exact: true }).check();
  await button(page, 'Continue').click();
  await settle(page);
  assert(await page.locator('.link-card').getAttribute('data-variant') === 'B' && !(await demoTag(page)) && await page.locator('.link-card-note').count() === 0, 'Study consent B: rendered without prototype note or demo label');
  await page.getByText('Details: why each item is needed').click();
  await productCopy(page, 'Study consent B with Details open');
  await page.getByText('Details: why each item is needed').click();
  const ctaStudyB = await box(button(page, 'Continue to Chase sign-in'));
  assert(Math.abs(ctaStudyB.x - ctaStudyA.x) < 1 && Math.abs(ctaStudyB.y - ctaStudyA.y) < 1 && Math.abs(ctaStudyB.width - ctaStudyA.width) < 1, 'Study mode: consent CTA in the same place and size in A and B');
  await detailsReadable(page, 'Study consent B');
  assert(await essentials(page) === consentEssentialsA, 'Consent A and B: identical essential disclosures');
  const items = await page.locator('.planned li').allInnerTexts();
  assert(await page.getByRole('heading', { name: 'How access would work' }).isVisible() && JSON.stringify(items.map(norm)) === JSON.stringify(['Bank sign-in: You would sign in with your bank, not Nudge.', 'Your choice: You would choose which accounts to share and could later disconnect.']), 'Consent B: two conditional points, bank sign-in and your choice');
  assert(!/view-only|move money|payments/i.test(norm(await page.locator('.planned').innerText())), 'Consent B: the panel does not repeat the view-only explanation');
  await truthful(page, 'Consent B');
  await button(page, 'Not now').click();
  await page.getByRole('button', { name: /Loading sample data \d of 4/ }).waitFor();
  assert(named((await study(page)).events, 'consent_abandoned').at(-1)?.metadata?.via === 'not_now', 'Event: consent_abandoned via not_now');
  assert(norm(await page.locator('.consent').innerText()) === 'You’re exploring Nudge with fictional sample data for Alex. No bank account is connected.' && await demoTag(page), 'Declining: fictional sample data disclosed, label back');
  await button(page, 'Continue').waitFor({ timeout: 10000 });
  assert(norm(await page.locator('h1').innerText()) === 'Your sample accounts are ready', 'Declining at consent: sample accounts, never “connected”');
  await button(page, 'Continue').click();
  await page.locator('#overview-title').waitFor();
  s = await study(page);
  assert((await pageText(page)).includes('$5 short') && named(s.events, 'view_study_started').length === 1, 'Declining at consent reaches the Overview, with no second #19');
  assert(named(s.events, 'continue_to_authorization_clicked').length === 0 && s.events.every(e => e.variant === 'B'), 'Declined session: no conversion recorded');
  const sumB = await page.evaluate(async () => { const m = await import('/src/connect/study.ts'); return m.summarize(m.sessionRecord()); });
  assert(sumB.reachedConnectIntro && sumB.viewedConsent && !sumB.continuedToAuthorization && sumB.declinedAt === 'consent' && sumB.viewStudySkipped && sumB.supportStudySkipped && sumB.lastEvent === 'consent_abandoned', 'Summary: declined at consent after skipping #19 and #10; funnel and stopping point identifiable');
  await context.close();
}

// 4. Random assignment, reload stability, link override, intro and picker exits, preview mode.
{
  const seen = new Set();
  for (let i = 0; i < 16; i++) {
    const { context, page } = await open('?experiment=linking');
    const s = await study(page);
    seen.add(s.session.variant);
    if (i === 0) {
      assert(s.session.assignment === 'random', 'Random assignment recorded as random');
      await page.reload({ waitUntil: 'networkidle' });
      const again = await study(page);
      assert(again.session.sessionId === s.session.sessionId && again.session.variant === s.session.variant && named(again.events, 'onboarding_started').length === 1, 'Reload keeps the session and variant; start recorded once');
      await startFlow(page);
      await page.getByLabel('Search institutions').fill('fid');
      await page.getByRole('radio', { name: 'Fidelity', exact: true }).check();
      await button(page, 'Continue').click();
      await settle(page);
      assert(await page.locator('.link-card').getAttribute('data-variant') === s.session.variant && await h1(page) === 'Review access for Fidelity', 'Consent renders the assigned variant for the chosen institution');
      await page.goto(`${BASE}?experiment=linking&variant=${s.session.variant === 'A' ? 'B' : 'A'}`, { waitUntil: 'networkidle' });
      const switched = await study(page);
      assert(switched.session.sessionId !== s.session.sessionId && switched.session.variant !== s.session.variant, 'A different variant link starts a new session');
    }
    if (i === 1) {
      await startFlow(page);
      await button(page, 'Not now').click();
      await page.getByRole('button', { name: /Loading sample data \d of 4/ }).waitFor();
      assert(named((await study(page)).events, 'connection_skipped').length === 1, 'Not now on the picker: connection_skipped, sample-data path');
      await button(page, 'Continue').waitFor({ timeout: 10000 });
      await button(page, 'Continue').click();
      await page.locator('#overview-title').waitFor();
      assert((await pageText(page)).includes('$5 short'), 'Declining at the picker reaches the Overview');
    }
    if (i === 2) {
      await throughChoices(page, 'Separate views', 'Automate for me');
      await button(page, 'Back').click();
      await settle(page);
      assert(named((await study(page)).events, 'step_back').at(-1)?.metadata?.to === 'entry' && await page.evaluate(() => document.activeElement?.textContent?.includes('Get started')), 'Intro Back returns to the welcome with focus restored');
      await button(page, 'Get started').click();
      await settle(page);
      const again = await study(page);
      assert(await h1(page) === 'Bring your accounts together' && named(again.events, 'view_study_started').length === 1 && named(again.events, 'support_study_started').length === 1 && named(again.events, 'choice_intro_continued').length === 1 && named(again.events, 'get_started_selected').length === 2, 'Get started again skips the answered choices: no repeat of #19 or #10');
      await button(page, 'Explore without connecting').click();
      assert(await page.getByRole('button', { name: /Loading sample data \d of 4/ }).isVisible(), 'Intro: Explore without connecting starts the existing demo path');
      assert(norm(await page.locator('.consent').innerText()) === 'You’re exploring Nudge with fictional sample data for Alex. No bank account is connected.' && await demoTag(page), 'Without connecting: fictional sample data disclosed, demo label back');
      assert(named((await study(page)).events, 'demo_option_selected').at(-1)?.step === 'intro', 'Event: demo_option_selected from the intro');
      await button(page, 'Continue').waitFor({ timeout: 10000 });
      assert(norm(await page.locator('h1').innerText()) === 'Your sample accounts are ready', 'Without connecting: never says an account was connected');
      await button(page, 'Continue').click();
      await page.locator('#overview-title').waitFor();
      assert((await pageText(page)).includes('$5 short'), 'Explore without connecting reaches the unchanged Overview');
      const sum = await page.evaluate(async () => { const m = await import('/src/connect/study.ts'); return m.summarize(m.sessionRecord()); });
      assert(sum.gotStarted && sum.declinedConnection && sum.choseDemoAtIntro && sum.reachedConnectIntro && sum.declinedAt === 'intro' && sum.testSession && !sum.viewedConsent && sum.viewChoice === 'separate' && sum.supportChoice === 'automate' && !sum.viewStudySkipped && !sum.supportStudySkipped && !sum.continuedToAuthorization, 'Summary: #19, #10 and the declined #18 path, each identifiable');
    }
    if (i === 4) {
      // A tab still holding a session from the earlier order (post-setup #19 events) must not skip #19: it starts fresh.
      const old = { sessionId: 'pre-restructure-session', variant: 'A', assignment: 'random', startedAt: new Date().toISOString() };
      await page.evaluate(([old, logKey]) => {
        sessionStorage.setItem('nudge-linking-session-v1', JSON.stringify(old));
        const ev = (event, step) => ({ sessionId: old.sessionId, variant: 'A', event, timestamp: new Date().toISOString(), step });
        const log = JSON.parse(localStorage.getItem(logKey) ?? '{}');
        log[old.sessionId] = { session: old, events: [ev('onboarding_started', 'entry'), ev('view_study_started', 'secondary'), ev('unified_view_selected', 'secondary')] };
        localStorage.setItem(logKey, JSON.stringify(log));
        sessionStorage.removeItem('nudge-linking-session-v2');
      }, [old, LOG_KEY]);
      await page.goto(`${BASE}?experiment=linking`, { waitUntil: 'networkidle' });
      const fresh = await study(page);
      await button(page, 'Get started').click();
      await settle(page);
      assert(fresh.session.sessionId !== old.sessionId && await h1(page) === PREFACE_TITLE, 'A session from the earlier order is not resumed: a fresh session starts at the preface');
      await button(page, 'Continue').click();
      await settle(page);
      assert(await h1(page) === VIEW_TITLE, '… then #19');
    }
    if (i === 3) {
      // A reload mid-journey keeps the session; Get started resumes at the first unanswered step.
      await button(page, 'Get started').click();
      await settle(page);
      await page.reload({ waitUntil: 'networkidle' });
      await button(page, 'Get started').click();
      await settle(page);
      assert(await h1(page) === PREFACE_TITLE, 'A reload before Continue shows the preface again');
      await button(page, 'Continue').click();
      await settle(page);
      await page.getByRole('radio', { name: 'Combined view' }).check();
      await button(page, 'Continue').click();
      await settle(page);
      await page.reload({ waitUntil: 'networkidle' });
      await button(page, 'Get started').click();
      await settle(page);
      const r = await study(page);
      assert(await h1(page) === SUPPORT_TITLE && named(r.events, 'choice_intro_continued').length === 1 && named(r.events, 'view_study_started').length === 1 && named(r.events, 'unified_view_selected').length === 1 && named(r.events, 'support_study_started').length === 1, 'After a reload, Get started resumes at #10 without repeating #19');
    }
    await context.close();
  }
  assert(seen.has('A') && seen.has('B'), 'Random assignment produces both variants');
  const { context, page } = await open('?variant=B');
  await startFlow(page);
  await page.getByRole('radio', { name: 'Chase', exact: true }).check();
  await button(page, 'Continue').click();
  await settle(page);
  assert(await page.locator('.link-card').getAttribute('data-variant') === 'B' && await page.evaluate(() => localStorage.length === 0), 'Preview (?variant=B) renders B and records nothing');
  assert(await demoTag(page) && norm(await page.locator('.link-card-note').innerText()) === 'Prototype study · No credentials will be requested.', 'Outside a study: demo label and consent note unchanged');
  await context.close();
}

// 5. Researcher export panel (same tab as study A, so the session is still in sessionStorage).
{
  const page = studyPage;
  await page.goto(`${BASE}?researcher=1`, { waitUntil: 'networkidle' });
  const dialog = page.getByRole('dialog', { name: 'Study data' });
  assert(await dialog.isVisible(), 'Researcher panel opens with ?researcher=1');
  const summary = norm(await dialog.innerText());
  assert(summary.includes('Continued to authorization Yes · 3 repeat') && summary.includes('Continued past intro Yes') && summary.includes('Variant A · set by link') && summary.includes('Handoff dialog Continued · 2 cancelled') && /#19 view choice Combined · order (unified-separate|separate-unified)/.test(summary) && /#10 support choice Understand & decide · order (understand-automate|automate-understand)/.test(summary), 'Researcher panel summarizes the session, #19 and #10 included');
  const [json] = await Promise.all([page.waitForEvent('download'), dialog.locator('.research-row').first().getByRole('button', { name: 'JSON' }).click()]);
  const exported = JSON.parse(fs.readFileSync(await json.path(), 'utf8'));
  const sum0 = exported.sessions[0].summary;
  assert(exported.schema === 'nudge-linking-study/v1' && exported.sessions.length === 1 && sum0.continuedToAuthorization === true && sum0.continuedFromIntro === true && sum0.providerSelected === true && sum0.demoSetupCompleted === true
    && sum0.handoffShown === 4 && sum0.handoffContinued === true && sum0.handoffCancelled === 2 && sum0.revealShown === true && sum0.declinedConnection === false
    && sum0.gotStarted === true && sum0.viewStudyStarted === true && sum0.viewChoice === 'unified' && sum0.viewStudySkipped === false && /^(unified-separate|separate-unified)$/.test(sum0.viewOrder)
    && sum0.supportStudyStarted === true && sum0.supportChoice === 'understand' && sum0.supportStudySkipped === false && /^(understand-automate|automate-understand)$/.test(sum0.supportOrder), 'Export JSON: per-session summary covers #19, #10, #18 steps and the handoff dialog');
  const [summaryCsv] = await Promise.all([page.waitForEvent('download'), dialog.locator('.research-row').first().getByRole('button', { name: 'Summary CSV' }).click()]);
  const summaryLines = fs.readFileSync(await summaryCsv.path(), 'utf8').split('\n');
  assert(summaryLines.length === 2 && summaryLines[0].includes('viewChoice') && summaryLines[0].includes('supportChoice') && summaryLines[0].includes('handoffContinued') && summaryLines[1].includes('"unified"') && summaryLines[1].includes('"understand"'), 'Export summary CSV: one row per session');
  const [csv] = await Promise.all([page.waitForEvent('download'), dialog.locator('.research-row').first().getByRole('button', { name: 'Events CSV' }).click()]);
  const lines = fs.readFileSync(await csv.path(), 'utf8').split('\n');
  assert(lines[0] === 'sessionId,participantId,variant,event,timestamp,step,metadata' && lines.length === exported.sessions[0].events.length + 1, 'Export CSV: one row per event');
  assert(external.length === 0, 'No request leaves the local server');
  const startedSession = (await study(page)).session.sessionId;
  await page.keyboard.press('Escape');
  assert(!(await dialog.isVisible()), 'Escape closes the researcher panel');
  await page.goto(`${BASE}?researcher=1`, { waitUntil: 'networkidle' });
  await button(page, 'Delete study data on this device').click();
  await button(page, 'Confirm: delete all study data').click();
  assert(await page.evaluate(key => localStorage.getItem(key) === null, LOG_KEY), 'Delete removes stored study data after confirmation');
  await button(page, 'Start a new session').click();
  await page.waitForURL(/experiment=linking/);
  const fresh = await study(page);
  assert(fresh.session && fresh.session.sessionId !== startedSession && !page.url().includes('researcher'), 'Start a new session: fresh session, panel closed');
  await page.context().close();
}

// 5b. Participant links (/link-test?p=…): one session per participant ID, isolation, reload, restart, end page.
{
  const logOf = page => page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? '{}'), LOG_KEY);
  // Missing or invalid codes: a plain notice; nothing starts and nothing is stored.
  for (const [query, problem] of [['link-test', 'missing'], ['link-test?p=Alice%20Smith', 'invalid'], ['link-test?p=12345', 'invalid'], ['?experiment=linking&p=bob', 'invalid']]) {
    const { context, page } = await open(query);
    const stored = await page.evaluate(([l, k]) => localStorage.getItem(l) !== null || sessionStorage.getItem(k) !== null, [LOG_KEY, SESSION_KEY]);
    assert(await h1(page) === 'This study link can’t be used' && (await pageText(page)).includes(problem === 'missing' ? 'missing a participant code' : 'isn’t valid') && !stored && await page.locator('main button').count() === 0, `Participant link “${query}”: ${problem} code, nothing starts or is stored`);
    await context.close();
  }

  const { context, page } = await open('link-test?p=01&variant=A');
  let s1 = await study(page);
  assert(s1.session.participantId === '01' && s1.session.variant === 'A' && s1.session.assignment === 'url' && s1.events.map(e => e.event).join() === 'onboarding_started,consent_variant_assigned', 'Participant 01: a fresh session with its code and the linked variant');
  await throughChoices(page, 'Separate views', 'Automate for me');
  assert(await h1(page) === 'Bring your accounts together', 'Participant 01: welcome → preface → #19 → #10 → Connect intro');
  await page.reload({ waitUntil: 'networkidle' });
  const r1 = await study(page);
  assert(r1.session.sessionId === s1.session.sessionId && named(r1.events, 'onboarding_started').length === 1 && named(r1.events, 'separate_view_selected').length === 1 && named(r1.events, 'automate_support_selected').length === 1, 'Participant 01: reload keeps the session and recorded choices, no duplicate session or start events');
  await throughChoices(page);
  assert(await h1(page) === 'Bring your accounts together' && named((await study(page)).events, 'view_study_started').length === 1 && named((await study(page)).events, 'choice_intro_continued').length === 1, 'Participant 01: after a reload, Get started resumes at the Connect intro');
  await button(page, 'Choose your bank').click(); await settle(page);
  await page.getByRole('radio', { name: 'Chase', exact: true }).check();
  await button(page, 'Continue').click(); await settle(page);
  await button(page, 'Continue to Chase sign-in').click();
  await continueHandoff(page);
  await button(page, 'Continue with demo data').click(); await settle(page);
  await button(page, 'Review demo setup').click(); await settle(page);
  await button(page, 'Continue to overview').click();
  await page.locator('#overview-title').waitFor();
  s1 = await study(page);
  const sequence = ['get_started_selected', 'choice_intro_continued', 'separate_view_selected', 'automate_support_selected', 'intro_continued', 'consent_viewed', 'continue_to_authorization_clicked', 'authorization_handoff_shown', 'authorization_handoff_continued', 'prototype_reveal_shown', 'demo_setup_completed'];
  const at = name => s1.events.findIndex(e => e.event === name);
  assert(sequence.every((name, i) => at(name) >= 0 && (i === 0 || at(sequence[i - 1]) < at(name))) && named(s1.events, 'continue_to_authorization_clicked').length === 1 && (await pageText(page)).includes('$5 short'), 'Participant 01: complete journey to the Overview, events in order, one conversion');
  const done01 = s1.events.length;
  const sum01 = await page.evaluate(async () => { const m = await import('/src/connect/study.ts'); return m.summarize(m.sessionRecord()); });
  assert(sum01.participantId === '01' && !sum01.testSession && sum01.reachedConnectIntro && sum01.viewedConsent && sum01.continuedToAuthorization && sum01.declinedAt === null && sum01.viewChoice === 'separate' && sum01.supportChoice === 'automate' && sum01.variant === 'A' && sum01.lastEvent === 'demo_setup_completed', 'Summary for 01: #19, #10, #18 (from the intro and from consent), variant and stopping point');

  // A second participant in the same tab starts fresh and never sees or touches 01's session.
  await page.goto(`${BASE}link-test?p=02`, { waitUntil: 'networkidle' });
  const s2 = await study(page);
  assert(s2.session.sessionId !== s1.session.sessionId && s2.session.participantId === '02' && s2.events.length === 2, 'Participant 02 in the same tab: a distinct, fresh session');
  await button(page, 'Get started').click(); await settle(page);
  assert(await h1(page) === PREFACE_TITLE, 'Participant 02 starts at the preface: nothing carried over from 01');
  await button(page, 'Continue').click(); await settle(page);
  await page.getByRole('radio', { name: 'Combined view' }).check();
  await button(page, 'Continue').click(); await settle(page);
  await page.goto(`${BASE}link-test?p=01`, { waitUntil: 'networkidle' });
  const again01 = await study(page);
  assert(again01.session.sessionId === s1.session.sessionId && again01.events.length === done01 && !again01.events.some(e => e.event === 'unified_view_selected'), 'Reopening participant 01: the same session, unchanged, with nothing from 02');
  const tab = await context.newPage();
  await tab.goto(`${BASE}link-test?p=02`, { waitUntil: 'networkidle' });
  const tab02 = await study(tab);
  assert(tab02.session.sessionId === s2.session.sessionId && named(tab02.events, 'unified_view_selected').length === 1 && named(tab02.events, 'onboarding_started').length === 1, 'Participant 02 in a new tab of the same browser: resumed, choice kept, no duplicate session');
  await tab.close();

  // The participant's end page: only their own file; reading it records nothing.
  await page.goto(`${BASE}link-test?p=02&finish=1`, { waitUntil: 'networkidle' });
  const before02 = (await logOf(page))[s2.session.sessionId].events.length;
  assert(await h1(page) === 'Thank you for taking part' && (await pageText(page)).includes('study code, 02') && await page.getByRole('dialog').count() === 0 && !/Delete|All sessions|Restart|Events CSV/.test(await pageText(page)), 'End page: thanks and the participant’s code; no researcher tools');
  const [ownFile] = await Promise.all([page.waitForEvent('download'), button(page, 'Download study file').click()]);
  const own = JSON.parse(fs.readFileSync(await ownFile.path(), 'utf8'));
  assert(own.sessions.length === 1 && own.sessions[0].summary.participantId === '02' && own.sessions[0].summary.viewChoice === 'unified' && own.sessions[0].events.every(e => e.sessionId === s2.session.sessionId) && /^nudge-study-02-\d{4}-\d{2}-\d{2}\.json$/.test(ownFile.suggestedFilename()), 'End page: downloads participant 02’s own study file only');
  assert((await logOf(page))[s2.session.sessionId].events.length === before02, 'End page records nothing');
  await page.goto(`${BASE}link-test?p=77&finish=1`, { waitUntil: 'networkidle' });
  assert(await h1(page) === 'No study file found' && await button(page, 'Download study file').count() === 0 && !Object.values(await logOf(page)).some(r => r.session.participantId === '77'), 'End page for a code with no data: says so, offers no file, creates no session');

  await page.goto(`${BASE}link-test?p=999`, { waitUntil: 'networkidle' });
  const qa = await page.evaluate(async () => { const m = await import('/src/connect/study.ts'); return m.summarize(m.sessionRecord()); });
  assert(qa.participantId === '999' && qa.testSession && !qa.reachedConnectIntro && qa.lastEvent === 'consent_variant_assigned', 'Code 999 (deployment QA) is a valid link, marked testSession in the export');
  // Researcher-controlled changes: a different variant link, and an explicit restart. Old sessions are kept, marked.
  const other = s2.session.variant === 'A' ? 'B' : 'A';
  await page.goto(`${BASE}link-test?p=02&variant=${other}`, { waitUntil: 'networkidle' });
  const s2b = await study(page);
  assert(s2b.session.sessionId !== s2.session.sessionId && s2b.session.variant === other && s2b.session.assignment === 'url' && s2b.log[s2.session.sessionId].session.closedReason === 'variant_changed', 'A researcher-set variant for 02 starts a new session; the old one is kept, marked variant_changed');
  await page.goto(`${BASE}link-test?p=01&researcher=1`, { waitUntil: 'networkidle' });
  const panel = page.getByRole('dialog', { name: 'Study data' });
  assert(norm(await panel.innerText()).includes('Participant 01'), 'Researcher panel shows the participant code');
  await Promise.all([page.waitForURL(/\/link-test\?p=01&variant=A$/), button(page, 'Restart participant 01').click()]);
  await page.waitForLoadState('networkidle');
  const restarted = await study(page);
  assert(restarted.session.sessionId !== s1.session.sessionId && restarted.session.participantId === '01' && restarted.events.length === 2 && restarted.log[s1.session.sessionId].session.closedReason === 'restarted' && restarted.log[s1.session.sessionId].events.length === done01, 'Restart participant 01: a fresh session; the completed one is kept, marked restarted');
  await page.reload({ waitUntil: 'networkidle' });
  assert((await study(page)).session.sessionId === restarted.session.sessionId, 'After a restart, reloads keep the new session');

  // All sessions on the device: every summary carries its participant code; events never mix.
  await page.goto(`${BASE}?researcher=1`, { waitUntil: 'networkidle' });
  const dialog = page.getByRole('dialog', { name: 'Study data' });
  const [allFile] = await Promise.all([page.waitForEvent('download'), dialog.locator('.research-row').nth(1).getByRole('button', { name: 'JSON' }).click()]);
  const everything = JSON.parse(fs.readFileSync(await allFile.path(), 'utf8')).sessions;
  const count = (id, open) => everything.filter(x => x.summary.participantId === id && !x.summary.closedReason === open).length;
  assert(everything.length === 5 && everything.filter(x => x.summary.testSession).map(x => x.summary.participantId).join() === '999' && count('01', true) === 1 && count('01', false) === 1 && count('02', true) === 1 && count('02', false) === 1 && everything.every(x => x.events.every(e => e.sessionId === x.summary.sessionId)), 'Export: each session summary has its participant code and status; events never mix');
  const [allCsv] = await Promise.all([page.waitForEvent('download'), dialog.locator('.research-row').nth(1).getByRole('button', { name: 'Events CSV' }).click()]);
  const owner = Object.fromEntries(everything.map(x => [x.summary.sessionId, x.summary.participantId]));
  const csvRows = fs.readFileSync(await allCsv.path(), 'utf8').split('\n').slice(1).map(line => line.split('","').map(c => c.replace(/^"|"$/g, '')));
  assert(csvRows.length === everything.reduce((n, x) => n + x.events.length, 0) && csvRows.every(([sessionId, participantId]) => owner[sessionId] === participantId), 'Events CSV: every row carries its session’s participant code');
  assert(!JSON.stringify(everything).toLowerCase().includes('chase'), 'Privacy: participant sessions store no institution names');
  await context.close();

  // Reduced motion: the preface loop stays still, and nothing waits on it.
  const still = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  const quiet = await still.newPage();
  await quiet.goto(`${BASE}link-test?p=05`, { waitUntil: 'networkidle' });
  await button(quiet, 'Get started').click(); await settle(quiet);
  const motion = await quiet.locator('.preface-art').evaluate(art => ({ running: art.getAnimations({ subtree: true }).length, cards: [...art.querySelectorAll('.preface-card')].map(c => getComputedStyle(c).transform) }));
  assert(await h1(quiet) === PREFACE_TITLE && motion.running === 0 && motion.cards.every(t => t !== 'none') && await button(quiet, 'Continue').isEnabled(), 'Preface under reduced motion: no animation, cards at rest, Continue ready');
  await button(quiet, 'Continue').click(); await settle(quiet);
  await quiet.getByRole('radio', { name: 'Combined view' }).check();
  await button(quiet, 'Continue').click(); await settle(quiet);
  const still10 = await quiet.locator('.choice-options-text-first').evaluate(el => ({ running: [...el.querySelectorAll('.choice-preview')].reduce((n, p) => n + p.getAnimations({ subtree: true }).length, 0), sent: getComputedStyle(el.querySelector('.sp-step-pay')).backgroundColor, sending: getComputedStyle(el.querySelector('.sp-pay-sending')).opacity }));
  assert(await h1(quiet) === SUPPORT_TITLE && still10.running === 0 && still10.sending === '0' && still10.sent === 'rgb(227, 245, 239)' && await quiet.locator('.sp-cursor').evaluateAll(cs => cs.every(c => getComputedStyle(c).opacity === '0')), '#10 under reduced motion: no animation; a still frame (Automate at “Payment sent”, Understand without cursor)');
  await still.close();
}

// 6. Desktop layout (1440 × 900, 1280 × 800): card fit, A/B CTA parity, targets and contrast on every step.
for (const [width, height] of [[1440, 900], [1280, 800]]) {
  const label = `${width}px`;
  const ctas = {};
  for (const variant of ['A', 'B']) {
    const { context, page } = await open(`?variant=${variant}`, { width, height });
    if (variant === 'A') { await noOverflow(page, `${label} entry`); await inViewport(page, button(page, 'Connect your accounts'), `${label} entry Connect`); }
    await button(page, 'Connect your accounts').click();
    await settle(page);
    const steps = [['intro', 'Choose your bank']];
    if (variant === 'A') {
      await noOverflow(page, `${label} intro`); await targets(page, `${label} intro`); await contrast(page, `${label} intro`); await cardFits(page, `${label} intro`);
      await inViewport(page, button(page, 'Choose your bank'), `${label} intro primary`);
    }
    await button(page, steps[0][1]).click();
    await settle(page);
    await page.getByRole('radio', { name: 'Chase', exact: true }).check();
    if (variant === 'A') {
      await noOverflow(page, `${label} picker`); await targets(page, `${label} picker`); await contrast(page, `${label} picker`); await cardFits(page, `${label} picker`);
      assert(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight), `${label} picker: the page itself does not scroll`);
      assert(await page.locator('.provider .institution-logo img').evaluateAll(imgs => imgs.filter(img => img.complete && img.naturalWidth > 0).length) === 4 && await page.locator('.provider .institution-logo svg').count() === 1, `${label} picker: four logos load, one generic fallback`);
    }
    await button(page, 'Continue').click();
    await settle(page);
    await noOverflow(page, `${label} consent ${variant}`); await targets(page, `${label} consent ${variant}`); await contrast(page, `${label} consent ${variant}`); await cardFits(page, `${label} consent ${variant}`);
    // No page scroll on fixed-height steps: a classic scrollbar would vanish under the dialog's scroll lock and shift the page.
    assert(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight), `${label} consent ${variant}: the page itself does not scroll`);
    await detailsReadable(page, `${label} consent ${variant}`);
    ctas[variant] = await box(button(page, 'Continue to Chase sign-in'));
    await inViewport(page, button(page, 'Continue to Chase sign-in'), `${label} consent ${variant} CTA`);
    if (variant === 'A') {
      const cardBefore = await box(page.locator('.link-card'));
      await button(page, 'Continue to Chase sign-in').click();
      const cardUnder = await box(page.locator('.link-card'));
      assert(Math.abs(cardUnder.x - cardBefore.x) < 0.5 && Math.abs(cardUnder.y - cardBefore.y) < 0.5, `${label} handoff dialog: the page underneath does not move`);
      await contrast(page, `${label} handoff dialog`);
      await inViewport(page, handoffDialog(page), `${label} handoff dialog`);
      await page.waitForTimeout(450);
      await page.keyboard.press('Tab'); await page.keyboard.press('Tab');
      assert(await page.evaluate(() => document.activeElement?.textContent?.trim()) === 'Continue', `${label} handoff dialog: Continue reachable by keyboard`);
      await page.keyboard.press('Enter');
      await page.locator('main h1', { hasText: 'end of the simulated connection flow' }).waitFor();
      await settle(page);
      await noOverflow(page, `${label} reveal`); await targets(page, `${label} reveal`); await contrast(page, `${label} reveal`); await cardFits(page, `${label} reveal`);
      await button(page, 'Continue with demo data').click();
      await settle(page);
      await noOverflow(page, `${label} demo accounts`); await targets(page, `${label} demo accounts`); await contrast(page, `${label} demo accounts`); await cardFits(page, `${label} demo accounts`);
      await button(page, 'Review demo setup').click();
      await settle(page);
      await noOverflow(page, `${label} review`); await targets(page, `${label} review`); await contrast(page, `${label} review`); await cardFits(page, `${label} review`);
    }
    await context.close();
  }
  {
    // Study welcome, #19 and #10 layout.
    const { context, page } = await open('?experiment=linking&variant=A', { width, height });
    await noOverflow(page, `${label} study welcome`); await targets(page, `${label} study welcome`); await inViewport(page, button(page, 'Get started'), `${label} study welcome Get started`);
    await button(page, 'Get started').click();
    await settle(page);
    await noOverflow(page, `${label} preface`); await targets(page, `${label} preface`); await contrast(page, `${label} preface`); await cardFits(page, `${label} preface`);
    const prefaceCard = await box(page.locator('.link-card'));
    assert(Math.abs(prefaceCard.x + prefaceCard.width / 2 - width / 2) < 1 && prefaceCard.height < 440, `${label} preface: one centered, compact card`);
    await button(page, 'Continue').click();
    await settle(page);
    for (const [screen, option] of [['#19', 'Separate views'], ['#10', 'Automate for me']]) {
      assert(await focusedIsH1(page), `${label} ${screen}: heading focused`);
      const skip = await button(page, 'Skip').evaluate(el => ({ color: getComputedStyle(el).color, lede: getComputedStyle(document.querySelector('.link-lede')).color }));
      assert(skip.color === skip.lede && skip.color !== 'rgb(91, 76, 181)', `${label} ${screen}: Skip in neutral secondary text, not violet`);
      // Tab past the radio group (and, on #10, the “cash buffer” term) to Skip.
      for (let i = 0; i < 4 && await page.evaluate(() => document.activeElement?.textContent?.trim() !== 'Skip'); i++) await page.keyboard.press('Tab');
      const focusRing = await page.evaluate(() => { const el = document.activeElement; const st = getComputedStyle(el); return { text: el.textContent.trim(), outline: st.outlineStyle !== 'none' && parseFloat(st.outlineWidth) >= 2 }; });
      assert(focusRing.text === 'Skip' && focusRing.outline, `${label} ${screen}: Skip keeps a visible keyboard focus ring`);
      await button(page, 'Skip').hover();
      assert(await button(page, 'Skip').evaluate((el, before) => getComputedStyle(el).color !== before, skip.color), `${label} ${screen}: Skip has a hover state`);
      await page.mouse.move(0, 0);
      await noOverflow(page, `${label} ${screen}`); await targets(page, `${label} ${screen}`); await contrast(page, `${label} ${screen}`); await cardFits(page, `${label} ${screen}`);
      assert(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight), `${label} ${screen}: fits without page scrolling`);
      const [left, right] = await Promise.all([0, 1].map(i => page.locator('.choice-option').nth(i).boundingBox()));
      assert(Math.abs(left.width - right.width) < 1 && Math.abs(left.height - right.height) < 1 && Math.abs(left.y - right.y) < 1, `${label} ${screen}: the two cards are the same size and aligned`);
      // Nothing is cut off by a scrolling or hidden container, and nothing spills outside its card (the sketches'
      // check badges and cursor overhang their tiles on purpose).
      const clipped = await page.evaluate(() => [...document.querySelectorAll('.choice-option')].flatMap(card => {
        const c = card.getBoundingClientRect();
        return [card, ...card.querySelectorAll('*')].filter(el => {
          const r = el.getBoundingClientRect();
          const cut = getComputedStyle(el).overflow !== 'visible' && (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1);
          return cut || r.left < c.left - 0.5 || r.right > c.right + 0.5 || r.top < c.top - 0.5 || r.bottom > c.bottom + 0.5;
        }).map(el => String(el.className?.baseVal ?? el.className));
      }));
      assert(clipped.length === 0, `${label} ${screen}: nothing clipped or spilling out of the cards${clipped.length ? ` (${clipped.join(', ')})` : ''}`);
      await page.getByRole('radio', { name: option }).check();
      await contrast(page, `${label} ${screen} selected`);
      await inViewport(page, button(page, 'Continue'), `${label} ${screen} Continue`);
      await button(page, 'Continue').click();
      await settle(page);
    }
    assert(await h1(page) === 'Bring your accounts together', `${label}: #19 → #10 → the Connect intro`);
    await context.close();
  }
  const [a, b] = [ctas.A, ctas.B];
  assert(a && b && Math.abs(a.x - b.x) < 1 && Math.abs(a.y - b.y) < 1 && Math.abs(a.width - b.width) < 1 && Math.abs(a.height - b.height) < 1, `${label}: consent CTA in the same place and size in A and B`);
}

// 7. Unchanged screens: pixel diff of before/after captures, when both sets exist.
const before = path.join(HERE, 'before');
const afterDir = path.join(HERE, 'after');
const diffs = {};
if (fs.existsSync(before) && fs.existsSync(afterDir)) {
  const { context, page } = await open();
  for (const file of fs.readdirSync(before).filter(f => /-(overview|decision|compare|connect|connected)\.png$/.test(f))) {
    if (!fs.existsSync(path.join(afterDir, file))) continue;
    const [a, b] = [before, afterDir].map(dir => `data:image/png;base64,${fs.readFileSync(path.join(dir, file)).toString('base64')}`);
    diffs[file] = await page.evaluate(async ([a, b]) => {
      const load = src => new Promise((resolve, reject) => { const img = new Image(); img.onload = () => resolve(img); img.onerror = reject; img.src = src; });
      const [ia, ib] = await Promise.all([load(a), load(b)]);
      if (ia.width !== ib.width || ia.height !== ib.height) return -1;
      const data = img => { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0); return x.getImageData(0, 0, c.width, c.height).data; };
      const [da, db] = [data(ia), data(ib)];
      let n = 0;
      for (let i = 0; i < da.length; i += 4) if (da[i] !== db[i] || da[i + 1] !== db[i + 1] || da[i + 2] !== db[i + 2] || da[i + 3] !== db[i + 3]) n++;
      return n;
    }, [a, b]);
  }
  await context.close();
  for (const [file, n] of Object.entries(diffs)) if (/-(overview|decision|compare)\.png$/.test(file)) assert(n === 0, `Unchanged screen ${file}: 0 px difference`);
}

assert(errors.length === 0, `No page or console errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);
await browser.close();
const result = { date: new Date().toISOString(), base: BASE, passed: checks.length, diffs, checks };
fs.writeFileSync(path.join(HERE, 'results.json'), JSON.stringify(result, null, 2));
console.log(`PASSED ${checks.length} checks`);
console.log('Pixel differences (before → after):', JSON.stringify(diffs));
