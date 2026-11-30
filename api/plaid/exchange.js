// POST /api/plaid/exchange { publicToken }: exchanges the Sandbox public token, reads the accounts, card
// statements and recent transactions, removes the Item and returns the normalized snapshot. Stateless: the
// access token never leaves this request.
import { jsonBody, send } from '../_lib/http.js';
import { exchangeAndSnapshot, plaidConfigured, PlaidError } from '../_lib/plaid.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return send(res, 405, { error: 'method not allowed' }); }
  if (!plaidConfigured()) return send(res, 503, { error: 'Plaid Sandbox isn’t set up on this server.' });
  let body;
  try { body = jsonBody(req); } catch { return send(res, 400, { error: 'invalid JSON' }); }
  const token = body?.publicToken;
  if (typeof token !== 'string' || !/^public-sandbox-[\w-]{1,200}$/.test(token)) return send(res, 400, { error: 'A Sandbox public token is required.' });
  try {
    return send(res, 200, await exchangeAndSnapshot(token));
  } catch (error) {
    return send(res, 502, { error: error instanceof PlaidError ? error.message : 'Couldn’t read the test accounts.', code: error instanceof PlaidError ? error.code : undefined });
  }
}
