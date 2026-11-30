import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight } from '@phosphor-icons/react';
import { checkAmount, goalText, money, outcome, signed } from '../model';
import { defaultB, lastRecord, paymentFor, recordsOf, scenarioOf, type Action, type Choice, type State } from '../flow';
import { LearnScope, T } from '../components/Tip';
import { Dialog } from '../components/Dialog';
import { PhoneBill } from '../components/PhoneBill';
import { BufferSetting } from '../components/BufferSetting';
import { OptionExplanation, Summary } from './Learn';
import { Review } from './Review';
import { Header } from './Header';

// Compare: select an option → its consequences and the summary update → optionally explain it or edit
// Option B's amount → review. Both options stay equally explorable; the below-zero rule shows only in the
// action bar, once that option is selected, with the way out beside it.
export function Workspace({ state, dispatch }: { state: State; dispatch: (a: Action) => void }) {
  const { bill, choice, explaining, customDraft } = state;
  const s = scenarioOf(state);
  const draft = customDraft ?? String(defaultB(state));
  const validation = checkAmount(draft, s);
  const payments: Record<Choice, number | null> = { A: paymentFor(state, 'A'), B: paymentFor(state, 'B') };
  const selectedPayment = choice ? payments[choice] : null;
  const picked = selectedPayment !== null ? outcome(selectedPayment, bill, s) : null;
  const explained = explaining ? payments[explaining] : null;
  const previous = state.month === 'nov' ? lastRecord(state, 'oct') : null;
  // The amount error shows at once beside the field; screen readers hear it once typing pauses.
  const error = validation.ok ? null : validation.message;
  const [announced, setAnnounced] = useState('');
  useEffect(() => { const timer = window.setTimeout(() => setAnnounced(error ?? ''), 700); return () => window.clearTimeout(timer); }, [error]);
  const hint = picked && !picked.viable && picked.shortfall ? (choice === 'A' ? 'Option B keeps cash above $0.' : 'A smaller amount keeps cash above $0.') : null;

  return <Dialog className="workspace" labelledBy="workspace-title" onClose={() => dispatch({ type: 'close-workspace' })}>
    <div className="workspace-header">
      <Header page="compare" showReset onReset={() => dispatch({ type: 'reset' })} month={s.monthName} saved={recordsOf(state).length} sandbox={!!s.plaid} mock={!!state.plaid?.mock}
        onOverview={() => dispatch({ type: 'show-overview' })} onDecision={() => dispatch({ type: 'close-workspace' })} onDecisions={() => dispatch({ type: 'show-decisions' })} />
    </div>
    <div className="workspace-inner">
      <div className="workspace-head">
        <div className="workspace-nav">
          <button type="button" className="btn btn-quiet" onClick={() => dispatch({ type: 'close-workspace' })}><ArrowLeft size={18} aria-hidden /> Back to decision</button>
          <span className="demo-tag">{state.plaid?.mock ? 'Mock · Local data' : s.plaid ? 'Sandbox · Test data' : 'Demo · Sample data'}</span>
        </div>
        <h2 id="workspace-title" className="h-large">Compare your payment</h2>
        <p className="workspace-context">{s.cardName} · {money(s.statement)} due {s.dueDate} · Payday {s.payday}</p>
        <div className="workspace-settings">
          <PhoneBill presentation="compact" scenario={s} bill={bill} onChange={next => dispatch({ type: 'bill', bill: next })} />
          <BufferSetting scenario={s} set={state.goalSet} onSave={goal => dispatch({ type: 'goal', goal })} label="Cash buffer" />
        </div>
      </div>

      <div className="options" role="radiogroup" aria-label="Payment options">
        {(['A', 'B'] as const).map(key => {
          const payment = payments[key];
          const o = payment !== null ? outcome(payment, bill, s) : null;
          const fieldError = key === 'B' ? error : null;
          const sameAsLast = key === 'B' && previous !== null && payment === previous.payment;
          return <article key={key} className={`option${choice === key ? ' selected' : ''}`} data-option={key} aria-labelledby={`option-${key}-name`}>
            <label className="option-choice">
              <span id={`option-${key}-name`} className="option-name">Option {key}{sameAsLast && <span className="option-tag">Same as last time</span>}</span>
              <input type="radio" name="payment-option" checked={choice === key} aria-label={`Option ${key}: Pay ${payment !== null ? money(payment) : 'your amount'}`}
                onChange={() => dispatch({ type: 'choose', choice: key })} />
            </label>
            {key === 'A'
              ? <p className="option-pay"><span className="option-pay-verb">Pay</span><span className="num">{money(payment!)}</span></p>
              : <div className="option-pay">
                <label className="option-pay-verb" htmlFor="option-b-amount">Pay</label>
                <span className="option-amount"><span className="num" aria-hidden>$</span>
                  <input id="option-b-amount" type="text" inputMode="numeric" autoComplete="off" value={draft} aria-label="Pay: Option B payment amount"
                    aria-invalid={!!fieldError} aria-describedby={fieldError ? 'option-b-error option-b-range' : 'option-b-range'}
                    onChange={event => dispatch({ type: 'amount', draft: event.target.value })} /></span>
                <span id="option-b-range" className="option-pay-label option-pay-range">{money(s.minimum)}–{money(s.statement)}</span>
                {fieldError && <p id="option-b-error" className="field-error">{fieldError}</p>}
              </div>}
            <LearnScope value={{ payment: payment ?? s.statement }}>
              <dl className="rows">
                <div className="row-with-note"><dt>{o ? <T id="projected">Projected cash before payday</T> : 'Projected cash before payday'}</dt><dd className={`num${o?.shortfall ? ' bad' : o && o.vsGoal >= 0 ? ' good' : ''}`}>{o ? signed(o.projected) : '—'}</dd>
                  {o && <span className="row-note">{goalText(o, s, state.goalSet)}</span>}</div>
                <div><dt>{o ? <T id="unpaid">Statement left unpaid</T> : 'Statement left unpaid'}</dt><dd className="num">{o ? money(o.remaining) : '—'}</dd></div>
              </dl>
            </LearnScope>
            <p className="option-implication">{o && o.remaining > 0 ? 'The unpaid part may accrue interest.' : ''}</p>
            <div className="option-actions">
              <button type="button" className="option-inspect" aria-haspopup="dialog" disabled={payment === null}
                onClick={() => dispatch({ type: 'explain', choice: key })}>Explain option {key}</button>
            </div>
          </article>;
        })}
      </div>
      <p className="sr-only" aria-live="polite">{announced}</p>
      <Summary choice={choice} payment={selectedPayment} bill={bill} scenario={s} />
    </div>
    <div className="actionbar">
      <div className="actionbar-status">
        <p aria-live="polite">{!choice ? 'Select a payment to review.' : !picked ? 'Enter a valid amount for your selected payment.' : picked.viable
          ? `Selected: Option ${choice}` : `Cannot simulate: ${signed(picked.projected)} before payday.`}</p>
        {hint && <span className="actionbar-hint">{hint}</span>}
      </div>
      <button type="button" className="btn btn-primary btn-large" disabled={!picked?.viable} onClick={event => { event.currentTarget.focus(); dispatch({ type: 'open-review' }); }}>{picked?.viable ? `Review ${money(picked.payment)}` : 'Review payment'} <ArrowRight size={18} aria-hidden /></button>
    </div>
    {explaining && explained !== null && <OptionExplanation option={explaining} payment={explained} bill={bill} scenario={s} goalSet={state.goalSet} onClose={() => dispatch({ type: 'explain', choice: null })} />}
    {state.review && choice && selectedPayment !== null && <LearnScope value={{ payment: state.paid ?? selectedPayment, completed: state.paid !== null }}>
      <Review state={state} payment={selectedPayment} dispatch={dispatch} />
    </LearnScope>}
  </Dialog>;
}
