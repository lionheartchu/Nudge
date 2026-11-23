// Study B scenarios (protocol v2.1, §3): what both tools show before the tool itself (the decision, who it is for,
// the facts and the protocol's conditions, but none of the trade-offs, which are the tools' job), the exact ChatGPT
// starter prompt, the two options and their outcomes, and the definitions behind the dotted terms.
// Topic A reuses the product's calculation source (model.ts: $540 checking, $485 statement, $60 phone bill)
// with fixed amounts: no editing and no phone-bill toggle, so every participant sees the same numbers.
// Topic B (Sam's 401(k)) exists only on the study route; the product itself stays credit-card only.
import { demo, money, outcome, signed } from '../model';
import { term, type Entry } from '../learn';
import type { Topic } from './allocation';

export interface Fact { label: string; value: string; note?: string }
export interface Row { label: string; term: string; value: string; tone?: 'bad' }
export interface Option { id: 1 | 2; title: string; amount: string; rows: Row[]; note?: string }
export interface Scenario {
  topic: Topic; name: string; title: string; who: string; decision: string; context: string; facts: Fact[]; prompt: string;
  options: [Option, Option]; difference: string;
}

// ── Topic A: credit-card payment versus cash for bills (Alex) ──
const A_PAYMENTS = [demo.statement, 280] as const;
const cardOutcome = (payment: number) => outcome(payment, 'confirmed'); // the essential phone bill always counts

export const topicA: Scenario = {
  topic: 'A', name: 'Credit-card payment', title: 'Help Alex decide a credit-card payment', who: 'Alex',
  decision: `Pay the full ${money(demo.statement)} statement now, or pay the ${money(A_PAYMENTS[1])} minimum?`,
  context: 'Alex is 24. A credit-card statement and an essential phone bill are both due before Alex’s next paycheck. No other money comes in or goes out until then.',
  prompt: 'I’m helping Alex make a fictional credit-card payment decision. Alex has $540 in checking, a $485 card statement due before the next paycheck, and a $60 phone bill also due before that paycheck. Compare paying the full $485 now with paying $280 now. Assume no other money comes in or goes out; the $280 meets the card minimum. Explain the cash remaining for bills, statement amount left unpaid, and how interest might depend on the card’s terms and grace period. Help me understand the trade-off without claiming that one option is always best. Use only these fictional details.',
  facts: [
    { label: 'In checking today', value: money(demo.checking) },
    { label: 'Credit-card statement', value: money(demo.statement), note: 'Due before payday' },
    { label: 'Required minimum payment', value: money(A_PAYMENTS[1]) },
    { label: 'Essential phone bill', value: money(demo.phoneBill), note: 'Due before payday' },
  ],
  options: A_PAYMENTS.map((payment, index) => {
    const o = cardOutcome(payment);
    return {
      id: index + 1, title: `Pay ${money(payment)}`, amount: money(payment),
      rows: [
        { label: 'Left in checking after the phone bill', term: 'cashBeforePayday', value: signed(o.projected), tone: o.projected < 0 ? 'bad' : undefined },
        { label: 'Card statement left unpaid', term: 'unpaid', value: money(o.remaining) },
      ],
      note: o.remaining > 0 ? 'The unpaid part may accrue interest.' : undefined,
    };
  }) as [Option, Option],
  // Option 1 pays $205 more: $205 less in checking and $205 less unpaid.
  difference: `Option 1 pays **${money(A_PAYMENTS[0] - A_PAYMENTS[1])} more** now, so it leaves **${money(A_PAYMENTS[0] - A_PAYMENTS[1])} less** in checking and **${money(A_PAYMENTS[0] - A_PAYMENTS[1])} less** of the statement unpaid.`,
};

// ── Topic B: 401(k) employer match versus immediate cash flexibility (Sam) ──
export const sam = { grossMonthly: 4000, matchPerDollar: 1, matchCapShare: 0.03 } as const;
export const matchCap = sam.grossMonthly * sam.matchCapShare; // $120
export function contribution(amount: number) {
  const match = Math.min(amount, matchCap) * sam.matchPerDollar;
  return { amount, match, retirement: amount + match, payAvailable: sam.grossMonthly - amount };
}
const B_AMOUNTS = [0, 120] as const;

export const topicB: Scenario = {
  topic: 'B', name: 'Retirement contribution', title: 'Help Sam decide a 401(k) contribution', who: 'Sam',
  decision: `Contribute ${money(B_AMOUNTS[0])} or ${money(B_AMOUNTS[1])} (3% of gross pay) to a workplace 401(k) this month?`,
  context: 'Sam is 25 and has short-term expenses coming up. Sam’s employer offers a 401(k) with a matching contribution, fully vested.',
  prompt: 'I’m helping Sam decide between two fictional 401(k) contribution options. Sam earns $4,000 gross per month. The employer matches Sam’s contribution dollar for dollar up to 3% of gross monthly pay. Sam has upcoming short-term expenses. Compare contributing $0 this month with contributing $120 this month. Show the employer match and total retirement contribution for each, and explain the trade-off with current cash flexibility. Ignore taxes, investment returns, fees, and plan-specific restrictions; assume the match is fully vested. Use only these fictional facts and don’t say one option is always best.',
  facts: [
    { label: 'Monthly gross pay', value: money(sam.grossMonthly), note: 'Before taxes' },
    { label: 'Employer match', value: '$1 for each $1', note: 'Of what Sam contributes, up to 3% of monthly gross pay' },
  ],
  options: B_AMOUNTS.map((amount, index) => {
    const c = contribution(amount);
    return {
      id: index + 1, title: `Contribute ${money(amount)}`, amount: money(amount),
      rows: [
        { label: 'Employer match', term: 'match', value: money(c.match) },
        { label: 'Total added to the 401(k)', term: 'retirementSavings', value: money(c.retirement) },
        { label: 'Gross pay left after contributing', term: 'gross', value: money(c.payAvailable) },
      ],
    };
  }) as [Option, Option],
  // Option 2 contributes $120 more: $120 less gross pay this month and $240 more into the 401(k).
  difference: `Option 2 contributes **${money(B_AMOUNTS[1] - B_AMOUNTS[0])} more**, so Sam keeps **${money(B_AMOUNTS[1] - B_AMOUNTS[0])} less** gross pay this month and **${money(contribution(B_AMOUNTS[1]).retirement - contribution(B_AMOUNTS[0]).retirement)} more** goes into the 401(k).`,
};

export const scenarios: Record<Topic, Scenario> = { A: topicA, B: topicB };
export const optionAmount = (topic: Topic, id: 1 | 2) => (topic === 'A' ? A_PAYMENTS : B_AMOUNTS)[id - 1];
export { cardOutcome };

// Definitions for the dotted terms. Topic A keeps the product's own definitions where they hold for these fixed
// facts (statement, unpaid balance, interest, APR, grace period, overdraft). It replaces the ones that would add
// facts the ChatGPT condition doesn't have (product dates, the $35 minimum, Alex's own $200 cash goal).
export function definition(topic: Topic, name: string, payment: number): Entry {
  const kept = { bill: 'confirmed' as const, payment };
  if (topic === 'A') {
    const o = cardOutcome(payment);
    switch (name) {
      case 'checking': return { kind: 'term', title: 'Checking balance', body: `Money in Alex’s checking account today: ${money(demo.checking)}, before this payment and the phone bill.` };
      case 'cashBeforePayday': return { kind: 'term', title: 'Left in checking after the phone bill',
        body: `What checking would hold just before the next paycheck, after a ${money(payment)} card payment and the ${money(demo.phoneBill)} phone bill.${o.projected < 0 ? ' Below $0 means there isn’t enough to cover both.' : ''}`,
        math: `${money(demo.checking)} − ${money(payment)} − ${money(demo.phoneBill)} = ${signed(o.projected)}` };
      case 'buffer': return { kind: 'term', title: 'Cash buffer', body: 'Cash kept in checking to cover bills and surprises until the next paycheck. How much to keep is a personal choice, not a bank rule.' };
      case 'statement': case 'unpaid': case 'interest': case 'apr': case 'grace': case 'overdraft':
        return term(name, kept);
    }
  } else {
    const c = contribution(payment);
    switch (name) {
      case '401k': return { kind: 'term', title: '401(k)', body: 'A retirement savings account offered through work. Contributions come out of pay and are meant for retirement, so they aren’t checking cash for this month’s bills.' };
      case 'contribution': return { kind: 'term', title: 'Contribution', body: `The amount Sam puts into the 401(k) from pay this month: ${money(0)} or ${money(matchCap)} (3% of ${money(sam.grossMonthly)} gross pay).` };
      case 'match': return { kind: 'term', title: 'Employer match', body: 'Money the employer adds to the 401(k) when Sam contributes: $1 for each $1, up to 3% of monthly gross pay.',
        math: `3% × ${money(sam.grossMonthly)} = ${money(matchCap)} maximum match` };
      case 'retirementSavings': return { kind: 'term', title: 'Total added to the 401(k)', body: 'What goes into the 401(k) this month: Sam’s contribution plus the employer match.',
        math: `${money(c.amount)} + ${money(c.match)} = ${money(c.retirement)}` };
      case 'gross': return { kind: 'term', title: 'Gross pay', body: `Pay before taxes and other deductions: ${money(sam.grossMonthly)} a month for Sam. A 401(k) contribution comes out of it, so less is left to spend this month.`,
        math: `${money(sam.grossMonthly)} − ${money(c.amount)} contribution = ${money(c.payAvailable)} left` };
      case 'flexibility': return { kind: 'term', title: 'Cash flexibility', body: 'How much of this month’s pay stays free for spending, bills or surprises. Money contributed to a 401(k) isn’t part of it.' };
      case 'vesting': return { kind: 'term', title: 'Vesting', body: 'When employer contributions become fully yours to keep. Some plans make you wait; in this fictional example, the match is fully vested right away.' };
    }
  }
  throw new Error(`No Study B definition for ${topic}:${name}`);
}
