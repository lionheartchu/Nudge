import { useState, type ReactNode } from 'react';
import { checkMoneyInput, expectedCost, money, months, outcome, signedMoney, type Inputs, type MonthSnapshot } from '../data';
import { useDemo } from '../demo';
import { lastDecision, type DecisionRecord, type Feeling } from '../state';
import { ActionBar, AmountField, AppHeader, ComparisonCard, MoneyText, PrimaryButton, RoundedCard, TextButton } from '../components/ui';

const feelingText: Record<Feeling, string> = { enough: 'Enough', 'too-tight': 'Too tight', more: 'More than I needed' };

// Reuse the saved, user-confirmed reason against this month's numbers. Never copy last time's amount.
export function reuseExplanation(last: DecisionRecord | null, m: MonthSnapshot, inputs: Inputs) {
  const full = outcome(m, inputs, m.statement);
  const goal = money(inputs.goal);
  const fullNow = full.standing === 'at' ? `still keeps ${goal}` : full.standing === 'above' ? `leaves ${money(full.projected)}, more than your ${goal} goal`
    : full.standing === 'below' ? `leaves ${money(full.projected)}, below your ${goal} goal` : `would leave you ${money(-full.projected)} short`;
  if (!last) return 'No saved decisions yet. This compares this month’s numbers only.';
  if (last.validity !== 'active') return `You marked last month’s decision as no longer applying, so this compares this month’s numbers only. Paying in full ${fullNow}.`;
  if (!last.reasonSaved || (!last.reasons.length && !last.note)) return `Last time you paid ${money(last.amount)}. You didn’t save a reason, so there’s nothing to reuse. This month, paying in full ${fullNow}.`;
  if (last.reasons.includes('Phone bill before payday')) {
    return expectedCost(inputs) > 0
      ? `Last time you kept ${money(last.snapshot.projected)} because your phone bill came before payday. This month the same reason still applies, and paying in full ${fullNow}.`
      : `Last time you kept ${money(last.snapshot.projected)} because your phone bill came before payday. This month you said there’s no phone bill before payday, so that reason doesn’t apply. Paying in full ${fullNow}.`;
  }
  const reason = [last.reasons.join(', '), last.note ? `“${last.note}”` : ''].filter(Boolean).join(' · ');
  return `Last time you paid ${money(last.amount)} because: ${reason}. This month, paying in full ${fullNow}.`;
}

export function Recheck() {
  const { state, dispatch, nav } = useDemo();
  const month = 'nov' as const;
  const m = months[month];
  const monthState = state.months[month];
  const rc = monthState.recheck;
  const inputs: Inputs = { expected: monthState.expected, expectedAmount: monthState.expectedAmount, goal: state.goal };
  const last = lastDecision(state, month);
  const active = last && last.validity === 'active' ? last : null;
  const set = (patch: Partial<typeof rc>) => dispatch({ type: 'set-recheck', month, patch });

  const askLeftover = !!active && active.snapshot.billLeft > 0;
  const askFeeling = !!active;
  const leftoverDone = !askLeftover || rc.leftover !== null;
  const feelingDone = !askFeeling || rc.goalSettled;
  const reuseDone = rc.reuse !== null;
  const predictionDone = rc.prediction !== null;

  return <section className="screen screen--recheck" aria-labelledby="screen-title">
    <AppHeader title="November check-in" subtitle={`Demo snapshot · ${m.monthShort} ${m.snapshotDay}`} onBack={nav.home} backLabel="Back to Home" />
    <RoundedCard variant="sheet" className="flow-sheet">
      <div className="flow-content">
        <h1 id="screen-title" tabIndex={-1} className="flow-title">A new statement is here</h1>
        <p className="flow-lead">{last ? 'A few quick checks, then compare with this month’s numbers.' : 'No saved decisions yet, so there’s nothing from last time to look back on.'}</p>

        {askLeftover && active && <Step done={rc.leftover !== null}
          question={`Last month, ${money(active.snapshot.billLeft)} was left after your ${money(active.amount)} payment. Did you pay it after payday?`}
          answers={[['yes', 'Yes, I paid it'], ['not-yet', 'Not yet']]}
          answer={rc.leftover}
          onAnswer={value => { set({ leftover: value as 'yes' | 'not-yet' }); dispatch({ type: 'update-record', id: active.id, patch: { followUp: { ...active.followUp, leftoverPaid: value as 'yes' | 'not-yet' } } }); }}
          onReset={() => set({ leftover: null })}
          result={rc.leftover === 'yes'
            ? 'You paid it yourself; Nudge didn’t make that payment. Your November statement may include interest; your card statement is the source. This demo doesn’t calculate interest.'
            : 'Then it may still be on your card. This demo uses the November statement as shown and doesn’t calculate interest.'} />}

        {askFeeling && active && leftoverDone && <FeelingStep record={active} />}

        {leftoverDone && feelingDone && <ReuseStep />}

        {leftoverDone && feelingDone && reuseDone && <Step done={predictionDone}
          question={`Before you look: can you pay this statement in full and still keep ${money(state.goal)}?`}
          answers={[['yes', 'Yes'], ['no', 'No'], ['not-sure', 'Not sure']]}
          answer={rc.prediction === 'skipped' ? null : rc.prediction}
          skippable={() => set({ prediction: 'skipped' })}
          onAnswer={value => set({ prediction: value as 'yes' | 'no' | 'not-sure' })}
          onReset={() => set({ prediction: null })}
          result={rc.prediction === 'skipped' ? 'Skipped. The numbers are below.' : <PredictionReveal m={m} inputs={inputs} answer={rc.prediction} />} />}

        {predictionDone && <section className="recheck-compare" aria-labelledby="changed-title">
          <h2 id="changed-title" className="section-title">What changed since last time</h2>
          {last ? <ComparisonCard caption="Last month compared with this month" rows={conditionRows(last, m, inputs)} /> : null}
          <p className="reuse-note"><MoneyText>{reuseExplanation(last, m, inputs)}</MoneyText></p>
        </section>}
      </div>
      <ActionBar note={predictionDone
        ? <span>{active ? <MoneyText>{`Recalculated with November’s numbers. Last time’s ${money(active.amount)} is shown for comparison, not reused.`}</MoneyText> : 'Calculated with November’s numbers.'}</span>
        : <span>Answer the questions above to compare.</span>}>
        <PrimaryButton disabled={!predictionDone} onClick={() => nav.go('compare')}>Compare November options</PrimaryButton>
      </ActionBar>
    </RoundedCard>
  </section>;
}

function conditionRows(last: DecisionRecord, m: MonthSnapshot, inputs: Inputs) {
  const s = last.snapshot;
  const lastFull = s.checking - s.expected - s.statement;
  const nowFull = outcome(m, inputs, m.statement).projected;
  return [
    { label: 'Checking', last: money(s.checking), now: money(m.checking) },
    { label: 'Card statement', last: money(s.statement), now: money(m.statement) },
    { label: 'Minimum', last: money(s.minimum), now: money(m.minimum) },
    { label: 'Phone bill before payday', last: s.expected > 0 ? money(s.expected) : 'None', now: expectedCost(inputs) > 0 ? money(expectedCost(inputs)) : 'None' },
    { label: 'Cash goal', last: money(s.goal), now: money(inputs.goal) },
    { label: 'Paying in full leaves', last: signedMoney(lastFull), now: signedMoney(nowFull) },
    { label: 'Your payment', last: money(last.amount), now: 'Not chosen' },
  ];
}

function Step({ question, answers, answer, onAnswer, onReset, result, done, skippable }: {
  question: string; answers: [string, string][]; answer: string | null; onAnswer: (value: string) => void; onReset: () => void;
  result: ReactNode; done: boolean; skippable?: () => void;
}) {
  return <div className={`step ${done ? 'is-done' : ''}`} role="group" aria-label={question}>
    <p className="step-question"><MoneyText>{question}</MoneyText></p>
    {!done ? <div className="answer-row">
      {answers.map(([value, label]) => <button key={value} type="button" className="answer-button" onClick={() => onAnswer(value)}>{label}</button>)}
      {skippable && <TextButton onClick={skippable}>Skip</TextButton>}
    </div> : <div className="step-result">
      {answer && <p className="step-answer">You said: {answers.find(([value]) => value === answer)?.[1]}</p>}
      <div className="step-explain">{typeof result === 'string' ? <p><MoneyText>{result}</MoneyText></p> : result}</div>
      <TextButton onClick={onReset}>Change answer</TextButton>
    </div>}
  </div>;
}

// "How did last month's goal feel?" Enough keeps the goal; the other answers ask for a new one.
function FeelingStep({ record }: { record: DecisionRecord }) {
  const { state, dispatch } = useDemo();
  const rc = state.months.nov.recheck;
  const [text, setText] = useState(String(state.goal));
  const [touched, setTouched] = useState(false);
  const check = checkMoneyInput(text, months.nov.checking, `your ${money(months.nov.checking)} checking balance`);
  const answer = (feeling: Feeling) => {
    dispatch({ type: 'set-recheck', month: 'nov', patch: { feeling, goalSettled: feeling === 'enough' } });
    dispatch({ type: 'update-record', id: record.id, patch: { followUp: { ...record.followUp, feeling } } });
  };
  const question = `Last month you kept ${money(record.snapshot.projected)} before payday. How did it feel?`;
  if (rc.feeling === null) return <div className="step" role="group" aria-label={question}>
    <p className="step-question"><MoneyText>{question}</MoneyText></p>
    <div className="answer-row">
      {(Object.keys(feelingText) as Feeling[]).map(f => <button key={f} type="button" className="answer-button" onClick={() => answer(f)}>{feelingText[f]}</button>)}
    </div>
  </div>;
  if (!rc.goalSettled) return <div className="step" role="group" aria-label={question}>
    <p className="step-question"><MoneyText>{question}</MoneyText></p>
    <p className="step-answer">You said: {feelingText[rc.feeling]}</p>
    <form className="inline-form" onSubmit={event => { event.preventDefault(); setTouched(true); if (check.ok) { dispatch({ type: 'set-goal', goal: check.amount }); dispatch({ type: 'set-recheck', month: 'nov', patch: { goalSettled: true } }); } }}>
      <AmountField id="new-goal" label="New cash goal before payday" value={text} onChange={value => { setText(value); setTouched(true); }}
        hint={rc.feeling === 'too-tight' ? 'A higher goal keeps more in checking.' : 'A lower goal lets more go to the card.'} error={touched && !check.ok ? check.message : null} autoFocus />
      <div className="inline-actions"><button type="submit" className="answer-button answer-button--primary">Use this goal</button></div>
    </form>
  </div>;
  return <div className="step is-done" role="group" aria-label={question}>
    <p className="step-question"><MoneyText>{question}</MoneyText></p>
    <div className="step-result">
      <p className="step-answer">You said: {feelingText[rc.feeling]}</p>
      <p className="step-explain"><MoneyText>{rc.feeling === 'enough' ? `Your goal stays ${money(state.goal)}.` : `Your goal is now ${money(state.goal)}. Every number below uses it.`}</MoneyText></p>
      <TextButton onClick={() => dispatch({ type: 'set-recheck', month: 'nov', patch: { feeling: null, goalSettled: false } })}>Change answer</TextButton>
    </div>
  </div>;
}

// One tap reuses what was confirmed last month; Change lets the user correct it.
function ReuseStep() {
  const { state, dispatch } = useDemo();
  const m = months.nov;
  const ms = state.months.nov;
  const rc = ms.recheck;
  const lastRemoved = (lastDecision(state, 'nov')?.snapshot.expectedStatus ?? state.months.oct.expected) === 'removed';
  const [changing, setChanging] = useState(false);
  const [text, setText] = useState(String(ms.expectedAmount));
  const [touched, setTouched] = useState(false);
  const check = checkMoneyInput(text, 1000, '$1,000');
  const due = `${m.monthShort} ${m.expectedDay}`;
  const answer = (status: 'confirmed' | 'removed', reuse: 'same' | 'changed', amount?: number) => {
    dispatch({ type: 'set-expected', month: 'nov', status, amount });
    dispatch({ type: 'set-recheck', month: 'nov', patch: { reuse } });
    setChanging(false);
  };
  const question = lastRemoved
    ? `Last month you said there was no phone bill before payday. Is one coming around ${due} this month?`
    : `Phone bill, about ${money(m.expectedAmount)} around ${due}. Same as last month?`;
  if (rc.reuse !== null) return <div className="step is-done" role="group" aria-label={question}>
    <p className="step-question"><MoneyText>{question}</MoneyText></p>
    <div className="step-result">
      <p className="step-explain"><MoneyText>{ms.expected === 'removed' ? 'No phone bill this month. Calculations leave it out.' : `Phone bill about ${money(ms.expectedAmount)} around ${due} · confirmed by you.`}</MoneyText></p>
      <TextButton onClick={() => dispatch({ type: 'set-recheck', month: 'nov', patch: { reuse: null } })}>Change answer</TextButton>
    </div>
  </div>;
  return <div className="step" role="group" aria-label={question}>
    <p className="step-question"><MoneyText>{question}</MoneyText></p>
    {!changing ? <div className="answer-row">
      {lastRemoved ? <>
        <button type="button" className="answer-button" onClick={() => answer('removed', 'same')}>No, not this month</button>
        <button type="button" className="answer-button" onClick={() => answer('confirmed', 'changed', m.expectedAmount)}>{`Yes, about ${money(m.expectedAmount)}`}</button>
      </> : <>
        <button type="button" className="answer-button" onClick={() => answer('confirmed', 'same', m.expectedAmount)}>Yes</button>
        <button type="button" className="answer-button" onClick={() => setChanging(true)}>Change</button>
      </>}
    </div> : <form className="inline-form" onSubmit={event => { event.preventDefault(); setTouched(true); if (check.ok) answer(check.amount === 0 ? 'removed' : 'confirmed', 'changed', check.amount || m.expectedAmount); }}>
      <AmountField id="bill-amount" label="Phone bill this month" value={text} onChange={value => { setText(value); setTouched(true); }} hint="Enter 0 if there’s none before payday." error={touched && !check.ok ? check.message : null} autoFocus />
      <div className="inline-actions">
        <button type="submit" className="answer-button answer-button--primary">Use this amount</button>
        <button type="button" className="answer-button" onClick={() => answer('removed', 'changed')}>Not this month</button>
      </div>
    </form>}
  </div>;
}

function PredictionReveal({ m, inputs, answer }: { m: MonthSnapshot; inputs: Inputs; answer: string | null }) {
  const full = outcome(m, inputs, m.statement);
  const correct = full.projected >= inputs.goal ? 'yes' : 'no';
  const expected = expectedCost(inputs);
  const sum = `${money(m.checking)}${expected > 0 ? ` − ${money(expected)}` : ''} − ${money(m.statement)} = ${signedMoney(full.projected)}`;
  const verdict = full.standing === 'at' ? `exactly your ${money(inputs.goal)} goal` : full.projected >= inputs.goal ? `more than your ${money(inputs.goal)} goal` : `less than your ${money(inputs.goal)} goal`;
  return <div className="prediction">
    <p className="prediction-answer">{correct === 'yes' ? 'Answer: Yes.' : 'Answer: No.'} <MoneyText>{`${sum}, ${verdict}.`}</MoneyText></p>
    {answer && answer !== 'not-sure' && <p className="prediction-feedback">{answer === correct ? 'That matches your prediction.' : 'That’s different from your prediction.'}</p>}
  </div>;
}
