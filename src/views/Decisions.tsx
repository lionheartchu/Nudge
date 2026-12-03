import { useId, useState } from 'react';
import { ArrowRight, CheckCircle, NotePencil, Trash } from '@phosphor-icons/react';
import { money, signed } from '../model';
import { nextMonth, reasonTags, type ReasonTag } from '../data';
import { recordsOf, type Action, type DecisionRecord, type State } from '../flow';
import { ReasonList } from './Dashboard';
import '../styles/discovery.css';

const feelingText = { enough: 'the buffer felt like enough', tight: 'the buffer felt too tight', more: 'the buffer was more than you needed' } as const;

function ReasonEditor({ record, onSave, onCancel }: { record: DecisionRecord; onSave: (reasons: ReasonTag[], note: string) => void; onCancel: () => void }) {
  const [reasons, setReasons] = useState<ReasonTag[]>(record.reasons);
  const [note, setNote] = useState(record.note);
  const id = useId();
  return <form className="record-reason" onSubmit={event => { event.preventDefault(); onSave(reasons, note); }}>
    <fieldset>
      <legend>Why this amount? <span className="fine">Optional</span></legend>
      <div className="chip-row">{reasonTags.filter(tag => record.phoneBill > 0 || tag !== 'Phone bill before payday').map(tag => <label key={tag} className={`chip${reasons.includes(tag) ? ' is-on' : ''}`}>
        <input type="checkbox" checked={reasons.includes(tag)} onChange={() => setReasons(list => (list.includes(tag) ? list.filter(t => t !== tag) : [...list, tag]))} />{tag}
      </label>)}</div>
    </fieldset>
    <label className="reason-input" htmlFor={id}><span>In your own words</span><input id={id} type="text" maxLength={140} value={note} onChange={event => setNote(event.target.value)} /></label>
    <div className="record-actions">
      <button type="submit" className="btn btn-secondary btn-small">Save reason</button>
      <button type="button" className="btn btn-quiet btn-small" onClick={onCancel}>Cancel</button>
    </div>
  </form>;
}

function Record({ record, dispatch }: { record: DecisionRecord; dispatch: (a: Action) => void }) {
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const headingId = useId();
  const buffer = `${record.goalSet ? 'your' : 'a'} ${money(record.goal)} buffer`;
  const vsGoal = record.projected - record.goal;
  return <article className="decision-record" aria-labelledby={headingId}>
    <header className="record-head">
      <p className="record-month">{record.snapshot.replace(/ \d+,/, '')}</p>
      <span className="record-status"><CheckCircle size={16} weight="fill" aria-hidden /> Simulated payment · {record.paymentDate}</span>
    </header>
    <h2 id={headingId} className="record-title">Paid <span className="num">{money(record.payment)}</span> of the <span className="num">{money(record.statement)}</span> statement</h2>
    <dl className="outcomes record-figures">
      <div><dt>Cash before payday</dt><dd className={`num${vsGoal >= 0 ? ' good' : ''}`}>{signed(record.projected)}</dd><span className="fine">{vsGoal === 0 ? `Kept ${buffer}` : vsGoal > 0 ? `${money(vsGoal)} above ${buffer}` : `${money(-vsGoal)} under ${buffer}`}</span></div>
      <div><dt>Statement left unpaid</dt><dd className="num">{money(record.remaining)}</dd><span className="fine">{record.remaining === 0 ? 'Statement cleared' : record.followUp === 'paid' ? `You paid it after payday, ${record.payday}` : record.followUp === 'not-yet' ? 'Not paid yet, you said' : 'Carries to next month’s statement'}</span></div>
      <div><dt>Phone bill</dt><dd className="num">{record.bill === 'rejected' || !record.phoneBill ? '—' : money(record.phoneBill)}</dd><span className="fine">{!record.phoneBill ? 'None found before payday' : record.bill === 'rejected' ? 'Excluded by you' : record.bill === 'confirmed' ? 'Confirmed by you' : 'Predicted, included'}</span></div>
    </dl>
    <section className="record-section" aria-label="Your reason">
      <h3>Your reason</h3>
      {editing
        ? <ReasonEditor record={record} onCancel={() => setEditing(false)} onSave={(reasons, note) => { dispatch({ type: 'reasons', id: record.id, reasons, note }); setEditing(false); }} />
        : <><ReasonList record={record} />
          <button type="button" className="btn btn-quiet btn-small" onClick={() => setEditing(true)}><NotePencil size={16} aria-hidden /> {record.reasons.length || record.note ? 'Edit reason' : 'Add a reason'}</button></>}
    </section>
    {record.feeling && <p className="fine record-followup">In the next check-in you said {feelingText[record.feeling]}.</p>}
    <footer className="record-foot">
      <span className="fine">Applies to this decision only.</span>
      {deleting
        ? <span className="record-confirm" role="group" aria-label="Confirm delete">
          <span className="fine">Delete this record? The simulated payment isn’t undone.</span>
          <button type="button" className="btn btn-quiet btn-small danger" onClick={() => dispatch({ type: 'delete-record', id: record.id })}>Delete</button>
          <button type="button" className="btn btn-quiet btn-small" onClick={() => setDeleting(false)}>Keep</button>
        </span>
        : <button type="button" className="btn btn-quiet btn-small" onClick={() => setDeleting(true)}><Trash size={16} aria-hidden /> Delete</button>}
    </footer>
  </article>;
}

// My decisions: the simulated decisions saved on this device, newest first, with what was chosen, why, and what
// is still open. Reasons can be added or edited; deleting a record never undoes the simulated payment.
export function Decisions({ state, dispatch }: { state: State; dispatch: (a: Action) => void }) {
  const records = [...recordsOf(state)].reverse();
  const canTryNext = state.paid !== null && !state.plaid && nextMonth[state.month] !== null;
  return <section className="decisions" aria-labelledby="decisions-title">
    <p className="snapshot fine">{state.plaid ? `${state.plaid.scenario.plaid?.institution} · Kept for this connection only` : 'Saved in this browser · Demo decisions'}</p>
    <h1 id="decisions-title" className="h-large">My decisions</h1>
    <p className="lede">What you chose, why, and what’s still open.</p>
    {records.length === 0
      ? <div className="decisions-empty">
        <p>No saved decisions yet.</p>
        <p className="fine">A decision is saved when you simulate a payment.</p>
        <button type="button" className="btn btn-secondary" onClick={() => dispatch({ type: 'show-discovery' })}>Go to the card decision</button>
      </div>
      : <div className="decision-list">{records.map(record => <Record key={record.id} record={record} dispatch={dispatch} />)}</div>}
    {canTryNext && <div className="decisions-next">
      <div><p className="h-small">Next month</p><p className="fine">See how November compares, using what you decided here.</p></div>
      <button type="button" className="btn btn-primary" onClick={() => dispatch({ type: 'next-month' })}>Try next month <ArrowRight size={18} aria-hidden /></button>
    </div>}
  </section>;
}
