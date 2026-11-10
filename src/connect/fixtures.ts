// Connect flow fixtures. Local mock data only: no provider directory, partnership or live support is implied.
// Teammates extend the flow by editing these lists and the MockAuthorizationHandoff contract.

export type InstitutionCategory = 'bank' | 'card' | 'investment';

export interface Institution {
  id: string; // stable ID, never sent anywhere and never written to the study log
  name: string;
  categories: InstitutionCategory[];
  aliases?: string[]; // extra search terms
  popular?: boolean; // shown before the user searches
  logo?: string; // local brand mark (public/assets/institutions/); without one, the category icon stands in
}

// Alphabetical. The picker shows only the `popular` five until the user searches.
// Logos are monochrome Simple Icons marks (CC0, v16.37.0) in each brand's listed color, stored locally and shown
// only to identify the institution; they imply no partnership or integration. Simple Icons has no mark for
// Capital One, Charles Schwab, Citi, Fidelity or PNC, so those keep the generic icon.
export const institutions: Institution[] = [
  { id: 'american-express', name: 'American Express', categories: ['card'], aliases: ['Amex'], popular: true, logo: '/assets/institutions/american-express.svg' },
  { id: 'bank-of-america', name: 'Bank of America', categories: ['bank', 'card'], aliases: ['BofA', 'BoA'], popular: true, logo: '/assets/institutions/bank-of-america.svg' },
  { id: 'capital-one', name: 'Capital One', categories: ['bank', 'card'], popular: true },
  { id: 'charles-schwab', name: 'Charles Schwab', categories: ['investment', 'bank'], aliases: ['Schwab'] },
  { id: 'chase', name: 'Chase', categories: ['bank', 'card'], aliases: ['JPMorgan'], popular: true, logo: '/assets/institutions/chase.svg' },
  { id: 'citi', name: 'Citi', categories: ['bank', 'card'], aliases: ['Citibank'] },
  { id: 'discover', name: 'Discover', categories: ['card', 'bank'], logo: '/assets/institutions/discover.svg' },
  { id: 'fidelity', name: 'Fidelity', categories: ['investment'] },
  { id: 'pnc', name: 'PNC', categories: ['bank', 'card'] },
  { id: 'wells-fargo', name: 'Wells Fargo', categories: ['bank', 'card'], popular: true, logo: '/assets/institutions/wells-fargo.svg' },
];

export const categoryLabels: Record<InstitutionCategory, string> = { bank: 'Banking', card: 'Credit cards', investment: 'Investments' };

const searchable = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, '');

// No query: the popular few. With a query: every catalogue match, by name or alias.
export function findInstitutions(query: string) {
  const q = searchable(query);
  if (!q) return institutions.filter(institution => institution.popular);
  return institutions.filter(institution => [institution.name, ...institution.aliases ?? []].some(name => searchable(name).includes(q)));
}

export const institutionsById = (ids: string[]) => ids.map(id => institutions.find(institution => institution.id === id)).filter((i): i is Institution => !!i);

// "Chase", "Chase and PNC", "Chase, PNC and Citi".
export function listNames(names: string[]) {
  return names.length < 3 ? names.join(' and ') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}

// Account types of the fictional demo accounts. Chosen only after the reveal, never before authorization.
export type AccountType = 'checking' | 'savings' | 'credit' | 'investments';

// What a future integration would request, and why. Identical in consent variants A and B: the title and
// detail form the compact summary; `why` and `whyNeeded` sit behind the optional details.
export type DataAccessId = 'balances' | 'transactions' | 'credit' | 'accounts';
export const dataAccess: { id: DataAccessId; title: string; detail: string; why: string }[] = [
  { id: 'balances', title: 'Account balances', detail: 'Balances for checking and savings', why: 'To show how a payment would change the cash you have before payday.' },
  { id: 'transactions', title: 'Recent transactions', detail: 'Amounts, dates and descriptions', why: 'To spot recurring bills, like a phone bill, and when your pay usually arrives.' },
  { id: 'credit', title: 'Credit card details', detail: 'Statement balance, minimum, due date', why: 'To compare payment options with what’s due and when.' },
  { id: 'accounts', title: 'Account names and types', detail: 'Names, types, last four digits', why: 'So you can tell your accounts apart.' },
];

export const accessPurpose = 'Nudge would use this to show how a card payment affects the cash you’ll have before payday.';
export const whyNeeded = 'Without access, you can still explore Nudge.';
// Planned permissions and controls, stated in both variants.
export const plannedPermissions = 'Planned: view-only access. Nudge wouldn’t move money or make payments, and you could disconnect at any time.';

// Variant B only: how access would work. Conditional mood throughout: nothing here is built.
export const plannedControls: { title: string; body: string }[] = [
  { title: 'Bank sign-in', body: 'You would sign in with your bank, not Nudge.' },
  { title: 'Your choice', body: 'You would choose which accounts to share and could later disconnect.' },
];

// Fictional display fixtures, shown only after the prototype reveal. Stable IDs; no balances.
// `scenario` accounts are the ones the existing card-payment scenario calculates with, so they stay included.
// Notes stay neutral: the participant may have chosen any institution.
export interface DemoAccount { id: string; label: string; type: AccountType; mask: string; scenario: boolean; note: string }
export const demoAccounts: DemoAccount[] = [
  { id: 'demo-checking-4821', label: 'Checking', type: 'checking', mask: '4821', scenario: true, note: 'Required for the card-payment scenario' },
  { id: 'demo-credit-0832', label: 'Credit card', type: 'credit', mask: '0832', scenario: true, note: 'Required for the card-payment scenario' },
  { id: 'demo-savings-1975', label: 'Savings', type: 'savings', mask: '1975', scenario: false, note: 'Optional · not used in calculations' },
  { id: 'demo-brokerage-6214', label: 'Brokerage', type: 'investments', mask: '6214', scenario: false, note: 'Optional · not used in calculations' },
];

// The scenario accounts start included; optional sample accounts are the user's choice after the reveal.
export const defaultDemoAccounts = () => demoAccounts.filter(account => account.scenario).map(account => account.id);
