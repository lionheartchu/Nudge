import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Bank, CalendarBlank, CreditCard } from '@phosphor-icons/react';
import { bufferPayment, demo, money, outcome } from '../model';
import { demoAccounts } from './fixtures';
import { FlowCard } from './parts';
import { record, recordViewChoice, secondaryViewOrder } from './study';
import '../styles/views-study.css';
import { shortDate, today } from '../dates';

// SECONDARY #19: does a unified view help people answer a cross-account question better than separate
// account screens? Both views show the same facts from the shared model (no new numbers). Order is
// counterbalanced per session; the follow-up view is the participant's own choice (the #19 behavior).

type View = 'separate' | 'unified';
const BILL = 'predicted' as const; // the phone bill counts, as on the Overview before any confirmation
const checking = demoAccounts.find(a => a.type === 'checking')!;
const card = demoAccounts.find(a => a.type === 'credit')!;

interface Task { id: string; question: string; options: string[]; correct: string }
const tasks: Task[] = [
  { id: 'pay-in-full', question: `Alex wants to pay the full credit card statement on ${demo.paymentDate}. Would his checking stay above $0 until payday on ${demo.payday}?`,
    options: ['Yes', 'No'], correct: outcome(demo.statement, BILL).projected >= 0 ? 'Yes' : 'No' },
  { id: 'keep-buffer', question: `What’s the most Alex can pay on ${demo.paymentDate} and still keep ${money(demo.goal)} in checking before payday?`,
    options: [485, 340, 280, 35].map(money), correct: money(bufferPayment(BILL)) },
  { id: 'minimum-left', question: `If Alex pays only the minimum, how much of the statement is left unpaid after ${demo.dueDate}?`,
    options: [demo.statement, demo.statement - demo.minimum, demo.minimum, 0].map(money), correct: money(demo.statement - demo.minimum) },
];

const viewName = (view: View) => (view === 'separate' ? 'Separate account screens' : 'Nudge overview');

function SeparateView() {
  const [tab, setTab] = useState<'checking' | 'card'>('checking');
  return <div className="vs-frame">
    <div className="vs-tabs" role="tablist" aria-label="Accounts, one at a time">
      <button type="button" role="tab" aria-selected={tab === 'checking'} onClick={() => setTab('checking')}><Bank size={18} aria-hidden /> Checking ••{checking.mask}</button>
      <button type="button" role="tab" aria-selected={tab === 'card'} onClick={() => setTab('card')}><CreditCard size={18} aria-hidden /> Credit card ••{card.mask}</button>
    </div>
    {tab === 'checking'
      ? <dl className="vs-rows" role="tabpanel" aria-label="Checking">
          <div><dt>Available balance</dt><dd>{money(demo.checking)}</dd></div>
          <div><dt>Upcoming: phone bill (expected from past bills)</dt><dd>about {money(demo.phoneBill)} · {demo.phoneDate}</dd></div>
          <div><dt>Next payroll deposit</dt><dd>{demo.payday}</dd></div>
        </dl>
      : <dl className="vs-rows" role="tabpanel" aria-label="Credit card">
          <div><dt>Statement balance</dt><dd>{money(demo.statement)}</dd></div>
          <div><dt>Minimum payment</dt><dd>{money(demo.minimum)}</dd></div>
          <div><dt>Payment due</dt><dd>{demo.dueDate}</dd></div>
        </dl>}
    <p className="vs-hint">Each account is on its own screen, like separate banking apps. Switch tabs to see the other one.</p>
  </div>;
}

function UnifiedView() {
  return <div className="vs-frame">
    <p className="vs-label">All accounts</p>
    <dl className="vs-rows">
      <div><dt><Bank size={18} aria-hidden /> Checking ••{checking.mask}</dt><dd>{money(demo.checking)}</dd></div>
      <div><dt><CreditCard size={18} aria-hidden /> Credit card ••{card.mask} · statement</dt><dd>{money(demo.statement)} · minimum {money(demo.minimum)}</dd></div>
    </dl>
    <p className="vs-label"><CalendarBlank size={16} aria-hidden /> Coming up before payday</p>
    <ol className="vs-timeline">
      <li><strong>{demo.phoneDate}</strong> Phone bill, about {money(demo.phoneBill)} (expected from past bills)</li>
      <li><strong>{demo.dueDate}</strong> Card payment due</li>
      <li><strong>{demo.payday}</strong> Payday</li>
    </ol>
  </div>;
}

export function ViewStudy({ onBack, onSkip, onDone }: { onBack: () => void; onSkip: () => void; onDone: () => void }) {
  const order = useRef(secondaryViewOrder()).current;
  const [round, setRound] = useState(0); // 0, 1: assigned views · 2: choice · 3: chosen view · 4: done
  const [chosen, setChosen] = useState<View | null>(null);
  const [answer, setAnswer] = useState<string | null>(null);
  const started = useRef(0);
  const loggedRound = useRef(-1); // StrictMode runs effects twice in development; log each round once
  const roundNo = round === 3 ? 3 : round + 1;
  const view: View | null = round < 2 ? order[round] : round === 3 ? chosen : null;
  const task = round < 2 ? tasks[round] : round === 3 ? tasks[2] : null;

  useEffect(() => {
    if (!view || !task) return;
    started.current = performance.now();
    setAnswer(null);
    if (loggedRound.current === round) return;
    loggedRound.current = round;
    record('view_task_started', 'secondary', { view, task: task.id, round: roundNo });
  }, [round]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = () => {
    if (!view || !task || answer === null) return;
    record('view_task_answered', 'secondary', {
      view, task: task.id, round: roundNo, correct: answer === task.correct, ms: Math.round(performance.now() - started.current), chosen: round === 3,
    });
    setRound(round === 3 ? 4 : round + 1);
  };
  const choose = (next: View) => { recordViewChoice(next, { task: tasks[2].id, order: order.join('>') }); setChosen(next); setRound(3); };

  if (round === 2) return <FlowCard onBack={onBack} actions={<button type="button" className="btn btn-quiet" onClick={onSkip}>Skip to Nudge</button>}>
    <p className="link-phase">Quick study · 3 of 3</p>
    <h1 className="link-title">One more question. Which view would you like to use?</h1>
    <p>You’ve tried both. Pick the one you’d rather use to answer the last question.</p>
    <div className="vs-choice">
      {(['separate', 'unified'] as View[]).map(item => <button key={item} type="button" className="btn btn-secondary btn-large" onClick={() => choose(item)}>{viewName(item)}</button>)}
    </div>
  </FlowCard>;

  if (round === 4 || !view || !task) return <FlowCard actions={<button type="button" className="btn btn-primary btn-large" onClick={onDone}>Continue to Nudge <ArrowRight size={20} aria-hidden /></button>}>
    <p className="link-phase">Quick study</p>
    <h1 className="link-title">Thanks, that’s it.</h1>
    <p>Next, you’ll see Alex’s full overview in Nudge, still with fictional sample data.</p>
  </FlowCard>;

  return <FlowCard wide onBack={round === 0 ? onBack : undefined}
    actions={<>
      <button type="button" className="btn btn-quiet" onClick={onSkip}>Skip to Nudge</button>
      <button type="button" className="btn btn-primary btn-large" disabled={answer === null} onClick={submit}>Submit answer <ArrowRight size={20} aria-hidden /></button>
    </>}>
    <p className="link-phase">Quick study · {round === 3 ? 3 : round + 1} of 3 · {viewName(view)}</p>
    <h1 className="link-title">{task.question}</h1>
    <p className="fine">Today is {shortDate(today())}. Alex’s fictional sample accounts are below.</p>
    {view === 'separate' ? <SeparateView /> : <UnifiedView />}
    <fieldset className="vs-answers">
      <legend className="sr-only">Your answer</legend>
      {task.options.map(option => <label key={option} className={answer === option ? 'vs-answer is-on' : 'vs-answer'}>
        <input type="radio" name={`task-${task.id}`} value={option} checked={answer === option} onChange={() => setAnswer(option)} /> {option}
      </label>)}
    </fieldset>
  </FlowCard>;
}
