// Plaid Sandbox calls for the optional "connect a test bank" path (docs/plaid-integration.md). Used by the
// api/plaid/* functions on Vercel and, through vite.config.ts, by `npm run dev`, so both run the same code.
//
// Sandbox only: the base URL is fixed, and PLAID_ENV must be unset or "sandbox". PLAID_CLIENT_ID and PLAID_SECRET
// are read here on the server and never reach the browser. The access token lives only inside one exchange
// request: the snapshot is read, the Item is removed, and nothing is stored.
//
// Investments is an optional product: an institution or test user without investment accounts still links, and
// the snapshot then has no holdings.
const BASE = 'https://sandbox.plaid.com';
const DAY = 86_400_000;

export const plaidConfigured = (env = process.env) =>
  Boolean(env.PLAID_CLIENT_ID && env.PLAID_SECRET) && (!env.PLAID_ENV || env.PLAID_ENV === 'sandbox');

export class PlaidError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

async function call(path, body, env) {
  const response = await fetch(`${BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ client_id: env.PLAID_CLIENT_ID, secret: env.PLAID_SECRET, ...body }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new PlaidError(data.error_code ?? 'PLAID_ERROR', data.display_message || data.error_message || `Plaid request failed (${response.status}).`);
  return data;
}

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
// Right after linking, Sandbox may still be preparing a product (PRODUCT_NOT_READY); retry for up to ~15 seconds.
async function ready(read, attempts = 10) {
  for (let attempt = 1; ; attempt++) {
    try { return await read(); } catch (error) {
      if (!(error instanceof PlaidError) || error.code !== 'PRODUCT_NOT_READY' || attempt >= attempts) throw error;
      await wait(1500);
    }
  }
}

export async function createLinkToken(env = process.env) {
  const data = await call('/link/token/create', {
    client_name: 'Nudge', language: 'en', country_codes: ['US'], products: ['transactions', 'liabilities'], optional_products: ['investments'],
    // A throwaway id per link: Nudge has no user accounts.
    user: { client_user_id: `nudge-sandbox-${Math.random().toString(36).slice(2, 10)}` },
  }, env);
  return { linkToken: data.link_token };
}

const isoDay = date => date.toISOString().slice(0, 10);

// The normalized snapshot the browser receives: account summaries, card statements (Liabilities), 180 days of
// transactions and investment holdings. Plaid's sign convention is kept: a positive amount is money out, negative is money in.
export async function exchangeAndSnapshot(publicToken, env = process.env) {
  const { access_token: token } = await call('/item/public_token/exchange', { public_token: publicToken }, env);
  try {
    const { accounts } = await ready(() => call('/accounts/get', { access_token: token }, env));
    let credit = [];
    try {
      const { liabilities } = await ready(() => call('/liabilities/get', { access_token: token }, env));
      credit = (liabilities?.credit ?? []).map(c => ({
        accountId: c.account_id, statement: c.last_statement_balance ?? null, minimum: c.minimum_payment_amount ?? null,
        dueDate: c.next_payment_due_date ?? null, issueDate: c.last_statement_issue_date ?? null,
      }));
    } catch (error) {
      // An institution or test user without card liabilities: the browser explains what's missing.
      if (!(error instanceof PlaidError)) throw error;
    }
    const end = new Date();
    const { transactions } = await ready(() => call('/transactions/get', {
      access_token: token, start_date: isoDay(new Date(end.getTime() - 180 * DAY)), end_date: isoDay(end), options: { count: 250 },
    }, env));
    // Investment holdings (brokerage, IRA, 401(k)): shown beside checking and the card, never used in the payment
    // comparison. No investment accounts, or a product the Item doesn't have, means no holdings.
    let holdings = [];
    try {
      const data = await ready(() => call('/investments/holdings/get', { access_token: token }, env));
      const securities = new Map((data.securities ?? []).map(s => [s.security_id, s]));
      holdings = (data.holdings ?? []).map(h => {
        const s = securities.get(h.security_id) ?? {};
        return {
          accountId: h.account_id, name: s.name || s.ticker_symbol || 'Unnamed holding', ticker: s.ticker_symbol ?? null,
          kind: s.type ?? null, quantity: h.quantity ?? null, value: h.institution_value ?? null,
        };
      });
    } catch (error) {
      if (!(error instanceof PlaidError)) throw error;
    }
    return {
      accounts: accounts.map(a => ({
        id: a.account_id, name: a.name, mask: a.mask ?? null, type: a.type, subtype: a.subtype ?? null,
        available: a.balances?.available ?? null, current: a.balances?.current ?? null, currency: a.balances?.iso_currency_code ?? null,
      })),
      credit,
      transactions: transactions.map(t => ({ accountId: t.account_id, date: t.date, name: t.merchant_name || t.name, amount: t.amount })),
      holdings,
      // Sandbox test data: card statement dates are Plaid's fixed samples, which the adapter sets aside.
      sandbox: true,
    };
  } finally {
    // Nothing is kept: invalidate the access token as soon as the snapshot is read.
    await call('/item/remove', { access_token: token }, env).catch(() => {});
  }
}
