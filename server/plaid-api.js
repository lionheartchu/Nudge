// `npm run dev` and `npm run preview` serve /api/plaid/* with the same handlers Vercel runs (api/plaid/*.js).
// PLAID_* values from .env go into this server process only: the browser receives VITE_* variables, and there are
// none. Without .env, /api/plaid/status reports `configured: false` and the Plaid option stays hidden.
//
// Local mock mode, for reviewing the connected-account experience without credentials:
//   PLAID_MOCK=1 npm run dev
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

// The stand-in for Plaid Link: the same window.Plaid.create() interface, a chooser of fixture scenarios, a Plaid
// error and a close without connecting. Plain DOM, served only by the dev server, never part of the app bundle.
const mockLink = () => {
  const options = Object.entries(plaidFixtures()).map(([key, f]) => ({ key, label: f.label }));
  return `// Plaid mock (local development only): stands in for Plaid Link. Nothing is sent to Plaid.
window.Plaid = { create(cfg) {
  let root = null;
  const done = fn => { root?.remove(); root = null; fn(); };
  return {
    open() {
      root = document.createElement('div');
      root.setAttribute('role', 'dialog');
      root.setAttribute('aria-modal', 'true');
      root.setAttribute('aria-labelledby', 'plaid-mock-title');
      root.style.cssText = 'position:fixed;inset:0;z-index:2147483647;display:grid;place-items:center;background:rgba(17,17,40,.55);font:15px/1.45 system-ui,sans-serif;color:#1d1d2b';
      const panel = document.createElement('div');
      panel.style.cssText = 'width:min(420px,calc(100% - 32px));background:#fff;border-radius:14px;padding:24px;display:flex;flex-direction:column;gap:10px;box-shadow:0 20px 60px rgba(0,0,0,.25)';
      panel.innerHTML = '<p style="align-self:flex-start;margin:0;padding:2px 10px;border-radius:999px;background:#fdecc8;color:#7a4b00;font-size:13px;font-weight:600">Plaid mock · Local development only</p>'
        + '<h2 id="plaid-mock-title" style="margin:4px 0 0;font-size:20px">Choose test accounts</h2>'
        + '<p style="margin:0;color:#555">This stands in for Plaid Link. Plaid isn’t contacted; the accounts come from local fixtures.</p>';
      const button = (text, primary, onClick) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = text;
        b.style.cssText = 'min-height:44px;padding:0 14px;border-radius:10px;text-align:left;font:inherit;cursor:pointer;'
          + (primary ? 'border:1px solid #5b4bc4;background:#f4f2ff;color:#3c2f99;font-weight:600' : 'border:1px solid #d6d6de;background:#fff;color:#3c3c4a');
        b.addEventListener('click', onClick);
        panel.appendChild(b);
        return b;
      };
      const options = ${JSON.stringify(options)};
      const first = options.map(o => button(o.label, true, () => done(() => cfg.onSuccess('public-mock-' + o.key, { institution: { name: 'First Platypus Bank (mock)' } }))))[0];
      button('Simulate a Plaid error', false, () => done(() => cfg.onExit({ display_message: 'Mock error: the test institution is unavailable.' })));
      button('Close without connecting', false, () => done(() => cfg.onExit(null)));
      root.addEventListener('keydown', e => { if (e.key === 'Escape') done(() => cfg.onExit(null)); });
      root.appendChild(panel);
      document.body.appendChild(root);
      first.focus();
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
    await new Promise(r => setTimeout(r, 700)); // long enough to see “Connecting…”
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
