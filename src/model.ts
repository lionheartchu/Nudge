// Nudge web MVP: demo data and the one shared calculation source.
import { scenarioDates } from './dates';
// Every number and every explanation on screen comes from here. All data is fictional sample data.

export interface DemoData {
  person: string; snapshot: string; checking: number; statement: number; minimum: number;
  paymentDate: string; phoneBill: number; phoneDate: string; dueDate: string; payday: string; goal: number;
  checkingName: string; cardName: string;
  checkingSource: string; cardSource: string; // where each figure comes from, shown under the account name
  source: 'demo' | 'plaid';
}

const alexFigures = {
  person: 'Alex',
  checking: 540,
  statement: 485,
  minimum: 35,
  phoneBill: 60,
  goal: 200,
  checkingName: 'Chase checking',
  cardName: 'Chase credit card',
  checkingSource: 'From Chase checking',
  cardSource: 'From Chase card statement',
  source: 'demo' as const,
};
// Dates are recomputed from today whenever the scenario is (re)built.
const alex = (): DemoData => ({ ...alexFigures, ...scenarioDates() });

// Mutable on purpose: every screen reads `demo` at render time, so a Plaid sandbox link can swap in
// real (test) balances without threading new props through the app. Reset demo restores Alex's figures.
export const demo: DemoData = alex();

export const resetDemoData = () => { Object.assign(demo, alex()); };

export const accountsLabel = () => (demo.source === 'plaid' ? `${demo.person}’s accounts via Plaid sandbox` : `${demo.person}’s demo accounts`);

// The phone bill is predicted from past transactions until the user confirms or rejects it.
export type Bill = 'predicted' | 'confirmed' | 'rejected';

const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
export const money = (n: number) => dollars.format(n);
export const signed = (n: number) => (n < 0 ? `−${money(-n)}` : money(n));

export const upcoming = (bill: Bill) => (bill === 'rejected' ? 0 : demo.phoneBill);

// Projected pre-payday cash = checking − payment − upcoming expenses before payday.
export function outcome(payment: number, bill: Bill) {
  const afterPayment = demo.checking - payment;
  const projected = afterPayment - upcoming(bill);
  const remaining = demo.statement - payment;
  const vsGoal = projected - demo.goal;
  return {
    payment, afterPayment, projected, remaining, vsGoal,
    shortfall: projected < 0,
    meetsMinimum: payment >= demo.minimum,
    // An option that leaves projected cash below zero can be explored but not simulated.
    viable: projected >= 0 && payment >= demo.minimum && payment <= demo.statement,
  };
}
export type Outcome = ReturnType<typeof outcome>;

// The payment that keeps exactly the $200 buffer before payday.
export const bufferPayment = (bill: Bill) => Math.min(demo.statement, Math.max(demo.minimum, demo.checking - upcoming(bill) - demo.goal));

export const presets = [485, 340, 280, 35];

export function checkAmount(raw: string): { ok: true; amount: number } | { ok: false; message: string } {
  const text = raw.trim().replace(/^\$/, '').replace(/,/g, '');
  if (!/^\d+$/.test(text)) return { ok: false, message: 'Enter whole dollars, like 300.' };
  const amount = Number(text);
  if (amount < demo.minimum) return { ok: false, message: `At least the ${money(demo.minimum)} minimum.` };
  if (amount > demo.statement) return { ok: false, message: `No more than the ${money(demo.statement)} statement.` };
  return { ok: true, amount };
}

export function goalText(o: Outcome) {
  if (o.shortfall) return `${money(-o.projected)} below zero`;
  if (o.vsGoal === 0) return `Keeps your ${money(demo.goal)} buffer`;
  return o.vsGoal < 0 ? `${money(-o.vsGoal)} under your ${money(demo.goal)} buffer` : `${money(o.vsGoal)} over your ${money(demo.goal)} buffer`;
}

// The single insight on the dashboard. It changes when the user rejects the predicted phone bill.
export function insight(bill: Bill) {
  const full = outcome(demo.statement, bill);
  if (full.shortfall) return {
    tone: 'alert' as const, full,
    headline: 'Your usual credit card payment could leave you short before payday.',
    summary: `If you pay the full ${money(demo.statement)} on ${demo.paymentDate}, your ${money(demo.phoneBill)} phone bill on ${demo.phoneDate} would take checking to about ${signed(full.projected)} before payday on ${demo.payday}.`,
  };
  return {
    tone: 'goal' as const, full,
    headline: `Paying in full would leave ${money(full.projected)} before payday, under your ${money(demo.goal)} buffer.`,
    summary: `Without a phone bill this month, paying the full ${money(demo.statement)} on ${demo.paymentDate} leaves about ${money(full.projected)} until payday on ${demo.payday}. No shortfall, but ${money(-full.vsGoal)} under the buffer you set.`,
  };
}

export type Topic = 'projected' | 'unpaid' | 'minimum';

// One question, one calculation and one short explanation for the inspected amount.
export function explain(topic: Topic, payment: number, bill: Bill) {
  const o = outcome(payment, bill);
  if (topic === 'projected') return {
    title: o.shortfall ? 'Why would this leave me short?' : `Why would I have ${money(o.projected)} before payday?`,
    body: bill === 'rejected'
      ? `This subtracts your card payment from checking. You excluded the phone bill; no other spending or future income is included.`
      : `This subtracts your card payment and the ${bill === 'predicted' ? 'predicted' : 'confirmed'} phone bill from checking. ${o.shortfall ? 'The result is below zero, so this payment cannot be simulated.' : 'It includes only the expenses shown here, not future income or other spending.'}`,
    math: `${money(demo.checking)} − ${money(payment)}${bill === 'rejected' ? '' : ` − ${money(demo.phoneBill)}`} = ${signed(o.projected)} before payday`,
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

// Brief contextual interpretation, using the same outcome as the option and review.
export function learningSummary(payment: number, bill: Bill, custom = false) {
  const o = outcome(payment, bill);
  if (custom) {
    const suggested = bufferPayment(bill);
    const difference = payment - suggested;
    if (difference === 0) return {
      title: 'The same trade-off as the suggestion',
      body: 'This keeps the same cash buffer and leaves the same unpaid balance as the suggested option.',
    };
    return {
      title: difference > 0 ? 'Pay more, keep less' : 'Keep more, pay less',
      body: `Compared with the suggestion, pay ${money(Math.abs(difference))} ${difference > 0 ? 'more' : 'less'} toward your card and keep ${money(Math.abs(difference))} ${difference > 0 ? 'less' : 'more'} before payday.${o.shortfall ? ' This would leave cash below zero, so it cannot be simulated.' : ''}`,
    };
  }
  if (o.shortfall) return {
    title: 'The bill changes what you can pay',
    body: 'Paying in full clears the statement, but leaves too little for the phone bill before payday. Keeping cash means leaving part of the statement unpaid.',
  };
  if (o.remaining > 0) return {
    title: 'Keep cash, leave a balance',
    body: 'Compared with paying in full, this protects your cash buffer but leaves an unpaid balance. Interest may apply depending on your card’s terms.',
  };
  return {
    title: 'A paid statement, less cash to keep',
    body: 'Paying in full clears the statement but leaves less cash than your goal. Keeping the buffer instead means carrying an unpaid balance.',
  };
}

export const interestNote = 'Interest may apply to any unpaid statement balance, depending on your card’s terms. Nudge doesn’t calculate interest or fees.';
