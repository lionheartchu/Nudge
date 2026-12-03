import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { dates, months } from '../data';
import { bufferPayment, demo, explain, money, outcome, signed } from '../model';
import '../styles/editorial-context-lens.css';

const proposedPayment = bufferPayment('predicted');
const snapshotDate = dates(months.oct).today;

export default function EditorialContextLens() {
  const [open, setOpen] = useState(false);
  const [included, setIncluded] = useState(true);
  const bill = included ? 'predicted' : 'rejected';
  const result = outcome(proposedPayment, bill);

  const stageRef = useRef<HTMLDivElement>(null);

  function toggleCalculation() {
    const stage = stageRef.current;
    if (!stage || !stage.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setOpen(!open);
      return;
    }

    // Measure the rendered positions, including a flight interrupted by a second click.
    const shared = Array.from(stage.querySelectorAll<HTMLElement>('[data-travel]'));
    const before = shared.map(node => ({ rect: node.getBoundingClientRect(), color: getComputedStyle(node).color }));
    const origin = stage.getBoundingClientRect();
    const words = '.elens-word, .elens-ending';
    const inputs = '.elens-check .elens-value, .elens-phone .elens-value';
    stage.querySelectorAll('.elens-echo').forEach(node => node.remove());
    for (const node of stage.querySelectorAll<HTMLElement>(open ? inputs : words)) {
      const box = node.getBoundingClientRect();
      const style = getComputedStyle(node);
      const echo = document.createElement('span');
      echo.className = 'elens-echo';
      echo.setAttribute('aria-hidden', 'true');
      echo.textContent = node.innerText;
      Object.assign(echo.style, { left: (box.left - origin.left) + 'px', top: (box.top - origin.top) + 'px',
        fontFamily: style.fontFamily, fontSize: style.fontSize, fontWeight: style.fontWeight, lineHeight: style.lineHeight,
        letterSpacing: style.letterSpacing, color: style.color, opacity: style.opacity });
      stage.append(echo);
      const exit = echo.animate([{ transform: 'translateX(0)' }, { opacity: 0,
        transform: 'translateX(' + (open ? 8 : -8) + 'px)', filter: 'url(#elens-drift)' }], {duration: 140, easing: 'ease-out'});
      exit.onfinish = () => echo.remove();
    }

    for (const node of shared) node.getAnimations().forEach(animation => animation.cancel());
    flushSync(() => setOpen(!open));
    shared.forEach((node, index) => {
      const end = node.getBoundingClientRect(), start = before[index].rect;
      const x = start.left - end.left, y = start.top - end.top;
      const arc = node.dataset.travel === 'cash' ? Math.min(Math.abs(x) * .08, 19) : 0;
      const pose = (remaining: number) => 'translate(' + (x * remaining) + 'px,' + (y * remaining + arc * Math.sin(Math.PI * remaining)) +
        'px) scale(' + (1 + (start.width / end.width - 1) * remaining) + ')';
      node.animate([
        { transform: pose(1), color: before[index].color },
        { transform: pose(.83), filter: 'url(#elens-drift)', offset: .17 },
        { transform: pose(.44), filter: 'none', offset: .56 },
        { transform: 'none', color: getComputedStyle(node).color },
      ], { duration: open ? 430 : 510, easing: 'cubic-bezier(.32,.02,.16,1)' });
    });

    const arriving = open ? words : inputs + ', .elens-caption, .elens-op, .elens-assumption';
    for (const node of stage.querySelectorAll<HTMLElement>(arriving)) {
      node.getAnimations().forEach(animation => animation.cancel());
      const delay = open ? 180 : node.matches('.elens-phone .elens-value, .elens-phone .elens-op') ? 290 : 125;
      node.animate([{ opacity: 0, transform: 'translateX(' + (open ? -8 : 8) + 'px)' },
        { opacity: 1, transform: 'none' }], { delay, duration: 220, easing: 'ease-out', fill: 'backwards' });
    }
  }

  function changeAssumption(next: boolean) {
    setIncluded(next);
    const cash = stageRef.current?.querySelector('[data-travel="cash"]');
    if (cash && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      cash.querySelector('span')?.animate([{ opacity: .45, transform: 'translateX(.09em)' },
        { opacity: 1, transform: 'none' }], {duration: 210, easing: 'ease-out'});
    }
  }

  return <section className="elens" id="feature" aria-labelledby="elens-title" data-open={open} data-included={included}>
    <div className="v4-measure">
      <header className="elens-mast">
        <h2 id="elens-title">Context Lens</h2>
        <span>{demo.person}’s {demo.monthName} <i> / </i> Sample data</span>
      </header>

      <div ref={stageRef} className="elens-stage" id="elens-evidence">
        <svg className="elens-filter" width="0" height="0" aria-hidden="true" focusable="false"><defs>
          <filter id="elens-drift" x="-15%" y="-12%" width="130%" height="124%"><feGaussianBlur stdDeviation="1.35 .12" /></filter>
        </defs></svg>
        <div className="elens-line" aria-hidden="true">
          <span className="elens-word">Paying</span>
          <span className="elens-term elens-check">
            <span className="elens-caption">Checking <time>{snapshotDate}</time></span>
            <span className="elens-value">{money(demo.checking)}</span>
          </span>
          <span className="elens-term elens-payment">
            <span className="elens-caption">Card payment <time>{demo.paymentDate}</time></span>
            <span className="elens-value"><span className="elens-op">−</span><span data-travel="payment">{money(proposedPayment)}</span></span>
          </span>
          <span className="elens-word">could leave</span>
          <span className="elens-term elens-phone">
            <span className="elens-caption">Phone bill <time>{demo.phoneDate}</time></span>
            <span className="elens-value"><span className="elens-op">−</span><span className="elens-estimate">{money(demo.phoneBill)}</span></span>
          </span>
          <span className="elens-term elens-total">
            <span className="elens-caption">Before payday <time>{demo.payday}</time></span>
            <span className="elens-value"><span className="elens-op">=</span><label htmlFor="elens-disclose" data-travel="cash"><span>{signed(result.projected)}</span></label></span>
          </span>
          <span className="elens-ending">before payday.</span>
        </div>
        {open && <div className="elens-assumption">
          <label><input type="checkbox" checked={included} onChange={e => changeAssumption(e.target.checked)} />
            Include bill estimate</label>
          <span>{included ? 'Based on past transactions' : 'Excluded from projected cash'}</span>
        </div>}
        {!open && !included && <small className="elens-omitted">Phone bill excluded</small>}
        <p className="sr-only" role="status" aria-atomic="true">{open ? explain('projected', proposedPayment, bill).math
          : 'Paying ' + money(proposedPayment) + ' could leave ' + signed(result.projected) + ' before payday.'}
          {' '}{included ? 'Includes' : 'Excludes'} the estimated {money(demo.phoneBill)} phone bill.{open && ' Checking on ' + snapshotDate + ', payment on ' + demo.paymentDate + ', estimated bill on ' + demo.phoneDate + ', payday on ' + demo.payday + '.'}</p>
      </div>

      <footer className="elens-foot">
        <div><p><strong>{money(result.remaining)}</strong> of the {money(demo.statement)} statement would remain unpaid.</p>
          <small>Interest may apply under the card’s terms.</small></div>
        <button type="button" id="elens-disclose" aria-expanded={open} aria-controls="elens-evidence"
          aria-label={(open ? 'Close calculation' : 'Trace this estimate') + ' for ' + signed(result.projected) + ' projected cash before payday'} onClick={toggleCalculation}>
          {open ? 'Close calculation' : 'Trace this estimate'}<span aria-hidden="true">{open ? '−' : '+'}</span>
        </button>
      </footer>
    </div>
  </section>;
}
