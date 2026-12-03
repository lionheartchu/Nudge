// Plaid Sandbox-shaped test snapshots (the normalized shape /api/plaid/exchange returns). Shared by the Plaid test
// suite (output/playwright/plaid/verify.mjs) and the local mock mode (PLAID_MOCK=1 npm run dev, server/plaid-api.js).
// Never bundled into the app. Dates are relative to `now`, as Plaid's roll_dates_forward does for
// docs/plaid-custom-user-alex.json.
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function plaidFixtures(now = new Date()) {
  const day = n => { const d = new Date(now); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return iso(d); };
  const accounts = (checking, card) => [
    { id: 'chk', name: 'Everyday Checking', mask: '4821', type: 'depository', subtype: 'checking', available: checking, current: checking, currency: 'USD' },
    { id: 'card', name: 'Student Rewards Card', mask: '7392', type: 'credit', subtype: 'credit card', available: 2000 - card, current: card, currency: 'USD' },
  ];
  // The custom user (user_nudge): Alex's month, read from Plaid. No due date on the statement.
  const alex = {
    accounts: accounts(540, 485),
    credit: [{ accountId: 'card', statement: 485, minimum: 35, dueDate: null, issueDate: null }],
    transactions: [
      { accountId: 'chk', date: day(0), name: 'TRADER JOES', amount: 38.75 },
      { accountId: 'chk', date: day(-9), name: 'RENT PAYMENT', amount: 900 },
      { accountId: 'chk', date: day(-15), name: 'ACME CO PAYROLL', amount: -1450 },
      { accountId: 'chk', date: day(-18), name: 'VERIZON WIRELESS', amount: 60 },
      { accountId: 'chk', date: day(-46), name: 'ACME CO PAYROLL', amount: -1450 },
      { accountId: 'chk', date: day(-49), name: 'VERIZON WIRELESS', amount: 60 },
    ],
  };
  const short = n => { const d = new Date(now); d.setDate(d.getDate() + n); return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); };
  // Alex's accounts with both dates to add (no due date on the statement, no payroll deposits). The mock pre-fills
  // them (`mockDates`) so each scenario shows its order; real Plaid data never carries it.
  const toAdd = (due, payday) => ({ ...alex, transactions: alex.transactions.filter(t => !/PAYROLL/.test(t.name)), mockDates: { due: day(due), payday: day(payday) } });
  return {
    // The four scenarios the local mock offers in place of Plaid Link (connection-onboarding-final.html).
    dueFirst: { label: 'Due before payday', desc: `Checking $540 · Card $485 due ${short(2)}, payday ${short(17)}`, mock: true, snapshot: toAdd(2, 17) },
    paydayFirst: { label: 'Payday before due', desc: `Checking $540 · Payday ${short(3)} before the ${short(12)} due date`, mock: true, snapshot: toAdd(12, 3) },
    alex: { label: 'Like the sample demo', snapshot: alex },
    // No phone-like bill and no payroll: the comparison works without a bill; the user enters payday.
    noBill: { label: 'No recurring bill or payroll', snapshot: { ...alex, transactions: [{ accountId: 'chk', date: day(-2), name: 'TRADER JOES', amount: 38.75 }] } },
    // Unrounded figures: checking 812.37 → $812, statement 640.15 → $641, bill 72.40 → $73; due date on the statement.
    rounded: { label: 'Cents, and a due date on the statement', snapshot: {
      accounts: accounts(812.37, 640.15),
      credit: [{ accountId: 'card', statement: 640.15, minimum: 40, dueDate: day(10), issueDate: day(-12) }],
      transactions: [
        { accountId: 'chk', date: day(-6), name: 'GUSTO PAYROLL', amount: -980 },
        { accountId: 'chk', date: day(-20), name: 'GUSTO PAYROLL', amount: -980 },
        { accountId: 'chk', date: day(-26), name: 'T-MOBILE', amount: 72.4 },
        { accountId: 'chk', date: day(-56), name: 'T-MOBILE', amount: 70.1 },
      ],
    } },
    // Alex's month plus a brokerage account and a 401(k), like Plaid Investments returns them. The 401(k) has no
    // balance from the bank, so its value is the sum of its holdings. Neither changes the payment comparison.
    invest: { label: 'With a brokerage and a 401(k)', desc: 'Checking $540 · Card $485 · brokerage and 401(k) holdings', mock: true, snapshot: {
      ...alex,
      accounts: [...alex.accounts,
        { id: 'brk', name: 'Robinhood Individual', mask: '6214', type: 'investment', subtype: 'brokerage', available: null, current: 1312.48, currency: 'USD' },
        { id: 'ret', name: 'Acme 401(k)', mask: '0918', type: 'investment', subtype: '401k', available: null, current: null, currency: 'USD' },
      ],
      holdings: [
        { accountId: 'brk', name: 'Vanguard Total Stock Market ETF', ticker: 'VTI', kind: 'etf', quantity: 3, value: 842.1 },
        { accountId: 'brk', name: 'Apple Inc.', ticker: 'AAPL', kind: 'equity', quantity: 1.5, value: 352.38 },
        { accountId: 'brk', name: 'Cash sweep', ticker: null, kind: 'cash', quantity: 118, value: 118 },
        { accountId: 'brk', name: 'Ford Motor Co.', ticker: 'F', kind: 'equity', quantity: 0, value: 0 },
        { accountId: 'ret', name: 'Vanguard Target Retirement 2065', ticker: 'VLXVX', kind: 'mutual fund', quantity: 62.4, value: 2104.55 },
        { accountId: 'ret', name: 'Fidelity 500 Index Fund', ticker: 'FXAIX', kind: 'mutual fund', quantity: 3.1, value: 640.2 },
      ],
    } },
    // Like Plaid's user_good: a card statement from years ago, so the accounts can't be compared.
    stale: { label: 'Old statement', desc: 'Plaid Credit Card ••3333 · statement from May 2019', mock: true, snapshot: {
      accounts: [
        { id: 'c1', name: 'Plaid Checking', mask: '0000', type: 'depository', subtype: 'checking', available: 100, current: 110, currency: 'USD' },
        { id: 'cc', name: 'Plaid Credit Card', mask: '3333', type: 'credit', subtype: 'credit card', available: null, current: 410, currency: 'USD' },
      ],
      credit: [{ accountId: 'cc', statement: 1708.77, minimum: 20, dueDate: '2020-05-28', issueDate: '2019-05-28' }],
      transactions: [{ accountId: 'c1', date: day(-3), name: 'Uber 063015 SF**POOL**', amount: 5.4 }],
    } },
  };
}
