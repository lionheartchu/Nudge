import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Warning } from '@phosphor-icons/react';
import { bufferPayment, checkAmount, demo, money, outcome, signed } from '../model';
import { paymentFor, type Action, type Choice, type State } from '../flow';
import { LearnScope } from '../components/Tip';
import { Dialog } from '../components/Dialog';
import { PhoneBill } from '../components/PhoneBill';
import { Learn } from './Learn';
import { Review } from './Review';
import { Header } from './Header';

export function Workspace({ state, dispatch }: { state: State; dispatch: (a: Action) => void }) {
  const { bill, choice, inspected, topic, customDraft = null } = state;
  const summary = useRef<HTMLElement>(null);
  const amountInput = useRef<HTMLInputElement>(null);
  const customizeButton = useRef<HTMLButtonElement>(null);
  const [revision, setRevision] = useState(0);
  const customizing = customDraft !== null;
  useEffect(() => { if (customizing) { amountInput.current?.focus(); amountInput.current?.select(); } }, [customizing]);
  const options: { key: Choice; title: string; payment: number | null }[] = [
    { key: 'A', title: 'Pay in full', payment: paymentFor('A', bill) },
    { key: 'B', title: customizing ? 'Your amount' : `Keep ${money(demo.goal)} before payday`, payment: paymentFor('B', bill, customDraft) },
  ];
  const selectedPayment = choice ? paymentFor(choice, bill, customDraft) : null;
  const picked = selectedPayment !== null ? outcome(selectedPayment, bill) : null;
  const inspectedPayment = paymentFor(inspected, bill, customDraft);
  const validation = customDraft !== null ? checkAmount(customDraft) : null;
  const inspect = (option: Choice) => {
    dispatch({ type: 'inspect', choice: option });
    setRevision(value => value + 1);
    summary.current?.focus({ preventScroll: true });
    summary.current?.scrollIntoView({ block: 'nearest' });
  };

  return <Dialog className="workspace" labelledBy="workspace-title" onClose={() => dispatch({ type: 'close-workspace' })}>
    <div className="workspace-header">
      <Header page="compare" showReset onReset={() => dispatch({ type: 'reset' })}
        onOverview={() => dispatch({ type: 'show-overview' })} onDecision={() => dispatch({ type: 'close-workspace' })} />
    </div>
    <div className="workspace-inner">
      <div className="workspace-head">
        <div className="workspace-nav">
          <button type="button" className="btn btn-quiet" onClick={() => dispatch({ type: 'close-workspace' })}><ArrowLeft size={18} aria-hidden /> Back to decision</button>
          <span className="demo-tag">Demo · Sample data</span>
        </div>
        <h2 id="workspace-title" className="h-large">Compare your payment</h2>
        <p className="workspace-context">{demo.cardName} · {money(demo.statement)} statement · {money(demo.checking)} checking</p>
        <p className="fine">Pay {demo.paymentDate} · Due {demo.dueDate} · Payday {demo.payday}</p>
        <PhoneBill bill={bill} onChange={next => dispatch({ type: 'bill', bill: next })} />
      </div>

      <div className="options" role="radiogroup" aria-label="Payment options">
        {options.map(option => {
          const o = option.payment !== null ? outcome(option.payment, bill) : null;
          const custom = option.key === 'B' && customizing;
          const error = custom && validation && !validation.ok ? validation.message : null;
          return <article key={option.key} className={`option${choice === option.key ? ' selected' : ''}`} aria-label={`Option ${option.key}`}>
            <label className="option-choice">
              <span><span className="option-name">Option {option.key}</span><span className="option-title">{option.title}</span></span>
              <input type="radio" name="payment-option" checked={choice === option.key} aria-label={`Choose Option ${option.key}: ${option.title}`}
                onChange={() => dispatch({ type: 'choose', choice: option.key })} />
            </label>
            {custom ? <div className="amount-editor">
              <label htmlFor="custom-payment">Payment · {money(demo.minimum)}–{money(demo.statement)}</label>
              <div className="amount-input"><span aria-hidden>$</span><input ref={amountInput} id="custom-payment" aria-label="Payment amount" type="text" inputMode="numeric" autoComplete="off"
                value={customDraft} aria-invalid={!!error} aria-describedby={error ? 'custom-error' : undefined}
                onChange={event => dispatch({ type: 'amount', draft: event.target.value })} /></div>
            </div> : <p className="option-pay"><span className="num">{money(option.payment!)}</span><span className="option-pay-label">Payment</span></p>}
            <dl className="rows">
              <div><dt>Projected cash before payday</dt><dd className={`num${o?.shortfall ? ' bad' : o && o.vsGoal >= 0 ? ' good' : ''}`}>{o ? signed(o.projected) : '—'}</dd></div>
              <div><dt>Statement left unpaid</dt><dd className="num">{o ? money(o.remaining) : '—'}</dd></div>
            </dl>
            <p id={custom ? 'custom-error' : undefined} className={`option-implication${o?.shortfall || error ? ' bad' : ''}`} aria-live={custom ? 'polite' : undefined}>{error ?? (o?.shortfall
              ? <><Warning size={18} aria-hidden /> Below zero. Cannot simulate.</>
              : o && o.remaining > 0 ? (o.vsGoal < 0 ? 'Below your cash goal; interest may apply.' : 'Unpaid balance may accrue interest.') : 'Statement paid in full; below your cash goal.')}</p>
            <div className="option-actions">
              <button type="button" className="option-inspect" aria-controls="learning-summary" aria-pressed={inspected === option.key} onClick={() => inspect(option.key)}>{custom ? 'Explain my amount' : `Explain option ${option.key}`}</button>
              {option.key === 'B' && (customizing
                ? <button type="button" className="option-inspect" onClick={() => { dispatch({ type: 'restore-suggestion' }); requestAnimationFrame(() => customizeButton.current?.focus()); }}>Use suggested {money(bufferPayment(bill))}</button>
                : <button ref={customizeButton} type="button" className="option-inspect" onClick={() => dispatch({ type: 'customize' })}>Try a different amount</button>)}
            </div>
          </article>;
        })}
      </div>
      <Learn summaryRef={summary} topic={topic} payment={inspectedPayment} bill={bill} focusLabel={inspected === 'B' && customizing ? 'Your amount' : `Option ${inspected}`}
        custom={inspected === 'B' && customizing} revision={revision} onTopic={next => dispatch({ type: 'topic', topic: next })} />
    </div>
    <div className="actionbar">
      <p aria-live="polite">{!choice ? 'Select a payment to review.' : !picked ? 'Enter a valid amount for your selected payment.' : picked.viable
        ? `Selected: ${choice === 'B' && customizing ? 'your amount' : `Option ${choice}`}` : `Cannot simulate: ${signed(picked.projected)} before payday.`}</p>
      <button type="button" className="btn btn-primary btn-large" disabled={!picked?.viable} onClick={event => { event.currentTarget.focus(); dispatch({ type: 'open-review' }); }}>{picked?.viable ? `Review ${money(picked.payment)}` : 'Review payment'} <ArrowRight size={18} aria-hidden /></button>
    </div>
    {state.review && choice && selectedPayment !== null && <LearnScope value={{ payment: state.paid ?? selectedPayment, completed: state.paid !== null }}>
      <Review state={state} payment={selectedPayment} dispatch={dispatch} />
    </LearnScope>}
  </Dialog>;
}
