import type { Ref } from 'react';
import { ArrowRight, X } from '@phosphor-icons/react';
import { explain, learningSummary, money, type Bill, type Topic } from '../model';
import { Dialog } from '../components/Dialog';

export function Learn({ summaryRef, topic, payment, bill, focusLabel, custom, revision, onTopic }: {
  summaryRef: Ref<HTMLElement>; topic: Topic | null; payment: number | null; bill: Bill;
  focusLabel: string; custom: boolean; revision: number; onTopic: (topic: Topic | null) => void;
}) {
  const summary = payment === null
    ? { title: 'Try an amount to see the trade-off', body: 'Enter a valid payment to compare what you pay with what you keep.' }
    : learningSummary(payment, bill, custom);
  const content = topic && payment !== null ? explain(topic, payment, bill) : null;
  return <>
    <section className="learn" id="learning-summary" ref={summaryRef} tabIndex={-1} aria-label={`Understanding ${focusLabel}`}>
      <div className="learn-copy" key={`${focusLabel}-${payment}-${bill}-${revision}`} aria-live="polite" aria-atomic="true">
        <h3>{summary.title} <span>· {focusLabel}</span></h3>
        <p>{summary.body}</p>
      </div>
      <button type="button" className="btn btn-quiet" disabled={payment === null} onClick={event => { event.currentTarget.focus(); onTopic('projected'); }}>Why this matters <ArrowRight size={16} aria-hidden /></button>
    </section>
    {content && payment !== null && <Dialog className="dialog learning-dialog" labelledBy="learning-title" onClose={() => onTopic(null)}>
      <div className="dialog-heading"><h2 id="learning-title">{content.title}</h2><button type="button" className="icon-button" aria-label="Close explanation" onClick={() => onTopic(null)}><X size={22} aria-hidden /></button></div>
      <p className="dialog-note">{focusLabel} · Pay {money(payment)}{topic === 'projected' && (
        bill === 'predicted' ? ' · Includes a predicted phone bill' : bill === 'confirmed' ? ' · Includes your confirmed phone bill' : ' · Phone bill excluded'
      )}</p>
      <div className="learn-answer" aria-live="polite">
        <p className="math num">{content.math}</p>
        <p>{content.body}</p>
      </div>
      <details className="concept-more">
        <summary>Explore a financial term</summary>
        <label htmlFor="learning-concept">Choose a concept</label>
        <select id="learning-concept" value={topic ?? 'projected'} onChange={event => onTopic(event.target.value as Topic)}>
          <option value="projected">Projected cash</option>
          <option value="unpaid">Unpaid balance and interest</option>
          <option value="minimum">Minimum payment</option>
        </select>
      </details>
    </Dialog>}
  </>;
}
