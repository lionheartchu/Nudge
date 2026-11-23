import { ArrowRight, CalendarCheck, CheckCircle, ClockCounterClockwise, Warning } from '@phosphor-icons/react';
import { bufferName, insight, money, outcome, signed } from '../model';
import { nextMonth } from '../data';
import { lastRecord, scenarioOf, type Action, type DecisionRecord, type State } from '../flow';
import { LearnScope, T } from '../components/Tip';
import type { TermId } from '../learn';
import { PhoneBill } from '../components/PhoneBill';
import { BufferSetting } from '../components/BufferSetting';
import '../styles/discovery.css';

type Tone = 'chase' | 'derived' | 'predicted' | 'confirmed';
const SourceTag = ({ tone, children }: { tone: Tone; children: string }) => <span className={`src src-${tone}`}>{children}</span>;

export function ReasonList({ record }: { record: DecisionRecord }) {
  if (!record.reasons.length && !record.note) return <p className="fine">No reason saved.</p>;
  return <div className="reason-list">
    {record.reasons.length > 0 && <ul className="chip-row">{record.reasons.map(r => <li key={r} className="chip chip-static">{r}</li>)}</ul>}
    {record.note && <p className="reason-note">“{record.note}”</p>}
  </div>;
}

// Card decision: the one finding with the dates it depends on and where every figure came from. After a
// simulated payment it becomes the resolution: what was decided, what it leaves, what's still open, and next steps.
export function Dashboard({ state, dispatch }: { state: State; dispatch: (a: Action) => void }) {
  const { bill, paid } = state;
  const s = scenarioOf(state);
  const view = insight(bill, s);
  const full = view.full;
  const after = paid !== null ? outcome(paid, bill, s) : null;
  const record = state.recordId ? state.decisions.find(r => r.id === state.recordId) ?? null : null;
  const previous = state.month === 'nov' ? lastRecord(state, 'oct') : null;
  const buffer = bufferName(s, state.goalSet);
  const owner = state.goalSet ? 'your' : 'a';
  const next = nextMonth[state.month];
  const timeline: { date: string; label: string; term?: TermId; tone: string }[] = [
    { date: s.paymentDate, label: 'Card payment', tone: 'plain' },
    { date: s.phoneDate, label: 'Phone bill', term: 'predicted', tone: 'bill' },
    { date: s.dueDate, label: 'Card due', term: 'due', tone: 'due' },
    { date: s.payday, label: 'Payday', term: 'payday', tone: 'pay' },
  ];

  return <section className={after ? 'dash' : 'dash dash-discovery'}>
    <p className="snapshot fine">{s.snapshot} · {s.person}’s demo accounts</p>
    <div className="dash-main">
      {after ? <article className="hero hero-done" aria-live="polite">
        <h1 className="h-large"><CheckCircle size={28} weight="fill" className="done-mark" aria-hidden /> Demo payment of {money(after.payment)} completed</h1>
        <p className="lede">{record ? 'Saved to My decisions. ' : ''}Simulated only · No money moved.</p>
        <dl className="outcomes">
          <div><dt><T id="checking">Checking</T> now</dt><dd className="num">{money(after.afterPayment)}</dd></div>
          <div><dt><T id="projected">Projected cash before payday</T></dt><dd className={`num${after.vsGoal >= 0 ? ' good' : ''}`}>{signed(after.projected)}</dd><span className="fine">{after.vsGoal === 0 ? `Keeps ${buffer}` : after.vsGoal > 0 ? `${money(after.vsGoal)} above ${buffer}` : `${money(-after.vsGoal)} under ${buffer}`}</span></div>
          <div><dt><T id="unpaid">Statement left unpaid</T></dt><dd className="num">{money(after.remaining)}</dd><span className="fine">{after.remaining > 0 ? 'Carries to next month’s statement' : 'Statement cleared'}</span></div>
        </dl>
        {after.remaining > 0 && <p className="still-open"><strong>Still open:</strong> {money(after.remaining)} of the statement. <T id="interest">Interest</T> may apply, depending on your card’s <T id="apr">APR</T> and terms. Nudge doesn’t estimate interest or fees.</p>}
        <div className="reminder">
          <span className="reminder-icon"><CalendarCheck size={24} aria-hidden /></span>
          <span><strong>Review after payday</strong><span>{state.reminder ? `Saved in this demo for ${s.payday}. It is not a real notification.` : `Look at what’s left on ${s.payday}.`}</span></span>
          <button type="button" className="btn btn-secondary" aria-pressed={state.reminder} onClick={() => dispatch({ type: 'reminder' })}>{state.reminder ? 'Remove' : 'Add reminder'}</button>
        </div>
        {record && <section className="result-reason" aria-labelledby="result-reason-title">
          <h2 id="result-reason-title" className="h-small">Your reason</h2>
          <ReasonList record={record} />
        </section>}
        <div className="result-actions">
          {next && <button type="button" className="btn btn-primary" onClick={() => dispatch({ type: 'next-month' })}>Try next month <ArrowRight size={18} aria-hidden /></button>}
          <button type="button" className={next ? 'btn btn-secondary' : 'btn btn-primary'} onClick={() => dispatch({ type: 'show-decisions' })}>My decisions</button>
        </div>
      </article> : <article className={`hero hero-${view.tone}`}>
        <h1 className="h-large">{full.shortfall
          ? <>Paying in full could leave you <span className="bad">{money(-full.projected)} short.</span></>
          : <>Paying in full leaves {money(full.projected)} before payday.</>}</h1>
        <p className="lede">{full.shortfall
          ? <>Your {bill === 'predicted' ? 'predicted' : 'confirmed'} {money(s.phoneBill)} <T id="predicted">phone bill</T> falls on {s.phoneDate}, before <T id="payday">payday</T>.</>
          : full.vsGoal < 0
            ? <>{bill === 'rejected' ? 'You excluded the phone bill. ' : ''}A full payment would still leave {money(-full.vsGoal)} less than {owner} {money(s.goal)} <T id="buffer">cash buffer</T>.</>
            : <>With the {money(s.phoneBill)} phone bill {bill === 'rejected' ? 'excluded' : 'included'}, that {full.vsGoal === 0 ? 'keeps exactly' : 'stays above'} {owner} {money(s.goal)} <T id="buffer">cash buffer</T>.</>}</p>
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
        <LearnScope value={{ completed: false, payment: s.statement }}>
          <p className="fine">{s.snapshot} · before the simulated payment</p>
          <ul>
            <li><p><T id="checking">Checking</T>: {money(s.checking)}</p><SourceTag tone="chase">From Chase checking</SourceTag></li>
            <li><p><T id="statement">Statement</T>: {money(s.statement)} · due {s.dueDate}</p><SourceTag tone="chase">From the card statement</SourceTag></li>
            <li><p>{bill === 'rejected' ? 'No phone bill included.' : `Phone bill: about ${money(s.phoneBill)} on ${s.phoneDate}.`}</p><SourceTag tone={bill === 'predicted' ? 'predicted' : 'confirmed'}>{bill === 'predicted' ? 'Predicted from past transactions' : bill === 'confirmed' ? 'Confirmed by you' : 'Removed by you'}</SourceTag></li>
            <li><p>Cash buffer: {money(s.goal)}</p><SourceTag tone={state.goalSet ? 'confirmed' : 'predicted'}>{state.goalSet ? 'Set by you' : 'Example amount'}</SourceTag></li>
            <li><p>Payday: {s.payday}</p><SourceTag tone="chase">From payroll deposits</SourceTag></li>
          </ul>
        </LearnScope>
      </details>
    </aside> : <aside className="evidence" aria-label="What Nudge noticed and where it came from">
      {previous && <section className="last-time" aria-labelledby="last-time-title">
        <h2 id="last-time-title" className="h-small"><ClockCounterClockwise size={18} aria-hidden /> Last time</h2>
        <p>In October you paid <strong className="num">{money(previous.payment)}</strong> of <span className="num">{money(previous.statement)}</span> and kept <span className="num">{signed(previous.projected)}</span> before payday.{previous.followUp === 'paid' && previous.remaining > 0 ? ` You told Nudge you paid the ${money(previous.remaining)} after payday.` : ''}</p>
        <ReasonList record={previous} />
      </section>}
      <h2 className="h-small">Your starting point</h2>
      <dl className="starting-values">
        <div><dt><T id="checking">Checking</T> today<SourceTag tone="chase">Chase checking · demo</SourceTag></dt><dd className="num">{money(s.checking)}</dd></div>
        <div><dt><T id="statement">Statement</T> due {s.dueDate}<SourceTag tone="chase">Chase card statement · demo</SourceTag></dt><dd className="num">{money(s.statement)}</dd></div>
      </dl>
      <PhoneBill bill={bill} scenario={s} onChange={next => dispatch({ type: 'bill', bill: next })} />
      <BufferSetting scenario={s} set={state.goalSet} onSave={goal => dispatch({ type: 'goal', goal })} />
      <details className="disclosure calculation-context">
        <summary>Sources &amp; calculation</summary>
        <ul>
          <li><p>Your usual <T id="infull">full payment</T> is inferred from demo card history.</p><SourceTag tone="chase">Chase credit card history</SourceTag></li>
          <li><p><T id="minimum">Minimum payment</T>: {money(s.minimum)} · <T id="due">due</T> {s.dueDate}.</p><SourceTag tone="chase">Chase card statement</SourceTag></li>
          <li><p><T id="payday">Payday</T>: {s.payday}.</p><SourceTag tone="chase">Payroll deposits</SourceTag></li>
          <li><p><T id="projected">Projected cash before payday</T> if you pay in full:</p><p className="calc num">{money(s.checking)} − {money(s.statement)}{bill === 'rejected' ? '' : ` − ${money(s.phoneBill)}`} = {signed(full.projected)}</p><SourceTag tone="derived">Arithmetic from the figures above</SourceTag></li>
        </ul>
      </details>
    </aside>}
  </section>;
}
