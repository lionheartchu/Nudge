// Nudge web MVP: the contextual learning content. Every definition is plain English and uses Alex's
// current numbers from the shared model, so it changes when the phone bill or the option in focus changes.
import { demo as october, hasBill, money, outcome, signed, type Bill, type Scenario, type Topic } from './model';

export type TermId =
  | 'checking' | 'statement' | 'minimum' | 'due' | 'payday' | 'projected' | 'buffer' | 'shortfall'
  | 'overdraft' | 'interest' | 'apr' | 'grace' | 'unpaid' | 'predicted' | 'payroll' | 'history'
  | 'infull' | 'afterPayment' | 'creditCard' | 'demoData' | 'sandboxData';

// The product passes the month in view and whether the buffer is the user's own; other callers (Study B) get
// October and the definitions exactly as before. `anchored` (the product outside study sessions) opens definitions
// as an anchored note beside the term instead of a dialog.
export interface LearnCtx { bill: Bill; payment: number; completed?: boolean; scenario?: Scenario; goalSet?: boolean; anchored?: boolean }

// Inline emphasis for the anchored note, in Nudge's semantic colours: violet for the statement or payment figure,
// positive for cash kept, caution for due dates and what's left unpaid, ink for neutral emphasis. The dialog
// (studies) ignores it, so its text is unchanged.
export type Tone = 'violet' | 'positive' | 'caution' | 'ink';
export interface Mark { text: string; tone: Tone }

export interface Entry {
  kind: 'term' | 'action';
  title: string;
  body: string;
  math?: string; // one line of Alex's arithmetic, when it helps
  topic?: Topic; // a deeper explanation topic exists
  marks?: Mark[]; // phrases of `body` to emphasise (first occurrence each)
  mathTone?: Tone; // the colour of the result after the last "="
}

export function term(id: TermId, ctx: LearnCtx): Entry {
  const entry = definition(id, ctx);
  return { ...entry, ...emphasis(id, ctx) };
}

function emphasis(id: TermId, { bill, payment, scenario }: LearnCtx): Pick<Entry, 'marks' | 'mathTone'> {
  const s = scenario ?? october;
  const o = outcome(payment, bill, s);
  switch (id) {
    case 'statement': return { marks: [{ text: money(s.statement), tone: 'violet' }] };
    case 'minimum': return { marks: [{ text: money(s.minimum), tone: 'violet' }, { text: s.dueDate, tone: 'caution' }] };
    case 'buffer': return { marks: [{ text: money(s.goal), tone: 'positive' }] };
    case 'projected': return { marks: [{ text: s.payday, tone: 'ink' }, { text: money(payment), tone: 'violet' }], mathTone: o.projected < 0 ? 'caution' : o.vsGoal >= 0 ? 'positive' : 'ink' };
    case 'unpaid': return { marks: [{ text: money(s.statement), tone: 'ink' }, { text: money(payment), tone: 'violet' }], mathTone: o.remaining > 0 ? 'caution' : 'positive' };
    case 'overdraft': return { marks: [{ text: 'below $0', tone: 'caution' }] };
    case 'interest': return { marks: [{ text: 'by the due date', tone: 'ink' }] };
    case 'apr': return { marks: [{ text: 'yearly interest rate', tone: 'ink' }] };
    case 'grace': return { marks: [{ text: 'Leaving a balance can end it.', tone: 'caution' }] };
    case 'predicted': return { marks: [{ text: money(s.phoneBill), tone: 'violet' }, { text: s.phoneDate, tone: 'ink' }] };
    default: return {};
  }
}

function definition(id: TermId, { bill, payment, completed = false, scenario, goalSet = false }: LearnCtx): Entry {
  const demo = scenario ?? october;
  const o = outcome(payment, bill, demo);
  // Plaid Sandbox test accounts belong to no named person; Alex's wording is unchanged.
  const sandbox = demo.plaid !== undefined;
  const billIn = bill !== 'rejected' && hasBill(demo);
  const billPart = billIn ? ` − ${money(demo.phoneBill)} phone bill` : '';
  switch (id) {
    case 'checking': return { kind: 'term', title: 'Checking balance',
      body: sandbox
        ? completed
          ? `Checking showed ${money(demo.checking)}. After the simulated ${money(payment)} payment it would be ${money(o.afterPayment)}; no money moved.`
          : `Checking shows ${money(demo.checking)}, before this payment and any upcoming bills.`
        : completed
          ? `After the simulated ${money(payment)} payment, checking is ${money(o.afterPayment)}. The original demo snapshot was ${money(demo.checking)}; no real money moved.`
          : `The original demo checking snapshot is ${money(demo.checking)}, before this payment and upcoming bills.` };
    case 'afterPayment': return { kind: 'term', title: 'Checking after payment',
      body: `What checking would show right after the ${money(payment)} card payment on ${demo.paymentDate}, before any other bills. It isn’t what you’ll have at payday.`,
      math: `${money(demo.checking)} − ${money(payment)} = ${signed(o.afterPayment)}` };
    case 'statement': return { kind: 'term', title: 'Statement balance',
      body: `${sandbox ? 'What the test card’s last statement showed when it closed' : 'What Alex owed on his card when this month’s statement closed'}: ${money(demo.statement)}. New purchases after that land on next month’s statement.` };
    case 'creditCard': return { kind: 'term', title: 'Credit card',
      body: `Lets you borrow to buy now and pay later. Each month you get a statement; pay all of it by the due date and you usually don’t pay interest on purchases.` };
    case 'minimum': return { kind: 'term', title: 'Minimum payment', topic: 'minimum',
      body: `The smallest amount ${sandbox ? 'the card' : 'Alex’s card'} requires this month: ${money(demo.minimum)}, due ${demo.dueDate}. Paying it on time generally avoids a late fee, but interest can still build on the rest.` };
    case 'due': return { kind: 'term', title: 'Due date',
      body: `${demo.dueDate} is the last day this card payment counts as on time. A late payment can mean a late fee, and payments 30 or more days late can hurt a credit score.` };
    case 'payday': return { kind: 'term', title: 'Payday',
      body: sandbox
        ? `${demo.payday}, when the next paycheck is expected${demo.plaid?.payday === 'entered' ? ' (entered by you)' : ' (estimated from past payroll deposits)'}. The cash in checking has to last until then.`
        : `${demo.payday}, when Alex’s paycheck usually lands (spotted from past payroll deposits). The cash in checking has to last until then.` };
    case 'projected': return { kind: 'term', title: 'Projected cash before payday', topic: 'projected',
      body: o.shortfall
        ? `What checking would hold just before payday if ${sandbox ? 'you pay' : 'Alex pays'} ${money(payment)}. It goes below zero, which is the problem Nudge spotted.`
        : `Projected checking before payday on ${demo.payday}, ${completed ? 'after the simulated' : 'assuming a'} ${money(payment)} payment. This projection includes only the payment and bills shown here.`,
      math: `${money(demo.checking)} − ${money(payment)}${billPart} = ${signed(o.projected)}` };
    case 'buffer': return { kind: 'term', title: 'Cash buffer',
      body: goalSet
        ? `The cushion you chose to keep in checking until payday: ${money(demo.goal)}. It isn’t a bank rule, so nothing breaks if you go under it.`
        : `An example cushion to keep in checking until payday: ${money(demo.goal)}. Change it to your own amount; it isn’t a bank rule.` };
    case 'shortfall': return { kind: 'term', title: 'Shortfall',
      body: `When more money is set to leave than is in the account. Paying the full ${money(demo.statement)}${billIn ? ' plus the phone bill' : ''} would need ${money(demo.statement + (billIn ? demo.phoneBill : 0))}, but checking has ${money(demo.checking)}.` };
    case 'overdraft': return { kind: 'term', title: 'Overdraft',
      body: `When checking goes below $0. Depending on the bank and account, a payment may be declined or an overdraft fee may be charged.` };
    case 'interest': return { kind: 'term', title: 'Interest',
      body: `What the card charges for money you borrow and don’t pay back by the due date. Nudge doesn’t estimate the amount, because it depends on your card’s rate and terms.` };
    case 'apr': return { kind: 'term', title: 'APR',
      body: `Annual percentage rate: the yearly interest rate on a card. It’s on your statement. ${sandbox ? 'Nudge doesn’t know this test card’s APR' : 'This demo doesn’t know Alex’s APR'}, so it never estimates interest.` };
    case 'grace': return { kind: 'term', title: 'Grace period',
      body: `The time between the statement and the due date when purchases usually don’t collect interest, as long as the previous statement was paid in full. Leaving a balance can end it.` };
    case 'unpaid': return { kind: 'term', title: 'Unpaid statement balance', topic: 'unpaid',
      body: o.remaining === 0
        ? `Nothing is left: ${money(payment)} pays the whole ${money(demo.statement)} statement.`
        : `What’s left of the ${money(demo.statement)} statement after paying ${money(payment)}. It carries over to next month and may collect interest.`,
      math: `${money(demo.statement)} − ${money(payment)} = ${money(o.remaining)}` };
    case 'predicted': return { kind: 'term', title: 'Predicted bill',
      body: `A phone bill of about ${money(demo.phoneBill)} around ${demo.phoneDate} was inferred from past transactions. ${bill === 'confirmed' ? 'You confirmed it for this demo.' : bill === 'rejected' ? 'You removed it from this estimate.' : 'It remains unconfirmed.'}` };
    case 'payroll': return { kind: 'term', title: 'Payroll deposits',
      body: `Paychecks an employer puts into checking. Nudge uses their pattern to know when payday lands (${demo.payday}).` };
    case 'history': return { kind: 'term', title: 'Transaction history',
      body: `Past money in and out of your accounts. Nudge looks for bills that repeat, like a monthly phone bill.` };
    case 'infull': return { kind: 'term', title: 'Paying in full',
      body: `Paying the whole statement balance (${money(demo.statement)}) by the due date. It usually avoids interest on purchases, depending on the card’s terms and grace period. ${outcome(demo.statement, bill, demo).shortfall ? billIn ? 'With the phone bill included, it would leave checking below zero.' : 'It would leave checking below zero.' : `It leaves ${money(outcome(demo.statement, bill, demo).projected)} before payday.`}` };
    case 'demoData': return { kind: 'term', title: 'Demo data',
      body: `This demo uses Alex’s sample accounts and preset findings. Amounts update as you explore. Bank connections and payments are simulated.` };
    case 'sandboxData': return { kind: 'term', title: 'Plaid Sandbox test data',
      body: `${demo.plaid?.institution ?? 'A test bank'} in Plaid Sandbox: made-up test accounts, not a real bank. Payments in Nudge are simulated; no money moves.` };
  }
}
