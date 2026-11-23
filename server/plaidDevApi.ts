// Dev-only Plaid SANDBOX API, mounted on the Vite dev server (see vite.config.ts).
// The browser never sees PLAID_SECRET or the access token; it only gets a link token and account summaries.
// Sandbox only: test institutions and test credentials (user_good / pass_good). No real bank is reached.
import type { Plugin } from 'vite';

const PLAID = 'https://sandbox.plaid.com';

type Req = { method?: string; url?: string; on(event: string, cb: (chunk?: unknown) => void): void };
type Res = { statusCode: number; setHeader(name: string, value: string): void; end(body?: string): void };
type Next = () => void;

export interface PlaidEnv { PLAID_CLIENT_ID?: string; PLAID_SECRET?: string }

export interface PlaidAccountSummary {
  id: string; name: string; officialName: string | null; mask: string | null;
  type: string; subtype: string | null;
  current: number | null; available: number | null; limit: number | null; currency: string | null;
}

interface PlaidAccount {
  account_id: string; name: string; official_name: string | null; mask: string | null; type: string; subtype: string | null;
  balances: { current: number | null; available: number | null; limit: number | null; iso_currency_code: string | null };
}

interface PlaidCredit { account_id: string | null; last_statement_balance: number | null; minimum_payment_amount: number | null; next_payment_due_date: string | null }
interface PlaidTransaction { account_id: string; date: string; name: string; merchant_name?: string | null; amount: number }

export interface PlaidSnapshot {
  accounts: PlaidAccountSummary[];
  // Credit card statements (Liabilities). Sandbox custom users can't set due dates, so none are returned.
  credit: { accountId: string | null; statement: number | null; minimum: number | null; dueDate: string | null }[];
  // Plaid sign convention: positive amount = money out, negative = money in.
  transactions: { accountId: string; date: string; name: string; amount: number }[];
}

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
const isoDay = (date: Date) => date.toISOString().slice(0, 10);

// Accounts, card statements and recent transactions in one snapshot. Missing products degrade to empty lists.
async function snapshot(env: PlaidEnv, token: string): Promise<PlaidSnapshot> {
  const accounts = await plaid<{ accounts: PlaidAccount[] }>(env, '/accounts/get', { access_token: token });
  let credit: PlaidSnapshot['credit'] = [];
  try {
    const data = await plaid<{ liabilities: { credit: PlaidCredit[] | null } }>(env, '/liabilities/get', { access_token: token });
    credit = (data.liabilities.credit ?? []).map(c => ({ accountId: c.account_id, statement: c.last_statement_balance, minimum: c.minimum_payment_amount, dueDate: c.next_payment_due_date }));
  } catch { /* the institution or test user has no card liabilities */ }
  let transactions: PlaidSnapshot['transactions'] = [];
  const end = new Date();
  const start = new Date(end.getTime() - 180 * 86_400_000);
  // Right after linking, Sandbox may still be preparing transactions (PRODUCT_NOT_READY); retry briefly.
  for (let attempt = 0; attempt < 8; attempt++) {
    try {
      const data = await plaid<{ transactions: PlaidTransaction[] }>(env, '/transactions/get', {
        access_token: token, start_date: isoDay(start), end_date: isoDay(end), options: { count: 250 },
      });
      transactions = data.transactions.map(t => ({ accountId: t.account_id, date: t.date, name: t.merchant_name || t.name, amount: t.amount }));
      break;
    } catch (error) {
      if (!(error instanceof Error && error.message.includes('PRODUCT_NOT_READY'))) break;
      await wait(1500);
    }
  }
  return { accounts: accounts.accounts.map(summarize), credit, transactions };
}

// One sandbox Item per dev server; restarting `npm run dev` forgets it.
let accessToken: string | null = null;

function send(res: Res, status: number, body: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
}

function readJson(req: Req): Promise<Record<string, unknown>> {
  return new Promise(resolve => {
    let raw = '';
    req.on('data', chunk => { raw += String(chunk); });
    req.on('end', () => { try { resolve(raw ? JSON.parse(raw) : {}); } catch { resolve({}); } });
  });
}

async function plaid<T>(env: PlaidEnv, path: string, body: Record<string, unknown>): Promise<T> {
  const response = await fetch(`${PLAID}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ client_id: env.PLAID_CLIENT_ID, secret: env.PLAID_SECRET, ...body }),
  });
  const data = await response.json();
  if (!response.ok) {
    const message = data.display_message || data.error_message || `Plaid request failed (${response.status})`;
    throw new Error(`${data.error_code ? `${data.error_code}: ` : ''}${message}`);
  }
  return data as T;
}

const summarize = (a: PlaidAccount): PlaidAccountSummary => ({
  id: a.account_id, name: a.name, officialName: a.official_name, mask: a.mask, type: a.type, subtype: a.subtype,
  current: a.balances.current, available: a.balances.available, limit: a.balances.limit, currency: a.balances.iso_currency_code,
});

export function plaidDevApi(env: PlaidEnv): Plugin {
  const configured = Boolean(env.PLAID_CLIENT_ID && env.PLAID_SECRET);
  const handler = async (req: Req, res: Res, next: Next) => {
    if (!req.url?.startsWith('/api/plaid/')) return next();
    if (req.method !== 'POST') return send(res, 405, { error: 'Use POST.' });
    if (!configured) return send(res, 503, { error: 'Plaid sandbox keys are missing. Copy .env.example to .env, add PLAID_CLIENT_ID and PLAID_SECRET, then restart npm run dev.' });
    try {
      if (req.url === '/api/plaid/link-token') {
        const data = await plaid<{ link_token: string }>(env, '/link/token/create', {
          client_name: 'Nudge', language: 'en', country_codes: ['US'], products: ['transactions', 'liabilities'],
          user: { client_user_id: 'nudge-sandbox-user' },
        });
        return send(res, 200, { linkToken: data.link_token });
      }
      if (req.url === '/api/plaid/exchange') {
        const { publicToken } = await readJson(req);
        if (typeof publicToken !== 'string') return send(res, 400, { error: 'publicToken is required.' });
        const exchanged = await plaid<{ access_token: string }>(env, '/item/public_token/exchange', { public_token: publicToken });
        accessToken = exchanged.access_token;
        return send(res, 200, await snapshot(env, accessToken));
      }
      if (req.url === '/api/plaid/accounts') {
        if (!accessToken) return send(res, 404, { error: 'No account is linked yet.' });
        return send(res, 200, await snapshot(env, accessToken));
      }
      return send(res, 404, { error: 'Unknown Plaid route.' });
    } catch (error) {
      return send(res, 502, { error: error instanceof Error ? error.message : 'Plaid request failed.' });
    }
  };
  return {
    name: 'nudge-plaid-sandbox',
    configureServer(server) { server.middlewares.use(handler as never); },
  };
}
