// The Plaid Sandbox API functions (api/plaid/*) with Plaid mocked: no network, no keys. Checks configuration,
// methods, input validation, the PRODUCT_NOT_READY retry, that the access token never reaches the response, that
// the Item is removed, that only sandbox.plaid.com is called, and that non-sandbox environments are refused.
//   node output/playwright/plaid/server.mjs
const checks = [];
const assert = (ok, label) => { if (!ok) throw new Error(`FAILED: ${label}`); checks.push(label); console.log(`PASS  ${label}`); };

const calls = [];
let notReady = 1;
globalThis.fetch = async (url, init) => {
  const body = JSON.parse(init.body);
  calls.push({ url, body });
  const ok = data => ({ ok: true, status: 200, json: async () => data });
  const path = new URL(url).pathname;
  if (path === '/link/token/create') return ok({ link_token: 'link-sandbox-123' });
  if (path === '/item/public_token/exchange') return ok({ access_token: 'access-sandbox-SECRET-TOKEN' });
  if (path === '/accounts/get') return ok({ accounts: [
    { account_id: 'chk', name: 'Everyday Checking', mask: '4821', type: 'depository', subtype: 'checking', balances: { available: 540, current: 540, iso_currency_code: 'USD' } },
    { account_id: 'card', name: 'Student Rewards Card', mask: '7392', type: 'credit', subtype: 'credit card', balances: { available: 1515, current: 485, iso_currency_code: 'USD' } },
  ] });
  if (path === '/liabilities/get') return ok({ liabilities: { credit: [{ account_id: 'card', last_statement_balance: 485, minimum_payment_amount: 35, next_payment_due_date: null, last_statement_issue_date: null }] } });
  if (path === '/transactions/get') {
    if (notReady-- > 0) return { ok: false, status: 400, json: async () => ({ error_code: 'PRODUCT_NOT_READY', error_message: 'not ready' }) };
    return ok({ transactions: [{ account_id: 'chk', date: '2026-11-14', name: 'ACME CO PAYROLL', merchant_name: null, amount: -1450 }] });
  }
  if (path === '/item/remove') return ok({});
  return { ok: false, status: 404, json: async () => ({ error_code: 'NOT_FOUND', error_message: path }) };
};

function response() {
  const res = { statusCode: 0, headers: {}, body: '' };
  res.setHeader = (k, v) => { res.headers[k.toLowerCase()] = v; };
  res.end = b => { res.body = b ?? ''; };
  return res;
}
async function run(handler, method, body) {
  const res = response();
  await handler({ method, body, headers: {} }, res);
  return { status: res.statusCode, data: res.body ? JSON.parse(res.body) : null, headers: res.headers };
}

const status = (await import('../../../api/plaid/status.js')).default;
const linkToken = (await import('../../../api/plaid/link-token.js')).default;
const exchange = (await import('../../../api/plaid/exchange.js')).default;

delete process.env.PLAID_CLIENT_ID; delete process.env.PLAID_SECRET; delete process.env.PLAID_ENV;
let r = await run(status, 'GET');
assert(r.status === 200 && r.data.configured === false, 'Without keys: status reports configured: false');
r = await run(linkToken, 'POST');
assert(r.status === 503 && calls.length === 0, 'Without keys: link-token refuses (503) and Plaid is never called');
r = await run(exchange, 'POST', '{"publicToken":"public-sandbox-abc"}');
assert(r.status === 503 && calls.length === 0, 'Without keys: exchange refuses (503)');

process.env.PLAID_CLIENT_ID = 'client-test'; process.env.PLAID_SECRET = 'secret-test'; process.env.PLAID_ENV = 'production';
r = await run(status, 'GET');
assert(r.data.configured === false, 'PLAID_ENV other than sandbox is refused (configured: false)');
process.env.PLAID_ENV = 'sandbox';
r = await run(status, 'GET');
assert(r.data.configured === true && Object.keys(r.data).join() === 'configured', 'With Sandbox keys: status returns only { configured: true }');
assert((await run(status, 'POST')).status === 405 && (await run(linkToken, 'GET')).status === 405 && (await run(exchange, 'GET')).status === 405, 'Wrong methods get 405');

r = await run(linkToken, 'POST');
assert(r.status === 200 && r.data.linkToken === 'link-sandbox-123', 'link-token returns a link token');
const created = calls.find(c => c.url.endsWith('/link/token/create')).body;
assert(created.products.includes('liabilities') && created.products.includes('transactions') && /^nudge-sandbox-/.test(created.user.client_user_id), 'Link token asks for transactions and liabilities, with a throwaway user id');

assert((await run(exchange, 'POST', '{"publicToken":"access-sandbox-x"}')).status === 400, 'exchange rejects anything but a Sandbox public token');
assert((await run(exchange, 'POST', 'not json')).status === 400, 'exchange rejects invalid JSON');

calls.length = 0;
r = await run(exchange, 'POST', '{"publicToken":"public-sandbox-1b2c3d4e-0000-1111-2222-333344445555"}');
assert(r.status === 200 && r.data.accounts.length === 2 && r.data.credit[0].statement === 485 && r.data.transactions.length === 1, 'exchange returns the normalized snapshot');
assert(calls.filter(c => c.url.endsWith('/transactions/get')).length === 2, 'PRODUCT_NOT_READY is retried');
const text = JSON.stringify(r.data);
assert(!text.includes('access-sandbox') && !text.includes('secret-test') && !text.includes('client-test'), 'The response never contains the access token or the keys');
assert(calls.at(-1).url.endsWith('/item/remove') && calls.at(-1).body.access_token === 'access-sandbox-SECRET-TOKEN', 'The Item is removed after reading (nothing kept)');
assert(calls.every(c => c.url.startsWith('https://sandbox.plaid.com/')), 'Only sandbox.plaid.com is called');
assert(r.headers['cache-control']?.includes('no-store'), 'Responses are not cacheable');

console.log(`\n${checks.length} checks passed`);
