// Plaid Link (Sandbox) in the browser. The server (api/plaid/*, api/_lib/plaid.js) holds the keys and the access
// token; the browser only ever sees a link token, a public token and the normalized snapshot below.
export interface PlaidAccount {
  id: string; name: string; mask: string | null; type: string; subtype: string | null;
  available: number | null; current: number | null; currency: string | null;
}
export interface PlaidCredit { accountId: string | null; statement: number | null; minimum: number | null; dueDate: string | null; issueDate: string | null }
// Plaid's sign convention: a positive amount is money out, negative is money in.
export interface PlaidTransaction { accountId: string; date: string; name: string; amount: number }
// One position in an investment account (Plaid Investments). `value` is the institution's market value.
export interface PlaidHolding { accountId: string; name: string; ticker: string | null; kind: string | null; quantity: number | null; value: number | null }
export interface PlaidSnapshot {
  accounts: PlaidAccount[]; credit: PlaidCredit[]; transactions: PlaidTransaction[];
  // `holdings` is absent from older snapshots and empty without investment accounts.
  holdings?: PlaidHolding[];
  // True for every snapshot from Plaid Sandbox (api/_lib/plaid.js), whose card statement dates are fixed samples.
  sandbox?: boolean;
  // Local mock only (server/plaid-fixtures.js): dates to pre-fill so a test scenario shows its order. Plaid never sends it.
  mockDates?: { due?: string; payday?: string };
}

export type LinkResult =
  | { status: 'linked'; publicToken: string; institution: string }
  | { status: 'exit' }
  | { status: 'error'; message: string };

interface Handler { open(): void; destroy(): void }
interface LinkError { error_message?: string; display_message?: string | null }
declare global {
  interface Window {
    Plaid?: { create(config: {
      token: string;
      onSuccess(publicToken: string, metadata: { institution?: { name?: string } | null }): void;
      onExit(error: LinkError | null): void;
    }): Handler };
  }
}

// Whether this deployment has Sandbox keys, and whether it is the local mock (PLAID_MOCK=1 npm run dev, see
// server/plaid-api.js). Anything but a clear "yes" (no server, a static host, an error) keeps the option hidden.
export type PlaidStatus = { configured: boolean; mock: boolean };
export async function plaidAvailable(): Promise<PlaidStatus> {
  try {
    const response = await fetch('/api/plaid/status', { cache: 'no-store' });
    if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) return { configured: false, mock: false };
    const data = await response.json();
    return { configured: data?.configured === true, mock: data?.mock === true };
  } catch { return { configured: false, mock: false }; }
}

async function post<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body ?? {}) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(typeof data.error === 'string' ? data.error : `Request failed (${response.status}).`);
  return data as T;
}

const SCRIPT = 'https://cdn.plaid.com/link/v2/stable/link-initialize.js';
let scriptLoad: Promise<void> | null = null;
function loadLink(src: string): Promise<void> {
  if (window.Plaid) return Promise.resolve();
  scriptLoad ??= new Promise((resolve, reject) => {
    const tag = document.createElement('script');
    tag.src = src;
    tag.async = true;
    tag.onload = () => resolve();
    tag.onerror = () => { scriptLoad = null; tag.remove(); reject(new Error('Couldn’t load Plaid. Check the internet connection.')); };
    document.head.appendChild(tag);
  });
  return scriptLoad;
}

// Gets a link token and loads Plaid Link. Resolves with a function that opens Link, so the caller can close its
// own dialog first (a modal dialog would sit above Plaid's frame).
export async function prepareLink(): Promise<() => Promise<LinkResult>> {
  // The local mock serves its own stand-in for Plaid Link; only a same-origin /api/plaid/ script is accepted.
  const { linkToken, script } = await post<{ linkToken: string; script?: string }>('/api/plaid/link-token');
  await loadLink(script?.startsWith('/api/plaid/') ? script : SCRIPT);
  return () => new Promise<LinkResult>(resolve => {
    const handler = window.Plaid!.create({
      token: linkToken,
      onSuccess: (publicToken, metadata) => { handler.destroy(); resolve({ status: 'linked', publicToken, institution: metadata.institution?.name || 'Test bank' }); },
      onExit: error => { handler.destroy(); resolve(error ? { status: 'error', message: error.display_message || error.error_message || 'Plaid closed with an error.' } : { status: 'exit' }); },
    });
    handler.open();
  });
}

export const readAccounts = (publicToken: string) => post<PlaidSnapshot>('/api/plaid/exchange', { publicToken });
