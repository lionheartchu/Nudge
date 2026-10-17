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

export function paymentEducation(amount: number) {
  const { cashKept, stillOwed } = paymentSummary(amount);
  if (stillOwed === 0) {
    return {
      title: 'Paying your statement in full',
      body: `Paying ${money(amount)} clears this statement balance. You’ll keep ${money(cashKept)}, below your ${money(demo.cashBufferGoal)} cash goal.`,
    };
  }
  if (amount === demo.minimumPayment) {
    return {
      title: 'Minimum doesn’t mean interest-free',
      body: `Paying the required minimum on time generally avoids a late fee. The remaining ${money(stillOwed)} may accrue interest.`,
    };
  }
  return {
    title: 'Minimum doesn’t mean interest-free',
    body: `Pay at least ${money(demo.minimumPayment)} on time to generally avoid a late fee. A smaller-than-full payment may add interest.`,
  };
}
