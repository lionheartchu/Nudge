// The homepage hero film (public/assets/homepage/hero/nudge-hero.mp4 and .webp) on the integrated homepage, at
// 1440 × 900, 1280 × 800, 390 × 844 and 360 × 780: the poster and film sources, muted looping inline playback with
// no audio, the crop (52% 50% from 761px up, 56% 50% below), play and pause, pausing out of view, reduced motion
// (poster only), the poster matching the film's first frame, and the hero layout identical to the earlier film's.
// "Before" serves the earlier window-seat film at the same addresses with its earlier crop, so only the film differs.
//   npx vite preview --port 4184 --strictPort
//   PLAYWRIGHT_PATH=… node output/playwright/homepage/hero-video.mjs [http://127.0.0.1:4184/]
import fs from 'node:fs';
import path from 'node:path';

const { chromium } = await import(process.env.PLAYWRIGHT_PATH ?? 'playwright');
const BASE = process.argv[2] ?? 'http://127.0.0.1:4184/';
const HERE = path.dirname(new URL(import.meta.url).pathname);
const ROOT = path.resolve(HERE, '../../..');
const OUT = path.join(HERE, 'hero-video');
for (const d of ['before', 'after']) fs.mkdirSync(path.join(OUT, d), { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--disable-gpu', '--force-color-profile=srgb'] });
const checks = [];
const errors = [];
const assert = (ok, label) => { if (!ok) throw new Error(`FAILED: ${label}`); checks.push(label); console.log(`PASS  ${label}`); };
const OLD = path.join(ROOT, 'public/assets/homepage/editorial-v3/window-seat');
const SIZES = [[1440, 900], [1280, 800], [390, 844], [360, 780]];

async function open([width, height], { motion = 'no-preference', earlier = false } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, reducedMotion: motion });
  const requests = [];
  if (earlier) {
    await context.route('**/assets/homepage/hero/nudge-hero.*', r => r.fulfill({ path: OLD + path.extname(new URL(r.request().url()).pathname) }));
    await context.addInitScript(() => addEventListener('DOMContentLoaded', () => {
      const s = document.createElement('style');
      s.textContent = '.v4-film :is(video, img) { object-position: 62% center !important; } @media (min-width: 761px) { .v4-refined .v4-film :is(img, video) { object-position: 61% center !important; } }';
      document.head.append(s);
    }));
  }
  const page = await context.newPage();
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('request', r => requests.push(new URL(r.url()).pathname));
  await page.goto(BASE, { waitUntil: 'networkidle' });
  return { context, page, requests };
}
const film = page => page.locator('.ed-film video');
const atStart = page => page.evaluate(() => new Promise(r => { const v = document.querySelector('.ed-film video'); v.pause(); if (v.currentTime === 0 && v.readyState >= 2) return r(); v.addEventListener('seeked', () => r(), { once: true }); v.currentTime = 0; }));
// Measured once the hero's entrance (headline lines, invitation, film) has finished; the scroll cue pulses on.
const layout = page => page.evaluate(async () => { await Promise.all(document.getAnimations().filter(a => a.effect?.target?.closest?.('.v4-opening') && a.effect.getTiming().iterations !== Infinity).map(a => a.finished)); return Object.fromEntries(['.v4-hero-copy h1', '.v4-invite p', '.v4-invite .lp-start', '.v4-invite .entry-link', '.v4-film', '.lp-nav', '.v4-scroll'].map(sel => {
  const el = document.querySelector(sel);
  const r = el?.getBoundingClientRect();
  return [sel, r && getComputedStyle(el).display !== 'none' ? [r.x, r.y, r.width, r.height].map(Math.round).join(',') : 'hidden'];
})); });

for (const size of SIZES) {
  const [w] = size;
  // Before: the earlier film and crop, for the layout baseline and the pair.
  const before = await open(size, { earlier: true });
  await before.page.waitForFunction(() => document.querySelector('.ed-film video')?.readyState >= 2, null, { timeout: 15000 });
  await atStart(before.page);
  const was = await layout(before.page);
  await before.page.mouse.move(1, 1);
  await before.page.screenshot({ path: path.join(OUT, 'before', `${w}-hero.png`) });
  await before.context.close();

  const { context, page, requests } = await open(size);
  const img = page.locator('.ed-film img');
  assert(await img.getAttribute('src') === '/assets/homepage/hero/nudge-hero.webp' && await img.evaluate(i => `${i.naturalWidth}×${i.naturalHeight}`) === '1280×720' && await img.getAttribute('alt') === 'Hands typing on a laptop on a small round table.', `${w}: the poster is nudge-hero.webp (1280 × 720) with a matching description`);
  await page.waitForFunction(() => { const v = document.querySelector('.ed-film video'); return v && !v.paused && v.currentTime > 0.6; }, null, { timeout: 15000 });
  const v = await film(page).evaluate(v => ({ src: v.getAttribute('src'), poster: v.getAttribute('poster'), muted: v.muted, loop: v.loop, inline: v.playsInline, hidden: v.getAttribute('aria-hidden'), duration: Math.round(v.duration * 100) / 100, size: `${v.videoWidth}×${v.videoHeight}`, audio: v.webkitAudioDecodedByteCount, position: getComputedStyle(v).objectPosition, imgPosition: getComputedStyle(document.querySelector('.ed-film img')).objectPosition }));
  assert(v.src === '/assets/homepage/hero/nudge-hero.mp4' && v.poster === '/assets/homepage/hero/nudge-hero.webp' && v.muted && v.loop && v.inline && v.hidden === 'true' && v.duration === 10 && v.size === '1280×720', `${w}: nudge-hero.mp4 (1280 × 720, 10 s) autoplays muted, looping and inline`);
  assert(v.audio === 0, `${w}: no audio is decoded (the track was removed)`);
  const crop = w > 760 ? '52% 50%' : '56% 50%';
  assert(v.position === crop && v.imgPosition === crop, `${w}: crop ${crop} on the film and its poster`);
  assert(!requests.some(p => p.includes('window-seat')), `${w}: the earlier film isn’t requested`);
  const now = await layout(page);
  assert(JSON.stringify(now) === JSON.stringify(was), `${w}: hero layout identical to the earlier film’s (navigation, headline, copy, both entries, film frame${w > 760 ? ', scroll cue' : ''})`);
  assert(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0, `${w}: no horizontal overflow`);

  // Play and pause, and pausing out of view.
  const play = page.locator('.ed-play');
  assert(await play.getAttribute('aria-label') === 'Pause opening film', `${w}: the control offers Pause while the film plays`);
  await play.click();
  await page.locator('.ed-play[aria-label="Play opening film"]').waitFor({ timeout: 5000 });
  assert(await film(page).evaluate(v => v.paused), `${w}: Pause stops it`);
  await play.click();
  await page.locator('.ed-play[aria-label="Pause opening film"]').waitFor({ timeout: 5000 });
  assert(!(await film(page).evaluate(v => v.paused)), `${w}: Play resumes it`);
  await page.evaluate(() => window.scrollTo({ top: innerHeight * 3, behavior: 'instant' }));
  await page.waitForFunction(() => document.querySelector('.ed-film video').paused);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await page.waitForFunction(() => !document.querySelector('.ed-film video').paused);
  assert(true, `${w}: it pauses out of view and resumes in view`);

  // The poster matches the film's first frame, so the switch is seamless.
  await atStart(page);
  await page.mouse.move(1, 1);
  const frame = await page.locator('.ed-film').screenshot();
  await page.screenshot({ path: path.join(OUT, 'after', `${w}-hero.png`) });
  await film(page).evaluate(v => { v.style.visibility = 'hidden'; });
  await page.locator('.ed-play').evaluate(b => { b.style.visibility = 'hidden'; });
  const poster = await page.locator('.ed-film').screenshot();
  const diff = await page.evaluate(async ([a, b]) => {
    const load = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = src; });
    const [x, y] = await Promise.all([load(a), load(b)]);
    const c = new OffscreenCanvas(x.width, x.height).getContext('2d');
    c.drawImage(x, 0, 0); const p = c.getImageData(0, 0, x.width, x.height).data;
    c.drawImage(y, 0, 0); const q = c.getImageData(0, 0, x.width, x.height).data;
    // Colour: the signed mean per channel (a shift would show here). Detail: the mean absolute difference, which
    // grows where the browser scales the film and the image with different filters (small windows).
    let sum = 0, n = 0;
    const bias = [0, 0, 0];
    for (let i = 0; i < p.length; i += 4) {
      // Leave out the control's corner (hidden in one capture, not the other).
      const px = (i / 4) % x.width, py = Math.floor(i / 4 / x.width);
      if (px > x.width - 90 && py > x.height - 90) continue;
      for (let c = 0; c < 3; c++) { bias[c] += q[i + c] - p[i + c]; sum += Math.abs(p[i + c] - q[i + c]); }
      n += 3;
    }
    return { mean: sum / n, bias: bias.map(v => v / (n / 3)) };
  }, [`data:image/png;base64,${frame.toString('base64')}`, `data:image/png;base64,${poster.toString('base64')}`]);
  // A colour shift under 2/255 is below a visible step.
  assert(diff.bias.every(v => Math.abs(v) < 2) && diff.mean < 4, `${w}: the poster matches the film’s first frame (colour shift ${diff.bias.map(v => v.toFixed(2)).join(' / ')}, mean difference ${diff.mean.toFixed(2)} of 255)`);
  await context.close();

  // Reduced motion: the poster only, no film and no control.
  const reduced = await open(size, { motion: 'reduce' });
  assert(await reduced.page.locator('.ed-film video, .ed-play').count() === 0 && await reduced.page.locator('.ed-film img').evaluate(i => i.complete && i.naturalWidth === 1280) && !reduced.requests.some(p => p.endsWith('.mp4')), `${w}: reduced motion shows the poster only; the film isn’t loaded`);
  await reduced.context.close();
}

await browser.close();
assert(errors.length === 0, `No console or page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);
console.log(`\n${checks.length} checks passed · before/after in ${path.relative(process.cwd(), OUT)}`);
