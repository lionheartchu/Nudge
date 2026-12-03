import { useState, type ReactNode } from 'react';
import { ArrowDownLeft, ArrowRight, Bank, CalendarBlank, ChartLineUp, CreditCard, WarningCircle } from '@phosphor-icons/react';
import { bufferName, explain, hasBill, insight, money, outcome, signed, simulated, sourceNote, type InvestmentAccount } from '../model';
import { paymentFor, scenarioOf, type Action, type State } from '../flow';
import { T } from '../components/Tip';
import { PhoneBill } from '../components/PhoneBill';
import { PlaidConnect } from '../plaid/PlaidConnect';
import '../styles/overview.css';

// "VTI · Apple Inc. · +4 more": the largest holdings, by ticker when there is one.
function holdingsLine(inv: InvestmentAccount) {
  if (!inv.holdings.length) return 'Balance from the bank · no holdings listed';
  return [...inv.holdings.map(h => h.ticker ?? h.name), ...(inv.more ? [`+${inv.more} more`] : [])].join(' · ');
}

// Overview: the one situation that matters this month comes first, then the accounts, the dated activity it
// depends on and the cash outlook. Every figure is the month in view (October, or November after the check-in), or
// the Plaid Sandbox test accounts. With Plaid configured, the Accounts heading offers that optional connection.
export function Overview({ state, dispatch, plaidReady = false, plaidMock = false }: { state: State; dispatch: (action: Action) => void; plaidReady?: boolean; plaidMock?: boolean }) {
  const { bill, paid, choice } = state;
  const s = scenarioOf(state);
  const [connecting, setConnecting] = useState(false);
  const result = paid !== null ? outcome(paid, bill, s) : null;
  const full = insight(bill, s).full;
  const draft = choice ? paymentFor(state, choice) : null;
  const outlook = result ?? (draft === null ? full : outcome(draft, bill, s));
  const outlookTitle = result ? `After your ${simulated(s)} payment` : draft !== null ? 'With your draft payment' : 'If you pay in full';
  const note = s.plaid ? sourceNote(s.plaid) : null;
  const investments = s.plaid?.investments ?? [];
  const here = s.plaid ? 'simulation' : 'demo';
  const buffer = bufferName(s, state.goalSet);
  // A shared dollar scale keeps the zero and buffer markers aligned across rows.
  const chartWidth = s.checking + s.phoneBill;
  const zero = s.phoneBill / chartWidth * 100;
  const goal = Math.min(100, zero + s.goal / chartWidth * 100);
  const balances = [
    { label: 'Starting balance', value: s.checking },
    { label: 'After card payment', value: outlook.afterPayment },
    { label: 'Before payday', value: outlook.projected },
  ];
  const openDecision = () => dispatch({ type: 'show-discovery' });
  // The dated activity: Alex's rows in their fixed order; Plaid's by date (the due date is the user's own).
  const agenda: { key: keyof NonNullable<typeof s.plaid>['dates']; row: ReactNode }[] = [
    { key: 'payment', row: (
      <li key="payment" className="agenda-row overview-payment">
        <span className="agenda-date">{s.paymentDate}</span>
        <div className="overview-identity"><CreditCard className="overview-icon" aria-hidden /><div><strong>Card payment</strong><span>{result ? 'No money moved' : draft !== null ? 'Draft from Compare' : 'Not chosen yet'}</span></div></div>
        <span className="agenda-status">{result ? 'Simulated' : draft !== null ? 'Draft' : 'Compare options'}</span>
        <div className="agenda-amount">{result ? <span className="num">{money(result.payment)}</span> : draft !== null ? <span className="num">{money(draft)}</span> : <span className="fine">—</span>}</div>
      </li>
    ) },
    { key: 'bill', row: (
      <li key="bill" className="agenda-row agenda-phone">
        <span className="agenda-date">{s.phoneDate}</span>
        {result ? <>
          <div className="overview-identity"><CalendarBlank className="overview-icon" aria-hidden /><div><strong>Phone bill</strong><span>{bill === 'predicted' ? `From past transactions · included in the ${s.plaid ? '' : 'demo '}projection` : bill === 'confirmed' ? `Confirmed by you · included in the ${s.plaid ? '' : 'demo '}projection` : `Removed by you · not included in the ${s.plaid ? '' : 'demo '}projection`}</span></div></div>
          <span className="agenda-status">{bill === 'predicted' ? 'Predicted' : bill === 'confirmed' ? 'Confirmed' : 'Excluded'}</span>
          <span className="agenda-amount num">{bill === 'rejected' ? '—' : money(s.phoneBill)}</span>
        </> : <PhoneBill presentation="activity" scenario={s} bill={bill} onChange={next => dispatch({ type: 'bill', bill: next })} />}
      </li>
    ) },
    { key: 'due', row: (
      <li key="due" className="agenda-row">
        <span className="agenda-date">{s.dueDate}</span>
        <div className="overview-identity"><CalendarBlank className="overview-icon" aria-hidden /><div><strong>Credit card due date</strong><span>{result ? result.remaining > 0 ? 'Unpaid statement may accrue interest; no fees or interest estimated.' : `Statement cleared in this ${here}` : note ? note.due : 'From the card statement'}</span></div></div>
        <span className="agenda-status">{result ? result.remaining > 0 ? 'Statement left unpaid' : `Cleared in this ${here}` : <T id="minimum">Minimum payment</T>}</span>
        <span className="agenda-amount num">{money(result ? result.remaining : s.minimum)}</span>
      </li>
    ) },
    { key: 'payday', row: (
      <li key="payday" className="agenda-row">
        <span className="agenda-date">{s.payday}</span>
        <div className="overview-identity"><ArrowDownLeft className="overview-icon" aria-hidden /><div><strong>Next payday</strong><span>{result && state.reminder ? s.plaid ? 'Review reminder saved' : 'Review reminder saved in this demo' : note ? note.payday : 'From payroll deposit history'}</span></div></div>
        <span className="agenda-status">Expected income</span>
      </li>
    ) },
  ];
  // Connected accounts may have no recurring bill before payday: the row goes, and a note says so.
  if (!hasBill(s)) agenda.splice(agenda.findIndex(item => item.key === 'bill'), 1);
  if (s.plaid) { const dates = s.plaid.dates; agenda.sort((a, b) => dates[a.key].localeCompare(dates[b.key])); }

  return <section className="overview" aria-labelledby="overview-title">
    <div className="overview-heading">
      <h1 id="overview-title">Your money at a glance</h1>
      <p className="fine">{result ? `After ${simulated(s)} payment · ${s.paymentDate}` : s.snapshot} · {s.plaid ? s.plaid.institution : <>{s.person}’s demo accounts</>}</p>
    </div>

    <section className="overview-attention" aria-labelledby="attention-title">
      <h2 id="attention-title" className="sr-only">{result ? s.plaid ? 'Result' : 'Demo result' : full.shortfall ? 'Needs attention' : 'Decision to review'}</h2>
      <div className={`overview-insight${full.shortfall && !result ? ' is-alert' : ''}`} aria-live="polite">
        <WarningCircle className="overview-icon" aria-hidden />
        <div>
          <p className="insight-kicker">{result ? s.plaid ? 'Result' : 'Demo result' : full.shortfall ? 'Needs attention' : 'Decision to review'}</p>
          <p className="insight-line">{result
            ? result.remaining > 0 ? `${money(result.remaining)} remains unpaid. Review what’s left after payday.` : `Your statement is cleared in this ${here}. Review your cash after payday.`
            : full.shortfall ? <>Paying your card in full could leave you <strong className="num bad">{money(-full.projected)} short</strong> before payday.</>
              : bill === 'rejected' && full.vsGoal < 0
                ? <>With the phone bill excluded, a full payment would leave <strong className="num">{money(full.projected)}</strong> before payday, below {buffer}.</>
                : <>Paying your card in full would leave <strong className="num">{money(full.projected)}</strong> before payday, {full.vsGoal === 0 ? `exactly ${buffer}` : full.vsGoal > 0 ? `above ${buffer}` : `below ${buffer}`}.</>}</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openDecision}>{result ? s.plaid ? 'View result' : 'View demo result' : 'Review decision'} <ArrowRight size={18} aria-hidden /></button>
      </div>
    </section>

    <section className="overview-accounts" aria-labelledby="accounts-title">
      {plaidReady || s.plaid ? <div className="accounts-head">
        <h2 id="accounts-title">Accounts</h2>
        <div className="accounts-source">
          {s.plaid
            ? <button type="button" className="btn btn-quiet btn-small" onClick={() => dispatch({ type: 'plaid-leave' })}>Use sample data</button>
            : <span className="plaid-tag">{plaidMock ? 'Plaid mock · Local only' : 'Plaid Sandbox'}</span>}
          {plaidReady && <button type="button" className="btn btn-secondary btn-small" aria-haspopup="dialog" onClick={() => setConnecting(true)}>
            <Bank size={18} aria-hidden /> {s.plaid ? 'Connect other accounts' : 'Connect your accounts'}</button>}
        </div>
      </div> : <h2 id="accounts-title">Accounts</h2>}
      <table aria-labelledby="accounts-title">
        <thead className="sr-only"><tr><th scope="col">Account</th><th scope="col">Balance or obligation</th><th scope="col">Amount</th></tr></thead>
        <tbody>
          <tr>
            <th scope="row"><div className="overview-identity"><Bank className="overview-icon" aria-hidden /><div><strong>{s.checkingName}</strong><span>{note ? note.checking : result ? 'After simulated payment' : 'From Chase checking'}</span></div></div></th>
            <td className="account-context">{result
              ? <><T id="afterPayment">Checking after payment</T><span>If paid {s.paymentDate}</span></>
              : <><T id="checking">Checking balance</T><span>{s.plaid ? s.plaid.balance : 'Current balance'}</span></>}</td>
            <td className="account-amount"><span className="num">{money(result ? result.afterPayment : s.checking)}</span></td>
          </tr>
          <tr>
            <th scope="row"><div className="overview-identity"><CreditCard className="overview-icon" aria-hidden /><div><strong>{s.cardName}</strong><span>{result ? `Original statement: ${money(s.statement)}` : note ? note.card : 'From Chase card statement'}</span></div></div></th>
            <td className="account-context">{result ? <T id="unpaid">Statement left unpaid</T> : <T id="statement">Statement amount due</T>}<span>{result?.remaining === 0 ? `Cleared in this ${here}` : `Due ${s.dueDate}`}</span></td>
            <td className="account-amount"><span className="num">{money(result ? result.remaining : s.statement)}</span></td>
          </tr>
          {investments.map(inv => <tr key={inv.name}>
            <th scope="row"><div className="overview-identity"><ChartLineUp className="overview-icon" aria-hidden /><div><strong>{inv.name}</strong><span>{holdingsLine(inv)}</span></div></div></th>
            <td className="account-context">{inv.kind} balance<span>Not used for this payment</span></td>
            <td className="account-amount"><span className="num">{money(inv.value)}</span></td>
          </tr>)}
        </tbody>
      </table>
      {investments.length > 0 && <p className="fine agenda-note">Investments are shown for the full picture. Selling them takes days and can have taxes or penalties, so only checking counts as cash before payday.</p>}
    </section>

    <section className="overview-upcoming" aria-labelledby="upcoming-title">
      <h2 id="upcoming-title">Upcoming activity</h2>
      <ol className="overview-agenda">
        {agenda.map(item => item.row)}
      </ol>
      {!hasBill(s) && <p className="fine agenda-note">No recurring bills were found before payday. Other spending isn’t included.</p>}
    </section>
    <section className="cash-outlook" aria-labelledby="outlook-title">
      <h2 id="outlook-title">Cash outlook</h2>
      <div className="outlook-layout">
        <div className="outlook-context">
          <h3>{outlookTitle}</h3>
          <p>Payment of <span className="num">{money(outlook.payment)}</span> on {s.paymentDate} · Payday {s.payday}</p>
          <details className="outlook-source disclosure">
            <summary>How this was calculated</summary>
            <p>{!hasBill(s) ? 'No recurring bills were found before payday.' : bill === 'predicted' ? 'The expected phone bill comes from past transactions.' : bill === 'confirmed' ? 'You confirmed the phone bill for this projection.' : 'You excluded the phone bill from this projection.'} Future income is excluded until payday.{s.plaid?.rounded && ' Amounts are rounded to whole dollars.'}</p>
            <p className="num">{explain('projected', outlook.payment, bill, s).math}</p>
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
                  <i className="balance-bar" style={{ left: `${value < 0 ? Math.max(0, zero - length) : zero}%`, width: `${value < 0 ? Math.min(length, zero) : Math.min(length, 100 - zero)}%` }} />
                  <i className="goal-marker" style={{ left: `${goal}%` }} />
                </span><span className={value < 0 ? 'num bad' : 'num'}>{signed(value)}</span></dd>
              </div>;
            })}
          </dl>
          <p className="outlook-key">{state.goalSet ? 'Your buffer' : 'Example buffer'} <span className="num">{money(s.goal)}</span></p>
        </div>
      </div>
    </section>
    {connecting && <PlaidConnect mock={plaidMock} replacing={!!state.plaid?.decisions.length} onClose={() => setConnecting(false)}
      onConnect={session => { setConnecting(false); dispatch({ type: 'plaid-connect', session }); }}
      onUseSample={() => { setConnecting(false); if (s.plaid) dispatch({ type: 'plaid-leave' }); }} />}
  </section>;
}
