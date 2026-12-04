// The homepage motion polish (December 3–4, 2026): the hero entrance and scroll cue, the sticky nav (glass, and dark glass over the
// Undertow chapter), chapter-heading reveals with the overview quote's rule, the Compare sheet's sheen, the Context
// Lens's discovery cues (with its FLIP and assumption toggle unchanged), the Undertow chapter's own reveal, the Growth
// bars and legend, reduced motion, phones, and the two entries (Try sample data, Connect accounts).
//   npx vite preview --port 4184 --strictPort         (the homepage)
//   PLAID_MOCK=1 npx vite --port 4173 --strictPort    (Connect accounts opens the connection sheet)
//   PLAYWRIGHT_PATH=… node output/playwright/homepage/motion.mjs [http://127.0.0.1:4184/] [http://127.0.0.1:4173/]
const { chromium } = await import(process.env.PLAYWRIGHT_PATH ?? 'playwright');
const BASE = process.argv[2] ?? 'http://127.0.0.1:4184/';
const MOCK = process.argv[3] ?? 'http://127.0.0.1:4173/';
const browser = await chromium.launch({ channel: 'chrome', args: ['--force-color-profile=srgb'] });
const checks = [];
const errors = [];
const assert = (ok, label) => { if (!ok) throw new Error(`FAILED: ${label}`); checks.push(label); console.log(`PASS  ${label}`); };

async function open(viewport, motion = 'no-preference', base = BASE) {
  const context = await browser.newContext({ viewport, reducedMotion: motion });
  const page = await context.newPage();
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/api\/plaid/.test(m.text()) && !/404/.test(m.text())) errors.push(m.text()); });
  await page.goto(base, { waitUntil: 'networkidle' });
  return { context, page };
}
const scrollTo = (page, selector, share = 0) => page.evaluate(([selector, share]) => {
  const top = selector ? document.querySelector(selector).getBoundingClientRect().top + scrollY - innerHeight * share : 0;
  window.scrollTo({ top: Math.max(0, Math.round(top)), behavior: 'instant' });
}, [selector, share]);
const style = (page, selector, prop, pseudo = null) => page.evaluate(([s, p, pseudo]) => getComputedStyle(document.querySelector(s), pseudo)[p], [selector, prop, pseudo]);
const nav = page => page.evaluate(() => { const n = document.querySelector('.lp-nav'); return { scrolled: n.classList.contains('is-scrolled'), dark: n.classList.contains('is-dark'), bg: getComputedStyle(n).backgroundColor, mark: getComputedStyle(n.querySelector('.wordmark')).color, height: n.offsetHeight, top: Math.round(n.getBoundingClientRect().top) }; });

// ---- 1440 × 900, motion on
{
  const { context, page } = await open({ width: 1440, height: 900 });
  // Hero entrance
  const hero = await page.evaluate(() => [...document.querySelectorAll('#v4-title > span > span')].map(s => `${getComputedStyle(s).animationName} ${getComputedStyle(s).animationDelay}`));
  assert(hero.join(' | ') === 'v4-hero-rise 0.04s | v4-hero-rise 0.125s | v4-hero-rise 0.21s' && await page.locator('#v4-title').innerText() === 'Understand\nyour money\nwhile you decide.', 'Hero: three masked lines rise at 40 / 125 / 210 ms; the heading reads the same');
  assert(await style(page, '.v4-invite', 'animationName') === 'v4-fade-rise' && await style(page, '.v4-film', 'animationName') === 'v4-film-settle' && await style(page, '#v4-title > span', 'overflow') === 'hidden', 'Hero: the invitation rises after the lines and the film settles');
  await page.waitForTimeout(1300);
  assert(await page.evaluate(() => [...document.querySelectorAll('#v4-title > span > span, .v4-invite')].every(s => getComputedStyle(s).opacity === '1' && ['none', 'matrix(1, 0, 0, 1, 0, 0)'].includes(getComputedStyle(s).transform))), 'Hero: everything at rest after the entrance');

  // Scroll cue: two chevrons in the text column, 12px below the hero's edge, pulsing in turn; it fades once scrolled
  const cue = () => page.evaluate(() => {
    const a = document.querySelector('.v4-scroll'), svg = a.querySelector('svg'), r = a.getBoundingClientRect(), s = svg.getBoundingClientRect();
    const paths = [...svg.querySelectorAll('path')].map(p => getComputedStyle(p));
    return {
      box: [Math.round(r.width), Math.round(r.height)], left: Math.round(s.left), text: Math.round(document.querySelector('.v4-invite').getBoundingClientRect().left),
      below: Math.round(s.bottom - document.querySelector('.v4-opening').getBoundingClientRect().bottom),
      onTop: !!document.elementFromPoint(s.left + 8, s.bottom - 3)?.closest('.v4-scroll'),
      paths: paths.map(p => `${p.animationName} ${p.animationDuration} ${p.animationDelay} ${p.animationIterationCount} ${p.animationPlayState}`),
      stroke: svg.getAttribute('stroke-width'), opacity: getComputedStyle(a).opacity, visibility: getComputedStyle(a).visibility, events: getComputedStyle(a).pointerEvents,
      color: getComputedStyle(a).color, violet: getComputedStyle(document.querySelector('.v4-kicker')).color,
    };
  });
  const rest = await cue();
  assert(rest.box.join() === '44,44' && rest.left === rest.text && rest.below === 12 && rest.onTop && rest.stroke === '1.6', 'Scroll cue: a 44px target in the text column, 12px below the hero’s edge, not covered by the next chapter');
  assert(rest.paths.join(' | ') === 'v4-cue 1.8s 0s infinite running | v4-cue 1.8s 0.22s infinite running', 'Scroll cue: two chevrons pulse downward, the second 0.22s later');
  await page.locator('.v4-scroll').hover(); await page.waitForTimeout(250);
  assert((await cue()).color === rest.violet, 'Scroll cue: violet on hover');
  await page.mouse.move(1300, 120);
  await page.evaluate(() => window.scrollTo({ top: 41, behavior: 'instant' })); await page.waitForTimeout(400);
  const away = await cue();
  assert(away.opacity === '0' && away.visibility === 'hidden' && away.events === 'none' && away.paths.every(p => p.endsWith('paused')), 'Scroll cue: past 40px it fades out, leaves the tab order and pauses');
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' })); await page.waitForTimeout(400);
  const back = await cue();
  assert(back.opacity === '1' && back.visibility === 'visible' && back.paths.every(p => p.endsWith('running')), 'Scroll cue: back near the top it returns');
  await page.locator('.v4-scroll').click();
  await page.waitForTimeout(120);
  const gliding = await page.evaluate(() => scrollY);
  await page.waitForFunction(() => { const how = document.querySelector('#how'); return Math.abs(how.getBoundingClientRect().top - parseFloat(getComputedStyle(how).scrollMarginTop)) < 2; }, null, { timeout: 4000 }); // #how keeps its 24px scroll margin
  assert(gliding > 0 && gliding < await page.evaluate(() => scrollY) && await page.evaluate(() => location.hash) === '#how', 'Scroll cue: a click glides to the product overview (#how)');
  await page.evaluate(() => { history.replaceState(null, '', location.pathname); window.scrollTo({ top: 0, behavior: 'instant' }); }); await page.waitForTimeout(400);

  // Nav
  const top = await nav(page);
  assert(await style(page, '.lp-nav', 'position') === 'sticky' && !top.scrolled && !top.dark && top.bg === 'rgba(0, 0, 0, 0)', 'Nav: sticky and clear over the hero');
  await page.evaluate(() => window.scrollTo({ top: 120, behavior: 'instant' })); await page.waitForTimeout(400);
  const glass = await nav(page);
  assert(glass.scrolled && !glass.dark && glass.bg === 'rgba(250, 250, 248, 0.86)' && glass.top === 0 && glass.height === top.height && (await style(page, '.lp-nav', 'backdropFilter')).includes('blur(14px)'), 'Nav: ivory glass once scrolled, still at the top and the same height');

  // Overview: the heading and the quote reveal, and the quote's rule draws down
  assert(await page.evaluate(() => document.querySelectorAll('[data-reveal]').length) === 6 && await page.evaluate(() => ['#v4-reason', '.v4-reflect-lede', '.v4-growth-head > p'].every(s => !document.querySelector(s).classList.contains('is-in') && getComputedStyle(document.querySelector(s)).opacity === '0')), 'Reveals: six chapter headings; those further down wait out of sight');
  await scrollTo(page, '#how'); await page.waitForTimeout(1200);
  const overview = await page.evaluate(() => [...document.querySelectorAll('#how [data-reveal]')].map(n => `${n.classList.contains('is-in')} ${getComputedStyle(n).opacity} ${getComputedStyle(n).filter} ${getComputedStyle(n).transform}`));
  assert(overview.every(v => v === 'true 1 none none'), 'Overview: the heading and the quote come into focus, and are sharp at rest');
  assert(await style(page, '.rp-overview blockquote', 'transform', '::before') === 'matrix(1, 0, 0, 1, 0, 0)' && await style(page, '.rp-overview blockquote', 'borderLeftColor') === 'rgba(0, 0, 0, 0)', 'Overview: the quote’s violet rule has drawn down over its own border');

  // Compare: the sheen crosses the sheet while it unfolds, and is gone at either end
  const sheen = await page.evaluate(async () => {
    const track = document.querySelector('.v4-track'), stage = document.querySelector('.v4-pin');
    const start = track.getBoundingClientRect().top + scrollY - innerHeight;
    const samples = [];
    for (let i = 0; i <= 40; i++) {
      window.scrollTo({ top: start + i * (track.offsetHeight + innerHeight) / 40, behavior: 'instant' });
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      samples.push({ o: Number(stage.style.getPropertyValue('--sheen-o') || 0), x: parseFloat(stage.style.getPropertyValue('--sheen-x') || '-65'), recline: parseFloat(stage.style.getPropertyValue('--recline') || '0') });
    }
    return samples;
  });
  const peak = Math.max(...sheen.map(s => s.o));
  const lit = sheen.filter(s => s.o > 0);
  assert(peak > .4 && peak <= .6 && sheen[0].o === 0 && sheen.at(-1).o === 0 && lit.every((s, i) => i === 0 || s.x >= lit[i - 1].x), `Compare: the sheen peaks at ${peak.toFixed(2)} mid-unfold, moves one way, and is off at both ends`);
  assert(lit.every(s => s.recline > 0.4 && s.recline < 21.6) && (await style(page, '.v4-aperture', 'content', '::after')) !== 'none', 'Compare: the sheen shows only while the sheet reclines (the unfold reuses CompareStage’s own scroll)');

  // Context Lens: one beckon on entry, the hover focus, the FLIP and the toggle symbol
  await scrollTo(page, '#feature', .1); await page.waitForTimeout(500);
  const label = page.locator('.elens-total label');
  assert(await page.evaluate(() => document.querySelector('.elens').classList.contains('is-in')) && await label.evaluate(l => l.getAnimations().some(a => a.animationName === 'elens-beckon')), 'Context Lens: $200 beckons once as the chapter comes into view');
  await page.waitForTimeout(1500);
  const box = await label.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await page.waitForTimeout(400);
  assert(await style(page, '.elens-word', 'opacity') === '0.56' && await style(page, '.elens-ending', 'opacity') === '0.56' && await style(page, '.elens-total label', 'backgroundColor') === 'rgba(24, 101, 79, 0.09)', 'Context Lens: hovering $200 tints it and steps the sentence back');
  const before = await label.boundingBox();
  await label.click();
  const flying = await page.evaluate(() => [...document.querySelectorAll('.elens [data-travel]')].every(n => n.getAnimations().some(a => !a.animationName)));
  await page.waitForTimeout(700);
  assert(flying && await page.locator('.elens').getAttribute('data-open') === 'true' && await style(page, '.elens-foot button > span', 'transform') === 'matrix(-1, 0, 0, -1, 0, 0)', 'Context Lens: clicking $200 runs the same FLIP flight; the toggle symbol turns');
  await page.getByLabel('Include bill estimate').uncheck(); await page.waitForTimeout(300);
  const without = await label.innerText();
  await page.getByLabel('Include bill estimate').check(); await page.waitForTimeout(300);
  assert(without === '$260' && await label.innerText() === '$200', 'Context Lens: the bill estimate still switches $200 ↔ $260');
  await page.getByRole('button', { name: /Close calculation/ }).click(); await page.waitForTimeout(700);
  assert(await page.locator('.elens').getAttribute('data-open') === 'false' && await label.evaluate(l => !l.getAnimations().some(a => a.animationName === 'elens-beckon')) && JSON.stringify(await label.boundingBox()) === JSON.stringify(before), 'Context Lens: closing returns $200 to the same box, without beckoning again');

  // Undertow: dark glass over it, its heading and lede reveal, its own saved-reason reveal untouched
  await scrollTo(page, '#optical-field'); await page.waitForTimeout(1200);
  const dark = await nav(page);
  assert(dark.dark && dark.bg === 'rgba(23, 32, 36, 0.74)' && dark.mark === 'rgb(243, 241, 246)', 'Nav: dark glass with a light wordmark over the Undertow chapter');
  assert(await page.evaluate(() => ['#v4-reason', '.v4-reflect-lede'].every(s => document.querySelector(s).classList.contains('is-in') && getComputedStyle(document.querySelector(s)).opacity === '1')) && await page.evaluate(() => !document.querySelector('.v4-saved-reason').hasAttribute('data-reveal')), 'Undertow: the heading and lede reveal; the saved reason keeps its own reveal');
  const drawn = await page.evaluate(() => !!document.querySelector('.undertow-field canvas[data-drawn]'));
  if (drawn) {
    const [reveal, opacity] = await page.evaluate(() => [document.querySelector('#optical-field').style.getPropertyValue('--reason-reveal'), getComputedStyle(document.querySelector('.v4-saved-reason')).opacity]);
    assert(reveal !== '' && Math.abs(Number(opacity) - Number(reveal)) < .01, `Undertow: the canvas draws and the saved reason follows --reason-reveal (${Number(reveal).toFixed(2)})`);
  } else console.log('NOTE  Undertow canvas not drawn in this browser (no WebGL2); the still image stands in');

  // Growth: bars unfold, figures and the guide follow; the legend shows one part of each bar
  await scrollTo(page, '.v4-growth', .6); await page.waitForTimeout(200); // the heading in view, the chart just below
  assert(await style(page, '.v4-bar', 'transform') === 'matrix(0, 0, 0, 1, 0, 0)' && !(await page.evaluate(() => document.querySelector('.v4-graph').classList.contains('is-in'))), 'Growth: the bars wait folded until the chart is in view');
  await scrollTo(page, '.v4-graph', .1); await page.waitForTimeout(150);
  const delays = await page.evaluate(() => [...document.querySelectorAll('.v4-bar')].map(b => getComputedStyle(b).transitionDelay));
  await page.waitForTimeout(1400);
  const unfolded = await page.evaluate(() => ({ bars: [...document.querySelectorAll('.v4-bar')].map(b => getComputedStyle(b).transform), values: [...document.querySelectorAll('.v4-graph .unfold-value')].map(v => getComputedStyle(v).opacity), guide: getComputedStyle(document.querySelector('.v4-month .v4-plot'), '::after').transform, fromRight: [...document.querySelectorAll('.v4-bar')].every(b => Math.abs(parseFloat(getComputedStyle(b).transformOrigin) - b.getBoundingClientRect().width) < 1) }));
  assert(delays.join() === '0s,0.14s' && unfolded.bars.every(t => t === 'none') && unfolded.values.length === 6 && unfolded.values.every(o => o === '1') && ['none', 'matrix(1, 0, 0, 1, 0, 0)'].includes(unfolded.guide) && unfolded.fromRight, 'Growth: October then November unfold from the right; all six figures and the $200 guide follow');
  const legend = page.locator('.v4-legend-btn');
  assert(await legend.count() === 3 && (await legend.allInnerTexts()).join(' | ') === 'Expected phone bill | Card payment | Cash kept' && await page.evaluate(() => [...document.querySelectorAll('.v4-legend-btn')].every(b => b.getBoundingClientRect().height - 2 * parseFloat(getComputedStyle(b, '::after').top) >= 44)), 'Growth legend: three buttons, the same labels, 44px targets');
  await legend.nth(1).hover(); await page.waitForTimeout(350);
  const isolated = await page.evaluate(() => ({ focus: document.querySelector('.v4-graph').dataset.focus, paid: getComputedStyle(document.querySelector('.v4-bar .v4-paid')).opacity, kept: getComputedStyle(document.querySelector('.v4-bar .v4-kept')).opacity }));
  assert(isolated.focus === 'paid' && isolated.paid === '1' && isolated.kept === '0.28', 'Growth legend: hovering Card payment shows only the payments');
  await page.mouse.move(10, 10); await page.waitForTimeout(100);
  assert(await page.evaluate(() => !('focus' in document.querySelector('.v4-graph').dataset)), 'Growth legend: moving away shows every part again');
  await legend.nth(2).click(); await page.mouse.move(10, 10); await page.waitForTimeout(100);
  assert(await legend.nth(2).getAttribute('aria-pressed') === 'true' && await page.evaluate(() => document.querySelector('.v4-graph').dataset.focus) === 'kept', 'Growth legend: a click pins Cash kept');
  await legend.nth(2).focus(); await page.keyboard.press('Enter');
  assert(await legend.nth(2).getAttribute('aria-pressed') === 'false' && await page.evaluate(() => !('focus' in document.querySelector('.v4-graph').dataset)), 'Growth legend: Enter unpins it');
  await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' })); await page.waitForTimeout(400);
  const bottom = await nav(page);
  assert(bottom.scrolled && !bottom.dark, 'Nav: back to ivory glass after the Undertow chapter');
  await context.close();
}

// ---- 1280 × 800: the same stops in a smaller window
{
  const { context, page } = await open({ width: 1280, height: 800 });
  await page.waitForTimeout(1200);
  await scrollTo(page, '#optical-field'); await page.waitForTimeout(700);
  const dark = await nav(page);
  await scrollTo(page, '#feature', .1); await page.waitForTimeout(400);
  const light = await nav(page);
  assert(dark.dark && light.scrolled && !light.dark && await page.evaluate(() => document.documentElement.scrollWidth) === 1280, '1280: the nav inverts over Undertow and not before; no horizontal scroll');
  await context.close();
}

// ---- Reduced motion: the final state at once
{
  const { context, page } = await open({ width: 1440, height: 900 }, 'reduce');
  const still = await page.evaluate(() => ({
    reveals: [...document.querySelectorAll('[data-reveal]')].every(n => n.classList.contains('is-in') && getComputedStyle(n).opacity === '1' && getComputedStyle(n).filter === 'none'),
    hero: [...document.querySelectorAll('#v4-title > span > span, .v4-invite, .v4-film')].every(n => getComputedStyle(n).animationName === 'none'),
    bars: [...document.querySelectorAll('.v4-bar')].every(b => getComputedStyle(b).transform === 'none'),
    values: [...document.querySelectorAll('.v4-graph .unfold-value')].every(v => getComputedStyle(v).opacity === '1'),
    sheen: getComputedStyle(document.querySelector('.v4-aperture'), '::after').content,
    rule: getComputedStyle(document.querySelector('.rp-overview blockquote')).borderLeftColor,
    beckon: getComputedStyle(document.querySelector('.elens-total label')).animationName,
    navMotion: getComputedStyle(document.querySelector('.lp-nav')).transitionDuration,
    cue: [...document.querySelectorAll('.v4-scroll path')].map(p => `${getComputedStyle(p).animationName} ${getComputedStyle(p).opacity}`).join(),
  }));
  assert(still.reveals && still.hero && still.bars && still.values && still.sheen === 'none' && still.rule !== 'rgba(0, 0, 0, 0)', 'Reduced motion: every heading, figure and bar is in place at once; no entrance, sheen or drawn rule');
  assert(still.beckon === 'none' && parseFloat(still.navMotion) < .001 && still.cue === 'none 0.65,none 0.65', 'Reduced motion: no beckon or pulse (the chevrons rest at 65%), and the nav changes without easing');
  await page.evaluate(() => window.scrollTo({ top: 200, behavior: 'instant' })); await page.waitForTimeout(200);
  assert((await nav(page)).scrolled, 'Reduced motion: the nav still turns to glass');
  await context.close();
}

// ---- Phones: no sheen, the hero's first lines still run together, nothing wider than the window
for (const [w, h] of [[390, 844], [360, 780]]) {
  const { context, page } = await open({ width: w, height: h });
  const phone = await page.evaluate(() => ({
    lines: [...document.querySelectorAll('#v4-title > span')].map(s => getComputedStyle(s).display).join(),
    fade: getComputedStyle(document.querySelector('#v4-title > span > span')).animationName,
    sheen: getComputedStyle(document.querySelector('.v4-aperture'), '::after').content,
    cue: getComputedStyle(document.querySelector('.v4-scroll')).display,
  }));
  assert(phone.lines === 'inline,inline,block' && phone.fade === 'v4-fade' && phone.sheen === 'none' && phone.cue === 'none', `${w}: the hero lines keep their phone layout and fade in place; no sheen or scroll cue`);
  let widest = 0;
  for (const stop of ['#how', '#feature', '#optical-field', '.v4-growth', '.v4-close']) {
    await scrollTo(page, stop); await page.waitForTimeout(250);
    widest = Math.max(widest, await page.evaluate(() => document.documentElement.scrollWidth));
  }
  await page.waitForTimeout(900);
  assert(widest === w && (await nav(page)).scrolled, `${w}: no horizontal scroll at any chapter; the nav is glass`);
  await context.close();
}

// ---- The entries still work
{
  const { context, page } = await open({ width: 1440, height: 900 });
  await page.getByRole('button', { name: 'Try sample data', exact: true }).first().click();
  await page.locator('#overview-title').waitFor();
  assert(true, 'Try sample data enters the product');
  await context.close();
  const mock = await open({ width: 1440, height: 900 }, 'no-preference', MOCK);
  await mock.page.getByRole('button', { name: 'Connect accounts' }).click();
  await mock.page.locator('dialog.plaid-dialog[open]').waitFor();
  assert((await mock.page.locator('.plaid-dialog h2').innerText()) === 'Connect your accounts', 'Connect accounts opens the connection sheet');
  await mock.context.close();
}

await browser.close();
assert(errors.length === 0, `No console or page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);
console.log(`\n${checks.length} checks passed`);
