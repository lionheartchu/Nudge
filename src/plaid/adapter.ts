// Plaid Sandbox snapshot → a Nudge Scenario, so every calculation and screen works the same as for Alex.
// Heuristics ported from PR #2 (src/connect/plaidScenario.ts). The rules:
//   - Figures the bank provides are used as they are (rounded to whole dollars, toward caution).
//   - The statement and minimum come only from the card statement (Liabilities). The current card balance is
//     never used in their place; without them the accounts can't be compared.
//   - Payday is estimated from regular payroll deposits; without them, the user enters it.
//   - A due date comes from the statement; without one, the user enters it. Nothing else invents one. A statement
//     due date that has passed (or is today, before the payment date) is stated, not replaced: the accounts can't
//     be compared, since the last statement's balance no longer belongs to an upcoming due date.
//   - Payday comes after the payment date. Pay that arrives today is already in the balance, so neither the
//     estimate nor an entered date counts it again.
//   - A monthly phone-like bill due before payday is estimated and labeled. Without one, the comparison uses
//     checking, the payment and the statement only (Scenario.phoneBill 0), and the screens say no bill was found.
//   - The simulated payment is dated tomorrow, as in the demo.
import { DEFAULT_GOAL } from '../data';
import { plaidDatesProblem, type InvestmentAccount, type Scenario } from '../model';
import type { PlaidAccount, PlaidHolding, PlaidSnapshot, PlaidTransaction } from './link';

const PAYROLL = /(payroll|direct dep|salary|paycheck|gusto|adp)/i;
const PHONE = /(wireless|mobile|phone|verizon|t-mobile|at&t|mint mobile|visible|cricket)/i;
const MAX_STATEMENT_AGE = 62; // days: an older statement isn't this month's decision
const MAX_AHEAD = 62; // days: the latest due date or payday a person can enter

// Local calendar days: Plaid dates are plain YYYY-MM-DD.
const parse = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const addMonths = (d: Date, n: number) => {
  const last = new Date(d.getFullYear(), d.getMonth() + n + 1, 0).getDate();
  return new Date(d.getFullYear(), d.getMonth() + n, Math.min(d.getDate(), last));
};
const between = (a: Date, b: Date) => Math.round((b.getTime() - a.getTime()) / 86_400_000);
export const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const short = (d: Date) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const long = (d: Date) => d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

type Cadence = { step: 'month' } | { step: 'days'; days: number };
// The usual gap between repeating transactions, or null when there are too few or they don't repeat evenly.
function cadence(dates: Date[]): Cadence | null {
  if (dates.length < 2) return null;
  const gaps = dates.slice(1).map((d, i) => between(dates[i], d)).sort((a, b) => a - b);
  const gap = gaps[Math.floor(gaps.length / 2)];
  if (gap >= 26 && gap <= 35) return { step: 'month' };
  if (gap >= 13 && gap <= 15) return { step: 'days', days: 14 };
  if (gap >= 6 && gap <= 8) return { step: 'days', days: 7 };
  return null;
}
function nextAfter(last: Date, c: Cadence, after: Date) {
  let next = last;
  for (let i = 1; next <= after; i++) next = c.step === 'month' ? addMonths(last, i) : addDays(last, c.days * i);
  return next;
}
const series = (list: PlaidTransaction[]) => list.map(t => parse(t.date)).sort((a, b) => a.getTime() - b.getTime());
const label = (a: PlaidAccount) => (a.mask ? `${a.name} ••${a.mask}` : a.name);

// Plaid investment subtypes → the names people use. Anything else gets its first letter capitalized.
const INVESTMENT_KINDS: Record<string, string> = {
  ira: 'IRA', roth: 'Roth IRA', '401k': '401(k)', 'roth 401k': 'Roth 401(k)', '403b': '403(b)', '457b': '457(b)',
  '529': '529 plan', hsa: 'HSA', brokerage: 'Brokerage', 'non-taxable brokerage account': 'Brokerage', sep: 'SEP IRA',
  'simple ira': 'SIMPLE IRA', pension: 'Pension', 'mutual fund': 'Mutual fund', stock_plan: 'Stock plan',
};
export const investmentKind = (subtype: string | null) =>
  subtype ? INVESTMENT_KINDS[subtype.toLowerCase()] ?? `${subtype[0].toUpperCase()}${subtype.slice(1)}` : 'Investments';
const isInvestment = (a: PlaidAccount) => a.type === 'investment' || a.type === 'brokerage';
const SHOWN_HOLDINGS = 3;

// Investment accounts for the Accounts list: the bank's balance, or the sum of the holdings when it gives none.
// Display only; nothing here feeds the payment comparison.
export function readInvestments(accounts: PlaidAccount[], holdings: PlaidHolding[] = []): InvestmentAccount[] {
  return accounts.filter(isInvestment).flatMap(a => {
    const own = holdings.filter(h => h.accountId === a.id && h.value !== null && h.value > 0)
      .sort((x, y) => y.value! - x.value!);
    const total = a.current ?? (own.length ? own.reduce((sum, h) => sum + h.value!, 0) : null);
    if (total === null) return [];
    return [{
      name: label(a), kind: investmentKind(a.subtype), value: Math.floor(total),
      holdings: own.slice(0, SHOWN_HOLDINGS).map(h => ({ name: h.name, ticker: h.ticker, value: Math.floor(h.value!) })),
      more: Math.max(0, own.length - SHOWN_HOLDINGS),
    }];
  });
}

export interface PlaidReading {
  institution: string;
  accounts: PlaidAccount[];
  problems: string[]; // why these accounts can't be compared; empty when they can
  bankDue: string | null; // ISO; from the statement, when usable. Otherwise the user enters the due date
  dueNote: string | null; // why the statement's due date isn't used, when it has one (it is more than two months out)
  estimatedPayday: string | null; // ISO; from payroll deposits. Otherwise the user enters the next payday
  today: string; // ISO; the snapshot day
  firstDay: string; // ISO; the payment date, the earliest date a person can enter
  lastDay: string;
  build(dueIso: string, paydayIso: string): Scenario;
}

export function readSnapshot(snap: PlaidSnapshot, institution: string, now = new Date()): PlaidReading {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const payment = addDays(today, 1);
  const problems: string[] = [];

  const investments = readInvestments(snap.accounts, snap.holdings);
  const checking = snap.accounts.find(a => a.type === 'depository' && a.subtype === 'checking');
  const balance = checking ? checking.available ?? checking.current : null;
  if (!checking) problems.push('No checking account was connected.');
  else if (balance === null) problems.push(`${label(checking)} has no balance.`);
  else if (balance < 0) problems.push(`${label(checking)} is already below $0.`);

  const card = snap.accounts.find(a => a.type === 'credit' && a.subtype === 'credit card') ?? snap.accounts.find(a => a.type === 'credit');
  const credit = card ? snap.credit.find(c => c.accountId === card.id) : undefined;
  if (!card) problems.push('No credit card was connected.');
  else if (!credit || credit.statement === null) problems.push(`${label(card)} has no statement balance. Nudge doesn’t use the current card balance instead.`);
  else if (credit.statement <= 0) problems.push(`${label(card)} has nothing to pay on its last statement.`);
  else if (credit.minimum === null || credit.minimum <= 0) problems.push(`${label(card)} has no minimum payment on its statement.`);
  else if (credit.minimum > credit.statement) problems.push(`${label(card)}’s minimum payment is larger than its statement balance.`);
  const stale = !!credit?.issueDate && between(parse(credit.issueDate), today) > MAX_STATEMENT_AGE;
  // Plaid Sandbox can't set a credit card's statement dates for test users, custom ones included: they come back as
  // Plaid's fixed sample dates (a May 2019 statement). In Sandbox only, those dates are set aside and the person
  // enters the due date; the statement balance and minimum are still used. Real statements keep the rule below.
  const sandboxDates = stale && snap.sandbox === true;
  const tooOld = stale && !sandboxDates;
  if (tooOld) {
    problems.push(`${card ? label(card) : 'The card'}’s last statement is from ${long(parse(credit!.issueDate!))}, too old for this month’s payment.`);
  }

  // A statement due date that has passed, or is today (before the payment date), is stated rather than replaced.
  const bankDueDate = credit?.dueDate && !sandboxDates ? parse(credit.dueDate) : null;
  if (card && bankDueDate && bankDueDate < payment && !tooOld) {
    problems.push(bankDueDate < today
      ? `${label(card)}’s payment was due ${long(bankDueDate)}. Nudge compares a payment before an upcoming due date.`
      : `${label(card)}’s payment is due today, before the payment date Nudge uses (${short(payment)}).`);
  }

  const fromChecking = snap.transactions.filter(t => !checking || t.accountId === checking.id);
  const deposits = fromChecking.filter(t => t.amount < 0 && PAYROLL.test(t.name));
  const payCadence = cadence(series(deposits));
  const estimated = payCadence ? nextAfter(series(deposits).at(-1)!, payCadence, payment) : null;

  const usableDue = bankDueDate && bankDueDate >= payment && between(today, bankDueDate) <= MAX_AHEAD;
  const bankDue = usableDue ? credit!.dueDate : null;
  const dueNote = sandboxDates ? `Plaid’s test card has sample statement dates from ${parse(credit!.issueDate!).getFullYear()}. Enter a due date to try the comparison.`
    : bankDueDate && bankDueDate >= payment && !usableDue ? `The statement shows ${short(bankDueDate)}, more than two months away.` : null;
  const estimatedPayday = estimated ? isoDay(estimated) : null;

  const reading: PlaidReading = {
    institution, accounts: snap.accounts, problems, bankDue, dueNote, estimatedPayday,
    today: isoDay(today), firstDay: isoDay(payment), lastDay: isoDay(addDays(today, MAX_AHEAD)),
    build(dueIso, paydayIso) {
      if (problems.length) throw new Error('These accounts can’t be compared.');
      // The same rules as the form, so no screen can build a scenario on dates it would refuse.
      const wrong = (dueIso === bankDue ? null : checkDay(dueIso, reading, 'due')) ?? (paydayIso === estimatedPayday ? null : checkDay(paydayIso, reading, 'payday'));
      if (wrong) throw new Error(wrong);
      const due = parse(dueIso);
      const payday = parse(paydayIso);
      // A monthly phone-like bill whose next charge falls between the payment and payday.
      const charges = fromChecking.filter(t => t.amount > 0 && PHONE.test(t.name)).sort((a, b) => a.date.localeCompare(b.date));
      const billCadence = cadence(series(charges));
      const next = billCadence?.step === 'month' ? nextAfter(series(charges).at(-1)!, billCadence, today) : null;
      const bill = next && next >= payment && next < payday ? { date: next, amount: charges.at(-1)!.amount } : null;
      const raw = [balance!, credit!.statement!, credit!.minimum!, bill?.amount ?? 0];
      const scenario: Scenario = {
        month: 'plaid', monthName: today.toLocaleDateString('en-US', { month: 'long' }), person: 'You', snapshot: long(today),
        // Whole dollars, toward caution: less cash, a slightly higher statement, minimum and bill.
        checking: Math.floor(balance!), statement: Math.ceil(credit!.statement!), minimum: Math.ceil(credit!.minimum!),
        paymentDate: short(payment), phoneBill: bill ? Math.ceil(bill.amount) : 0, phoneDate: bill ? short(bill.date) : '',
        dueDate: short(due), payday: short(payday),
        goal: DEFAULT_GOAL, checkingName: label(checking!), cardName: label(card!),
        plaid: {
          institution,
          balance: checking!.available !== null ? 'Available balance' : 'Current balance',
          due: dueIso === bankDue ? 'bank' : 'entered',
          payday: paydayIso === estimatedPayday ? 'estimated' : 'entered',
          rounded: raw.some(n => !Number.isInteger(n)),
          dates: { today: isoDay(today), payment: isoDay(payment), bill: bill ? isoDay(bill.date) : '', due: dueIso, payday: paydayIso },
          ...(investments.length ? { investments } : {}),
        },
      };
      const order = plaidDatesProblem(scenario.plaid!.dates);
      if (order) throw new Error(order);
      return scenario;
    },
  };
  return reading;
}

// A date the person enters (the due date or the next payday), typed or picked: a real date from the payment date to
// about two months out. A past date is named as passed. A due date of today is before the payment date. Payday has
// to come after the payment date, and pay due today is treated as already in the balance (never counted twice).
// Payday may fall before or after the due date.
export function checkDay(value: string, reading: Pick<PlaidReading, 'today' | 'firstDay' | 'lastDay'>, what: 'due' | 'payday'): string | null {
  const day = /^\d{4}-\d{2}-\d{2}$/.test(value) ? parse(value) : null;
  if (!day || isoDay(day) !== value) return what === 'due' ? 'Enter the due date from the card statement.' : 'Enter your next payday.';
  const first = short(parse(reading.firstDay));
  if (value < reading.today) return what === 'due' ? `${short(day)} has passed. Enter the next due date.` : `${short(day)} has passed. Enter your next payday.`;
  if (value === reading.today) return what === 'due' ? `That’s today, before the payment date. Choose ${first} or later.` : 'Pay due today is already in your balance. Enter the payday after it.';
  if (what === 'payday' && value === reading.firstDay) return `Choose a date after ${first}, the payment date.`;
  if (value > reading.lastDay) return `Choose a date before ${short(parse(reading.lastDay))}.`;
  return null;
}
