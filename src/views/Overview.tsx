import { ArrowDownLeft, ArrowRight, ArrowsClockwise, Bank, CalendarBlank, CreditCard, WarningCircle } from '@phosphor-icons/react';
import { accountsLabel, demo, explain, insight, money, outcome, signed } from '../model';
import { paymentFor, type Action, type State } from '../flow';
import { T } from '../components/Tip';
import { PhoneBill } from '../components/PhoneBill';
import '../styles/overview.css';

export function Overview({ state, dispatch }: { state: State; dispatch: (action: Action) => void }) {
  const { bill, paid, choice, customDraft } = state;
  const result = paid !== null ? outcome(paid, bill) : null;
  const full = insight(bill).full;
  const draft = choice ? paymentFor(choice, bill, customDraft) : null;
  const outlook = result ?? (draft === null ? full : outcome(draft, bill));
  const outlookTitle = result ? 'After your demo payment' : draft !== null ? 'With your draft payment' : 'If you pay in full';
  // A shared dollar scale keeps the zero and cash-goal markers aligned across rows.
  const balances = [
    { label: 'Starting balance', value: demo.checking },
    { label: 'After card payment', value: outlook.afterPayment },
    { label: 'Before payday', value: outlook.projected },
  ];
  // The scale fits whatever the numbers are (Alex's sample or a Plaid account): the widest positive value,
  // the goal, and any shortfall below zero all fit inside the track.
  const most = Math.max(demo.goal, ...balances.map(b => b.value), 1);
  const least = Math.max(0, ...balances.map(b => -b.value));
  const chartWidth = most + least;
  const zero = least / chartWidth * 100;
  const goal = zero + demo.goal / chartWidth * 100;
  const openDecision = () => dispatch({ type: 'show-discovery' });

  return <section className="overview" aria-labelledby="overview-title">
    <div className="overview-heading">
      <h1 id="overview-title">Your money at a glance</h1>
      <p className="fine">{result ? `After demo payment · ${demo.paymentDate}` : demo.snapshot} · {accountsLabel()}</p>
    </div>

    <section className="overview-accounts" aria-labelledby="accounts-title">
      <h2 id="accounts-title">Accounts</h2>
      <table aria-labelledby="accounts-title">
        <thead className="sr-only"><tr><th scope="col">Account</th><th scope="col">Balance or obligation</th><th scope="col">Amount</th></tr></thead>
        <tbody>
          <tr>
            <th scope="row"><div className="overview-identity"><Bank className="overview-icon" aria-hidden /><div><strong>{demo.checkingName}</strong><span>{result ? 'After simulated payment' : demo.checkingSource}</span></div></div></th>
            <td className="account-context"><T id="checking">Checking balance</T><span>{result ? 'After demo payment' : 'Current balance'}</span></td>
            <td className="account-amount"><span className="num">{money(result ? result.afterPayment : demo.checking)}</span></td>
          </tr>
          <tr>
            <th scope="row"><div className="overview-identity"><CreditCard className="overview-icon" aria-hidden /><div><strong>{demo.cardName}</strong><span>{result ? `Original statement: ${money(demo.statement)}` : demo.cardSource}</span></div></div></th>
            <td className="account-context">{result ? <T id="unpaid">Statement left unpaid</T> : <T id="statement">Statement amount due</T>}<span>{result?.remaining === 0 ? 'Cleared in this demo' : `Due ${demo.dueDate}`}</span></td>
            <td className="account-amount"><span className="num">{money(result ? result.remaining : demo.statement)}</span></td>
          </tr>
        </tbody>
      </table>
    </section>

    <section className="overview-attention" aria-labelledby="attention-title">
      <h2 id="attention-title">{result ? 'Demo result' : full.shortfall ? 'Needs attention' : 'Decision to review'}</h2>
      <div className="overview-insight" aria-live="polite">
        <WarningCircle className="overview-icon" aria-hidden />
        <p>{result
          ? result.remaining > 0 ? `${money(result.remaining)} remains unpaid. Review what’s left after payday.` : 'Your statement is cleared in this demo. Review your cash after payday.'
          : full.shortfall ? <>Paying your card in full could leave you <strong className="num bad">{money(-full.projected)} short</strong> before payday.</>
            : <>With the phone bill excluded, a full payment would leave <strong className="num">{money(full.projected)}</strong> before payday, below your <span className="num">{money(demo.goal)}</span> cash goal.</>}</p>
        <button type="button" className="btn btn-primary" onClick={openDecision}>{result ? 'View demo result' : 'Review decision'} <ArrowRight size={18} aria-hidden /></button>
      </div>
    </section>

    <section className="overview-upcoming" aria-labelledby="upcoming-title">
      <h2 id="upcoming-title">Upcoming activity</h2>
      <ol className="overview-agenda">
        <li className="agenda-row overview-payment">
          <span className="agenda-date">{demo.paymentDate}</span>
          <div className="overview-identity"><CreditCard className="overview-icon" aria-hidden /><div><strong>Card payment</strong><span>{result ? 'No money moved' : 'No payment scheduled'}</span></div></div>
          <span className="agenda-status">{result ? 'Simulated' : draft !== null ? 'Draft amount' : 'Planned'}</span>
          <div className="agenda-amount">{result ? <span className="num">{money(result.payment)}</span> : draft !== null ? <span className="num">{money(draft)}</span> : <span className="fine">Not selected</span>}</div>
        </li>
        <li className="agenda-row agenda-phone">
          <span className="agenda-date">{demo.phoneDate}</span>
          {result ? <>
            <div className="overview-identity"><ArrowsClockwise className="overview-icon" aria-hidden /><div><strong>Phone bill</strong><span>{bill === 'predicted' ? 'From past transactions · included in the demo projection' : bill === 'confirmed' ? 'Confirmed by you · included in the demo projection' : 'Removed by you · not included in the demo projection'}</span></div></div>
            <span className="agenda-status">{bill === 'predicted' ? 'Predicted' : bill === 'confirmed' ? 'Confirmed' : 'Excluded'}</span>
            <span className="agenda-amount num">{bill === 'rejected' ? '—' : money(demo.phoneBill)}</span>
          </> : <PhoneBill presentation="activity" bill={bill} onChange={next => dispatch({ type: 'bill', bill: next })} />}
        </li>
        <li className="agenda-row">
          <span className="agenda-date">{demo.dueDate}</span>
          <div className="overview-identity"><CalendarBlank className="overview-icon" aria-hidden /><div><strong>Credit card due date</strong><span>{result ? result.remaining > 0 ? 'Unpaid statement may accrue interest; no fees or interest estimated.' : 'Statement cleared in this demo' : 'From the card statement'}</span></div></div>
          <span className="agenda-status">{result ? result.remaining > 0 ? 'Statement left unpaid' : 'Cleared in this demo' : <T id="minimum">Minimum payment</T>}</span>
          <span className="agenda-amount num">{money(result ? result.remaining : demo.minimum)}</span>
        </li>
        <li className="agenda-row">
          <span className="agenda-date">{demo.payday}</span>
          <div className="overview-identity"><ArrowDownLeft className="overview-icon" aria-hidden /><div><strong>Next payday</strong><span>{result && state.reminder ? 'Review reminder saved in this demo' : 'From payroll deposit history'}</span></div></div>
          <span className="agenda-status">Expected income</span>
        </li>
      </ol>
    </section>
    <section className="cash-outlook" aria-labelledby="outlook-title">
      <h2 id="outlook-title">Cash outlook</h2>
      <div className="outlook-layout">
        <div className="outlook-context">
          <h3>{outlookTitle}</h3>
          <p>Payment of <span className="num">{money(outlook.payment)}</span> on {demo.paymentDate} · Payday {demo.payday}</p>
          <details className="outlook-source disclosure">
            <summary>How this was calculated</summary>
            <p>{bill === 'predicted' ? 'The expected phone bill comes from past transactions.' : bill === 'confirmed' ? 'You confirmed the phone bill for this projection.' : 'You excluded the phone bill from this projection.'} Future income is excluded until payday.</p>
            <p className="num">{explain('projected', outlook.payment, bill).math}</p>
          </details>
        </div>
        <div className="outlook-plot">
          <dl aria-label="Checking balance through payday">
            {balances.map(({ label, value }) => {
              const length = Math.abs(value) / chartWidth * 100;
              return <div className="outlook-row" key={label}>
                <dt>{label}</dt>
                <dd><span className="balance-track" aria-hidden="true">
                  <i className="zero-marker" style={{ left: `${zero}%` }} />
                  <i className="balance-bar" style={{ left: `${value < 0 ? zero - length : zero}%`, width: `${length}%` }} />
                  <i className="goal-marker" style={{ left: `${goal}%` }} />
                </span><span className={value < 0 ? 'num bad' : 'num'}>{signed(value)}</span></dd>
              </div>;
            })}
          </dl>
          <p className="outlook-key">Cash goal <span className="num">{money(demo.goal)}</span></p>
        </div>
      </div>
    </section>
  </section>;
}
