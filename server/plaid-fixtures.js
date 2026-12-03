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
  return {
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
    // Like Plaid's user_good: a card statement from years ago, so the accounts can't be compared.
    stale: { label: 'Can’t be compared (old statement)', snapshot: {
      accounts: [
        { id: 'c1', name: 'Plaid Checking', mask: '0000', type: 'depository', subtype: 'checking', available: 100, current: 110, currency: 'USD' },
        { id: 'cc', name: 'Plaid Credit Card', mask: '3333', type: 'credit', subtype: 'credit card', available: null, current: 410, currency: 'USD' },
      ],
      credit: [{ accountId: 'cc', statement: 1708.77, minimum: 20, dueDate: '2020-05-28', issueDate: '2019-05-28' }],
      transactions: [{ accountId: 'c1', date: day(-3), name: 'Uber 063015 SF**POOL**', amount: 5.4 }],
    } },
  };
}
