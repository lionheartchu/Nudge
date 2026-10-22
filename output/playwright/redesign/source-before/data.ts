// Nudge v0.2 demo data and the one shared calculation source (docs/Nudge_App_MVP_Plan.md §3, §6).
// Every number on screen comes from these snapshots and functions. All people, accounts and
// figures are fictional sample data; nothing here reads a real account.

export type MonthId = 'oct' | 'nov';
export type ExpectedStatus = 'inferred' | 'confirmed' | 'removed';

export type MonthSnapshot = {
  id: MonthId;
  month: string;
  monthShort: string;
  snapshotDay: number;
  paymentDay: number;
  expectedDay: number;
  dueDay: number;
  paydayDay: number;
  checking: number;
  statement: number;
  minimum: number;
  expectedName: string;
  expectedAmount: number;
  // Extra amounts the spec lists for side-by-side comparison (§3.3).
  presets: number[];
};

// Independent snapshots: November is not derived from October's balances (§6.2).
export const months: Record<MonthId, MonthSnapshot> = {
  oct: {
    id: 'oct', month: 'October', monthShort: 'Oct',
    snapshotDay: 20, paymentDay: 21, expectedDay: 22, dueDay: 23, paydayDay: 25,
    checking: 540, statement: 485, minimum: 35,
    expectedName: 'Phone bill', expectedAmount: 60,
    presets: [340, 280],
  },
  nov: {
    id: 'nov', month: 'November', monthShort: 'Nov',
    snapshotDay: 20, paymentDay: 21, expectedDay: 22, dueDay: 23, paydayDay: 25,
    checking: 760, statement: 500, minimum: 40,
    expectedName: 'Phone bill', expectedAmount: 60,
    presets: [],
  },
};

export const nextMonth: Record<MonthId, MonthId | null> = { oct: 'nov', nov: null };
export const accounts = { person: 'Alex', checking: 'Checking', card: 'Chase card' } as const;
export const DEFAULT_GOAL = 200;

const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
export const money = (amount: number) => dollars.format(amount);
// Negative amounts use a true minus sign: "−$5".
export const signedMoney = (amount: number) => (amount < 0 ? `−${money(-amount)}` : money(amount));

export function dates(m: MonthSnapshot) {
  const day = (d: number) => `${m.monthShort} ${d}`;
  return {
    today: day(m.snapshotDay), long: `${m.month} ${m.snapshotDay}`,
    payment: day(m.paymentDay), expected: day(m.expectedDay), due: day(m.dueDay), payday: day(m.paydayDay),
  };
}

export type Inputs = { expected: ExpectedStatus; expectedAmount: number; goal: number };

// Only a bill the user has not removed counts. An inferred bill counts until the user says otherwise,
// and the UI labels it as inferred.
export const expectedCost = (inputs: Inputs) => (inputs.expected === 'removed' ? 0 : inputs.expectedAmount);

export type Standing = 'overdraft' | 'below' | 'at' | 'above';

// §3.2: cash after payment, projected cash before payday, bill left unpaid, gap to goal, overdraft risk.
export function outcome(m: MonthSnapshot, inputs: Inputs, payment: number) {
  const cashAfterPayment = m.checking - payment;
  const projected = cashAfterPayment - expectedCost(inputs);
  const billLeft = m.statement - payment;
  const goalGap = projected - inputs.goal;
  const standing: Standing = projected < 0 ? 'overdraft' : goalGap < 0 ? 'below' : goalGap === 0 ? 'at' : 'above';
  return {
    payment, cashAfterPayment, projected, billLeft, goalGap, standing,
    meetsMinimum: payment >= m.minimum,
    // An option that would overdraw before payday can be compared but not simulated (§3.3).
    canSimulate: projected >= 0 && payment >= m.minimum && payment <= m.statement,
  };
}
export type Outcome = ReturnType<typeof outcome>;

export function standingText(o: Outcome, goal: number) {
  if (o.standing === 'overdraft') return `${money(-o.projected)} short`;
  if (o.standing === 'below') return `${money(-o.goalGap)} below your ${money(goal)} goal`;
  if (o.standing === 'at') return `At your ${money(goal)} goal`;
  return `${money(o.goalGap)} above your ${money(goal)} goal`;
}

// The payment that leaves exactly the goal before payday, when that is a valid payment.
export function goalPayment(m: MonthSnapshot, inputs: Inputs) {
  const payment = m.checking - expectedCost(inputs) - inputs.goal;
  return payment >= m.minimum && payment <= m.statement ? payment : null;
}

export type AmountCheck = { ok: true; amount: number } | { ok: false; message: string };

// Custom amounts: whole dollars, at least the minimum, no more than this statement (§8).
export function checkPayment(m: MonthSnapshot, raw: string): AmountCheck {
  const text = raw.trim().replace(/^\$/, '').replace(/,/g, '');
  if (!text) return { ok: false, message: 'Enter an amount.' };
  if (!/^\d+$/.test(text)) return { ok: false, message: 'Use whole dollars, like 300.' };
  const amount = Number(text);
  if (amount < m.minimum) return { ok: false, message: `Pay at least the ${money(m.minimum)} minimum.` };
  if (amount > m.statement) return { ok: false, message: `This statement is ${money(m.statement)}. Enter that or less.` };
  return { ok: true, amount };
}

export function checkMoneyInput(raw: string, max: number, maxLabel: string): AmountCheck {
  const text = raw.trim().replace(/^\$/, '').replace(/,/g, '');
  if (!text) return { ok: false, message: 'Enter an amount.' };
  if (!/^\d+$/.test(text)) return { ok: false, message: 'Use whole dollars, like 200.' };
  const amount = Number(text);
  if (amount > max) return { ok: false, message: `Keep it at or under ${maxLabel}.` };
  return { ok: true, amount };
}

export type PayOption = { amount: number; name: string; usual: boolean; lastTime: boolean };

export function optionName(m: MonthSnapshot, amount: number, lastAmount: number | null) {
  if (amount === m.statement) return 'Pay in full';
  if (amount === m.minimum) return 'Minimum';
  if (amount === lastAmount) return 'Same as last time';
  return 'Partial payment';
}

// Options offered for swapping into either column: full (the inferred habit), last time's amount,
// the goal-meeting amount, the spec presets, and the minimum.
export function optionsFor(m: MonthSnapshot, inputs: Inputs, lastAmount: number | null): PayOption[] {
  const amounts = new Set<number>([m.statement, m.minimum, ...m.presets]);
  if (lastAmount !== null && lastAmount >= m.minimum && lastAmount <= m.statement) amounts.add(lastAmount);
  const atGoal = goalPayment(m, inputs);
  if (atGoal !== null) amounts.add(atGoal);
  return [...amounts].sort((a, b) => b - a).map(amount => ({
    amount, name: optionName(m, amount, lastAmount), usual: amount === m.statement, lastTime: amount === lastAmount,
  }));
}

// Default comparison: your usual full payment against last time's amount, else the amount that
// meets your goal, else the next option.
export function defaultPair(m: MonthSnapshot, inputs: Inputs, lastAmount: number | null) {
  const options = optionsFor(m, inputs, lastAmount).map(o => o.amount);
  const preferred = [lastAmount, goalPayment(m, inputs)].find(a => a !== null && a !== m.statement && options.includes(a));
  return { left: m.statement, right: preferred ?? options.find(a => a !== m.statement) ?? m.minimum };
}

export const interestNote = 'Any part of this statement left unpaid may accrue interest, depending on your card’s terms and grace period. Nudge doesn’t estimate interest.';

// Plain-language tradeoff for the two options on screen. Template text filled from the calculation.
export function tradeoffs(m: MonthSnapshot, inputs: Inputs, a: number, b: number) {
  const goal = money(inputs.goal);
  const expected = expectedCost(inputs);
  const bill = m.expectedName.toLowerCase();
  const lines: string[] = [];
  const pair = [a, b].sort((x, y) => x - y).join('/');
  if (pair === '280/340') lines.push(`Pay ${money(Math.abs(a - b))} more. Keep ${money(Math.abs(a - b))} less.`);
  for (const payment of [...new Set([a, b])].sort((x, y) => y - x)) {
    const o = outcome(m, inputs, payment);
    if (payment === m.statement) {
      if (o.standing === 'overdraft') lines.push(expected > 0
        ? `Paying in full clears the bill, but your ${bill} posts before payday, so you’d be about ${money(-o.projected)} short.`
        : `Paying in full clears the bill but leaves you about ${money(-o.projected)} short before payday.`);
      else if (o.standing === 'below') lines.push(`Paying in full clears the bill and leaves ${money(o.projected)} before payday, ${money(-o.goalGap)} below your ${goal} goal.`);
      else if (o.standing === 'at') lines.push(`Paying in full clears the bill and still keeps your ${goal} goal.`);
      else lines.push(`Paying in full clears the bill and leaves ${money(o.projected)} before payday, above your ${goal} goal.`);
    } else if (o.standing === 'overdraft') {
      lines.push(`Paying ${money(payment)} would leave you about ${money(-o.projected)} short before payday.`);
    } else {
      const minimumLine = payment === m.minimum ? ' Paying the minimum on time generally avoids a late fee.' : '';
      lines.push(o.standing === 'at'
        ? `Paying ${money(payment)} keeps your ${goal} goal and leaves ${money(o.billLeft)} of this statement unpaid.${minimumLine}`
        : `Paying ${money(payment)} leaves ${money(o.projected)} before payday, ${money(Math.abs(o.goalGap))} ${o.standing === 'below' ? 'below' : 'above'} your goal. ${money(o.billLeft)} of this statement stays unpaid.${minimumLine}`);
    }
    if (expected > 0 && o.cashAfterPayment === inputs.goal) {
      lines.push(`With ${money(payment)}, your balance right after paying is ${goal}, but your ${money(expected)} ${bill} takes it to ${signedMoney(o.projected)} before payday.`);
    }
  }
  if ([a, b].some(p => p < m.statement)) lines.push(interestNote);
  return lines;
}

export type Tone = 'alert' | 'goal' | 'ok';

// The one conditional discovery on Home (§3.1, §4 S1). With the phone bill removed, the full
// payment leaves $55: the overdraft alert goes away and the below-goal state replaces it.
export function discovery(m: MonthSnapshot, inputs: Inputs) {
  const full = outcome(m, inputs, m.statement);
  const d = dates(m);
  const expected = expectedCost(inputs);
  const bill = m.expectedName.toLowerCase();
  const goal = money(inputs.goal);
  const lead = `You usually pay your card in full. ${full.standing === 'overdraft' ? 'This time, paying' : 'Paying'} ${money(m.statement)} on ${d.payment}`;
  if (full.standing === 'overdraft') return {
    tone: 'alert' as Tone, full,
    headline: 'Paying in full could leave you short before payday',
    figure: `${money(-full.projected)} short`,
    detail: expected > 0
      ? `${lead} would leave about ${signedMoney(full.projected)} after your ${bill} on ${d.expected}, before payday on ${d.payday}.`
      : `${lead} would leave about ${signedMoney(full.projected)} before payday on ${d.payday}.`,
    risk: 'That could overdraw checking, depending on your bank’s terms.',
  };
  if (full.standing === 'below') return {
    tone: 'goal' as Tone, full,
    headline: 'Paying in full would leave you under your cash goal',
    figure: `${money(full.projected)} left`,
    detail: `${lead} would leave about ${money(full.projected)} before payday on ${d.payday}, ${money(-full.goalGap)} below your ${goal} goal.`,
    risk: null,
  };
  return {
    tone: 'ok' as Tone, full,
    headline: 'Paying in full fits your cash goal',
    figure: `${money(full.projected)} left`,
    detail: `${lead} would leave about ${money(full.projected)} before payday on ${d.payday}, ${full.standing === 'at' ? `exactly your ${goal} goal` : `above your ${goal} goal`}.`,
    risk: null,
  };
}

// The single "How this is calculated" entry: the arithmetic and what the model leaves out (§3.1).
export function calculation(m: MonthSnapshot, inputs: Inputs, payment = m.statement) {
  const d = dates(m);
  const o = outcome(m, inputs, payment);
  return {
    lines: [
      { label: `Checking on ${d.today}`, value: money(m.checking) },
      { label: `Card payment on ${d.payment}`, value: `−${money(payment)}` },
      { label: `${m.expectedName} around ${d.expected}`, value: inputs.expected === 'removed' ? 'Not this month' : `−${money(inputs.expectedAmount)}` },
    ],
    total: { label: `Projected before payday, ${d.payday}`, value: signedMoney(o.projected) },
    limits: 'This counts only the items listed here. It leaves out other income, other spending, overdraft limits and other accounts, so it’s a projection, not a guarantee.',
  };
}

// Week strip for Home: seven days from the snapshot with the payment, bill, due date and payday.
export function weekFor(m: MonthSnapshot, inputs: Inputs) {
  const d = dates(m);
  const days = Array.from({ length: 7 }, (_, i) => m.snapshotDay + i);
  const markers = [
    { day: m.snapshotDay, kind: 'today', label: 'Today' },
    { day: m.paymentDay, kind: 'pay', label: 'Pay' },
    ...(inputs.expected === 'removed' ? [] : [{ day: m.expectedDay, kind: 'bill', label: 'Phone' }]),
    { day: m.dueDay, kind: 'due', label: 'Due' },
    { day: m.paydayDay, kind: 'payday', label: 'Payday' },
  ];
  const bill = inputs.expected === 'removed' ? '' : `, ${m.expectedName.toLowerCase()} ${d.expected}`;
  return {
    days, markers,
    label: `${m.monthShort} ${days[0]} to ${days[6]}: payment ${d.payment}${bill}, card due ${d.due}, payday ${d.payday}.`,
  };
}

// Reason tags offered after a simulated payment (§4 S4). Nothing is preselected or inferred.
export const reasonTags = ['Phone bill before payday', 'Keep my buffer', 'Pay more next time'] as const;
export type ReasonTag = typeof reasonTags[number];
