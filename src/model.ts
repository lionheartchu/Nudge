// Nudge web MVP: demo data and the one shared calculation source.
// Every number and every explanation on screen comes from here. All data is fictional sample data.

export const demo = {
  person: 'Alex',
  snapshot: 'October 20, 2026',
  checking: 540,
  statement: 485,
  minimum: 35,
  paymentDate: 'Oct 21',
  phoneBill: 60,
  phoneDate: 'Oct 22',
  dueDate: 'Oct 23',
  payday: 'Oct 25',
  goal: 200,
  checkingName: 'Chase checking',
  cardName: 'Chase credit card',
} as const;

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

// Contextual explanations. Plain English, Alex's numbers, the option currently in focus.
export function explain(topic: Topic, payment: number, bill: Bill) {
  const o = outcome(payment, bill);
  const billLine = bill === 'rejected'
    ? `You said there's no phone bill before payday this month, so nothing else is subtracted.`
    : `Your ${money(demo.phoneBill)} phone bill is expected on ${demo.phoneDate}${bill === 'predicted' ? ' (predicted from your past transactions)' : ' (you confirmed it)'}.`;
  if (topic === 'projected') return {
    title: 'Why does my checking balance differ from my projected cash?',
    body: [
      `Your checking balance today is ${money(demo.checking)}. That's what the bank shows right now, before anything else leaves.`,
      `Projected cash before payday looks ahead to ${demo.payday}. It subtracts what's already spoken for: this ${money(payment)} card payment on ${demo.paymentDate}. ${billLine}`,
      o.shortfall
        ? `So a balance that looks fine today would dip to ${signed(o.projected)}. Depending on your bank, that could mean an overdraft.`
        : `So the cash you can really count on until payday is ${money(o.projected)}, not ${money(demo.checking)}.`,
    ],
    math: [`${money(demo.checking)} checking today`, `− ${money(payment)} card payment`, ...(bill === 'rejected' ? [] : [`− ${money(demo.phoneBill)} phone bill`]), `= ${signed(o.projected)} before payday`],
  };
  if (topic === 'unpaid') return {
    title: "What happens if I don't pay my full statement balance?",
    body: o.remaining === 0 ? [
      `With ${money(payment)} you pay the whole ${money(demo.statement)} statement, so nothing is left on this bill.`,
      `Paying the full statement balance by ${demo.dueDate} usually avoids interest on purchases, when your card has a grace period.`,
    ] : [
      `Paying ${money(payment)} leaves ${money(o.remaining)} of your ${money(demo.statement)} statement unpaid after ${demo.dueDate}.`,
      `Your card may charge interest on that unpaid part, and many cards also charge interest on new purchases until the balance is paid in full. It depends on your card's terms. Nudge doesn't estimate the amount.`,
      `Paying the ${money(o.remaining)} after payday on ${demo.payday} shortens how long it sits on the card.`,
    ],
    math: [`${money(demo.statement)} statement`, `− ${money(payment)} paid now`, `= ${money(o.remaining)} left unpaid`],
  };
  const min = outcome(demo.minimum, bill);
  return {
    title: 'What is a minimum payment?',
    body: [
      `Your minimum payment is ${money(demo.minimum)}, due ${demo.dueDate}. It's the smallest amount the card requires this month.`,
      `Paying at least ${money(demo.minimum)} on time generally avoids a late fee and keeps the account in good standing. It doesn't stop interest on what's left.`,
      `Paying only ${money(demo.minimum)} would leave ${money(min.remaining)} unpaid and ${money(min.projected)} in checking before payday. ${payment >= demo.minimum ? `The ${money(payment)} you're looking at already covers it.` : ''}`,
    ],
    math: [`${money(demo.minimum)} minimum`, `${money(payment)} this option`, payment >= demo.minimum ? 'Minimum met' : 'Minimum not met'],
  };
}

export const interestNote = 'Interest may apply to any unpaid statement balance, depending on your card’s terms. Nudge doesn’t calculate interest or fees.';
