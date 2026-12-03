// Nudge web MVP: the calculations every screen uses. The numbers come from the month snapshots in data.ts
// (October, and November for the revisit); every explanation is derived here. All data is fictional sample data.
import { DEFAULT_GOAL, dates, months, type MonthId } from './data';

export interface Scenario {
  month: MonthId | 'plaid';
  monthName: string;
  person: string;
  snapshot: string;
  checking: number;
  statement: number;
  minimum: number;
  paymentDate: string;
  phoneBill: number;
  phoneDate: string;
  dueDate: string;
  payday: string;
  goal: number; // the cash buffer to keep until payday: an example ($200) until the user sets or confirms it
  checkingName: string;
  cardName: string;
  // Only for Plaid Sandbox test accounts (src/plaid/adapter.ts): where each figure came from. Alex's scenarios
  // never have it, so the demo and both studies read exactly the same object as before.
  plaid?: PlaidSource;
}

// Where a figure comes from, shown as a short source note: the bank (or its card statement), an estimate from
// past transactions, something the user entered, or Nudge's arithmetic.
export type SourceKind = 'bank' | 'estimated' | 'entered' | 'calculated';

export interface PlaidSource {
  institution: string;
  balance: 'Available balance' | 'Current balance'; // which checking balance the bank gave
  due: SourceKind; // 'bank' (the card statement) or 'entered'
  payday: SourceKind; // 'estimated' (payroll deposits) or 'entered'
  rounded: boolean; // cents rounded to whole dollars, toward caution
  // ISO days ('' for no bill), to list activity in date order. `today` is the snapshot day (absent in sessions
  // saved before it existed: the payment date is always the day after).
  dates: Record<'payment' | 'bill' | 'due' | 'payday', string> & { today?: string };
  // Investment accounts from the same connection, shown in Accounts for the full picture. They are never cash for
  // this payment: no calculation reads them. Absent in sessions saved before investments were added.
  investments?: InvestmentAccount[];
}

export interface InvestmentAccount {
  name: string; // "Plaid IRA ••4321"
  kind: string; // "IRA", "401(k)", "Brokerage"
  value: number; // whole dollars, rounded down
  holdings: { name: string; ticker: string | null; value: number }[]; // largest first
  more: number; // holdings not listed
}

// Alex's month always has his phone bill. Connected accounts may have no recurring bill before payday: the
// comparison then uses checking, the payment and the statement only, and says so.
export const hasBill = (s: Scenario) => s.phoneBill > 0;
// The short source note for each figure of connected accounts.
export const sourceNote = (p: PlaidSource) => ({
  checking: `From ${p.institution}`,
  card: 'From the card statement',
  due: p.due === 'entered' ? 'Entered by you' : 'From the card statement',
  payday: p.payday === 'entered' ? 'Entered by you' : 'Estimated from payroll deposits',
});
// Alex's sample data is a demo; connected test accounts get neutral wording for the simulated payment.
export const simulated = (s: Scenario) => (s.plaid ? 'simulated' : 'demo');
function scenarioFor(id: MonthId): Scenario {
  const m = months[id];
  const d = dates(m);
  return {
    month: id, monthName: m.month, person: 'Alex', snapshot: `${d.long}, 2026`,
    checking: m.checking, statement: m.statement, minimum: m.minimum,
    paymentDate: d.payment, phoneBill: m.expectedAmount, phoneDate: d.expected, dueDate: d.due, payday: d.payday,
    goal: DEFAULT_GOAL, checkingName: 'Chase checking', cardName: 'Chase credit card',
  };
}

// October is the primary demo; November is the independent next-month snapshot (MVP plan §6.2).
export const demo: Scenario = scenarioFor('oct');
export const scenarios: Record<MonthId, Scenario> = { oct: demo, nov: scenarioFor('nov') };
export const withGoal = (s: Scenario, goal: number): Scenario => (goal === s.goal ? s : { ...s, goal });

// The phone bill is predicted from past transactions until the user confirms or rejects it.
export type Bill = 'predicted' | 'confirmed' | 'rejected';

const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
export const money = (n: number) => dollars.format(n);
export const signed = (n: number) => (n < 0 ? `−${money(-n)}` : money(n));

export const upcoming = (bill: Bill, s: Scenario = demo) => (bill === 'rejected' ? 0 : s.phoneBill);
const billIn = (bill: Bill, s: Scenario) => bill !== 'rejected' && hasBill(s);

// Calendar days after the snapshot for the dated activity, so the Cash outlook spaces them by the calendar
// (Alex's month snapshots in data.ts, or the Plaid dates). `bill` is null when there's no bill before payday.
export interface DayOffsets { start: string; payment: number; bill: number | null; due: number; payday: number }
const isoDay = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return Date.UTC(y, m - 1, d) / 86_400_000; };

// Connected accounts: the order a scenario's dates must keep, checked when the scenario is built and when it is
// connected. The payment is after the snapshot day; the due date is on or after the payment; payday comes after the
// payment (pay that arrives on the snapshot day is already in the balance, so it is never counted again); a bill
// falls from the payment to before payday. The due date may fall before or after payday.
const realDay = (iso: string | undefined) => !!iso && /^\d{4}-\d{2}-\d{2}$/.test(iso) && new Date(isoDay(iso) * 86_400_000).toISOString().slice(0, 10) === iso;
export function plaidDatesProblem(d: PlaidSource['dates']): string | null {
  if (![d.today, d.payment, d.due, d.payday].every(realDay) || (d.bill && !realDay(d.bill))) return 'A date is missing or isn’t a real date.';
  if (d.payment <= d.today!) return 'The payment must come after the snapshot day.';
  if (d.due < d.payment) return 'The due date has to be on or after the payment date.';
  if (d.payday <= d.payment) return 'Payday has to come after the payment date.';
  if (d.bill && (d.bill < d.payment || d.bill >= d.payday)) return 'A bill must fall between the payment and payday.';
  return null;
}
export function dayOffsets(s: Scenario): DayOffsets {
  if (s.plaid) {
    const d = s.plaid.dates;
    const start = d.today ? isoDay(d.today) : isoDay(d.payment) - 1;
    const startDate = new Date(start * 86_400_000).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
    return { start: startDate, payment: isoDay(d.payment) - start, bill: d.bill && hasBill(s) ? isoDay(d.bill) - start : null, due: isoDay(d.due) - start, payday: isoDay(d.payday) - start };
  }
  const m = months[s.month as MonthId];
  return { start: dates(m).today, payment: m.paymentDay - m.snapshotDay, bill: hasBill(s) ? m.expectedDay - m.snapshotDay : null, due: m.dueDay - m.snapshotDay, payday: m.paydayDay - m.snapshotDay };
}

// The checking balance through payday for one payment: each dated step and the balance after it. The last step
// (payday) holds the same figure as outcome().projected. An excluded bill stays as a step that takes nothing.
export interface CashStep { key: 'start' | 'payment' | 'bill' | 'payday'; day: number; date: string; title: string; out: number; balance: number }
export function cashPath(s: Scenario, bill: Bill, payment: number): CashStep[] {
  const d = dayOffsets(s);
  const steps: Omit<CashStep, 'balance'>[] = [
    { key: 'start', day: 0, date: d.start, title: 'Starting balance', out: 0 },
    { key: 'payment', day: d.payment, date: s.paymentDate, title: 'Card payment', out: payment },
    ...(d.bill !== null ? [{ key: 'bill' as const, day: d.bill, date: s.phoneDate, title: 'Phone bill', out: upcoming(bill, s) }] : []),
    { key: 'payday', day: d.payday, date: s.payday, title: 'Before payday', out: 0 },
  ];
  const order = { start: 0, payment: 1, bill: 2, payday: 3 };
  let balance = s.checking;
  return steps.sort((a, b) => a.day - b.day || order[a.key] - order[b.key]).map(step => ({ ...step, balance: (balance -= step.out) }));
}

// Projected pre-payday cash = checking − payment − upcoming expenses before payday.
export function outcome(payment: number, bill: Bill, s: Scenario = demo) {
  const afterPayment = s.checking - payment;
  const projected = afterPayment - upcoming(bill, s);
  const remaining = s.statement - payment;
  const vsGoal = projected - s.goal;
  return {
    payment, afterPayment, projected, remaining, vsGoal,
    shortfall: projected < 0,
    meetsMinimum: payment >= s.minimum,
    // An option that leaves projected cash below zero can be explored but not simulated.
    viable: projected >= 0 && payment >= s.minimum && payment <= s.statement,
  };
}
export type Outcome = ReturnType<typeof outcome>;

// The payment that keeps exactly the buffer before payday.
export const bufferPayment = (bill: Bill, s: Scenario = demo) => Math.min(s.statement, Math.max(s.minimum, s.checking - upcoming(bill, s) - s.goal));

export const presets = [485, 340, 280, 35];

export function checkAmount(raw: string, s: Scenario = demo): { ok: true; amount: number } | { ok: false; message: string } {
  const text = raw.trim().replace(/^\$/, '').replace(/,/g, '');
  if (!/^\d+$/.test(text)) return { ok: false, message: 'Enter whole dollars, like 300.' };
  const amount = Number(text);
  if (amount < s.minimum) return { ok: false, message: `At least the ${money(s.minimum)} minimum.` };
  if (amount > s.statement) return { ok: false, message: `No more than the ${money(s.statement)} statement.` };
  return { ok: true, amount };
}

// How a projection sits against the buffer: "a $200 buffer" (an example) until the user sets or confirms it,
// then "your $200 buffer". Neither option is ever called suggested.
export const bufferName = (s: Scenario, set: boolean) => `${set ? 'your' : 'a'} ${money(s.goal)} buffer`;
export function goalText(o: Outcome, s: Scenario = demo, set = false) {
  if (o.shortfall) return `${money(-o.projected)} below $0`;
  if (o.vsGoal === 0) return `Keeps ${bufferName(s, set)}`;
  return o.vsGoal < 0 ? `${money(-o.vsGoal)} under ${bufferName(s, set)}` : `${money(o.vsGoal)} above ${bufferName(s, set)}`;
}

// A buffer the user types: whole dollars from $0 up to the checking balance.
export function checkBuffer(raw: string, s: Scenario = demo): { ok: true; amount: number } | { ok: false; message: string } {
  const text = raw.trim().replace(/^\$/, '').replace(/,/g, '');
  if (!/^\d+$/.test(text)) return { ok: false, message: 'Enter whole dollars, like 150.' };
  const amount = Number(text);
  if (amount > s.checking) return { ok: false, message: `No more than the ${money(s.checking)} in checking.` };
  return { ok: true, amount };
}

// The single insight on the dashboard. It changes when the user rejects the predicted phone bill.
export function insight(bill: Bill, s: Scenario = demo) {
  const full = outcome(s.statement, bill, s);
  if (full.shortfall) return {
    tone: 'alert' as const, full,
    headline: 'Your usual credit card payment could leave you short before payday.',
    summary: `If you pay the full ${money(s.statement)} on ${s.paymentDate}, your ${money(s.phoneBill)} phone bill on ${s.phoneDate} would take checking to about ${signed(full.projected)} before payday on ${s.payday}.`,
  };
  return {
    tone: 'goal' as const, full,
    headline: `Paying in full would leave ${money(full.projected)} before payday.`,
    summary: `Paying the full ${money(s.statement)} on ${s.paymentDate} leaves about ${money(full.projected)} until payday on ${s.payday}.`,
  };
}

export type Topic = 'projected' | 'unpaid' | 'minimum';

// One question, one calculation and one short explanation per topic (Overview shows the calculation).
export function explain(topic: Topic, payment: number, bill: Bill, s: Scenario = demo) {
  const o = outcome(payment, bill, s);
  const demo = s;
  if (topic === 'projected') return {
    title: o.shortfall ? 'Why would this leave me short?' : `Why would I have ${money(o.projected)} before payday?`,
    body: !hasBill(demo)
      ? `This subtracts your card payment from checking. No recurring bills were found before payday; other spending and future income aren’t included.`
      : bill === 'rejected'
      ? `This subtracts your card payment from checking. You excluded the phone bill; no other spending or future income is included.`
      : `This subtracts your card payment and the ${bill === 'predicted' ? 'predicted' : 'confirmed'} phone bill from checking. ${o.shortfall ? 'The result is below zero, so this payment cannot be simulated.' : 'It includes only the expenses shown here, not future income or other spending.'}`,
    math: `${money(demo.checking)} − ${money(payment)}${billIn(bill, demo) ? ` − ${money(demo.phoneBill)}` : ''} = ${signed(o.projected)} before payday`,
  };
  if (topic === 'unpaid') return {
    title: o.remaining === 0 ? 'Does paying in full avoid interest?' : `What could happen to the ${money(o.remaining)} left unpaid?`,
    body: o.remaining === 0
      ? `Paying the full statement by ${demo.dueDate} usually avoids purchase interest when your card has a grace period. It depends on your card’s terms.`
      : `Your card may charge interest on the unpaid part, and new purchases may lose their grace period. It depends on your card’s terms; this demo estimates no interest or fees.`,
    math: `${money(demo.statement)} statement − ${money(payment)} payment = ${money(o.remaining)} unpaid`,
  };
  return {
    title: `Does ${money(payment)} cover the minimum?`,
    body: `Yes. Paying at least ${money(demo.minimum)} by ${demo.dueDate} generally avoids a late fee. It does not prevent interest on the remaining balance.`,
    math: `${money(payment)} payment ≥ ${money(demo.minimum)} minimum`,
  };
}

// The Compare summary for the selected option: the trade-off in one sentence, without repeating the
// amounts or the interest note already on the card. Holds for any valid Option B amount.
export function learningSummary(payment: number, bill: Bill, s: Scenario = demo) {
  const o = outcome(payment, bill, s);
  if (o.shortfall) return o.remaining === 0
    ? hasBill(s) ? 'Clears the statement, but the phone bill takes checking below $0 before payday.' : 'Clears the statement, but takes checking below $0 before payday.'
    : 'Leaves part of the statement unpaid, and checking still goes below $0 before payday.';
  if (o.remaining > 0) return o.vsGoal >= 0
    ? 'Keeps the cash buffer until payday, and carries part of the statement to next month.'
    : 'Keeps some cash, though less than the buffer, and carries part of the statement to next month.';
  return o.vsGoal < 0
    ? 'Clears the statement, but leaves less than the cash buffer until payday.'
    : 'Clears the statement and keeps the cash buffer until payday.';
}

export const interestNote = 'Interest may apply to any unpaid statement balance, depending on your card’s terms. Nudge doesn’t calculate interest or fees.';
