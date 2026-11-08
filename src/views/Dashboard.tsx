import { ArrowRight, CalendarCheck, CheckCircle, Warning } from '@phosphor-icons/react';
import { demo, insight, money, outcome, signed } from '../model';
import type { Action, State } from '../flow';
import { LearnScope, T } from '../components/Tip';
import type { TermId } from '../learn';
import { PhoneBill } from '../components/PhoneBill';
import '../styles/discovery.css';

type Tone = 'chase' | 'derived' | 'predicted' | 'confirmed';
const SourceTag = ({ tone, children }: { tone: Tone; children: string }) => <span className={`src src-${tone}`}>{children}</span>;

const timeline: { date: string; label: string; term?: TermId; tone: string }[] = [
  { date: demo.paymentDate, label: 'Card payment', tone: 'plain' },
  { date: demo.phoneDate, label: 'Phone bill', term: 'predicted', tone: 'bill' },
  { date: demo.dueDate, label: 'Card due', term: 'due', tone: 'due' },
  { date: demo.payday, label: 'Payday', term: 'payday', tone: 'pay' },
];

export function Dashboard({ state, dispatch }: { state: State; dispatch: (a: Action) => void }) {
  const { bill, paid } = state;
  const view = insight(bill);
  const full = view.full;
  const after = paid !== null ? outcome(paid, bill) : null;

  return <section className={after ? 'dash' : 'dash dash-discovery'}>
    <p className="snapshot fine">{demo.snapshot} · {demo.person}’s demo accounts</p>
    <div className="dash-main">
      {after ? <article className="hero hero-done" aria-live="polite">
        <h1 className="h-large"><CheckCircle size={28} weight="fill" className="done-mark" aria-hidden /> Demo payment of {money(after.payment)} completed</h1>
        <dl className="outcomes">
          <div><dt><T id="checking">Checking</T> now</dt><dd className="num">{money(after.afterPayment)}</dd></div>
          <div><dt><T id="projected">Projected cash before payday</T></dt><dd className="num">{signed(after.projected)}</dd></div>
          <div><dt><T id="unpaid">Statement left unpaid</T></dt><dd className="num">{money(after.remaining)}</dd></div>
        </dl>
        {after.remaining > 0 && <p className="fine"><T id="interest">Interest</T> may apply, depending on your card’s <T id="apr">APR</T> and terms. Nudge doesn’t estimate interest or fees.</p>}
        <div className="reminder">
          <span className="reminder-icon"><CalendarCheck size={24} aria-hidden /></span>
          <span><strong>Review after payday</strong><span>{state.reminder ? `Saved in this demo for ${demo.payday}. It is not a real notification.` : `Look at what’s left on ${demo.payday}.`}</span></span>
          <button type="button" className="btn btn-secondary" aria-pressed={state.reminder} onClick={() => dispatch({ type: 'reminder' })}>{state.reminder ? 'Remove' : 'Add reminder'}</button>
        </div>
      </article> : <article className={`hero hero-${view.tone}`}>
        <h1 className="h-large">{full.shortfall
          ? <>Paying in full could leave you <span className="bad">{money(-full.projected)} short.</span></>
          : <>Paying in full leaves {money(full.projected)} before payday.</>}</h1>
        <p className="lede">{full.shortfall
          ? <>Your {bill === 'predicted' ? 'predicted' : 'confirmed'} {money(demo.phoneBill)} <T id="predicted">phone bill</T> falls on {demo.phoneDate}, before <T id="payday">payday</T>.</>
          : <>You excluded the phone bill. A full payment would still leave {money(-full.vsGoal)} less than your {money(demo.goal)} <T id="buffer">cash goal</T>.</>}</p>
        {full.shortfall && <p className="finding-warning"><Warning size={18} aria-hidden /><span>A <T id="shortfall">shortfall</T> could mean an <T id="overdraft">overdraft</T>.</span></p>}
        <button type="button" className="btn btn-primary btn-large" onClick={() => dispatch({ type: 'open-workspace' })}>Explore my options <ArrowRight size={20} aria-hidden /></button>
      </article>}
      <ol className="timeline" aria-label="Dates that matter">
        {timeline.map(item => <li key={item.label} className={`tl tl-${item.tone}${item.label === 'Phone bill' && bill === 'rejected' ? ' tl-off' : ''}`}>
          <span className="tl-dot" aria-hidden /><strong>{item.date}</strong>
          <span>{item.term ? <T id={item.term}>{item.label}</T> : item.label}{item.label === 'Phone bill' && bill === 'rejected' ? ' (removed)' : ''}</span>
        </li>)}
      </ol>
    </div>
    {after ? <aside className="evidence" aria-label="Original calculation context">
      <h2 className="h-small">What this used</h2>
      <details className="original-context disclosure">
        <summary>Original demo snapshot</summary>
        <LearnScope value={{ completed: false, payment: demo.statement }}>
          <p className="fine">{demo.snapshot} · before the simulated payment</p>
          <ul>
            <li><p><T id="checking">Checking</T>: {money(demo.checking)}</p><SourceTag tone="chase">From Chase checking</SourceTag></li>
            <li><p><T id="statement">Statement</T>: {money(demo.statement)} · due {demo.dueDate}</p><SourceTag tone="chase">From the card statement</SourceTag></li>
            <li><p>{bill === 'rejected' ? 'No phone bill included.' : `Phone bill: about ${money(demo.phoneBill)} on ${demo.phoneDate}.`}</p><SourceTag tone={bill === 'predicted' ? 'predicted' : 'confirmed'}>{bill === 'predicted' ? 'Predicted from past transactions' : bill === 'confirmed' ? 'Confirmed by you' : 'Removed by you'}</SourceTag></li>
            <li><p>Payday: {demo.payday}</p><SourceTag tone="chase">From payroll deposits</SourceTag></li>
          </ul>
        </LearnScope>
      </details>
    </aside> : <aside className="evidence" aria-label="What Nudge noticed and where it came from">
      <h2 className="h-small">Your starting point</h2>
      <dl className="starting-values">
        <div><dt><T id="checking">Checking</T> today<SourceTag tone="chase">Chase checking · demo</SourceTag></dt><dd className="num">{money(demo.checking)}</dd></div>
        <div><dt><T id="statement">Statement</T> due {demo.dueDate}<SourceTag tone="chase">Chase card statement · demo</SourceTag></dt><dd className="num">{money(demo.statement)}</dd></div>
      </dl>
      <PhoneBill bill={bill} onChange={next => dispatch({ type: 'bill', bill: next })} />
      <details className="disclosure calculation-context">
        <summary>Sources &amp; calculation</summary>
        <ul>
          <li><p>Your usual <T id="infull">full payment</T> is inferred from demo card history.</p><SourceTag tone="chase">Chase credit card history</SourceTag></li>
          <li><p><T id="minimum">Minimum payment</T>: {money(demo.minimum)} · <T id="due">due</T> {demo.dueDate}.</p><SourceTag tone="chase">Chase card statement</SourceTag></li>
          <li><p><T id="payday">Payday</T>: {demo.payday}.</p><SourceTag tone="chase">Payroll deposits</SourceTag></li>
          <li><p><T id="projected">Projected cash before payday</T> if you pay in full:</p><p className="calc num">{money(demo.checking)} − {money(demo.statement)}{bill === 'rejected' ? '' : ` − ${money(demo.phoneBill)}`} = {signed(full.projected)}</p><SourceTag tone="derived">Calculated from the figures above</SourceTag></li>
        </ul>
      </details>
    </aside>}
    {after && <p className="dashboard-note fine">Simulated result · No money moved.</p>}
  </section>;
}
