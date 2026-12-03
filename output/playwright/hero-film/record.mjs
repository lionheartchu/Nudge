// Product recordings for the homepage brand film: the real product (production build, Alex's sample data), no
// browser UI and no cursor, at 1920 × 1080 (a 1440 × 810 viewport at 4/3 device pixels) and 60 fps.
// Each clip runs with the page's clock slowed, so every frame is captured whole: CSS animations and transitions
// through CDP (Animation.setPlaybackRate), and performance.now, requestAnimationFrame, setTimeout and setInterval
// through an init script. Frames are then placed on a 60 fps timeline by their page time, so the motion plays at the
// product's real speed. Nothing in the product is changed; returning-user state (the welcome note already dismissed)
// is set the way the product stores it.
//   npm run build && npx vite preview --port 4184 --strictPort
//   PLAYWRIGHT_PATH=… node output/playwright/hero-film/record.mjs [http://127.0.0.1:4184/] [clip-name …]
// Writes output/hero-film-assets/<clip>.mp4 and <clip>-<moment>.png (a clip may name its own folder, viewport, scale
// and rate); raw frames go to $HERO_FRAMES (default: /tmp). Playing videos are slowed with the page (their
// playbackRate; Chrome's lowest is 0.0625, so a clip with a playing film uses that rate).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

const { chromium } = await import(process.env.PLAYWRIGHT_PATH ?? 'playwright');
const [BASE = 'http://127.0.0.1:4184/', ...only] = process.argv.slice(2);
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../..');
const FILM_OUT = path.join(ROOT, 'output/hero-film-assets');
const FRAMES = process.env.HERO_FRAMES ?? path.join(os.tmpdir(), 'nudge-hero-frames');
const SUFFIX = process.env.HERO_SUFFIX ?? ''; // e.g. -before, to record the same clip from another build
const DEFAULT_RATE = 0.05; // page time runs at 5% while recording (a device-pixel screenshot takes about 150 ms)
const FPS = 60;
// Slows the page's own clock on request (window.__setRate). Installed before the app loads; runs at 1× until then.
const DILATE = () => {
  const realNow = performance.now.bind(performance);
  let base = { real: 0, content: 0, rate: 1 };
  performance.now = () => base.content + (realNow() - base.real) * base.rate;
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = cb => raf(() => cb(performance.now()));
  const timeout = window.setTimeout.bind(window);
  const interval = window.setInterval.bind(window);
  window.setTimeout = (fn, ms, ...args) => timeout(fn, (Number(ms) || 0) / base.rate, ...args);
  window.setInterval = (fn, ms, ...args) => interval(fn, (Number(ms) || 0) / base.rate, ...args);
  window.__setRate = rate => {
    const content = performance.now();
    base = { real: realNow(), content, rate };
    for (const v of document.querySelectorAll('video')) { try { v.playbackRate = rate; } catch { /* below Chrome's range */ } }
    return content;
  };
};

const browser = await chromium.launch({ channel: 'chrome', args: ['--disable-gpu', '--force-color-profile=srgb', '--disable-lcd-text', '--hide-scrollbars'] });
const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const sleep = ms => new Promise(r => setTimeout(r, Math.max(0, ms)));

async function openSample(page) {
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.evaluate(() => { localStorage.setItem('nudge_overview_welcome_dismissed', 'sample,plaid'); localStorage.setItem('nudge_m1_tip_dismissed', '1'); });
  await page.getByRole('button', { name: 'Try sample data', exact: true }).first().click();
  await page.locator('.cash-outlook').waitFor();
  await page.mouse.move(1439, 400);
}
const center = async locator => { const b = await locator.boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
// Scrolls so that `locator` sits `top` CSS pixels below the top of the window.
const scrollTo = (page, locator, top) => locator.evaluate((el, top) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - top), top);

const CLIPS = {
  // Review recording: the Compare polish pass, run identically on the build before it (HERO_SUFFIX=-before) and after.
  // Option B selected at $400, one slider drag to $280, then Option A's projected cash inspected and back to B's.
  'compare-polish': {
    out: path.join(ROOT, 'output/playwright/compare/split/polish'),
    viewport: { width: 1440, height: 810 }, scale: 1, duration: 7600,
    moments: { rest: 500, adjusted: 3400, 'inspect-a': 5200, settled: 7400 },
    async setup(page) {
      await openSample(page);
      await page.getByRole('button', { name: 'Review decision', exact: true }).click();
      await page.getByRole('button', { name: 'Explore my options', exact: true }).click();
      await page.locator('.split').waitFor();
      await page.getByRole('radio', { name: /Option B/ }).check();
      await page.locator('#option-b-amount').fill('400');
      await page.locator('#option-b-amount').evaluate(el => el.blur());
      await page.mouse.move(1439, 400);
      await page.waitForTimeout(600);
    },
    async act({ page, at, glide, click }) {
      const range = page.locator('.scrubber');
      const box = await range.boundingBox();
      const [min, max] = await range.evaluate(r => [Number(r.min), Number(r.max)]);
      const y = box.y + box.height / 2;
      const xFor = v => box.x + 10 + (box.width - 20) * (v - min) / (max - min);
      const from = { x: xFor(400), y };
      let to = { x: xFor(280), y };
      await glide({ x: 1439, y }, from, 150, 450);
      await at(700);
      await page.mouse.down();
      await glide(from, to, 720, 1800);
      for (let i = 0; i < 4; i++) {
        const v = Number(await page.locator('#option-b-amount').inputValue());
        if (v === 280) break;
        to = { x: to.x + (280 - v) * (box.width - 20) / (max - min), y };
        await page.mouse.move(to.x, to.y);
      }
      await at(2650);
      await page.mouse.up();
      const a = await page.locator('.wing[data-option="A"] .metric-value').first().boundingBox();
      const b = await page.locator('.wing[data-option="B"] .metric-value').first().boundingBox();
      const aPoint = { x: a.x + a.width / 2, y: a.y + a.height / 2 }, bPoint = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
      await glide(to, aPoint, 3500, 700);
      await click(4400);
      await glide(aPoint, bPoint, 5400, 600);
      await click(6100);
      await glide(bPoint, { x: 1439, y: bPoint.y }, 6500, 500);
    },
  },
  // Review recording, not a film asset: the integrated homepage at 1440 × 900 with the hero film playing one
  // complete loop from its first frame (and starting again), then the scroll into Product Overview.
  'homepage-hero-loop': {
    out: path.join(ROOT, 'output/playwright/homepage/hero-video'),
    viewport: { width: 1440, height: 900 }, scale: 1, rate: 0.0625, duration: 17000,
    moments: { opening: 400, 'loop-restart': 10150, overview: 16800 },
    async setup(page) {
      await page.goto(BASE, { waitUntil: 'networkidle' });
      await page.waitForFunction(() => { const v = document.querySelector('.ed-film video'); return v && !v.paused && v.readyState >= 3; }, null, { timeout: 15000 });
      await page.evaluate(() => new Promise(r => { const v = document.querySelector('.ed-film video'); v.addEventListener('seeked', () => r(), { once: true }); v.currentTime = 0; }));
    },
    async act({ page, scroll }) {
      // Into Product Overview: past the point where the sheet has settled flat (see CompareStage in Homepage.tsx).
      const target = await page.evaluate(() => Math.round(document.querySelector('.v4-track').getBoundingClientRect().top + scrollY + innerHeight * 0.22));
      await scroll(0, target, 10700, 4200);
    },
  },
  // Compare (Aperture Split): Option B selected at $400; one slider drag down to $280. The amount, the belt
  // (82% → 58% paid), both figures, the calculation rail and Review follow together; it settles where the
  // $200 buffer is kept, and the Keep buffer preset lights.
  'compare-payment-adjust': {
    duration: 3800,
    moments: { rest: 500, adjusting: 1600, settled: 3700 },
    async setup(page) {
      await openSample(page);
      await page.getByRole('button', { name: 'Review decision', exact: true }).click();
      await page.getByRole('button', { name: 'Explore my options', exact: true }).click();
      await page.locator('.split').waitFor();
      await page.getByRole('radio', { name: /Option B/ }).check();
      await page.locator('#option-b-amount').fill('400');
      await page.locator('#option-b-amount').evaluate(el => el.blur());
      await page.mouse.move(1439, 400);
      await page.waitForTimeout(600); // the Card decision → Compare transition, before recording
    },
    async act({ page, at, glide }) {
      const range = page.locator('.scrubber');
      const box = await range.boundingBox();
      const [min, max] = await range.evaluate(r => [Number(r.min), Number(r.max)]);
      const y = box.y + box.height / 2;
      const xFor = v => box.x + 10 + (box.width - 20) * (v - min) / (max - min); // thumb centre
      const from = { x: xFor(400), y };
      let to = { x: xFor(280), y };
      await glide({ x: 1439, y }, from, 150, 450);
      await at(700);
      await page.mouse.down();
      await glide(from, to, 720, 1800);
      // Land exactly on $280: nudge by a pixel or two if the last step rounded to a neighbour (still mid-drag).
      for (let i = 0; i < 4; i++) {
        const v = Number(await page.locator('#option-b-amount').inputValue());
        if (v === 280) break;
        to = { x: to.x + (280 - v) * (box.width - 20) / (max - min), y };
        await page.mouse.move(to.x, to.y);
      }
      await at(2650);
      await page.mouse.up();
      await glide(to, { x: 1439, y }, 3000, 450);
    },
  },
  // Overview › Cash outlook: “Not this month” on the predicted phone bill; the Aperture Ribbon re-forms and the
  // before-payday figures count to their new values.
  'overview-cash-outlook': {
    duration: 7600,
    moments: { rest: 1000, toggled: 2900, settled: 7400 },
    async setup(page) {
      await openSample(page);
      // Upcoming activity at the top, the whole Cash outlook below it.
      await scrollTo(page, page.locator('#upcoming-title'), 44);
    },
    async act({ page, at, glide, click }) {
      const button = page.locator('li.agenda-phone').getByRole('button', { name: 'Not this month' });
      const target = await center(button);
      await glide({ x: 1439, y: target.y }, target, 1300, 900);
      await click(2500);
      const out = { x: 40, y: target.y };
      await glide(target, out, 5700, 700);
    },
  },
  // Contextual learning: “Minimum payment” opens its anchored note; it holds, then an outside click dismisses it.
  'contextual-learning': {
    duration: 7400,
    moments: { rest: 1000, open: 3600, dismissed: 7200 },
    async setup(page) {
      await openSample(page); // the top of the Overview: header, heading, finding, Accounts and Upcoming activity
    },
    async act({ page, glide, click }) {
      const term = page.locator('.overview-agenda .tm', { hasText: 'Minimum payment' });
      const target = await center(term);
      await glide({ x: 1439, y: target.y }, target, 1200, 900);
      await click(2300);
      const out = { x: 48, y: target.y };
      await glide(target, out, 5200, 700);
      await click(6000);
    },
  },
};

for (const [name, clip] of Object.entries(CLIPS)) {
  if (only.length ? !only.includes(name) : clip.out) continue; // review recordings run only when named
  const RATE = clip.rate ?? DEFAULT_RATE;
  const OUT = clip.out ?? FILM_OUT;
  fs.mkdirSync(OUT, { recursive: true });
  const context = await browser.newContext({ viewport: clip.viewport ?? { width: 1440, height: 810 }, deviceScaleFactor: clip.scale ?? 4 / 3, reducedMotion: 'no-preference', colorScheme: 'light' });
  await context.addInitScript(DILATE);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await clip.setup(page);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(800);

  const dir = path.join(FRAMES, name);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const cdp = await context.newCDPSession(page);
  await cdp.send('Animation.enable');
  await cdp.send('Animation.setPlaybackRate', { playbackRate: RATE });
  const T0 = await page.evaluate(rate => window.__setRate(rate), RATE);
  const now = async () => (await page.evaluate(() => performance.now())) - T0;
  const at = async ct => sleep((ct - (await now())) / RATE);
  let pointer = null;
  const glide = async (from, to, start, duration) => {
    await at(start);
    for (let ct = await now(); ct < start + duration; ct = await now()) {
      const k = ease(Math.min(1, Math.max(0, (ct - start) / duration)));
      pointer = { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k };
      await page.mouse.move(pointer.x, pointer.y);
      await sleep(16 / RATE);
    }
    pointer = to;
    await page.mouse.move(to.x, to.y);
  };
  const click = async ct => { await at(ct); await page.mouse.down(); await sleep(90 / RATE); await page.mouse.up(); };
  const scroll = async (from, to, start, duration) => {
    await at(start);
    for (let ct = await now(); ct < start + duration; ct = await now()) {
      const k = ease(Math.min(1, Math.max(0, (ct - start) / duration)));
      await page.evaluate(y => window.scrollTo({ top: y, behavior: 'instant' }), from + (to - from) * k);
      await sleep(16 / RATE);
    }
    await page.evaluate(y => window.scrollTo({ top: y, behavior: 'instant' }), to);
  };

  // Capture whole frames until the clip ends; identical frames are stored once.
  const frames = [];
  let recording = true;
  const capture = (async () => {
    let last = null;
    while (recording) {
      const t1 = await page.evaluate(() => performance.now());
      const png = await page.screenshot({ type: 'png', scale: 'device', caret: 'initial' }); // 1920 × 1080
      const t2 = await page.evaluate(() => performance.now());
      const hash = crypto.createHash('sha1').update(png).digest('hex');
      if (hash !== last?.hash) {
        last = { hash, file: path.join(dir, `f${String(frames.length).padStart(5, '0')}.png`) };
        fs.writeFileSync(last.file, png);
      }
      frames.push({ ct: (t1 + t2) / 2 - T0, file: last.file });
    }
  })();
  await clip.act({ page, at, glide, click, scroll });
  await at(clip.duration + 40);
  recording = false;
  await capture;
  await context.close();

  // A 60 fps timeline: each output frame shows the latest capture at or before its time.
  const seq = path.join(dir, 'seq');
  fs.mkdirSync(seq);
  const total = Math.round((clip.duration / 1000) * FPS);
  const pick = t => { let j = 0; while (j + 1 < frames.length && frames[j + 1].ct <= t) j++; return frames[j]; };
  const gaps = [];
  for (let k = 0; k < total; k++) {
    const t = (k * 1000) / FPS;
    const f = pick(t);
    fs.symlinkSync(f.file, path.join(seq, `${String(k).padStart(5, '0')}.png`));
  }
  for (let i = 1; i < frames.length; i++) gaps.push(frames[i].ct - frames[i - 1].ct);
  const mp4 = path.join(OUT, `${name}${SUFFIX}.mp4`);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(seq, '%05d.png'),
    '-vf', 'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '12', '-profile:v', 'high',
    '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-movflags', '+faststart', mp4]);
  for (const [moment, t] of Object.entries(clip.moments)) fs.copyFileSync(pick(t).file, path.join(OUT, `${name}${SUFFIX}-${moment}.png`));
  const unique = new Set(frames.map(f => f.file)).size;
  console.log(`${name}: ${frames.length} captures (${unique} distinct), largest gap ${Math.max(...gaps).toFixed(1)} ms of page time, ${total} frames → ${path.relative(ROOT, mp4)}${errors.length ? ` · ERRORS: ${errors.join(' | ')}` : ''}`);
}
await browser.close();
