import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ArrowDownLeft, ArrowRight, Bank, CalendarBlank, ChartLineUp, CreditCard, WarningCircle } from '@phosphor-icons/react';
import { bufferName, bufferPayment, dayOffsets, hasBill, insight, money, outcome, simulated, sourceNote, type InvestmentAccount } from '../model';
import { paymentFor, scenarioOf, type Action, type State } from '../flow';
import { study } from '../connect/study';
import { Quiet, T } from '../components/Tip';
import { PhoneBill } from '../components/PhoneBill';
import { PlaidConnect } from '../plaid/PlaidConnect';
import { CashOutlookRibbon, type PathKind } from './CashOutlook';
import { Tour, type TourStep } from '../components/Tour';
import '../styles/overview.css';

const WELCOME_KEY = 'nudge_overview_welcome_dismissed';
const readWelcomed = (): string[] => { try { return (localStorage.getItem(WELCOME_KEY) ?? '').split(',').filter(Boolean); } catch { return []; } };
const saveWelcomed = (list: string[]) => { try { localStorage.setItem(WELCOME_KEY, list.join(',')); } catch { /* storage blocked: the tip just hides */ } };

// The Overview tour: shown once, the first time the Overview opens in this browser, and on request after that.
const TOUR_KEY = 'nudge_overview_tour_done';
const readTourDone = () => { try { return localStorage.getItem(TOUR_KEY) === '1'; } catch { return true; } };
const saveTourDone = () => { try { localStorage.setItem(TOUR_KEY, '1'); } catch { /* storage blocked: it may show again */ } };
const TOUR: TourStep[] = [
  { target: 'attention', title: 'Start with what needs attention', body: 'Nudge picks the one decision that matters this month and says what could go wrong, like a card payment that could leave you short before payday.' },
  { target: 'accounts', title: 'Your accounts, together', body: 'Checking and your card statement side by side, with where each number comes from. You can connect test accounts here too.' },
  { target: 'terms', title: 'Dotted terms explain themselves', body: 'Click any dotted term, like “Statement amount due”, to see what it means with your own numbers.' },
  { target: 'upcoming', title: 'What’s coming before payday', body: 'Bills, the card due date and payday in date order. Confirm or remove a predicted bill and every number updates.' },
  { target: 'outlook', title: 'Where your cash goes', body: 'Your checking balance day by day until payday. Hover a day to inspect it; the buffer is the cash you want to keep.' },
  { target: 'decide', title: 'Compare before you pay', body: 'Open the decision to compare paying in full with a smaller amount. Nothing is paid: Nudge only simulates it.' },
];

// "VTI · Apple Inc. · +4 more": the largest holdings, by ticker when there is one.
function holdingsLine(inv: InvestmentAccount) {
  if (!inv.holdings.length) return 'Balance from the bank · no holdings listed';
  return [...inv.holdings.map(h => h.ticker ?? h.name), ...(inv.more ? [`+${inv.more} more`] : [])].join(' · ');
}

// Overview: the one situation that matters this month comes first, then the accounts, the dated activity it
// depends on and the cash outlook. Every figure is the month in view (October, or November after the check-in), or
// the Plaid Sandbox test accounts. With Plaid configured, the Accounts heading offers that optional connection.
// Hovering (or focusing) a dated row and hovering a date in the Cash outlook inspect the same day.
export function Overview({ state, dispatch, plaidReady = false, plaidMock = false }: { state: State; dispatch: (action: Action) => void; plaidReady?: boolean; plaidMock?: boolean }) {
  const { bill, paid, choice } = state;
  const s = scenarioOf(state);
  const [connecting, setConnecting] = useState(false);
  const [hoveredDay, setHoveredDay] = useState<number | null>(null);
  // First-use guidance, once per journey (sample data, connected accounts); never in study sessions.
  const journey = s.plaid ? 'plaid' : 'sample';
  const [welcomed, setWelcomed] = useState(readWelcomed);
  const welcome = !study().active && !welcomed.includes(journey);
  const dismissWelcome = () => { if (!welcome) return; const next = [...welcomed, journey]; setWelcomed(next); saveWelcomed(next); };
  // The tour starts by itself on the first visit and replaces the welcome note. Never in study sessions. Automated
  // browsers (the Playwright suites and the product recordings) start without it, so they see the page as before;
  // ?tour=1 starts it anyway.
  const [touring, setTouring] = useState(() => !study().active && !readTourDone()
    && (!navigator.webdriver || new URLSearchParams(location.search).has('tour')));
  const endTour = () => { setTouring(false); saveTourDone(); dismissWelcome(); };
  useEffect(() => {
    if (!welcome) return;
    const onTerm = (event: MouseEvent) => { if ((event.target as Element | null)?.closest?.('.tm')) dismissWelcome(); };
    document.addEventListener('click', onTerm, true);
    return () => document.removeEventListener('click', onTerm, true);
  });
  const result = paid !== null ? outcome(paid, bill, s) : null;
  const full = insight(bill, s).full;
  const draft = choice ? paymentFor(state, choice) : null;
  const note = s.plaid ? sourceNote(s.plaid) : null;
  const investments = s.plaid?.investments ?? [];
  const here = s.plaid ? 'simulation' : 'demo';
  const buffer = bufferName(s, state.goalSet);
  const days = dayOffsets(s);
  // The Cash outlook's violet path: the simulated payment, else the draft from Compare, else the buffer amount.
  const primaryPayment = result ? result.payment : draft ?? bufferPayment(bill, s);
  const primaryKind: PathKind = result ? 'paid' : draft !== null ? 'draft' : 'buffer';
  const primary = useMemo(() => ({ payment: primaryPayment, kind: primaryKind }), [primaryPayment, primaryKind]);
  const openDecision = () => dispatch({ type: 'show-discovery' });
  const dayRow = (day: number | null, className: string) => ({
    className: `${className}${day !== null && hoveredDay === day ? ' is-hilite' : ''}`, 'data-day': day ?? undefined,
    onMouseEnter: () => setHoveredDay(day), onMouseLeave: () => setHoveredDay(null), onFocus: () => setHoveredDay(day), onBlur: () => setHoveredDay(null),
  });
  // The dated activity: Alex's rows in their fixed order; Plaid's by date (the due date is the user's own).
  const agenda: { key: 'payment' | 'bill' | 'due' | 'payday'; row: ReactNode }[] = [
    { key: 'payment', row: (
      <li key="payment" {...dayRow(days.payment, 'agenda-row overview-payment')}>
        <span className="agenda-date">{s.paymentDate}</span>
        <div className="overview-identity"><CreditCard className="overview-icon" aria-hidden /><div><strong>Card payment</strong><span>{result ? 'No money moved' : draft !== null ? 'Draft from Compare' : 'Not chosen yet'}</span></div></div>
        <span className="agenda-status">{result ? 'Simulated' : draft !== null ? 'Draft' : 'Compare options'}</span>
        <div className="agenda-amount">{result ? <span className="num">{money(result.payment)}</span> : draft !== null ? <span className="num">{money(draft)}</span> : <span className="fine">—</span>}</div>
      </li>
    ) },
    { key: 'bill', row: (
      <li key="bill" {...dayRow(days.bill, 'agenda-row agenda-phone')}>
        <span className="agenda-date">{s.phoneDate}</span>
        {result ? <>
          <div className="overview-identity"><CalendarBlank className="overview-icon" aria-hidden /><div><strong>Phone bill</strong><span>{bill === 'predicted' ? `From past transactions · included in the ${s.plaid ? '' : 'demo '}projection` : bill === 'confirmed' ? `Confirmed by you · included in the ${s.plaid ? '' : 'demo '}projection` : `Removed by you · not included in the ${s.plaid ? '' : 'demo '}projection`}</span></div></div>
          <span className="agenda-status">{bill === 'predicted' ? 'Predicted' : bill === 'confirmed' ? 'Confirmed' : 'Excluded'}</span>
          <span className="agenda-amount num">{bill === 'rejected' ? '—' : money(s.phoneBill)}</span>
        </> : <PhoneBill presentation="activity" scenario={s} bill={bill} onChange={next => dispatch({ type: 'bill', bill: next })} />}
      </li>
    ) },
    { key: 'due', row: (
      <li key="due" {...dayRow(days.due, 'agenda-row')}>
        <span className="agenda-date">{s.dueDate}</span>
        <div className="overview-identity"><CalendarBlank className="overview-icon" aria-hidden /><div><strong>Credit card due date</strong><span>{result ? result.remaining > 0 ? 'Unpaid statement may accrue interest; no fees or interest estimated.' : `Statement cleared in this ${here}` : note ? note.due : 'From the card statement'}</span></div></div>
        <span className="agenda-status">{result ? result.remaining > 0 ? 'Statement left unpaid' : `Cleared in this ${here}` : <T id="minimum">Minimum payment</T>}</span>
        <span className="agenda-amount num">{money(result ? result.remaining : s.minimum)}</span>
      </li>
    ) },
    { key: 'payday', row: (
      <li key="payday" {...dayRow(days.payday, 'agenda-row')}>
        <span className="agenda-date">{s.payday}</span>
        <div className="overview-identity"><ArrowDownLeft className="overview-icon" aria-hidden /><div><strong>Next payday</strong><span>{result && state.reminder ? s.plaid ? 'Review reminder saved' : 'Review reminder saved in this demo' : note ? note.payday : 'From payroll deposit history'}</span></div></div>
        <span className="agenda-status">Expected income</span>
      </li>
    ) },
  ];
  // Connected accounts may have no recurring bill before payday: the row goes, and a note says so.
  if (!hasBill(s)) agenda.splice(agenda.findIndex(item => item.key === 'bill'), 1);
  if (s.plaid) agenda.sort((a, b) => (days[a.key] ?? 0) - (days[b.key] ?? 0));

  return <section className="overview" aria-labelledby="overview-title">
    {welcome && !touring && <div className="onboard-tip is-welcome" role="note">
      <span className="onboard-tip-text"><i className={`onboard-dot${s.plaid ? ' is-connected' : ''}`} aria-hidden="true" />
        <span>{s.plaid
          ? <><strong>{s.plaid.institution} connected.</strong> Click any dotted financial term to inspect what it means for your numbers, or hover the timeline below.</>
          : <><strong>Exploring Alex’s sample data.</strong> Click any dotted financial term to see how Nudge explains it, or inspect the cash timeline below.</>}</span></span>
      <button type="button" className="onboard-dismiss" onClick={dismissWelcome}>Got it</button>
    </div>}
    <div className="overview-heading">
      <h1 id="overview-title">Your money at a glance</h1>
      <p className="fine">{result ? `After ${simulated(s)} payment · ${s.paymentDate}` : s.snapshot} · {s.plaid ? s.plaid.institution : <>{s.person}’s demo accounts</>}
        {!study().active && <> · <button type="button" className="tour-replay" onClick={() => setTouring(true)}>Take the tour</button></>}</p>
    </div>

    <section className="overview-attention" aria-labelledby="attention-title" data-tour="attention">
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
        <button type="button" className="btn btn-primary" onClick={openDecision} data-tour="decide">{result ? s.plaid ? 'View result' : 'View demo result' : 'Review decision'} <ArrowRight size={18} aria-hidden /></button>
      </div>
    </section>

    <section className="overview-accounts" aria-labelledby="accounts-title" data-tour="accounts">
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
              ? <><Quiet id="afterPayment">Checking after payment</Quiet><span>If paid {s.paymentDate}</span></>
              : <><Quiet id="checking">Checking balance</Quiet><span>{s.plaid ? s.plaid.balance : 'Current balance'}</span></>}</td>
            <td className="account-amount"><span className="num">{money(result ? result.afterPayment : s.checking)}</span></td>
          </tr>
          <tr>
            <th scope="row"><div className="overview-identity"><CreditCard className="overview-icon" aria-hidden /><div><strong>{s.cardName}</strong><span>{result ? `Original statement: ${money(s.statement)}` : note ? note.card : 'From Chase card statement'}</span></div></div></th>
            <td className="account-context" data-tour="terms">{result ? <T id="unpaid">Statement left unpaid</T> : <T id="statement">Statement amount due</T>}<span>{result?.remaining === 0 ? `Cleared in this ${here}` : `Due ${s.dueDate}`}</span></td>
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

    <section className="overview-upcoming" aria-labelledby="upcoming-title" data-tour="upcoming">
      <h2 id="upcoming-title">Upcoming activity</h2>
      <ol className="overview-agenda">
        {agenda.map(item => item.row)}
      </ol>
      {!hasBill(s) && <p className="fine agenda-note">No recurring bills were found before payday. Other spending isn’t included.</p>}
    </section>
    <CashOutlookRibbon s={s} bill={bill} primary={primary} goalSet={state.goalSet}
      hoveredDay={hoveredDay} onHover={day => { if (day !== null) dismissWelcome(); setHoveredDay(day); }}
      onAdjust={paid === null ? () => { dispatch({ type: 'show-discovery' }); dispatch({ type: 'open-workspace' }); } : null} />
    {connecting && <PlaidConnect mock={plaidMock} replacing={!!state.plaid?.decisions.length} onClose={() => setConnecting(false)}
      onConnect={session => { setConnecting(false); dispatch({ type: 'plaid-connect', session }); }}
      onUseSample={() => { setConnecting(false); if (s.plaid) dispatch({ type: 'plaid-leave' }); }} />}
    {touring && !connecting && <Tour steps={TOUR} onClose={endTour} />}
  </section>;
}
