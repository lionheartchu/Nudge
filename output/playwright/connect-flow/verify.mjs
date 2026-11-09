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
const SESSION_KEY = 'nudge-linking-session-v1';
const INSTITUTIONS = ['American Express', 'Amex', 'Bank of America', 'Capital One', 'Charles Schwab', 'Schwab', 'Chase', 'Citi', 'Discover', 'Fidelity', 'PNC', 'Wells Fargo'];
const EVENT_NAMES = new Set(['onboarding_started', 'consent_variant_assigned', 'connect_option_selected', 'demo_option_selected', 'intro_continued', 'provider_selected', 'consent_viewed', 'continue_to_authorization_clicked', 'continue_to_authorization_repeated', 'consent_abandoned', 'connection_skipped', 'step_back', 'prototype_reveal_shown', 'demo_continue_selected', 'demo_account_selected', 'demo_setup_completed', 'separate_view_selected', 'unified_view_selected']);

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
  await page.getByText('Details: what each item includes and why').click();
  await page.waitForTimeout(300);
  const r = await page.evaluate(() => {
    const body = document.querySelector('.link-card-body');
    body.scrollTo(0, body.scrollHeight);
    const last = document.querySelector('.link-details > p').getBoundingClientRect();
    return { last: last.bottom, body: body.getBoundingClientRect().bottom, foot: document.querySelector('.link-card-foot').getBoundingClientRect().top };
  });
  const after = await foot();
  assert(r.last <= r.body && r.last <= r.foot - 8 && Math.abs(before.y - after.y) < 1 && Math.abs(before.height - after.height) < 1, `${label}: expanded Details readable above a stable footer`);
  await page.getByText('Details: what each item includes and why').click();
  await page.evaluate(() => document.querySelector('.link-card-body').scrollTo(0, 0));
}
// Study sessions read like the product until the authorization decision: no demo, sample or prototype wording.
const PRE_DECISION_WORDS = /\bdemo\b|sample|prototype|fictional/i;
async function productCopy(page, label) {
  const text = await page.locator('body').innerText();
  const hit = text.match(PRE_DECISION_WORDS);
  assert(!hit && !(await demoTag(page)), `${label}: no demo, sample or prototype wording${hit ? ` (found “${text.slice(Math.max(0, hit.index - 30), hit.index + 20)}”)` : ''}`);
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
  assert(await page.evaluate(() => localStorage.getItem('nudge-linking-study-v1') === null && sessionStorage.getItem('nudge-linking-session-v1') === null), 'Outside a study nothing is recorded');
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

// 2. Study, variant A: intro → picker → consent → reveal → demo setup; persistence, one conversion.
let consentEssentialsA = '';
let introTextA = '';
let studyPage = null;
let ctaStudyA = null;
const essentials = async page => norm(await page.locator('.access-grid').innerText()) + ' | ' + norm(await page.locator('.access-permissions').innerText()) + ' | ' + norm(await page.locator('.link-details').textContent());
const rows = page => page.locator('.provider-list .provider-text strong').allInnerTexts();
const startFlow = async page => { await button(page, 'Connect your accounts').click(); await settle(page); await button(page, 'Choose your bank').click(); await settle(page); };
{
  const { page } = await open('?experiment=linking&variant=A');
  studyPage = page;
  await productCopy(page, 'Study entry');
  assert(await button(page, 'Explore without connecting').isVisible() && await page.locator('.consent').count() === 0, 'Study entry: “Explore without connecting”, no demo disclosure before the choice');
  let s = await study(page);
  assert(s.session?.variant === 'A' && s.session.assignment === 'url', 'Study A: variant fixed by link');
  assert(s.events.map(e => e.event).join() === 'onboarding_started,consent_variant_assigned', 'Study A: session start recorded once');
  await button(page, 'Connect your accounts').click();
  await settle(page);
  assert(await h1(page) === 'Bring your accounts together' && await focusedIsH1(page), 'Intro: heading shown and focused');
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
  assert(named((await study(page)).events, 'connect_option_selected').length === 1, 'Event: connect_option_selected');
  await button(page, 'Choose your bank').click();
  await settle(page);
  assert(await h1(page) === 'Choose your bank' && await focusedIsH1(page), 'Picker: heading shown and focused');
  assert(Math.abs((await page.locator('.link-card').boundingBox()).y - introCard.y) < 1, 'Intro and picker cards share the same top edge');
  await productCopy(page, 'Study picker');
  assert(!(await demoTag(page)), 'Study picker: header demo label hidden');
  assert(named((await study(page)).events, 'intro_continued').length === 1, 'Event: intro_continued');
  assert(JSON.stringify(await rows(page)) === JSON.stringify(['American Express', 'Bank of America', 'Capital One', 'Chase', 'Wells Fargo']), 'Picker: only five popular institutions before searching');
  assert(norm(await page.locator('.link-caption').innerText()) === 'POPULAR', 'Picker: popular list labeled');
  assert(await page.locator('main input[type=checkbox]').count() === 0 && await page.locator('.link-aside, aside').count() === 0, 'Picker: no account-type checkboxes or sidebar');
  assert(await button(page, 'Continue').isDisabled(), 'Picker: Continue needs a choice');
  const pickerText = async () => (await pageText(page)).toLowerCase();
  assert(await page.locator('.link-card-note').count() === 0 && !/prototype|partnership|selected/.test(await pickerText()), 'Picker: no status note, disclaimer or prototype label');
  await page.getByLabel('Search institutions').fill('amex');
  assert(JSON.stringify(await rows(page)) === '["American Express"]', 'Search: alias “amex” finds American Express');
  await page.getByLabel('Search institutions').fill('SCHWAB');
  assert(JSON.stringify(await rows(page)) === '["Charles Schwab"]', 'Search: case-insensitive, beyond the popular list');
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
  assert(named((await study(page)).events, 'continue_to_authorization_clicked').length === 0, 'Double-click on Continue does not trigger the consent CTA');
  await settle(page);
  assert(await page.locator('.link-card').getAttribute('data-variant') === 'A', 'Consent: variant A rendered');
  assert(await page.getByRole('heading', { name: 'How access would work' }).count() === 0, 'Consent A: no additional trust section');
  const grid = await page.locator('.access-grid strong').allInnerTexts();
  assert(JSON.stringify(grid) === JSON.stringify(['Account balances', 'Recent transactions', 'Credit card details', 'Account names and types']), 'Consent: compact summary of four data classes');
  assert(norm(await page.locator('.link-lede').innerText()).startsWith('Nudge would use this to show') && norm(await page.locator('.access-permissions').innerText()).startsWith('Planned: view-only access.'), 'Consent: why and planned permissions in the main view');
  assert(!(await page.locator('.link-details dl').isVisible()), 'Consent: per-item details collapsed by default');
  await page.getByText('Details: what each item includes and why').click();
  assert(await page.locator('.link-details dl').isVisible() && (await page.locator('.link-details dd').count()) === 4, 'Consent: details expand on request');
  await page.getByText('Details: what each item includes and why').click();
  consentEssentialsA = await essentials(page);
  assert(await page.locator('.link-card-note').count() === 0, 'Study consent: no prototype note');
  await page.getByText('Details: what each item includes and why').click();
  await productCopy(page, 'Study consent A with Details open');
  await page.getByText('Details: what each item includes and why').click();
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

  // PRIMARY: the event must already be stored when the reveal reaches the DOM.
  await page.evaluate(([logKey]) => {
    window.__revealCheck = null;
    new MutationObserver((_, observer) => {
      const heading = document.querySelector('main h1');
      if (!heading?.textContent.includes('end of the simulated connection flow')) return;
      const log = JSON.parse(localStorage.getItem(logKey) ?? '{}');
      window.__revealCheck = Object.values(log).some(r => r.events.some(e => e.event === 'continue_to_authorization_clicked'));
      observer.disconnect();
    }).observe(document.querySelector('main'), { childList: true, subtree: true, characterData: true });
  }, [LOG_KEY]);
  const urlBefore = page.url();
  await cta.click();
  assert(await page.evaluate(() => window.__revealCheck) === true, 'PRIMARY: continue_to_authorization_clicked stored before the reveal rendered');
  assert(await h1(page) === 'You’ve reached the end of the simulated connection flow.' && await focusedIsH1(page), 'Reveal: immediate, truthful heading, focused');
  assert(await demoTag(page), 'Study reveal: header demo label back');
  assert((await pageText(page)).includes('No bank account was linked and no credentials were collected.') && (await pageText(page)).includes('Chase’s own page'), 'Reveal: nothing linked, no credentials collected');
  assert(page.url() === urlBefore, 'Reveal: no redirect');
  assert(await page.locator('main input').count() === 0, 'Reveal: no form fields at all');
  await truthful(page, 'Reveal');
  s = await study(page);
  const primary = named(s.events, 'continue_to_authorization_clicked');
  assert(primary.length === 1 && JSON.stringify(primary[0].metadata) === '{"providerCount":1}' && primary[0].step === 'consent', 'PRIMARY: one event, institution count only');
  assert(s.events.findIndex(e => e.event === 'continue_to_authorization_clicked') < s.events.findIndex(e => e.event === 'prototype_reveal_shown'), 'PRIMARY precedes prototype_reveal_shown');
  assert(await button(page, 'Continue with demo data').isVisible() && await button(page, 'Back to account selection').isVisible(), 'Reveal: demo continuation and back');
  await settle(page);

  await button(page, 'Back to account selection').click();
  await settle(page);
  assert(await h1(page) === 'Choose your bank' && await page.getByRole('radio', { name: 'Chase', exact: true }).isChecked(), 'Back to account selection keeps Chase');
  await button(page, 'Continue').click();
  await settle(page);
  await button(page, 'Continue to Chase sign-in').click();
  await settle(page);
  s = await study(page);
  assert(named(s.events, 'continue_to_authorization_clicked').length === 1 && named(s.events, 'continue_to_authorization_repeated').length === 1, 'PRIMARY: retry is logged as a repeat, never a second conversion');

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
  await page.locator('#overview-title').waitFor();
  const after = await pageText(page);
  assert(after.includes('$540') && after.includes('$485') && after.includes('$5 short') && after.includes('Alex’s demo accounts'), 'Overview after demo setup: financial values unchanged');
  s = await study(page);
  assert(named(s.events, 'demo_setup_completed')[0]?.metadata?.demoAccountCount === 3, 'Event: demo_setup_completed');
  const json = JSON.stringify(s.log).toLowerCase();
  assert(INSTITUTIONS.every(name => !json.includes(name.toLowerCase())) && !json.includes('zzz'), 'Privacy: no institution names or search text stored');
  assert(s.events.every(e => e.sessionId === s.session.sessionId && e.variant === 'A' && EVENT_NAMES.has(e.event) && !Number.isNaN(Date.parse(e.timestamp))), 'Events follow the schema');
}

// 3. Study, variant B: identical intro, same essentials, planned-trust panel; Not now keeps the choice.
{
  const { context, page } = await open('?experiment=linking&variant=B');
  await button(page, 'Connect your accounts').click();
  await settle(page);
  assert(norm(await page.locator('.link-card').innerText()) === introTextA, 'Intro: identical in variants A and B');
  await button(page, 'Choose your bank').click();
  await settle(page);
  await page.getByRole('radio', { name: 'Chase', exact: true }).check();
  await button(page, 'Continue').click();
  await settle(page);
  assert(await page.locator('.link-card').getAttribute('data-variant') === 'B' && !(await demoTag(page)) && await page.locator('.link-card-note').count() === 0, 'Study consent B: rendered without prototype note or demo label');
  await page.getByText('Details: what each item includes and why').click();
  await productCopy(page, 'Study consent B with Details open');
  await page.getByText('Details: what each item includes and why').click();
  const ctaStudyB = await box(button(page, 'Continue to Chase sign-in'));
  assert(Math.abs(ctaStudyB.x - ctaStudyA.x) < 1 && Math.abs(ctaStudyB.y - ctaStudyA.y) < 1 && Math.abs(ctaStudyB.width - ctaStudyA.width) < 1, 'Study mode: consent CTA in the same place and size in A and B');
  await detailsReadable(page, 'Study consent B');
  assert(await essentials(page) === consentEssentialsA, 'Consent A and B: identical essential disclosures');
  const items = await page.locator('.planned li').allInnerTexts();
  assert(await page.getByRole('heading', { name: 'How access would work' }).isVisible() && items.length === 3 && items.every(t => /(you’d|you could|would|isn’t designed)/i.test(t)), 'Consent B: additional explanation, all conditional');
  assert((await pageText(page)).includes('These describe how Nudge plans to handle a future connection.'), 'Consent B: planned-behavior note');
  await truthful(page, 'Consent B');
  await button(page, 'Not now').click();
  await settle(page);
  assert(await button(page, 'Connect your accounts').isVisible() && await page.evaluate(() => document.activeElement?.textContent?.includes('Connect your accounts')), 'Not now: back at the entry, focus on Connect your accounts');
  assert(named((await study(page)).events, 'consent_abandoned').at(-1)?.metadata?.via === 'not_now', 'Event: consent_abandoned via not_now');
  await startFlow(page);
  assert(await page.getByRole('radio', { name: 'Chase', exact: true }).isChecked(), 'Selection persists through Not now');
  await page.getByRole('radio', { name: 'Capital One', exact: true }).check();
  await button(page, 'Continue').click();
  await settle(page);
  assert(await h1(page) === 'Review access for Capital One', 'Consent follows the newly chosen institution');
  await cardFits(page, 'Study consent B, Capital One');
  await button(page, 'Continue to Capital One sign-in').click();
  assert((await pageText(page)).includes('Capital One’s own page'), 'Reveal names the chosen institution');
  const s = await study(page);
  assert(named(s.events, 'continue_to_authorization_clicked').length === 1 && s.events.every(e => e.variant === 'B'), 'PRIMARY (B) recorded');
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
      assert(await page.locator('.link-card').getAttribute('data-variant') === s.session.variant, 'Consent renders the assigned variant');
      await page.goto(`${BASE}?experiment=linking&variant=${s.session.variant === 'A' ? 'B' : 'A'}`, { waitUntil: 'networkidle' });
      const switched = await study(page);
      assert(switched.session.sessionId !== s.session.sessionId && switched.session.variant !== s.session.variant, 'A different variant link starts a new session');
    }
    if (i === 1) {
      await startFlow(page);
      await button(page, 'Not now').click();
      await settle(page);
      assert(named((await study(page)).events, 'connection_skipped').length === 1 && await button(page, 'Explore without connecting').isVisible(), 'Not now on the picker: connection_skipped, entry shown');
      await button(page, 'Connect your accounts').click();
      await settle(page);
      await button(page, 'Back').click();
      await settle(page);
      assert(named((await study(page)).events, 'step_back').at(-1)?.metadata?.to === 'entry' && await page.evaluate(() => document.activeElement?.textContent?.includes('Connect your accounts')), 'Intro Back returns to the entry with focus restored');
      await button(page, 'Connect your accounts').click();
      await settle(page);
      await button(page, 'Explore without connecting').click();
      assert(await page.getByRole('button', { name: /Loading sample data \d of 4/ }).isVisible(), 'Intro: Explore without connecting starts the existing demo path');
      assert(norm(await page.locator('.consent').innerText()) === 'You’re exploring Nudge with fictional sample data for Alex. No bank account is connected.' && await demoTag(page), 'Without connecting: fictional sample data disclosed, demo label back');
      assert(named((await study(page)).events, 'demo_option_selected').at(-1)?.step === 'intro', 'Event: demo_option_selected from the intro');
      await button(page, 'Continue').waitFor({ timeout: 10000 });
      assert(norm(await page.locator('h1').innerText()) === 'Your sample accounts are ready', 'Without connecting: never says an account was connected');
      await button(page, 'Continue').click();
      await page.locator('#overview-title').waitFor();
      assert((await pageText(page)).includes('$5 short'), 'Demo from the intro reaches the unchanged Overview');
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
  assert(summary.includes('Continued to authorization Yes · 1 repeat') && summary.includes('Continued past intro Yes') && summary.includes('Variant A · set by link'), 'Researcher panel summarizes the session');
  const [json] = await Promise.all([page.waitForEvent('download'), dialog.locator('.research-row').first().getByRole('button', { name: 'JSON' }).click()]);
  const exported = JSON.parse(fs.readFileSync(await json.path(), 'utf8'));
  assert(exported.schema === 'nudge-linking-study/v1' && exported.sessions.length === 1 && exported.sessions[0].summary.continuedToAuthorization === true && exported.sessions[0].summary.continuedFromIntro === true && exported.sessions[0].summary.demoSetupCompleted === true, 'Export JSON: per-session summary and events');
  const [csv] = await Promise.all([page.waitForEvent('download'), dialog.locator('.research-row').first().getByRole('button', { name: 'CSV' }).click()]);
  const lines = fs.readFileSync(await csv.path(), 'utf8').split('\n');
  assert(lines[0] === 'sessionId,variant,event,timestamp,step,metadata' && lines.length === exported.sessions[0].events.length + 1, 'Export CSV: one row per event');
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
    if (variant === 'A') { await noOverflow(page, `${label} picker`); await targets(page, `${label} picker`); await contrast(page, `${label} picker`); await cardFits(page, `${label} picker`); }
    await button(page, 'Continue').click();
    await settle(page);
    await noOverflow(page, `${label} consent ${variant}`); await targets(page, `${label} consent ${variant}`); await contrast(page, `${label} consent ${variant}`); await cardFits(page, `${label} consent ${variant}`);
    await detailsReadable(page, `${label} consent ${variant}`);
    ctas[variant] = await box(button(page, 'Continue to Chase sign-in'));
    await inViewport(page, button(page, 'Continue to Chase sign-in'), `${label} consent ${variant} CTA`);
    if (variant === 'A') {
      await button(page, 'Continue to Chase sign-in').click();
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
