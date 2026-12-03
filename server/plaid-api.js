// `npm run dev` and `npm run preview` serve /api/plaid/* with the same handlers Vercel runs (api/plaid/*.js).
// PLAID_* values from .env go into this server process only: the browser receives VITE_* variables, and there are
// none. Without .env, /api/plaid/status reports `configured: false` and the Plaid option stays hidden.
//
// Local mock mode, for reviewing the connected-account experience without credentials:
//   PLAID_MOCK=1 npm run dev                         (PLAID_MOCK_LATENCY=ms sets the simulated read latency, 1800 by default)
// Only the dev server honors it (never `npm run preview`, a build or the Vercel functions). /api/plaid/* then answer
// from server/plaid-fixtures.js, and a labeled stand-in replaces Plaid Link, so Plaid is never contacted.
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadEnv } from 'vite';
import { plaidFixtures } from './plaid-fixtures.js';

const routes = ['status', 'link-token', 'exchange'];

async function readBody(req) {
  let raw = '';
  for await (const chunk of req) raw += chunk;
  return raw;
}

async function middleware(req, res, next) {
  const route = (req.url ?? '').split('?')[0].replace(/^\//, '');
  if (!routes.includes(route)) return next();
  req.body = await readBody(req);
  const { default: handler } = await import(pathToFileURL(resolve('api/plaid', `${route}.js`)).href);
  await handler(req, res);
}

const reply = (res, status, body, type = 'application/json') => {
  res.statusCode = status;
  res.setHeader('Content-Type', `${type}; charset=utf-8`);
  res.setHeader('Cache-Control', 'no-store');
  res.end(type === 'application/json' ? JSON.stringify(body) : body);
};

// The stand-in for Plaid Link, in the shape of Nudge's connection sheet (connection-onboarding-final.html): the same
// window.Plaid.create() interface, four test scenarios (two date orders, an old statement, a connection error) and
// Back. Plain DOM and styles on the app's tokens, served only by the dev server, never part of the app bundle.
const MOCK_STYLE = `
.pm-veil{position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;padding:20px;background:var(--color-scrim);backdrop-filter:blur(6px);font-family:'Instrument Sans',var(--font-family);color:var(--entry-ink)}
.pm-sheet{position:relative;width:min(540px,calc(100% - 16px));overflow:hidden;border:1px solid var(--entry-rule);border-radius:var(--radius-workspace);background:var(--entry-panel);box-shadow:0 22px 54px rgb(12 11 45 / 14%),var(--shadow-soft)}
.pm-sheet::before{content:'';position:absolute;inset:0 0 auto;height:2.5px;background:var(--nudge-signature)}
.pm-body{display:flex;flex-direction:column;gap:16px;padding:28px 32px}
.pm-head{display:flex;justify-content:space-between;align-items:flex-start;gap:16px}
.pm-head h2{margin:0;font-size:26px;font-weight:500;letter-spacing:-.025em;line-height:1.16}
.pm-dots{display:inline-flex;gap:5px;margin-top:10px}.pm-dots i{width:16px;height:2.5px;border-radius:2px;background:var(--entry-rule)}.pm-dots i:first-child{background:var(--entry-violet-muted)}.pm-dots i:nth-child(2){background:var(--entry-violet)}
.pm-sub{margin:0;color:var(--entry-muted);font-size:15px;line-height:1.5}
.pm-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.pm-card{display:flex;flex-direction:column;align-items:flex-start;gap:3px;min-height:44px;padding:12px 14px;border:1px solid var(--entry-rule);border-radius:6px;background:var(--color-surface);box-shadow:none;text-align:left;font:inherit;cursor:pointer;transition:background 130ms ease,border-color 130ms ease}
.pm-card:hover{background:var(--entry-plane);border-color:var(--entry-violet-muted)}
.pm-card:focus-visible,.pm-back:focus-visible{outline:3px solid var(--entry-violet);outline-offset:2px}
.pm-card b{color:var(--entry-ink);font-size:14px;font-weight:580;line-height:1.3}.pm-card span{color:var(--entry-soft);font-size:12.5px;line-height:1.4}
.pm-actions{display:flex;padding-top:8px}
.pm-back{min-height:44px;padding:0 8px;border:0;border-radius:var(--radius-small);background:none;color:var(--entry-muted);font:inherit;font-size:15px;font-weight:550;cursor:pointer}.pm-back:hover{color:var(--entry-ink)}
@media (max-width:680px){.pm-body{padding:24px 20px}.pm-grid{grid-template-columns:1fr}}`;
const mockLink = () => {
  const cards = Object.entries(plaidFixtures()).filter(([, f]) => f.mock).map(([key, f]) => ({ key, label: f.label, desc: f.desc }));
  cards.push({ key: 'error', label: 'Connection error', desc: 'Simulated Plaid failure · retry or use sample data' });
  return `// Plaid mock (local development only): stands in for Plaid Link. Nothing is sent to Plaid.
window.Plaid = { create(cfg) {
  let root = null;
  const done = fn => { root?.remove(); root = null; fn(); };
  return {
    open() {
      if (!document.getElementById('plaid-mock-style')) {
        const style = document.createElement('style');
        style.id = 'plaid-mock-style';
        style.textContent = ${JSON.stringify(MOCK_STYLE)};
        document.head.appendChild(style);
      }
      root = document.createElement('div');
      root.className = 'pm-veil';
      root.innerHTML = '<div class="pm-sheet" role="dialog" aria-modal="true" aria-labelledby="plaid-mock-title"><div class="pm-body">'
        + '<div class="pm-head"><h2 id="plaid-mock-title">Plaid Link runs here</h2><span class="pm-dots" aria-hidden="true"><i></i><i></i><i></i></span></div>'
        + '<p class="pm-sub">In the live app, Plaid’s hosted sign-in opens here. This local mock never contacts Plaid: pick a simulated return to test the rest of the connection.</p>'
        + '<div class="pm-grid" role="group" aria-label="Simulated Plaid scenarios"></div>'
        + '<div class="pm-actions"><button type="button" class="pm-back">← Back</button></div></div></div>';
      const grid = root.querySelector('.pm-grid');
      for (const c of ${JSON.stringify(cards)}) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'pm-card';
        b.innerHTML = '<b></b><span></span>';
        b.querySelector('b').textContent = c.label;
        b.querySelector('span').textContent = c.desc;
        b.addEventListener('click', () => done(() => c.key === 'error'
          ? cfg.onExit({ display_message: 'Plaid didn’t finish returning account data (simulated). You can try again or continue with sample data.' })
          : cfg.onSuccess('public-mock-' + c.key, { institution: { name: 'First Platypus Bank (mock)' } })));
        grid.appendChild(b);
      }
      root.querySelector('.pm-back').addEventListener('click', () => done(() => cfg.onExit(null)));
      root.addEventListener('keydown', e => { if (e.key === 'Escape') done(() => cfg.onExit(null)); });
      document.body.appendChild(root);
      grid.querySelector('button').focus();
    },
    destroy() { root?.remove(); root = null; },
  };
} };
`;
};

async function mockMiddleware(req, res, next) {
  const route = (req.url ?? '').split('?')[0].replace(/^\//, '');
  if (route === 'status') return reply(res, 200, { configured: true, mock: true });
  if (route === 'link-token') return reply(res, 200, { linkToken: `link-mock-${Date.now().toString(36)}`, script: '/api/plaid/mock-link.js' });
  if (route === 'mock-link.js') return reply(res, 200, mockLink(), 'application/javascript');
  if (route === 'exchange') {
    let token = null;
    try { token = JSON.parse(await readBody(req)).publicToken; } catch { /* handled below */ }
    const fixture = plaidFixtures()[/^public-mock-(\w+)$/.exec(String(token))?.[1]];
    if (!fixture) return reply(res, 400, { error: 'Unknown mock scenario.' });
    // Simulated network latency (dev mock only), so the reading state can be reviewed and recorded in full:
    // PLAID_MOCK_LATENCY milliseconds, 1800 by default, 0 to 10000.
    const latency = Math.min(10000, Math.max(0, Number(process.env.PLAID_MOCK_LATENCY ?? 1800) || 0));
    await new Promise(r => setTimeout(r, latency));
    return reply(res, 200, fixture.snapshot);
  }
  return next();
}

const loadKeys = mode => Object.assign(process.env, loadEnv(mode, process.cwd(), 'PLAID_'));

/** @returns {import('vite').Plugin} */
export function plaidApi() {
  return {
    name: 'nudge-plaid-api',
    configureServer(server) {
      loadKeys(server.config.mode);
      if (/^(1|true|yes)$/i.test(process.env.PLAID_MOCK ?? '')) {
        server.config.logger.info('\n  Plaid mock mode: /api/plaid/* answer from server/plaid-fixtures.js; Plaid is never contacted.\n');
        server.middlewares.use('/api/plaid', mockMiddleware);
      }
      server.middlewares.use('/api/plaid', middleware);
    },
    configurePreviewServer(server) { loadKeys(server.config.mode); server.middlewares.use('/api/plaid', middleware); },
  };
}
