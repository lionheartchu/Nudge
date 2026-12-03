// The server side of Plaid Sandbox (api/_lib/plaid.js), with Plaid's API replaced by a stub: no network, no keys.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createLinkToken, exchangeAndSnapshot, plaidConfigured, PlaidError } from '../api/_lib/plaid.js';

const env = { PLAID_CLIENT_ID: 'client', PLAID_SECRET: 'secret' };
type Reply = { status?: number; body: unknown };

// Answers each Plaid path from `replies` and records every call.
function stubPlaid(replies: Record<string, Reply>) {
  const calls: { path: string; body: Record<string, unknown> }[] = [];
  vi.stubGlobal('fetch', vi.fn(async (url: string, init: { body: string }) => {
    const path = new URL(url).pathname;
    calls.push({ path, body: JSON.parse(init.body) });
    const reply = replies[path] ?? { body: {} };
    const status = reply.status ?? 200;
    return { ok: status < 400, status, json: async () => reply.body };
  }));
  return calls;
}

const base: Record<string, Reply> = {
  '/item/public_token/exchange': { body: { access_token: 'access-sandbox-1' } },
  '/accounts/get': { body: { accounts: [
    { account_id: 'c', name: 'Plaid Checking', mask: '0000', type: 'depository', subtype: 'checking', balances: { available: 100, current: 110, iso_currency_code: 'USD' } },
    { account_id: 'i', name: 'Plaid IRA', mask: '3333', type: 'investment', subtype: 'ira', balances: { available: null, current: 320.76, iso_currency_code: 'USD' } },
  ] } },
  '/liabilities/get': { body: { liabilities: { credit: [{ account_id: 'cc', last_statement_balance: 410, minimum_payment_amount: 20, next_payment_due_date: '2026-11-28', last_statement_issue_date: '2026-11-01' }] } } },
  '/transactions/get': { body: { transactions: [{ account_id: 'c', date: '2026-11-10', name: 'UBER 0630', merchant_name: 'Uber', amount: 5.4 }] } },
  '/investments/holdings/get': { body: {
    holdings: [{ account_id: 'i', security_id: 's1', quantity: 2, institution_value: 300 }, { account_id: 'i', security_id: 'missing', quantity: 1, institution_value: 20.76 }],
    securities: [{ security_id: 's1', name: 'Achillion Pharmaceuticals', ticker_symbol: 'ACHN', type: 'equity' }],
  } },
};
const plaidError = (code: string): Reply => ({ status: 400, body: { error_code: code, error_message: code } });

afterEach(() => vi.unstubAllGlobals());

describe('plaidConfigured', () => {
  it('needs both keys and only allows Sandbox', () => {
    expect(plaidConfigured(env)).toBe(true);
    expect(plaidConfigured({ ...env, PLAID_ENV: 'sandbox' })).toBe(true);
    expect(plaidConfigured({ ...env, PLAID_ENV: 'production' })).toBe(false);
    expect(plaidConfigured({ PLAID_CLIENT_ID: 'client' })).toBe(false);
  });
});

describe('createLinkToken', () => {
  it('asks for transactions and liabilities, with investments optional', async () => {
    const calls = stubPlaid({ '/link/token/create': { body: { link_token: 'link-sandbox-1' } } });
    await expect(createLinkToken(env)).resolves.toEqual({ linkToken: 'link-sandbox-1' });
    expect(calls[0].body).toMatchObject({ products: ['transactions', 'liabilities'], optional_products: ['investments'], client_id: 'client', secret: 'secret' });
  });
});

describe('exchangeAndSnapshot', () => {
  it('normalizes accounts, the card statement, transactions and holdings', async () => {
    stubPlaid(base);
    const snap = await exchangeAndSnapshot('public-sandbox-1', env);
    expect(snap.accounts[1]).toEqual({ id: 'i', name: 'Plaid IRA', mask: '3333', type: 'investment', subtype: 'ira', available: null, current: 320.76, currency: 'USD' });
    expect(snap.credit).toEqual([{ accountId: 'cc', statement: 410, minimum: 20, dueDate: '2026-11-28', issueDate: '2026-11-01' }]);
    expect(snap.transactions).toEqual([{ accountId: 'c', date: '2026-11-10', name: 'Uber', amount: 5.4 }]);
    expect(snap.sandbox).toBe(true);
    expect(snap.holdings).toEqual([
      { accountId: 'i', name: 'Achillion Pharmaceuticals', ticker: 'ACHN', kind: 'equity', quantity: 2, value: 300 },
      { accountId: 'i', name: 'Unnamed holding', ticker: null, kind: null, quantity: 1, value: 20.76 },
    ]);
  });

  it('still connects when the bank has no investments', async () => {
    stubPlaid({ ...base, '/investments/holdings/get': plaidError('PRODUCTS_NOT_SUPPORTED') });
    const snap = await exchangeAndSnapshot('public-sandbox-1', env);
    expect(snap.holdings).toEqual([]);
    expect(snap.accounts).toHaveLength(2);
  });

  it('still connects when there are no card liabilities', async () => {
    stubPlaid({ ...base, '/liabilities/get': plaidError('NO_LIABILITY_ACCOUNTS') });
    expect((await exchangeAndSnapshot('public-sandbox-1', env)).credit).toEqual([]);
  });

  it('always removes the Item, even when reading fails', async () => {
    const calls = stubPlaid({ ...base, '/accounts/get': plaidError('INSTITUTION_DOWN') });
    await expect(exchangeAndSnapshot('public-sandbox-1', env)).rejects.toBeInstanceOf(PlaidError);
    expect(calls.at(-1)).toMatchObject({ path: '/item/remove', body: { access_token: 'access-sandbox-1' } });
  });

  it('removes the Item after a successful read too', async () => {
    const calls = stubPlaid(base);
    await exchangeAndSnapshot('public-sandbox-1', env);
    expect(calls.at(-1)?.path).toBe('/item/remove');
  });
});
