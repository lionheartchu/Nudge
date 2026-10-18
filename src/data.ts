export const demo = {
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

export type PaymentMode = 'full' | 'minimum' | 'custom';
export type Screen = 'notice' | 'decide' | 'plan';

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
      body: `Paying the ${money(demo.minimumPayment)} minimum on time generally avoids a late fee. The ${money(stillOwed)} still owed may accrue interest.`,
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
