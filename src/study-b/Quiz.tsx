import { Fragment, useEffect, useRef, useState, type FormEvent } from 'react';
import { letters, type Letter, type QuizForm } from './questions';
import type { Answers } from './session';

// The protocol's **emphasis** as <strong>; the text itself is unchanged.
export function Rich({ text }: { text: string }) {
  return <>{text.split('**').map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : <Fragment key={i}>{part}</Fragment>))}</>;
}

// One quiz form, one question at a time: the form's scenario stays beside the questions on desktop (above them on
// narrow screens). The answer-on-your-own rule shows once per assessment stage, on its first question. Each selection is saved at once; a refresh reopens the first unanswered question. Previous and
// Next move within the form before it is submitted; Submit, on the fourth question, needs all four answers.
// Nothing here knows or shows which answer is correct.
export function QuizScreen({ form, title, set, instruction, firstOfStage, note, answers, onAnswer, onSubmit }: {
  form: QuizForm; title: string; set?: string; instruction: string; firstOfStage: boolean; note?: string; answers: Answers;
  onAnswer: (index: number, letter: Letter) => void; onSubmit: () => void;
}) {
  const firstOpen = answers.findIndex(answer => answer === null);
  const [index, setIndex] = useState(firstOpen === -1 ? 3 : firstOpen);
  const stem = useRef<HTMLLegendElement>(null);
  const moved = useRef(false);
  // Moving between questions puts focus on the new question (the step's heading has it on arrival).
  useEffect(() => { if (moved.current) stem.current?.focus({ preventScroll: true }); moved.current = true; }, [index]);
  const question = form.questions[index];
  const answered = answers.filter(Boolean).length;
  const last = index === 3;
  const submit = (event: FormEvent) => { event.preventDefault(); if (answered === 4) onSubmit(); };

  return <section className="sb-page sb-quiz" aria-labelledby="sb-title">
    <div className="sb-quiz-head">
      {set && <p className="sb-eyebrow">{set}</p>}
      <h1 id="sb-title" className="sb-title" tabIndex={-1}>{title}</h1>
      {firstOfStage && index === 0 && <p className="sb-lede" data-instruction>{instruction}</p>}
      {note && index === 0 && <p className="sb-callout">{note}</p>}
    </div>
    <div className="sb-quiz-layout">
      <aside className="sb-scenario" aria-label="Scenario for these questions">
        <p className="sb-eyebrow">Scenario</p>
        <p><Rich text={form.scenario} /></p>
      </aside>
      <form onSubmit={submit} data-form={form.id} data-index={index} className="sb-quiz-form">
        <div className="sb-qprogress">
          <p>Question {index + 1} of 4</p>
          <ol aria-hidden="true">{form.questions.map((q, i) => <li key={q.id} className={i === index ? 'is-current' : answers[i] ? 'is-done' : undefined} />)}</ol>
        </div>
        <fieldset key={question.id} className="sb-question" data-question={question.id}>
          <legend ref={stem} className="sb-stem" tabIndex={-1}><Rich text={question.stem} /></legend>
          <div className="sb-answers">
            {letters.map(letter => <label key={letter} className={`sb-answer${answers[index] === letter ? ' is-on' : ''}`}>
              <input type="radio" name={question.id} value={letter} checked={answers[index] === letter} onChange={() => onAnswer(index, letter)} />
              <span className="sb-letter" aria-hidden="true">{letter}</span>
              <span><Rich text={question.options[letter]} /></span>
            </label>)}
          </div>
        </fieldset>
        <div className="sb-quiz-nav">
          <button type="button" className="btn btn-quiet" disabled={index === 0} onClick={() => setIndex(i => i - 1)}>Previous</button>
          <p className="sb-note" aria-live="polite">{!answers[index] ? 'Choose one answer.' : last ? (answered === 4 ? 'All four answered.' : `${answered} of 4 answered.`) : ''}</p>
          {last
            ? <button type="submit" className="btn btn-primary btn-large" disabled={answered < 4}>Submit answers</button>
            : <button type="button" className="btn btn-primary btn-large" disabled={!answers[index]} onClick={() => setIndex(i => i + 1)}>Next question</button>}
        </div>
      </form>
    </div>
  </section>;
}
