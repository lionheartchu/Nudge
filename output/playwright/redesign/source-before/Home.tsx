import { useState, type ReactNode } from 'react';
import { accounts, calculation, checkMoneyInput, discovery, money, nextMonth, outcome, signedMoney, standingText, weekFor } from '../data';
import { useDemo } from '../demo';
import { clearSaved, type DecisionRecord } from '../state';
import {
  AmountField, AppHeader, BottomNavigation, Disclosure, Eyebrow, IconCircle, ListRow, MoneyText, PrimaryButton, PrototypeTag,
  RoundedCard, SecondaryButton, SourceTag, Tag, TextButton, WeekStrip,
} from '../components/ui';

export function Home() {
  const { state, monthState, m, d } = useDemo();
  const payment = monthState.payment;
  const headline = payment
    ? (m.statement - payment.amount > 0 ? `Demo payment done. ${money(m.statement - payment.amount)} is still unpaid.` : 'Demo payment done. This statement is paid.')
    : discovery(m, { expected: monthState.expected, expectedAmount: monthState.expectedAmount, goal: state.goal }).headline;
  return <section className="screen screen--home" aria-labelledby="screen-title">
    <AppHeader variant="home" />
    <div className="home-intro">
      <p className="current-date">{d.long} · {accounts.person}</p>
      <h1 id="screen-title" tabIndex={-1}><MoneyText>{headline}</MoneyText></h1>
    </div>
    <RoundedCard variant="sheet" className="home-sheet">
      <div className="home-content">
        {payment ? <ReturnSummary /> : <><Discovery /><Evidence /></>}
        <Decisions />
        <DemoControls />
      </div>
      <BottomNavigation />
    </RoundedCard>
  </section>;
}

function Discovery() {
  const { state, m, d, inputs, month, nav, monthState } = useDemo();
  const found = discovery(m, inputs);
  const needsCheckIn = month === 'nov' && monthState.recheck.prediction === null;
  return <div className="discovery">
    <div className={`focal focal--${found.tone}`} role="group" aria-labelledby="focal-label">
      <Eyebrow className="focal-eyebrow"><span id="focal-label">If you pay in full</span></Eyebrow>
      <p className="focal-figure"><MoneyText>{found.figure}</MoneyText></p>
      <p className="focal-caption">Projected before payday · {d.payday}</p>
      {found.tone !== 'alert' && <p className="focal-standing"><MoneyText>{standingText(found.full, state.goal)}</MoneyText></p>}
      <p className="focal-clarifier"><MoneyText>{`Not your current balance: checking is ${money(m.checking)} today.`}</MoneyText></p>
    </div>
    <p className="discovery-detail"><MoneyText>{found.detail}</MoneyText></p>
    {found.risk && <p className="discovery-risk">{found.risk}</p>}
    {needsCheckIn
      ? <PrimaryButton onClick={nav.startRecheck}>Start your November check-in</PrimaryButton>
      : <PrimaryButton onClick={() => nav.go('compare')}>Compare my options</PrimaryButton>}
  </div>;
}

function Evidence() {
  const { m, d, inputs } = useDemo();
  const calc = calculation(m, inputs);
  return <section className="evidence" aria-labelledby="evidence-title">
    <h2 id="evidence-title">What this is based on</h2>
    <WeekStrip week={weekFor(m, inputs)} />
    <ul className="evidence-list">
      <EvidenceRow label={accounts.checking} value={money(m.checking)} source={<SourceTag kind="fact">Demo account · {d.today} snapshot</SourceTag>} />
      <EvidenceRow label="Card statement" mark value={money(m.statement)} meta={`Minimum ${money(m.minimum)} · due ${d.due}`} source={<SourceTag kind="fact">Demo statement</SourceTag>} />
      <EvidenceRow label="You usually pay in full" source={<SourceTag kind="inferred">Inferred from your last 3 statements · Demo</SourceTag>} />
      <ExpectedBillRow />
      <EvidenceRow label="Payday" value={d.payday} source={<SourceTag kind="confirmed">Confirmed by you · from your deposits</SourceTag>} />
      <GoalRow />
    </ul>
    <Disclosure summary="How this is calculated" className="calc-disclosure">
      <dl className="calc">
        {calc.lines.map(line => <div key={line.label}><dt>{line.label}</dt><dd><MoneyText>{line.value}</MoneyText></dd></div>)}
        <div className="calc-total"><dt>{calc.total.label}</dt><dd><MoneyText>{calc.total.value}</MoneyText></dd></div>
      </dl>
      <p>{calc.limits}</p>
      <p>Labels show where each item comes from: demo account and statement figures are sample facts; <em>Inferred</em> means Nudge spotted a pattern in sample history and needs your OK; <em>Confirmed</em> and <em>Your setting</em> come from you.</p>
    </Disclosure>
  </section>;
}

function EvidenceRow({ label, value, meta, source, children, mark = false }: { label: string; value?: string; meta?: string; source: ReactNode; children?: ReactNode; mark?: boolean }) {
  return <li className="evidence-row">
    <div className="evidence-main"><span className="evidence-label">{mark && <IconCircle size="xsmall" tone="outline" className="bank-mark" aria-hidden="true"><span /></IconCircle>}{label}{mark && <span className="sr-only"> ({accounts.card})</span>}</span>{value && <span className="evidence-value"><MoneyText>{value}</MoneyText></span>}</div>
    {meta && <p className="evidence-meta"><MoneyText>{meta}</MoneyText></p>}
    <div className="evidence-source">{source}</div>
    {children}
  </li>;
}

// The inferred phone bill: the user confirms it or removes it, and every number recalculates.
function ExpectedBillRow() {
  const { m, d, monthState, month, dispatch } = useDemo();
  const set = (status: 'inferred' | 'confirmed' | 'removed') => dispatch({ type: 'set-expected', month, status });
  const amount = money(monthState.expectedAmount);
  if (monthState.expected === 'removed') return <EvidenceRow label={m.expectedName} value="Not this month" meta={`Usually about ${amount} around ${d.expected}`}
    source={<SourceTag kind="confirmed">Removed by you for this month</SourceTag>}>
    <TextButton onClick={() => set('inferred')}>Undo</TextButton>
  </EvidenceRow>;
  if (monthState.expected === 'confirmed') return <EvidenceRow label={m.expectedName} value={`about ${amount}`} meta={`Around ${d.expected}, before payday`}
    source={<SourceTag kind="confirmed">Confirmed by you</SourceTag>}>
    <TextButton onClick={() => set('inferred')}>Change</TextButton>
  </EvidenceRow>;
  return <EvidenceRow label={m.expectedName} value={`about ${amount}`} meta={`Usually posts around ${d.expected}, before payday`}
    source={<SourceTag kind="inferred">Inferred from your last 3 months · Demo</SourceTag>}>
    <div className="confirm-question" role="group" aria-labelledby="bill-question">
      <p id="bill-question">Still coming this month?</p>
      <div className="answer-row">
        <button type="button" className="answer-button" onClick={() => set('confirmed')}>Yes</button>
        <button type="button" className="answer-button" onClick={() => set('removed')}>Not this month</button>
      </div>
    </div>
  </EvidenceRow>;
}

// The one editable place for the cash goal.
function GoalRow() {
  const { state, m, dispatch } = useDemo();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(String(state.goal));
  const [touched, setTouched] = useState(false);
  const check = checkMoneyInput(text, m.checking, `your ${money(m.checking)} checking balance`);
  if (!editing) return <EvidenceRow label="Cash goal before payday" value={money(state.goal)} source={<SourceTag kind="setting">Your setting</SourceTag>}>
    <TextButton onClick={() => { setText(String(state.goal)); setTouched(false); setEditing(true); }} aria-label={`Edit cash goal, now ${money(state.goal)}`}>Edit</TextButton>
  </EvidenceRow>;
  return <li className="evidence-row evidence-row--editing">
    <form className="inline-form" onSubmit={event => { event.preventDefault(); setTouched(true); if (check.ok) { dispatch({ type: 'set-goal', goal: check.amount }); setEditing(false); } }}>
      <AmountField id="goal-input" label="Cash goal before payday" value={text} onChange={value => { setText(value); setTouched(true); }}
        hint="How much you want left in checking before payday." error={touched && !check.ok ? check.message : null} autoFocus />
      <div className="inline-actions">
        <button type="submit" className="answer-button answer-button--primary">Save goal</button>
        <button type="button" className="answer-button" onClick={() => setEditing(false)}>Cancel</button>
      </div>
    </form>
  </li>;
}

// S5: the completed demo payment, what is still unpaid, and the follow-up.
function ReturnSummary() {
  const { state, monthState, m, d, inputs, month, nav, dispatch } = useDemo();
  const payment = monthState.payment!;
  const o = outcome(m, inputs, payment.amount);
  const record = state.decisions.find(item => item.month === month) ?? null;
  const next = nextMonth[month];
  return <div className="return-summary">
    <div className="focal focal--done" role="group" aria-labelledby="done-label">
      <Eyebrow className="focal-eyebrow"><span id="done-label">Demo payment completed</span></Eyebrow>
      <p className="focal-figure"><MoneyText>{`${money(payment.amount)} paid`}</MoneyText></p>
      <p className="focal-caption">{accounts.checking} to {accounts.card} · {payment.day}</p>
    </div>
    <ul className="balance-list">
      <li><ListRow label="Still unpaid on this statement" detail={o.billLeft > 0 ? 'May accrue interest, depending on your card’s terms' : 'Nothing left on this statement'} trailing={money(o.billLeft)} className={o.billLeft > 0 ? 'is-emphasis' : ''} /></li>
      <li><ListRow label="Checking after payment" detail={`Was ${money(m.checking)} on ${d.today}`} trailing={money(o.cashAfterPayment)} /></li>
      <li><ListRow label="Projected before payday" detail={inputs.expected === 'removed' ? `${d.payday} · no phone bill this month` : `After your ${m.expectedName.toLowerCase()} · ${d.payday}`} trailing={signedMoney(o.projected)} /></li>
    </ul>
    {record?.nextStep && <div className={`follow-up ${record.nextStep.done ? 'is-done' : ''}`}>
      <div><p className="follow-up-label">{record.nextStep.done ? 'Done' : 'Next step'}</p><p className="follow-up-title">{record.nextStep.label} · {record.nextStep.due}</p></div>
      <TextButton onClick={() => dispatch({ type: 'update-record', id: record.id, patch: { nextStep: { ...record.nextStep!, done: !record.nextStep!.done } } })}>
        {record.nextStep.done ? 'Undo' : 'Mark done'}
      </TextButton>
    </div>}
    <p className="sim-note"><PrototypeTag /> No money moved. These are demo balances, and no reminder will be sent.</p>
    {next && <PrimaryButton onClick={() => { dispatch({ type: 'set-month', month: next }); if (!state.months[next].payment) nav.startRecheck(); }}>Try next month</PrimaryButton>}
  </div>;
}

// "My decisions": what Nudge remembers, editable and deletable (§5).
function Decisions() {
  const { state, monthState } = useDemo();
  const records = [...state.decisions].reverse();
  if (!records.length && !monthState.payment) return null;
  return <section className="decisions" aria-labelledby="decisions-title">
    <h2 id="decisions-title">My decisions</h2>
    {records.length ? records.map(record => <DecisionCard key={record.id} record={record} />) : <p className="empty-note">No saved decisions yet.</p>}
  </section>;
}

const scopeText = { 'this-decision': 'Just this decision', preference: 'My preference going forward' };

function DecisionCard({ record }: { record: DecisionRecord }) {
  const { dispatch, nav } = useDemo();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const reason = record.reasonSaved && (record.reasons.length || record.note)
    ? [record.reasons.join(', '), record.note ? `“${record.note}”` : ''].filter(Boolean).join(' · ')
    : 'No reason saved yet';
  const titleId = `${record.id}-title`;
  return <article className={`decision-card ${record.validity === 'no-longer-applies' ? 'is-inactive' : ''}`} aria-labelledby={titleId}>
    <div className="decision-head">
      <h3 id={titleId}><MoneyText>{`Paid ${money(record.amount)} · ${record.paidOn}`}</MoneyText></h3>
      <Tag>{record.validity === 'active' ? 'Active' : 'No longer applies'}</Tag>
    </div>
    <dl className="decision-fields">
      <div><dt>Choice</dt><dd><MoneyText>{`${money(record.amount)} of a ${money(record.snapshot.statement)} statement · demo payment completed`}</MoneyText></dd></div>
      <div><dt>Your reason</dt><dd className={record.reasonSaved ? '' : 'is-missing'}>{reason}</dd></div>
      <div><dt>Applies to</dt><dd>{scopeText[record.scope]}</dd></div>
      <div><dt>Next step</dt><dd><MoneyText>{record.nextStep ? `${record.nextStep.label} · ${record.nextStep.due}${record.nextStep.done ? ' · done' : ''} (${money(record.snapshot.billLeft)} left unpaid)` : 'None'}</MoneyText></dd></div>
      {record.followUp.feeling && <div><dt>How it went</dt><dd>{{ enough: 'Enough', 'too-tight': 'Too tight', more: 'More than I needed' }[record.followUp.feeling]}</dd></div>}
    </dl>
    <div className="decision-actions">
      <TextButton onClick={() => nav.openRecord(record.id, false)} aria-label={`Edit decision for ${record.paidOn}`}>Edit</TextButton>
      <TextButton onClick={() => dispatch({ type: 'update-record', id: record.id, patch: { validity: record.validity === 'active' ? 'no-longer-applies' : 'active' } })}>
        {record.validity === 'active' ? 'Mark no longer applies' : 'Mark active again'}
      </TextButton>
      <TextButton onClick={() => setConfirmDelete(true)} aria-label={`Delete decision for ${record.paidOn}`}>Delete</TextButton>
    </div>
    {confirmDelete && <div className="inline-confirm" role="group" aria-label="Confirm delete">
      <p>Delete this memory? The demo payment stays; only what Nudge remembers about it is removed.</p>
      <div className="inline-actions">
        <button type="button" className="answer-button answer-button--primary" onClick={() => dispatch({ type: 'delete-record', id: record.id })}>Delete memory</button>
        <button type="button" className="answer-button" onClick={() => setConfirmDelete(false)}>Cancel</button>
      </div>
    </div>}
  </article>;
}

function DemoControls() {
  const { state, month, monthState, dispatch, nav } = useDemo();
  const [confirmReset, setConfirmReset] = useState(false);
  const next = nextMonth[month];
  return <section className="demo-controls" aria-labelledby="demo-title">
    <h2 id="demo-title">Demo</h2>
    <p>Sample data for a fictional person. Your choices are saved in this browser on this device only, not on a server or other devices.</p>
    <div className="demo-buttons">
      {next && !monthState.payment && <SecondaryButton onClick={() => { dispatch({ type: 'set-month', month: next }); if (!state.months[next].payment) nav.startRecheck(); }}>Try next month</SecondaryButton>}
      {month !== 'oct' && <SecondaryButton onClick={() => { dispatch({ type: 'set-month', month: 'oct' }); nav.home(); }}>Back to October</SecondaryButton>}
      <SecondaryButton onClick={() => setConfirmReset(true)}>Reset demo</SecondaryButton>
    </div>
    {confirmReset && <div className="inline-confirm" role="group" aria-label="Confirm reset">
      <p>Reset clears your saved decisions, confirmations, goal changes and demo payments in this browser, and starts again on October 20.</p>
      <div className="inline-actions">
        <button type="button" className="answer-button answer-button--primary" onClick={() => { clearSaved(); dispatch({ type: 'reset' }); setConfirmReset(false); nav.home(); }}>Reset demo</button>
        <button type="button" className="answer-button" onClick={() => setConfirmReset(false)}>Cancel</button>
      </div>
    </div>}
  </section>;
}
