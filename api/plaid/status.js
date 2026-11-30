// GET /api/plaid/status: whether this deployment has Plaid Sandbox keys. Only a boolean leaves the server.
import { send } from '../_lib/http.js';
import { plaidConfigured } from '../_lib/plaid.js';

export default function handler(req, res) {
  if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); return send(res, 405, { error: 'method not allowed' }); }
  return send(res, 200, { configured: plaidConfigured() });
}
