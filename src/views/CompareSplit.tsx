import { Fragment, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { ArrowLeft, ArrowRight } from '@phosphor-icons/react';
import { bufferPayment, checkAmount, goalText, money, outcome, signed, upcoming, type Outcome } from '../model';
import { defaultB, lastRecord, paymentFor, recordsOf, scenarioOf, type Action, type Choice, type State } from '../flow';
import { LearnScope, T } from '../components/Tip';
import { Dialog } from '../components/Dialog';
import { PhoneBill } from '../components/PhoneBill';
import { BufferSetting } from '../components/BufferSetting';
import { Review } from './Review';
import { Header } from './Header';
import '../styles/compare-split.css';

// Compare as the Aperture Split (Mature M1, ~/Documents/nudge-handoff/m1-compare-final.html), in the product's
// own type, spacing and tokens. Option A and Option B sit on one hairline ledger; between them, the statement
// allocation belt shows how Option B splits the statement. Option B is typed, slid or set from a preset; the
// figures, the belt and the calculation rail follow at once. Clicking a figure shows its arithmetic in the rail
// without changing the selected option; a dotted term still explains the concept. Selection, Review and
// simulation are the original Compare's (flow.ts, Review.tsx). Study sessions keep the original Compare
// (Workspace.tsx), and so does the product with ?compare=classic while M1 is reviewed.

// The original Compare while M1 is reviewed: ?compare=classic (the app keeps the address as views change).
export const compareVariant = (): 'm1' | 'classic' => (new URLSearchParams(location.search).get('compare') === 'classic' ? 'classic' : 'm1');

type Metric = 'projected' | 'unpaid';
const TIP_KEY = 'nudge_m1_tip_dismissed';
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const tone = (o: Outcome) => (o.shortfall ? 'bad' : o.vsGoal >= 0 ? 'good' : 'ink');
const LABEL: Record<Metric, string> = { projected: 'Projected cash before payday', unpaid: 'Statement left unpaid' };

// Spatial continuity with the Card decision (280 ms, a quarter of the distance; none under reduced motion).
const FLIP = { duration: 280, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' };
let leftFrom: { rect: DOMRect; at: number } | null = null;
const flip = (el: Element, from: DOMRect) => {
  const to = el.getBoundingClientRect();
  el.animate([{ transform: `translate(${(from.left - to.left) * 0.24}px, ${(from.top - to.top) * 0.24}px)`, opacity: 0.72 }, { transform: 'none', opacity: 1 }], FLIP);
};
// Called by the Card decision when Compare closes: its heading eases in from where Option A was.
export function flipBackFromCompare(heading: Element | null) {
  const from = leftFrom;
  leftFrom = null;
  if (heading && from && performance.now() - from.at < 600 && !reduced()) flip(heading, from.rect);
}

export function CompareSplit({ state, dispatch }: { state: State; dispatch: (a: Action) => void }) {
  const { bill, choice } = state;
  const s = scenarioOf(state);
  const draft = state.customDraft ?? String(defaultB(state));
  const validation = checkAmount(draft, s);
  const error = validation.ok ? null : validation.message;
  const payments: Record<Choice, number | null> = { A: paymentFor(state, 'A'), B: paymentFor(state, 'B') };
  const results: Record<Choice, Outcome | null> = {
    A: payments.A !== null ? outcome(payments.A, bill, s) : null,
    B: payments.B !== null ? outcome(payments.B, bill, s) : null,
  };
  const selectedPayment = choice ? payments[choice] : null;
  const picked = choice ? results[choice] : null;
  const previous = state.month === 'nov' ? lastRecord(state, 'oct') : null;
  const hint = picked && !picked.viable && picked.shortfall ? (choice === 'A' ? 'Option B keeps cash above $0.' : 'A smaller amount keeps cash above $0.') : null;

  // What the rail explains: any figure on either side, independent of the selected option.
  const [inspect, setInspect] = useState<{ option: Choice; metric: Metric }>({ option: 'B', metric: 'projected' });
  const shown = inspect.option === 'B' && !results.B ? { ...inspect, option: 'A' as const } : inspect;
  const [tip, setTip] = useState(() => { try { return localStorage.getItem(TIP_KEY) !== '1'; } catch { return false; } });
  const dismissTip = () => { if (!tip) return; setTip(false); try { localStorage.setItem(TIP_KEY, '1'); } catch { /* the tip just hides */ } };
  // While Option B is being typed or dragged, the belt follows without its easing.
  const [live, setLive] = useState(false);
  const liveTimer = useRef(0);
  const [announced, setAnnounced] = useState('');
  useEffect(() => { const timer = window.setTimeout(() => setAnnounced(error ?? ''), 700); return () => window.clearTimeout(timer); }, [error]);
  useEffect(() => () => window.clearTimeout(liveTimer.current), []);

  const wingA = useRef<HTMLElement>(null);
  useEffect(() => {
    const heading = document.querySelector('.dash .hero .h-large');
    if (heading && wingA.current && !reduced()) flip(wingA.current, heading.getBoundingClientRect());
  }, []);
  useLayoutEffect(() => () => { if (wingA.current) leftFrom = { rect: wingA.current.getBoundingClientRect(), at: performance.now() }; }, []);

  const editB = (value: string) => {
    dismissTip();
    setLive(true);
    window.clearTimeout(liveTimer.current);
    liveTimer.current = window.setTimeout(() => setLive(false), 160);
    dispatch({ type: 'amount', draft: value });
    if (choice !== 'B') dispatch({ type: 'choose', choice: 'B' });
    setInspect({ option: 'B', metric: 'projected' });
  };
  const select = (key: Choice) => { dispatch({ type: 'choose', choice: key }); setInspect(i => ({ ...i, option: key })); };

  // Presets: the payment that keeps the buffer (or, when no payment can, the most cash: the minimum) and the minimum.
  const reachable = s.checking - upcoming(bill, s) - s.minimum >= s.goal;
  const keep = bufferPayment(bill, s);
  const presets = [
    ...(reachable ? (keep !== s.statement ? [{ label: `Keep buffer (${money(keep)})`, value: keep }] : []) : [{ label: `Most cash (${money(s.minimum)})`, value: s.minimum }]),
    ...(reachable && keep !== s.minimum ? [{ label: `Minimum (${money(s.minimum)})`, value: s.minimum }] : []),
  ];
  const sliderValue = payments.B ?? Math.min(s.statement, Math.max(s.minimum, Number(draft.replace(/\D/g, '')) || s.minimum));

  const oB = results.B;
  const paidShare = oB ? (oB.payment / s.statement) * 100 : 0;
  const paidPct = oB ? (oB.remaining > 0 ? Math.min(99, Math.max(1, Math.round(paidShare))) : 100) : null;
  const billIn = upcoming(bill, s) > 0;

  const rail = (() => {
    const o = results[shown.option]!;
    const result = shown.metric === 'projected' ? signed(o.projected) : money(o.remaining);
    return {
      subject: `Option ${shown.option} · ${LABEL[shown.metric]}`,
      text: shown.metric === 'projected' ? `${goalText(o, s, state.goalSet)}.` : o.remaining > 0 ? 'Carries to next month’s statement.' : 'Clears the statement.',
      terms: (shown.metric === 'projected'
        ? [[s.checking, 'checking'], [o.payment, 'payment'], ...(billIn ? [[upcoming(bill, s), 'phone bill']] : [])]
        : [[s.statement, 'statement'], [o.payment, 'payment']]) as [number, string][],
      // Green only where the buffer is kept; an unpaid figure is a neutral fact.
      result, tone: shown.metric === 'projected' ? tone(o) : 'ink',
    };
  })();

  const metrics = (key: Choice) => {
    const o = results[key];
    return <div className="wing-metrics">
      {(['projected', 'unpaid'] as const).map(metric => {
        const value = o ? (metric === 'projected' ? signed(o.projected) : money(o.remaining)) : '—';
        const on = shown.option === key && shown.metric === metric;
        return <div key={metric} className={`metric${on ? ' is-inspected' : ''}`}>
          <span className="metric-label">
            {o ? <T id={metric}>{LABEL[metric]}</T> : LABEL[metric]}
            <span className="metric-sub">{!o ? '' : metric === 'unpaid' ? (o.remaining > 0 ? 'Carries to next month’s statement' : 'Clears the statement')
              : o.shortfall ? <>{goalText(o, s, state.goalSet)} · <T id="overdraft">overdraft</T> risk</> : goalText(o, s, state.goalSet)}</span>
          </span>
          <button type="button" className={`metric-value num${o && metric === 'projected' ? ` tone-${tone(o)}` : ''}`} disabled={!o} aria-pressed={on}
            aria-label={`Option ${key}, ${LABEL[metric]}: ${value}. Show the calculation`}
            onClick={() => { dismissTip(); setInspect({ option: key, metric }); }}>{value}</button>
        </div>;
      })}
    </div>;
  };

  const head = (key: Choice, kind: string) => <label className="wing-head">
    <span id={`option-${key}-name`} className="wing-name">Option {key} <span className="wing-kind">· {kind}</span>
      {key === 'B' && previous !== null && payments.B === previous.payment && <span className="option-tag">Same as last time</span>}</span>
    <span className="wing-selected" aria-hidden="true">Selected</span>
    <input type="radio" name="payment-option" checked={choice === key} aria-label={`Option ${key}: Pay ${payments[key] !== null ? money(payments[key]!) : 'your amount'}`}
      onChange={() => select(key)} />
  </label>;

  return <Dialog className="workspace workspace-split" labelledBy="workspace-title" onClose={() => dispatch({ type: 'close-workspace' })}>
    <div className="workspace-header">
      <Header page="compare" showReset onReset={() => dispatch({ type: 'reset' })} month={s.monthName} saved={recordsOf(state).length} sandbox={!!s.plaid} mock={!!state.plaid?.mock}
        onOverview={() => dispatch({ type: 'show-overview' })} onDecision={() => dispatch({ type: 'close-workspace' })} onDecisions={() => dispatch({ type: 'show-decisions' })} />
    </div>
    <div className="workspace-inner">
      <div className="workspace-head">
        <div className="workspace-nav">
          <button type="button" className="btn btn-quiet" onClick={() => dispatch({ type: 'close-workspace' })}><ArrowLeft size={18} aria-hidden /> Back to decision</button>
          <span className="demo-tag">{state.plaid?.mock ? 'Mock · Local data' : s.plaid ? 'Sandbox · Test data' : 'Demo · Sample data'}</span>
        </div>
        <h2 id="workspace-title" className="h-large">Compare your payment</h2>
        <p className="workspace-context">{s.cardName} · {money(s.statement)} due {s.dueDate} · Payday {s.payday}</p>
        <div className="workspace-settings">
          <PhoneBill presentation="compact" scenario={s} bill={bill} onChange={next => dispatch({ type: 'bill', bill: next })} />
          <BufferSetting scenario={s} set={state.goalSet} onSave={goal => dispatch({ type: 'goal', goal })} label="Cash buffer" />
        </div>
      </div>

      {tip && <div className="onboard-tip split-tip" role="note">
        <span className="onboard-tip-text"><i className="onboard-dot" aria-hidden="true" />Type or slide Option B to adjust your payment. Click any figure below to see its math.</span>
        <button type="button" className="onboard-dismiss" onClick={dismissTip}>Got it</button>
      </div>}

      <div className={`split${live ? ' is-live' : ''}`} role="radiogroup" aria-label="Payment options">
        <LearnScope value={{ payment: s.statement }}>
          <article ref={wingA} className={`wing${choice === 'A' ? ' is-selected' : ''}`} data-option="A" aria-labelledby="option-A-name">
            {head('A', 'Pay in full')}
            <p className="wing-pay"><span className="wing-verb">Pay</span><span className="wing-amount num">{money(s.statement)}</span></p>
            <div className="wing-controls" aria-hidden="true" />
            {metrics('A')}
            <p className="wing-note">Usually avoids purchase <T id="interest">interest</T> when a <T id="grace">grace period</T> applies.</p>
          </article>
        </LearnScope>

        <section className="bridge" aria-label="How Option B splits the statement">
          <p className="bridge-kicker">Option B · statement split</p>
          <p className="bridge-value num">{paidPct !== null ? `${paidPct}% paid` : '—'}</p>
          <div className="belt-block">
            <div className="belt" aria-hidden="true">
              <i className="belt-paid" style={{ width: `${paidShare}%` }} />
              <i className={`belt-gap${oB && oB.remaining > 0 ? '' : ' is-hidden'}`} />
              <i className={`belt-unpaid${oB && oB.remaining > 0 ? '' : ' is-hidden'}`} />
            </div>
            <div className="belt-legend">
              <span>Paid now<strong className="num">{oB ? money(oB.payment) : '—'}</strong></span>
              <span className="is-unpaid">Left unpaid<strong className="num">{oB ? money(oB.remaining) : '—'}</strong></span>
            </div>
          </div>
          {/* Directly under the belt, as part of it: the cash side of the same split (a trade-off, so not green). */}
          <p className="bridge-insight">{!oB ? 'Enter an amount to see the split.'
            : oB.remaining === 0 ? 'Same as Option A: clears the statement.'
              : <><strong className="num">+{money(oB.remaining)}</strong> more in checking than Option A</>}</p>
        </section>

        <LearnScope value={{ payment: payments.B ?? s.statement }}>
          <article className={`wing${choice === 'B' ? ' is-selected' : ''}`} data-option="B" aria-labelledby="option-B-name">
            {head('B', 'Your amount')}
            <div className="wing-pay">
              <label className="wing-verb" htmlFor="option-b-amount">Pay</label>
              <span className={`pay-field${error ? ' is-error' : ''}`} style={{ '--chars': Math.max(2, draft.length) } as CSSProperties}><span aria-hidden="true">$</span>
                <input id="option-b-amount" className="num" type="text" inputMode="numeric" autoComplete="off" value={draft} aria-label="Pay: Option B payment amount"
                  aria-invalid={!!error} aria-describedby={error ? 'option-b-error' : undefined} onChange={event => editB(event.target.value)} /></span>
            </div>
            <div className="wing-controls">
              <input className="scrubber" type="range" min={s.minimum} max={s.statement} step={1} value={sliderValue} aria-label="Adjust Option B payment"
                style={{ '--fill': (sliderValue - s.minimum) / (s.statement - s.minimum) } as CSSProperties}
                aria-valuetext={money(sliderValue)} onChange={event => editB(event.target.value)} />
              <span className="presets">{presets.map(p => <button key={p.label} type="button" className={`preset${payments.B === p.value ? ' is-active' : ''}`}
                onClick={() => editB(String(p.value))}>{p.label}</button>)}</span>
              <span id="option-b-error" className="split-error">{error ?? ''}</span>
            </div>
            {metrics('B')}
            <p className="wing-note">{!oB ? 'Option A stays available.' : oB.remaining > 0
              ? <>The unpaid part may accrue <T id="interest">interest</T>, depending on your card’s <T id="apr">APR</T>.</> : 'Clears the statement, like Option A.'}</p>
          </article>
        </LearnScope>
      </div>

      <div className="calc-rail">
        <p key={`${shown.option}-${shown.metric}`} className="rail-left"><span className="rail-subject">{rail.subject}</span><span className="rail-text">{rail.text}</span></p>
        <p className="rail-sum num">{rail.terms.map(([value, word], i) => <Fragment key={word}>{i > 0 && <span className="rail-op"> − </span>}
          <span className="rail-term">{money(value)} <span className="rail-word">{word}</span></span></Fragment>)}
          <span className="rail-op"> = </span><strong className={`rail-result tone-${rail.tone}`}>{rail.result}</strong></p>
      </div>
      <p className="sr-only" aria-live="polite">{announced}</p>
    </div>
    <div className="actionbar">
      <div className="actionbar-status">
        <p aria-live="polite">{!choice ? 'Select a payment to review.' : !picked ? 'Enter a valid amount for your selected payment.' : picked.viable
          ? `Selected: Option ${choice}` : `Cannot simulate: ${signed(picked.projected)} before payday.`}</p>
        {hint && <span className="actionbar-hint">{hint}</span>}
      </div>
      <button type="button" className="btn btn-primary btn-large" disabled={!picked?.viable} onClick={event => { event.currentTarget.focus(); dispatch({ type: 'open-review' }); }}>{picked?.viable ? `Review ${money(picked.payment)}` : 'Review payment'} <ArrowRight size={18} aria-hidden /></button>
    </div>
    {state.review && choice && selectedPayment !== null && <LearnScope value={{ payment: state.paid ?? selectedPayment, completed: state.paid !== null }}>
      <Review state={state} payment={selectedPayment} dispatch={dispatch} />
    </LearnScope>}
  </Dialog>;
}
