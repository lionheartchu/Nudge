import { X } from '@phosphor-icons/react';
import { demo, hasBill, learningSummary, money, outcome, signed, type Bill, type Scenario } from '../model';
import type { Choice } from '../flow';
import { LearnScope, T } from '../components/Tip';
import { Dialog } from '../components/Dialog';

// The Compare summary: one sentence that follows the selected option, or states the trade-off before one.
export function Summary({ choice, payment, bill, scenario = demo }: { choice: Choice | null; payment: number | null; bill: Bill; scenario?: Scenario }) {
  const line = !choice ? 'Paying more now leaves less unpaid on the card, and less cash until payday.'
    : payment === null ? 'Enter a valid amount to compare.' : learningSummary(payment, bill, scenario);
  return <section className="learn" id="learning-summary" aria-label="Comparison summary">
    <p className="learn-copy" key={`${choice}-${payment}-${bill}`} aria-live="polite" aria-atomic="true">{choice && <span>Option {choice} · </span>}{line}</p>
  </section>;
}

// "Explain option A/B": the payment, its two outcomes in the Review dialog's layout, and the trade-off in one or
// two sentences. Underlined terms open the shared definitions for this option's amount.
export function OptionExplanation({ option, payment, bill, onClose, scenario: s = demo, goalSet = false }: { option: Choice; payment: number; bill: Bill; onClose: () => void; scenario?: Scenario; goalSet?: boolean }) {
  const o = outcome(payment, bill, s);
  const buffer = <>{money(s.goal)} <T id="buffer">cash buffer</T></>;
  const interest = <T id="interest">interest</T>;
  const owner = goalSet ? 'your' : 'a';
  const keeps = o.vsGoal === 0 ? owner : o.vsGoal > 0 ? `more than ${owner}` : `less than ${owner}`;
  const tradeoff = o.remaining === 0
    ? <>Paying the full statement usually avoids {interest}. {o.shortfall
      ? hasBill(s)
        ? <>But after the phone bill, checking would fall below $0 before payday, which can mean a declined payment or an <T id="overdraft">overdraft</T> fee.</>
        : <>But checking would fall below $0 before payday, which can mean a declined payment or an <T id="overdraft">overdraft</T> fee.</>
      : <>{o.vsGoal < 0 ? 'But you’d keep' : 'You’d also keep'} {keeps} {buffer} until payday.</>}</>
    : o.shortfall
      ? hasBill(s)
        ? <>After the phone bill, checking would still fall below $0 before payday, and the unpaid part may accrue {interest}.</>
        : <>Checking would still fall below $0 before payday, and the unpaid part may accrue {interest}.</>
      : <>You keep {keeps} {buffer} until payday, but the unpaid part may accrue {interest}.</>;
  return <Dialog className="dialog explain-dialog" labelledBy="explain-title" onClose={onClose}>
    <div className="dialog-heading">
      <h2 id="explain-title">Option {option}: Pay {money(payment)}</h2>
      <button type="button" className="icon-button" aria-label="Close explanation" onClick={onClose}><X size={22} aria-hidden /></button>
    </div>
    <LearnScope value={{ payment }}>
      <dl className="outcomes">
        <div><dt><T id="projected">Projected cash before payday</T></dt><dd className={`num${o.shortfall ? ' bad' : o.vsGoal >= 0 ? ' good' : ''}`}>{signed(o.projected)}</dd>
          <span className="fine">{!hasBill(s) ? 'No recurring bills found' : bill === 'rejected' ? 'Phone bill excluded' : `Includes the ${bill === 'predicted' ? 'predicted ' : ''}${money(s.phoneBill)} phone bill`}</span></div>
        <div><dt><T id="unpaid">Statement left unpaid</T></dt><dd className="num">{money(o.remaining)}</dd>
          <span className="fine">{o.remaining > 0 ? 'Carries to next month’s statement' : 'Statement cleared'}</span></div>
      </dl>
      <section className="explain-tradeoff" aria-labelledby="tradeoff-title">
        <h3 id="tradeoff-title">The trade-off</h3>
        <p>{tradeoff}</p>
      </section>
    </LearnScope>
  </Dialog>;
}
