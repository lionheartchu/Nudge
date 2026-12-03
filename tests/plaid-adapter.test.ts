// Plaid Sandbox snapshot → Nudge scenario (src/plaid/adapter.ts), on the same fixtures mock mode uses
// (server/plaid-fixtures.js). A fixed "today" keeps every date the same on every run.
import { describe, expect, it } from 'vitest';
import { checkDay, investmentKind, readInvestments, readSnapshot } from '../src/plaid/adapter';
import type { PlaidAccount, PlaidSnapshot } from '../src/plaid/link';
import { plaidFixtures } from '../server/plaid-fixtures.js';

const NOW = new Date(2026, 10, 15, 9); // Sunday, November 15, 2026
const fixtures = plaidFixtures(NOW) as Record<string, { snapshot: PlaidSnapshot }>;
const read = (name: string) => readSnapshot(fixtures[name].snapshot, 'First Platypus Bank', NOW);

const checking = (available: number | null): PlaidAccount =>
  ({ id: 'chk', name: 'Checking', mask: '1111', type: 'depository', subtype: 'checking', available, current: available, currency: 'USD' });
const card: PlaidAccount = { id: 'card', name: 'Card', mask: '2222', type: 'credit', subtype: 'credit card', available: 1500, current: 500, currency: 'USD' };
const snapshot = (over: Partial<PlaidSnapshot>): PlaidSnapshot => ({
  accounts: [checking(540), card],
  credit: [{ accountId: 'card', statement: 485, minimum: 35, dueDate: null, issueDate: null }],
  transactions: [],
  ...over,
});
const problemsOf = (snap: PlaidSnapshot) => readSnapshot(snap, 'Bank', NOW).problems;

describe('readSnapshot: a month like the sample demo (user_nudge)', () => {
  const reading = read('alex');

  it('can be compared', () => expect(reading.problems).toEqual([]));

  it('dates the payment tomorrow and lets dates be entered about two months out', () => {
    expect(reading.firstDay).toBe('2026-11-16');
    expect(reading.lastDay).toBe('2027-01-16');
  });

  it('estimates payday from monthly payroll deposits', () => expect(reading.estimatedPayday).toBe('2026-11-30'));

  it('asks for the due date when the statement has none', () => expect(reading.bankDue).toBeNull());

  it('builds the same figures as the demo, with the phone bill before payday', () => {
    const s = reading.build('2026-11-25', reading.estimatedPayday!);
    expect(s).toMatchObject({ checking: 540, statement: 485, minimum: 35, phoneBill: 60, phoneDate: 'Nov 28', paymentDate: 'Nov 16', payday: 'Nov 30', dueDate: 'Nov 25' });
    expect(s.plaid).toMatchObject({ institution: 'First Platypus Bank', due: 'entered', payday: 'estimated', rounded: false, balance: 'Available balance' });
    expect(s.plaid?.investments).toBeUndefined();
  });

  it('marks a payday the user typed as entered', () => {
    expect(reading.build('2026-11-25', '2026-12-01').plaid?.payday).toBe('entered');
  });

  it('leaves out a bill that falls after payday', () => {
    expect(reading.build('2026-11-25', '2026-11-20').phoneBill).toBe(0);
  });
});

describe('readSnapshot: no recurring bill or payroll', () => {
  const reading = read('noBill');

  it('asks the user for payday', () => expect(reading.estimatedPayday).toBeNull());

  it('compares without a bill', () => {
    const s = reading.build('2026-11-25', '2026-11-30');
    expect(s).toMatchObject({ phoneBill: 0, phoneDate: '' });
    expect(s.plaid?.payday).toBe('entered');
  });
});

describe('readSnapshot: cents and a due date on the statement', () => {
  const reading = read('rounded');

  it('takes the due date from the statement', () => expect(reading.bankDue).toBe('2026-11-25'));

  it('estimates payday from deposits every two weeks', () => expect(reading.estimatedPayday).toBe('2026-11-23'));

  it('rounds to whole dollars toward caution', () => {
    const s = reading.build(reading.bankDue!, reading.estimatedPayday!);
    expect(s).toMatchObject({ checking: 812, statement: 641, minimum: 40, phoneBill: 73 });
    expect(s.plaid).toMatchObject({ rounded: true, due: 'bank', payday: 'estimated' });
  });

  it('rounds checking down and what’s owed up, never to the nearest dollar', () => {
    const snap = snapshot({ accounts: [checking(540.8), card], credit: [{ accountId: 'card', statement: 484.2, minimum: 34.1, dueDate: null, issueDate: null }] });
    expect(readSnapshot(snap, 'Bank', NOW).build('2026-11-25', '2026-11-30')).toMatchObject({ checking: 540, statement: 485, minimum: 35 });
  });
});

describe('readSnapshot: accounts that can’t be compared', () => {
  it('flags an old statement and refuses to build', () => {
    const reading = read('stale');
    expect(reading.problems.some(p => /too old/.test(p))).toBe(true);
    expect(() => reading.build('2026-11-25', '2026-11-30')).toThrow();
  });

  it('needs a checking account', () => {
    expect(problemsOf(snapshot({ accounts: [card] })).some(p => /checking/i.test(p))).toBe(true);
  });

  it('needs a credit card', () => {
    expect(problemsOf(snapshot({ accounts: [checking(540)], credit: [] })).some(p => /credit card/i.test(p))).toBe(true);
  });

  it('flags checking that is already below $0, or has no balance', () => {
    expect(problemsOf(snapshot({ accounts: [checking(-20), card] }))).toHaveLength(1);
    expect(problemsOf(snapshot({ accounts: [checking(null), card] }))).toHaveLength(1);
  });

  it('never uses the current card balance in place of a missing statement', () => {
    expect(problemsOf(snapshot({ credit: [] }))).toHaveLength(1);
    expect(problemsOf(snapshot({ credit: [{ accountId: 'card', statement: null, minimum: 35, dueDate: null, issueDate: null }] }))).toHaveLength(1);
  });

  it('flags a statement with nothing due, no minimum, or a minimum above the balance', () => {
    const credit = (statement: number, minimum: number | null) => [{ accountId: 'card', statement, minimum, dueDate: null, issueDate: null }];
    expect(problemsOf(snapshot({ credit: credit(0, 0) }))).toHaveLength(1);
    expect(problemsOf(snapshot({ credit: credit(485, null) }))).toHaveLength(1);
    expect(problemsOf(snapshot({ credit: credit(30, 35) }))).toHaveLength(1);
  });

  it('flags a statement whose due date has already passed', () => {
    const reading = readSnapshot(snapshot({ credit: [{ accountId: 'card', statement: 485, minimum: 35, dueDate: '2026-11-10', issueDate: '2026-10-20' }] }), 'Bank', NOW);
    expect(reading.problems.some(p => /was due/.test(p))).toBe(true);
    expect(reading.bankDue).toBeNull();
  });
});

describe('readSnapshot: Plaid Sandbox’s sample statement dates', () => {
  // What user_good and custom test users return: Plaid can't set a test card's statement dates, so they are
  // fixed samples from 2019–2020, while the balance and minimum are real values.
  const sample = { accountId: 'card', statement: 485, minimum: 35, dueDate: '2020-05-28', issueDate: '2019-05-28' };

  it('sets the sample dates aside in Sandbox and asks for the due date', () => {
    const reading = readSnapshot(snapshot({ credit: [sample], sandbox: true }), 'First Platypus Bank', NOW);
    expect(reading.problems).toEqual([]);
    expect(reading.bankDue).toBeNull();
    expect(reading.dueNote).toMatch(/2019/);
    expect(reading.build('2026-11-25', '2026-11-30')).toMatchObject({ statement: 485, minimum: 35, dueDate: 'Nov 25' });
  });

  it('keeps refusing an old statement outside Sandbox', () => {
    const reading = readSnapshot(snapshot({ credit: [sample] }), 'Bank', NOW);
    expect(reading.problems.some(p => /too old/.test(p))).toBe(true);
  });

  it('uses a current statement’s due date in Sandbox as usual', () => {
    const current = { ...sample, dueDate: '2026-11-25', issueDate: '2026-10-28' };
    const reading = readSnapshot(snapshot({ credit: [current], sandbox: true }), 'Bank', NOW);
    expect(reading.bankDue).toBe('2026-11-25');
    expect(reading.dueNote).toBeNull();
  });

  it('still flags a passed due date on a current Sandbox statement', () => {
    const passed = { ...sample, dueDate: '2026-11-10', issueDate: '2026-10-20' };
    expect(readSnapshot(snapshot({ credit: [passed], sandbox: true }), 'Bank', NOW).problems).toHaveLength(1);
  });
});

describe('investments', () => {
  const reading = read('invest');
  const s = reading.build('2026-11-25', reading.estimatedPayday!);

  it('lists each investment account with its largest holdings', () => {
    expect(s.plaid?.investments).toEqual([
      { name: 'Robinhood Individual ••6214', kind: 'Brokerage', value: 1312, more: 0, holdings: [
        { name: 'Vanguard Total Stock Market ETF', ticker: 'VTI', value: 842 },
        { name: 'Apple Inc.', ticker: 'AAPL', value: 352 },
        { name: 'Cash sweep', ticker: null, value: 118 },
      ] },
      { name: 'Acme 401(k) ••0918', kind: '401(k)', value: 2744, more: 0, holdings: [
        { name: 'Vanguard Target Retirement 2065', ticker: 'VLXVX', value: 2104 },
        { name: 'Fidelity 500 Index Fund', ticker: 'FXAIX', value: 640 },
      ] },
    ]);
  });

  it('never changes the payment comparison', () => {
    const plain = read('alex').build('2026-11-25', reading.estimatedPayday!);
    const { plaid: a, ...withInvestments } = s;
    const { plaid: b, ...without } = plain;
    expect(withInvestments).toEqual(without);
    expect({ ...a, investments: undefined }).toEqual({ ...b, investments: undefined });
  });

  it('shows three holdings and counts the rest', () => {
    const acct: PlaidAccount = { id: 'b', name: 'Broker', mask: null, type: 'investment', subtype: 'brokerage', available: null, current: 1000, currency: 'USD' };
    const holdings = [100, 500, 50, 300, 200].map((value, i) => ({ accountId: 'b', name: `H${i}`, ticker: null, kind: null, quantity: 1, value }));
    const [inv] = readInvestments([acct], holdings);
    expect(inv.holdings.map(h => h.value)).toEqual([500, 300, 200]);
    expect(inv.more).toBe(2);
    expect(inv.name).toBe('Broker');
  });

  it('skips an investment account with no balance and no holdings', () => {
    const acct: PlaidAccount = { id: 'x', name: 'Empty IRA', mask: null, type: 'investment', subtype: 'ira', available: null, current: null, currency: 'USD' };
    expect(readInvestments([acct], [])).toEqual([]);
  });

  it('ignores checking and cards', () => expect(readInvestments([checking(540), card])).toEqual([]));

  it('names account types the way people say them', () => {
    expect(investmentKind('401k')).toBe('401(k)');
    expect(investmentKind('ira')).toBe('IRA');
    expect(investmentKind('Roth')).toBe('Roth IRA');
    expect(investmentKind('crypto exchange')).toBe('Crypto exchange');
    expect(investmentKind(null)).toBe('Investments');
  });
});

describe('checkDay', () => {
  const range = { today: '2026-11-15', firstDay: '2026-11-16', lastDay: '2027-01-16' };

  it('accepts a date in range', () => {
    expect(checkDay('2026-11-16', range, 'due')).toBeNull();
    expect(checkDay('2027-01-16', range, 'payday')).toBeNull();
  });

  it('asks for a date when there is none', () => {
    expect(checkDay('', range, 'due')).toMatch(/due date/);
    expect(checkDay('', range, 'payday')).toMatch(/payday/);
  });

  it('allows the due date on the payment date, but payday must come after it', () => {
    expect(checkDay('2026-11-16', range, 'due')).toBeNull();
    expect(checkDay('2026-11-16', range, 'payday')).not.toBeNull();
  });

  it('rejects today, past days and dates that don’t exist', () => {
    for (const what of ['due', 'payday'] as const) {
      expect(checkDay('2026-11-15', range, what), what).not.toBeNull();
      expect(checkDay('2026-11-01', range, what), what).not.toBeNull();
      expect(checkDay('2026-11-31', range, what), what).not.toBeNull();
    }
  });

  it('rejects dates more than about two months out', () => {
    expect(checkDay('2027-01-17', range, 'due')).not.toBeNull();
  });
});
