// Plaid Link (sandbox) in the browser. The dev server in server/plaidDevApi.ts holds the secret and access token.
export interface PlaidAccount {
  id: string; name: string; officialName: string | null; mask: string | null;
  type: string; subtype: string | null;
  current: number | null; available: number | null; limit: number | null; currency: string | null;
}

export interface PlaidSnapshot {
  accounts: PlaidAccount[];
  credit: { accountId: string | null; statement: number | null; minimum: number | null; dueDate: string | null }[];
  // Plaid sign convention: positive amount = money out, negative = money in.
  transactions: { accountId: string; date: string; name: string; amount: number }[];
}

export type PlaidResult =
  | { status: 'linked'; institution: string; snapshot: PlaidSnapshot }
  | { status: 'exit' }
  | { status: 'error'; message: string };

interface PlaidHandler { open(): void; destroy(): void }
interface PlaidError { error_message?: string; display_message?: string | null }
interface PlaidCreateConfig {
  token: string;
  onSuccess(publicToken: string, metadata: { institution?: { name?: string } | null }): void;
  onExit(error: PlaidError | null): void;
}
declare global { interface Window { Plaid?: { create(config: PlaidCreateConfig): PlaidHandler } } }

const SCRIPT = 'https://cdn.plaid.com/link/v2/stable/link-initialize.js';
let scriptLoad: Promise<void> | null = null;

function loadPlaid(): Promise<void> {
  if (window.Plaid) return Promise.resolve();
  scriptLoad ??= new Promise((resolve, reject) => {
    const tag = document.createElement('script');
    tag.src = SCRIPT;
    tag.async = true;
    tag.onload = () => resolve();
    tag.onerror = () => { scriptLoad = null; reject(new Error('Couldn’t load Plaid. Check your internet connection.')); };
    document.head.appendChild(tag);
  });
  return scriptLoad;
}

async function post<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error ?? `Request failed (${response.status}). Is npm run dev running?`);
  return data as T;
}

// Opens Plaid Link and resolves once the user links an account, closes Link, or something fails.
export async function connectWithPlaid(): Promise<PlaidResult> {
  try {
    const { linkToken } = await post<{ linkToken: string }>('/api/plaid/link-token');
    await loadPlaid();
    return await new Promise<PlaidResult>(resolve => {
      const handler = window.Plaid!.create({
        token: linkToken,
        onSuccess: (publicToken, metadata) => {
          handler.destroy();
          post<PlaidSnapshot>('/api/plaid/exchange', { publicToken })
            .then(snapshot => resolve({ status: 'linked', institution: metadata.institution?.name ?? 'Your bank', snapshot }))
            .catch(error => resolve({ status: 'error', message: error instanceof Error ? error.message : 'Couldn’t finish linking.' }));
        },
        onExit: error => {
          handler.destroy();
          resolve(error ? { status: 'error', message: error.display_message || error.error_message || 'Plaid closed with an error.' } : { status: 'exit' });
        },
      });
      handler.open();
    });
  } catch (error) {
    return { status: 'error', message: error instanceof Error ? error.message : 'Couldn’t start Plaid.' };
  }
}

export function formatBalance(value: number | null, currency: string | null) {
  if (value === null) return '—';
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: currency ?? 'USD' }).format(value);
}
