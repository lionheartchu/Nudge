// A saved rule is goal-based, never a fixed dollar payment.
export type Rule = { kind: 'minimum' } | { kind: 'full' } | { kind: 'keep'; amount: number };
type Scenario = {
  checkingBalance: number; statementBalance: number; minimumPayment: number; cashBufferGoal: number; savedRule: Rule | null;
};

// Dates are stored once as day numbers; the display strings are derived from them.
function withDates<T extends { month: string; monthShort: string; today: number; dueDay: number; paydayDay: number }>(scenario: T) {
  return {
    ...scenario,
    currentDate: `${scenario.month} ${scenario.today}`,
    dueDate: `${scenario.monthShort} ${scenario.dueDay}`,
    payday: `${scenario.monthShort} ${scenario.paydayDay}`,
  };
}

const month1 = withDates({
  month: 'October',
  monthShort: 'Oct',
  today: 15,
  dueDay: 18,
  paydayDay: 20,
  accountName: 'Chase card',
  statementBalance: 485,
  checkingBalance: 540,
  minimumPayment: 35,
  cashBufferGoal: 200,
  savedRule: null,
} as const);

// Draft; may change. Copy may say the carried amount "may have accrued interest" but must never state an interest amount.
const month2 = withDates({
  month: 'November',
  monthShort: 'Nov',
  today: 15,
  dueDay: 18,
  paydayDay: 20,
  accountName: 'Chase card',
  statementBalance: 520,
  carriedBalance: 145,
  carriedFrom: 'October',
  checkingBalance: 560,
  minimumPayment: 35,
  cashBufferGoal: 200,
  savedRule: { kind: 'keep', amount: 200 },
} as const);

export const scenarios = { month1, month2 } as const;
export const demo = scenarios.month1;

// The starting payment: from the saved rule if one exists, otherwise from the current cash goal.
// Month 1 has no rule: $540 − $200 = $340. Month 2 keeps $200: $560 − $200 = $360.
export function defaultPayment(scenario: Scenario) {
  const rule = scenario.savedRule;
  const payment = rule?.kind === 'minimum' ? scenario.minimumPayment
    : rule?.kind === 'full' ? scenario.statementBalance
    : scenario.checkingBalance - (rule?.amount ?? scenario.cashBufferGoal);
  return Math.min(scenario.statementBalance, Math.max(scenario.minimumPayment, payment));
}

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
      body: `You’ll keep ${money(cashKept)}, below your ${goal} cash goal.`,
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

export function ruleLabel(rule: Rule) {
  return rule.kind === 'minimum' ? 'Pay the minimum payment'
    : rule.kind === 'full' ? 'Pay the full statement balance'
    : `Keep ${money(rule.amount)} in checking until payday`;
}

// The rule offered by "Make it my rule". Between the minimum and the full balance it keeps
// whatever this payment leaves in checking; `changesGoal` flags when that differs from the goal.
export function ruleFor(amount: number) {
  const { payment, cashKept, stillOwed } = paymentSummary(amount);
  const rule: Rule = stillOwed === 0 ? { kind: 'full' }
    : payment === demo.minimumPayment ? { kind: 'minimum' }
    : { kind: 'keep', amount: cashKept };
  return {
    rule,
    label: ruleLabel(rule),
    description: rule.kind === 'keep' ? `Keep ${money(rule.amount)} until payday, every month.` : `${ruleLabel(rule)}, every month.`,
    changesGoal: rule.kind === 'keep' && rule.amount !== demo.cashBufferGoal ? `Changes your ${money(demo.cashBufferGoal)} goal` : null,
    reason: `Set ${demo.currentDate}: you paid ${money(payment)} and kept ${money(cashKept)} in checking until payday.`,
  };
}

export function keepsCashGoal(amount: number) {
  return paymentSummary(amount).cashKept >= demo.cashBufferGoal;
}

const dayWords = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'];

// The Notice week strip: seven days from today, with Today, Due and Payday markers.
export function weekFor(scenario: { month: string; today: number; dueDay: number; paydayDay: number; dueDate: string; payday: string }) {
  const days = Array.from({ length: 7 }, (_, index) => scenario.today + index);
  const gap = scenario.paydayDay - scenario.dueDay;
  const span = `${dayWords[Math.abs(gap)] ?? Math.abs(gap)} day${Math.abs(gap) === 1 ? '' : 's'}`;
  return {
    days,
    markers: [
      { day: scenario.today, kind: 'today', label: 'Today' },
      { day: scenario.dueDay, kind: 'due', label: 'Due' },
      { day: scenario.paydayDay, kind: 'payday', label: 'Payday' },
    ] as const,
    label: gap === 0 ? `Bill due ${scenario.dueDate}, on payday`
      : `Bill due ${scenario.dueDate}, ${span} ${gap > 0 ? 'before' : 'after'} payday ${scenario.payday}`,
  };
}
