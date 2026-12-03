import { useEffect, useId, useRef, useState } from 'react';
import { CalendarCheck, CheckCircle } from '@phosphor-icons/react';
import { bufferName, hasBill, learningSummary, money, outcome, signed } from '../model';
import { reasonTags, type ReasonTag } from '../data';
import { recordsOf, scenarioOf, type Action, type State } from '../flow';
import { Quiet, T } from '../components/Tip';
import { Dialog } from '../components/Dialog';

// Review, then the simulated result in the same dialog. Review shows the amount, the two consequences and the
// trade-off in one line. After "Simulate payment" the decision is recorded; the person can add a reason (tags they
// pick, or their own words; nothing is preselected or inferred) and a "Review after payday" reminder.
export function Review({ state, payment, dispatch }: { state: State; payment: number; dispatch: (a: Action) => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const done = state.paid !== null;
  const s = scenarioOf(state);
  const o = outcome(done ? state.paid! : payment, state.bill, s);
  const buffer = bufferName(s, state.goalSet);
  const record = state.recordId ? recordsOf(state).find(r => r.id === state.recordId) : undefined;
  const [reasons, setReasons] = useState<ReasonTag[]>(record?.reasons ?? []);
  const [note, setNote] = useState(record?.note ?? '');
  const noteId = useId();
  useEffect(() => { heading.current?.focus(); }, [done]);
  const finish = () => {
    if (record) dispatch({ type: 'reasons', id: record.id, reasons, note });
    dispatch({ type: 'finish' });
  };
  const toggle = (tag: ReasonTag) => setReasons(list => (list.includes(tag) ? list.filter(t => t !== tag) : [...list, tag]));

  return <Dialog className={`dialog review-dialog${done ? ' is-complete' : ''}`} labelledBy="review-title" onClose={() => (done ? finish() : dispatch({ type: 'close-review' }))}>
    <div className="review-heading">
      {done && <CheckCircle size={28} weight="fill" className="done-mark" aria-hidden />}
      <h2 id="review-title" ref={heading} tabIndex={-1}>{done ? s.plaid ? 'Payment simulated' : 'Demo payment completed' : 'Review your payment'}</h2>
    </div>
    <p className="dialog-note">{done ? 'Simulation complete · No money moved.' : 'Simulation only · No money moves.'}</p>
    <div className="payment-summary">
      <p><span className="fine">{done ? 'Simulated payment' : 'Payment amount'}</span><strong className="num">{money(o.payment)}</strong></p>
      <span className="fine">{s.paymentDate}</span>
    </div>
    {!done && <dl className="transfer">
      <div><dt>From</dt><dd>{s.checkingName}</dd></div>
      <div><dt>To</dt><dd>{s.cardName}</dd></div>
    </dl>}
    <dl className="outcomes">
      {done && <div><dt><Quiet id="afterPayment">Checking after payment</Quiet></dt><dd className="num">{money(o.afterPayment)}</dd></div>}
      <div><dt><T id="projected">Projected cash before payday</T></dt><dd className={`num${o.vsGoal >= 0 ? ' good' : ''}`}>{signed(o.projected)}</dd>
        <span className="fine">{o.vsGoal === 0 ? `Keeps ${buffer}` : o.vsGoal > 0 ? `${money(o.vsGoal)} above ${buffer}` : `${money(-o.vsGoal)} under ${buffer}`}</span></div>
      <div><dt><T id="unpaid">Statement left unpaid</T></dt><dd className="num">{money(o.remaining)}</dd><span className="fine">{o.remaining > 0 ? 'Carries to next month’s statement' : 'Statement cleared'}</span></div>
    </dl>
    {!done && <p className="callout review-tradeoff"><strong>The trade-off</strong> {learningSummary(o.payment, state.bill, s)}{o.remaining > 0 && <> <T id="interest">Interest</T> may apply to the unpaid part, depending on your card’s <T id="apr">APR</T> and terms.</>}</p>}
    {done && <fieldset className="record-reason">
      <legend>Why this amount? <span className="fine">Optional</span></legend>
      <div className="chip-row">{reasonTags.filter(tag => hasBill(s) || tag !== 'Phone bill before payday').map(tag => <label key={tag} className={`chip${reasons.includes(tag) ? ' is-on' : ''}`}>
        <input type="checkbox" checked={reasons.includes(tag)} onChange={() => toggle(tag)} />{tag}
      </label>)}</div>
      <label className="reason-input" htmlFor={noteId}><span>In your own words</span>
        <input id={noteId} type="text" maxLength={140} value={note} onChange={event => setNote(event.target.value)} /></label>
      <p className="fine">Saved with this decision in My decisions. It applies to this decision only.</p>
    </fieldset>}
    {done && <div className="reminder">
      <span className="reminder-icon"><CalendarCheck size={22} aria-hidden /></span>
      <span><strong>Review after payday</strong><span>{state.reminder ? `Saved for ${s.payday}${s.plaid ? '' : ' in this demo'}; not a real notification.` : o.remaining > 0 ? `Look at the ${money(o.remaining)} left on ${s.payday}.` : `Check your cash on ${s.payday}.`}</span></span>
      <button type="button" className="btn btn-secondary" aria-pressed={state.reminder} onClick={() => dispatch({ type: 'reminder' })}>{state.reminder ? 'Remove' : 'Add reminder'}</button>
    </div>}
    <div className="dialog-actions">
      {done
        ? <button type="button" className="btn btn-primary" onClick={finish}>Done</button>
        : <><button type="button" className="btn btn-quiet" onClick={() => dispatch({ type: 'close-review' })}>Back</button><button type="button" className="btn btn-primary" onClick={() => dispatch({ type: 'simulate' })}>Simulate payment</button></>}
    </div>
  </Dialog>;
}
