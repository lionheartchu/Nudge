import { useId, useRef, useState } from 'react';
import { ArrowsClockwise } from '@phosphor-icons/react';
import { demo as october, money, type Bill, type Scenario } from '../model';

// One controller, with an aligned activity-row presentation for Overview and a compact choice for Compare.
export function PhoneBill({ bill, onChange, presentation = 'inline', scenario: demo = october }: { bill: Bill; onChange: (bill: Bill) => void; presentation?: 'inline' | 'activity' | 'compact'; scenario?: Scenario }) {
  const [editing, setEditing] = useState(false);
  const id = useId();
  const change = useRef<HTMLButtonElement>(null);
  const yes = useRef<HTMLButtonElement>(null);
  const answer = (next: Bill) => {
    onChange(next);
    setEditing(false);
    requestAnimationFrame(() => change.current?.focus({ preventScroll: true }));
  };
  const expanded = bill === 'predicted' || editing;
  // Connected accounts may have no recurring bill before payday (Scenario.phoneBill 0): nothing to confirm.
  if (demo.phoneBill <= 0) return null;
  const controls = expanded ? <div className="bill-answers" aria-labelledby={id}>
    <button ref={yes} type="button" className="btn btn-secondary btn-small" onClick={() => answer('confirmed')}>Yes, include it</button>
    <button type="button" className="btn btn-quiet btn-small" onClick={() => answer('rejected')}>Not this month</button>
  </div> : <button ref={change} type="button" className="btn btn-quiet btn-small" onClick={() => { setEditing(true); requestAnimationFrame(() => yes.current?.focus()); }}>Change</button>;
  // Compare: the question with two choice chips beside it. A predicted bill counts as included until answered.
  if (presentation === 'compact') return <div className="billbar bill-choice" role="radiogroup" aria-labelledby={id}>
    <p id={id}>Include the {money(demo.phoneBill)} phone bill due {demo.phoneDate}?</p>
    <div className="chip-row">
      {(['confirmed', 'rejected'] as const).map(answer => {
        const on = answer === 'rejected' ? bill === 'rejected' : bill !== 'rejected';
        return <label key={answer} className={`chip${on ? ' is-on' : ''}`}>
          <input type="radio" name={id} checked={on} readOnly onClick={() => { if (bill !== answer) onChange(answer); }} />
          {answer === 'confirmed' ? 'Include bill' : 'Exclude bill'}
        </label>;
      })}
    </div>
  </div>;
  return <div className={`billbar${expanded ? '' : ' bill-confirmed'}${presentation === 'activity' ? ' billbar-activity' : ''}`} role="group" aria-label="Phone bill before payday">
    {presentation === 'activity' ? <>
      <div className="overview-identity"><ArrowsClockwise className="overview-icon" aria-hidden /><div>
        <p className="bill-title"><strong>Phone bill</strong><span className={`bill-status${bill === 'predicted' ? ' bill-status-predicted' : ''}`}>{bill === 'predicted' ? 'Predicted · Needs confirmation' : bill === 'confirmed' ? 'Confirmed' : 'Excluded'}</span></p>
        <span>{bill === 'predicted' ? 'From previous transactions · included in projections' : bill === 'confirmed' ? 'Confirmed by you · included in projections' : 'Removed by you · excluded this month'}</span>
        {expanded && <p id={id} className="sr-only">Is your {money(demo.phoneBill)} phone bill still expected on {demo.phoneDate}?</p>}
      </div></div>
      {controls}
      <span className="agenda-amount num">{bill === 'rejected' ? '—' : money(demo.phoneBill)}</span>
    </> : <>
      {expanded ? <div><p id={id}>Is your {money(demo.phoneBill)} phone bill still expected on {demo.phoneDate}?</p>
        <small>{bill === 'predicted' ? 'Predicted from previous transactions · currently included in projections.' : bill === 'confirmed' ? 'Previously confirmed · currently included in projections.' : 'Previously excluded · not included in projections.'}</small></div>
        : <p>{bill === 'confirmed' ? `Confirmed: ${money(demo.phoneBill)} phone bill on ${demo.phoneDate} · included.` : `Phone bill on ${demo.phoneDate} · excluded this month.`}</p>}
      {controls}
    </>}
  </div>;
}
