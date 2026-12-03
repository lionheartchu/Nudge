import { useId, type ReactNode } from 'react';
import { ArrowRight } from '@phosphor-icons/react';
import { money, outcome, scenarios, signed } from '../model';
import { lastRecord, scenarioOf, type Action, type Revisit as Answers, type State } from '../flow';
import { BufferSetting } from '../components/BufferSetting';
import { ReasonList } from './Dashboard';
import '../styles/discovery.css';

// One check-in question: a legend and equal choice chips. Nothing is preselected.
function Question<K extends keyof Answers>({ name, legend, options, state, dispatch, children }: {
  name: K; legend: ReactNode; options: [NonNullable<Answers[K]>, string][]; state: State; dispatch: (a: Action) => void; children?: ReactNode;
}) {
  const id = useId();
  const value = state.revisit[name];
  return <li className={`checkin-item${value ? ' is-answered' : ''}`}>
    <fieldset>
      <legend>{legend}</legend>
      <div className="chip-row">{options.map(([option, label]) => <label key={option} className={`chip${value === option ? ' is-on' : ''}`}>
        <input type="radio" name={id} checked={value === option} onChange={() => dispatch({ type: 'revisit', answer: { [name]: option } as Partial<Answers> })} />{label}
      </label>)}</div>
    </fieldset>
    {children}
  </li>;
}

// Try next month (MVP plan §6): an explicit switch to the independent November snapshot. Confirm what happened
// to last month's unpaid part, how the buffer felt, whether the phone bill repeats, and optionally predict before
// looking. Then October and November side by side, and the November decision. Nothing is reused as the answer.
export function Revisit({ state, dispatch }: { state: State; dispatch: (a: Action) => void }) {
  const s = scenarioOf(state);
  const oct = scenarios.oct;
  const previous = lastRecord(state, 'oct');
  const answers = state.revisit;
  const full = outcome(s.statement, state.bill, s);
  const fits = !full.shortfall && full.vsGoal >= 0;
  const owner = state.goalSet ? 'your' : 'a';
  const rows: [string, string, string][] = [
    ['Checking', money(oct.checking), money(s.checking)],
    ['Statement', `${money(oct.statement)} · due ${oct.dueDate}`, `${money(s.statement)} · due ${s.dueDate}`],
    ['Minimum payment', money(oct.minimum), money(s.minimum)],
    ['Phone bill', `${money(oct.phoneBill)} · ${oct.phoneDate}`, `${money(s.phoneBill)} · ${s.phoneDate}`],
    ['Payday', oct.payday, s.payday],
  ];

  return <section className="revisit" aria-labelledby="revisit-title">
    <p className="snapshot fine">{s.snapshot} · {s.person}’s demo accounts · New sample month</p>
    <h1 id="revisit-title" className="h-large">November check-in</h1>
    <p className="lede">{previous ? 'Before comparing, a few quick questions about how October went. Each one is optional.' : 'No saved decisions yet, so this compares November on its own.'}</p>
    <div className="revisit-layout">
      <ol className="checkin">
        {previous && (previous.remaining > 0
          ? <Question name="paidRest" state={state} dispatch={dispatch}
            legend={<>Last month, <span className="num">{money(previous.remaining)}</span> was left after your <span className="num">{money(previous.payment)}</span> payment. Did you pay it after payday?</>}
            options={[['paid', 'Yes, I paid it'], ['not-yet', 'Not yet']]}>
            {answers.paidRest && <p className="fine checkin-note">{answers.paidRest === 'paid' ? 'Noted. Nudge doesn’t record payments on its own.' : 'It may show on November’s statement. Interest isn’t estimated here.'}</p>}
          </Question>
          : <li className="checkin-item is-answered"><p>Last month you paid the full <span className="num">{money(previous.statement)}</span> statement.</p></li>)}
        {previous && <Question name="feeling" state={state} dispatch={dispatch}
          legend={<>In October you kept <span className="num">{signed(previous.projected)}</span> before payday. How did that feel?</>}
          options={[['enough', 'Enough'], ['tight', 'Too tight'], ['more', 'More than I needed']]}>
          {(answers.feeling === 'tight' || answers.feeling === 'more') && <BufferSetting scenario={s} set={state.goalSet} label="New cash buffer" onSave={goal => dispatch({ type: 'goal', goal })} />}
        </Question>}
        <Question name="bill" state={state} dispatch={dispatch}
          legend={<>Phone bill, about <span className="num">{money(s.phoneBill)}</span> around {s.phoneDate}. Same as last month?</>}
          options={[['same', 'Yes, same'], ['not', 'Not this month']]} />
        <Question name="prediction" state={state} dispatch={dispatch}
          legend={<>Before you look: can you pay November’s <span className="num">{money(s.statement)}</span> statement in full and still keep {owner} <span className="num">{money(s.goal)}</span> buffer? <span className="fine">Optional</span></>}
          options={[['yes', 'Yes'], ['no', 'No'], ['unsure', 'Not sure']]}>
          {answers.prediction && <p className="checkin-reveal" aria-live="polite"><strong>{fits ? 'Yes.' : 'No.'}</strong> <span className="num">{money(s.checking)} − {money(s.statement)}{state.bill === 'rejected' ? '' : ` − ${money(s.phoneBill)}`} = {signed(full.projected)}</span>, {full.vsGoal === 0 ? 'exactly' : full.vsGoal > 0 ? `${money(full.vsGoal)} above` : `${money(-full.vsGoal)} short of`} {owner} {money(s.goal)} buffer.</p>}
        </Question>
      </ol>
      <aside className="revisit-context">
        <h2 className="h-small">What changed</h2>
        <table className="month-compare">
          <thead><tr><th scope="col"><span className="sr-only">Item</span></th><th scope="col">October</th><th scope="col">November</th></tr></thead>
          <tbody>{rows.map(([label, a, b]) => <tr key={label}><th scope="row">{label}</th><td className="num">{a}</td><td className={`num${a !== b ? ' changed' : ''}`}>{b}</td></tr>)}</tbody>
        </table>
        {previous && <section className="last-time" aria-labelledby="revisit-reason-title">
          <h2 id="revisit-reason-title" className="h-small">Your October reason</h2>
          <ReasonList record={previous} />
        </section>}
      </aside>
    </div>
    <div className="revisit-actions">
      <button type="button" className="btn btn-primary btn-large" onClick={() => dispatch({ type: 'revisit-done' })}>Continue to November <ArrowRight size={20} aria-hidden /></button>
    </div>
  </section>;
}
