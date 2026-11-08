import { useEffect, useRef } from 'react';
import { CalendarCheck, CheckCircle } from '@phosphor-icons/react';
import { demo, money, outcome, signed } from '../model';
import { T } from '../components/Tip';
import { Dialog } from '../components/Dialog';
import type { Action, State } from '../flow';

export function Review({ state, payment, dispatch }: { state: State; payment: number; dispatch: (a: Action) => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const done = state.paid !== null;
  const o = outcome(done ? state.paid! : payment, state.bill);
  useEffect(() => { heading.current?.focus(); }, [done]);

  return <Dialog className={`dialog review-dialog${done ? ' is-complete' : ''}`} labelledBy="review-title" onClose={() => dispatch({ type: done ? 'finish' : 'close-review' })}>
    <div className="review-heading">
      {done && <CheckCircle size={28} weight="fill" className="done-mark" aria-hidden />}
      <h2 id="review-title" ref={heading} tabIndex={-1}>{done ? 'Demo payment completed' : 'Review your payment'}</h2>
    </div>
    <p className="dialog-note">{done ? 'Simulation complete · No money moved.' : 'Simulation only · No money moves.'}</p>
    <div className="payment-summary">
      <p><span className="fine">{done ? 'Simulated payment' : 'Payment amount'}</span><strong className="num">{money(o.payment)}</strong></p>
      <span className="fine">{demo.paymentDate}</span>
    </div>
    <dl className="transfer">
      <div><dt>From</dt><dd>{demo.checkingName}</dd></div>
      <div><dt>To</dt><dd>{demo.cardName}</dd></div>
    </dl>
    <dl className="outcomes">
      {done && <div><dt><T id="checking">Checking balance</T> now</dt><dd className="num">{money(o.afterPayment)}</dd></div>}
      <div><dt><T id="projected">Projected cash before payday</T></dt><dd className={`num${o.vsGoal >= 0 ? ' good' : ''}`}>{signed(o.projected)}</dd></div>
      <div><dt><T id="unpaid">Unpaid statement balance</T></dt><dd className="num">{money(o.remaining)}</dd><span className="fine">{o.remaining > 0 ? `Due ${demo.dueDate}` : 'Statement cleared'}</span></div>
    </dl>
    {o.remaining > 0
      ? <p className="callout"><T id="interest">Interest</T> may apply, depending on your card’s <T id="apr">APR</T> and terms. Nudge doesn’t estimate interest or fees.</p>
      : <p className="callout calm">{done ? 'Your statement is paid in full.' : 'This pays the whole statement.'}</p>}
    {done && <div className="reminder">
      <span className="reminder-icon"><CalendarCheck size={22} aria-hidden /></span>
      <span><strong>Review after payday</strong><span>{state.reminder ? `Saved for ${demo.payday} in this demo; not a real notification.` : o.remaining > 0 ? `Look at the ${money(o.remaining)} left on ${demo.payday}.` : `Check your cash on ${demo.payday}.`}</span></span>
      <button type="button" className="btn btn-secondary" aria-pressed={state.reminder} onClick={() => dispatch({ type: 'reminder' })}>{state.reminder ? 'Remove' : 'Add reminder'}</button>
    </div>}
    <div className="dialog-actions">
      {done
        ? <><button type="button" className="btn btn-quiet" onClick={() => dispatch({ type: 'reset' })}>Reset demo</button><button type="button" className="btn btn-primary" onClick={() => dispatch({ type: 'finish' })}>Done</button></>
        : <><button type="button" className="btn btn-quiet" onClick={() => dispatch({ type: 'close-review' })}>Back</button><button type="button" className="btn btn-primary" onClick={() => dispatch({ type: 'simulate' })}>Simulate payment</button></>}
    </div>
  </Dialog>;
}
