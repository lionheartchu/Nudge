// `npm run dev` and `npm run preview` serve /api/plaid/* with the same handlers Vercel runs (api/plaid/*.js).
// PLAID_* values from .env go into this server process only: the browser receives VITE_* variables, and there are
// none. Without .env, /api/plaid/status reports `configured: false` and the Plaid option stays hidden.
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadEnv } from 'vite';

const routes = ['status', 'link-token', 'exchange'];

async function middleware(req, res, next) {
  const route = (req.url ?? '').split('?')[0].replace(/^\//, '');
  if (!routes.includes(route)) return next();
  let raw = '';
  for await (const chunk of req) raw += chunk;
  req.body = raw;
  const { default: handler } = await import(pathToFileURL(resolve('api/plaid', `${route}.js`)).href);
  await handler(req, res);
}

const loadKeys = mode => Object.assign(process.env, loadEnv(mode, process.cwd(), 'PLAID_'));

/** @returns {import('vite').Plugin} */
export function plaidApi() {
  return {
    name: 'nudge-plaid-api',
    configureServer(server) { loadKeys(server.config.mode); server.middlewares.use('/api/plaid', middleware); },
    configurePreviewServer(server) { loadKeys(server.config.mode); server.middlewares.use('/api/plaid', middleware); },
  };
}
