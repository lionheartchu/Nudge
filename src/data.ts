const month1 = {
  currentDate: 'October 15',
  accountName: 'Chase card',
  statementBalance: 485,
  dueDate: 'Oct 18',
  payday: 'Oct 20',
  checkingBalance: 540,
  minimumPayment: 35,
  cashBufferGoal: 200,
  defaultPayment: 340,
} as const;

// Draft; may change. Not wired to screens until the scenario switch and Month 2 screens exist.
// Copy may say the carried amount "may have accrued interest" but must never state an interest amount.
const month2 = {
  currentDate: 'November 15', // Assumed: three days before the due date, as in Month 1.
  accountName: 'Chase card',
  statementBalance: 520,
  carriedBalance: 145,
  carriedFrom: 'October',
  dueDate: 'Nov 18',
  payday: 'Nov 20',
  checkingBalance: 560,
  minimumPayment: 35,
  cashBufferGoal: 200,
  savedRule: 'Keep $200 until payday',
} as const;

export const scenarios = { month1, month2 } as const;
export const demo = scenarios.month1;

export type PaymentMode = 'full' | 'minimum' | 'custom';
export type Screen = 'notice' | 'decide' | 'confirm';
export type SaveChoice = 'once' | 'rule';

const dollars = new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD', maximumFractionDigits: 0,
});

export const money = (amount: number) => dollars.format(amount);

export function validPayment(amount: number) {
  return Math.min(demo.statementBalance, Math.max(demo.minimumPayment, Math.round(amount)));
}

export function paymentSummary(amount: number) {
  const payment = validPayment(amount);
  return {
    payment,
    cashKept: demo.checkingBalance - payment,
    stillOwed: demo.statementBalance - payment,
  };
}

export const gracePeriodNote = 'Paying the full statement balance may avoid purchase interest when a grace period applies.';

export function paymentEducation(amount: number) {
  const { payment, cashKept, stillOwed } = paymentSummary(amount);
  const goal = money(demo.cashBufferGoal);
  const goalLine = demo.checkingBalance - demo.cashBufferGoal;
  if (stillOwed === 0) {
    return {
      title: 'Pays the full statement balance',
      body: `Paying ${money(payment)} clears this statement balance. You’ll keep ${money(cashKept)}, below your ${goal} cash goal.`,
    };
  }
  if (payment === demo.minimumPayment) {
    return {
      title: 'Minimum doesn’t mean interest-free',
      body: `Paying the ${money(demo.minimumPayment)} minimum payment on time generally avoids a late fee. The ${money(stillOwed)} still owed may accrue interest.`,
    };
  }
  if (payment <= goalLine) {
    return {
      title: `Keeps your ${goal} cash goal`,
      body: `You’ll keep ${money(cashKept)} in checking. The ${money(stillOwed)} still owed may accrue interest.`,
    };
  }
  return {
    title: `Below your ${goal} cash goal`,
    body: `You’ll keep ${money(cashKept)}, below your ${goal} goal. The ${money(stillOwed)} still owed may accrue interest.`,
  };
}

// The rule offered by "Make it my rule", named after the zone the payment falls in.
export function ruleFor(amount: number) {
  const { payment, cashKept, stillOwed } = paymentSummary(amount);
  const goalLine = demo.checkingBalance - demo.cashBufferGoal;
  const label = stillOwed === 0 ? 'Pay the full statement balance'
    : payment === demo.minimumPayment ? 'Pay the minimum payment'
    : payment <= goalLine ? `Keep ${money(demo.cashBufferGoal)} until payday`
    : `Pay ${money(payment)} each statement`;
  return { label, reason: `Set ${demo.currentDate}: you paid ${money(payment)} and kept ${money(cashKept)} in checking until payday.` };
}
