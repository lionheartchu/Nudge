// POST /api/plaid/link-token: a short-lived Plaid Link token for one Sandbox connection.
import { send } from '../_lib/http.js';
import { createLinkToken, plaidConfigured, PlaidError } from '../_lib/plaid.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return send(res, 405, { error: 'method not allowed' }); }
  if (!plaidConfigured()) return send(res, 503, { error: 'Plaid Sandbox isn’t set up on this server.' });
  try {
    return send(res, 200, await createLinkToken());
  } catch (error) {
    return send(res, 502, { error: error instanceof PlaidError ? error.message : 'Couldn’t reach Plaid.', code: error instanceof PlaidError ? error.code : undefined });
  }
}
