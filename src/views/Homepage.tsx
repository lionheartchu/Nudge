import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { reasonTags } from '../data';
import { bufferPayment, demo, explain, money, outcome, scenarios, signed } from '../model';
import { WindowSeat } from './WindowSeat';
import EditorialContextLens from './EditorialContextLens';
import { UndertowField } from './UndertowField';
import '../styles/editorial-v4.css';
import '../styles/editorial-v4-refined.css';
import '../styles/homepage-entry.css';
import '../styles/undertow-chapter.css';

const october = outcome(bufferPayment('predicted'), 'predicted');
const octoberFull = outcome(demo.statement, 'predicted');
const november = scenarios.nov;
const months = [
  { scenario: demo, result: october },
  { scenario: november, result: outcome(november.statement, 'predicted', november) },
];
const maxChecking = Math.max(...months.map(({ scenario }) => scenario.checking));
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const ease = (x: number) => x * x * (3 - 2 * x);
function brakingDistance(distance: number, length: number) {
  const t = clamp(distance / length);
  return length * t ** 3 * (1 - t / 2);
}

function placeComposedSheet(stage: HTMLElement, top: number, travel: number, height: number) {
  const scroll = -top / height;
  const approach = 1 - ease(clamp((scroll + .54) / .62));
  const beforePin = Math.min(.25, Math.max(0, -scroll));
  const entryY = brakingDistance(beforePin, .25) - beforePin;
  const exitY = brakingDistance(scroll - travel / height + .18, .18);

  stage.style.setProperty('--sheet-y', (entryY - exitY) * height + 'px');
  stage.style.setProperty('--sheet-depth', (-.27 * approach) * height + 'px');
  stage.style.setProperty('--recline', (22 * approach) + 'deg');
  // A soft highlight crosses the sheet while it unfolds, and is gone at either end.
  const sheen = 1 - approach;
  stage.style.setProperty('--sheen-x', (-65 + sheen * 135).toFixed(1) + '%');
  stage.style.setProperty('--sheen-o', (approach > .02 && approach < .98 ? Math.sin(sheen * Math.PI) * .6 : 0).toFixed(3));
}

function CompareStage() {
  const track = useRef<HTMLDivElement>(null);
  const pin = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const rail = track.current!;
    const stage = pin.current!;
    const active = matchMedia('(min-width: 761px) and (min-height: 560px) and (prefers-reduced-motion: no-preference)');
    let frame = 0;
    let previous = -1;
    function paint() {
      frame = 0;
      if (!active.matches) return;
      const h = stage.offsetHeight;
      const rect = rail.getBoundingClientRect();
      if (previous === rect.top) return;
      previous = rect.top;
      placeComposedSheet(stage, rect.top, rect.height - h, h);
    }
    function requestPaint() { if (!frame) frame = requestAnimationFrame(paint); }
    function configure() {
      previous = -1;
      if (active.matches) {
        window.addEventListener('scroll', requestPaint, { passive: true });
        requestPaint();
      } else {
        window.removeEventListener('scroll', requestPaint);
        for (const key of ['--recline', '--lift', '--size', '--dusk', '--sheet-y', '--sheet-depth', '--sheet-opacity', '--sheet-visibility', '--sheen-x', '--sheen-o']) stage.style.removeProperty(key);
        delete stage.dataset.railTone;
        stage.removeAttribute('data-unfold');
      }
    }
    const resize = new ResizeObserver(() => { previous = -1; requestPaint(); });
    resize.observe(rail);
    resize.observe(stage);
    active.addEventListener('change', configure);
    configure();
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      active.removeEventListener('change', configure);
      window.removeEventListener('scroll', requestPaint);
    };
  }, []);

  const description = [octoberFull, october].map(o =>
    `Pay ${money(o.payment)}, leaving ${signed(o.projected)} projected before payday and ${money(o.remaining)} on the statement.`
  ).join(' ');
  const caption = <div className="v4-stage-rail">
    <span>Inside Nudge <i>/</i> Compare workspace</span><span>Alex’s sample data</span>
  </div>;
  const source = '/assets/homepage/compare-workspace.webp';
  const capture = <img alt={description} src={source}
    srcSet={'/assets/homepage/compare-workspace-1280.webp 1280w, ' + source + ' 2560w'}
    sizes="(min-width: 1700px) 1700px, 100vw" width="1280" height="752" />;
  return <section className="v4-compare" id="how" aria-labelledby="v4-compare-title">
    <header className="rp-overview v4-measure">
      <div data-reveal><p className="v4-kicker">Product overview</p><h2 id="v4-compare-title">See the decision<br />in context.</h2>
        <p>Nudge connects what’s in checking with what’s coming due. Compare your options and see where the numbers come from.</p>
      </div>
      <blockquote data-reveal style={{ '--rd': '120ms' } as CSSProperties}><cite>From Alex’s overview · {demo.monthName}</cite>
        <p>Paying your card in full could leave you <strong>{money(-octoberFull.projected)} short</strong> before payday.</p>
        <footer>Expected phone bill · {demo.phoneDate}<br />Payday · {demo.payday}</footer>
      </blockquote>
    </header>
    <div className="v4-track" ref={track}>
      <div className="v4-pin" ref={pin}>
        <figure className="v4-aperture" aria-label="Illustration of the two payment options">
          {caption}<div className="v4-plane">{capture}</div>
        </figure>
        <div className="v4-compact-outcomes">{[octoberFull, october].map(o => <p key={o.payment}><strong>Pay {money(o.payment)}</strong><span>{signed(o.projected)} before payday · {money(o.remaining)} unpaid</span></p>)}</div>
      </div>
    </div>
  </section>;
}

type Segment = 'phone' | 'paid' | 'kept';
const legend: [Segment, string][] = [['phone', 'Expected phone bill'], ['paid', 'Card payment'], ['kept', 'Cash kept']];

function Growth() {
  // A legend item shows its part of both bars: on hover with a mouse, and pinned with a click or a tap.
  const [pinned, setPinned] = useState<Segment | null>(null);
  const [hovered, setHovered] = useState<Segment | null>(null);
  const focus = hovered ?? pinned;
  return <section className="v4-growth v4-measure" aria-labelledby="v4-growth-title">
    <div className="v4-growth-head">
      <div data-reveal><p className="v4-kicker">Alex’s month-to-month check-in</p><h2 id="v4-growth-title">Same goal.<br />Different decisions.</h2></div>
      <p data-reveal style={{ '--rd': '100ms' } as CSSProperties}>With more in checking in November, Alex can pay the statement in full and still keep the same {money(demo.goal)} until payday.</p>
    </div>
    <figure className="v4-graph" aria-label="Allocation of checking before payday, at the same dollar scale for both months" data-focus={focus ?? undefined}>
      <figcaption><span>Where the checking balance goes</span><span className="v4-legend" role="group" aria-label="Show one part of each bar">
        {legend.map(([key, name]) => <button key={key} type="button" className="v4-legend-btn" aria-pressed={pinned === key}
          onPointerEnter={event => { if (event.pointerType === 'mouse') setHovered(key); }}
          onPointerLeave={event => { if (event.pointerType === 'mouse') setHovered(null); }}
          onClick={() => setPinned(pinned === key ? null : key)}><i className={'v4-' + key} />{name}</button>)}
      </span></figcaption>
      {months.map(({ scenario, result }) => <div className="v4-month" key={scenario.month}>
        <div className="v4-month-title"><h3>{scenario.monthName}</h3><p>{money(scenario.checking)} in checking</p></div>
        <div className="v4-plot" style={{ '--cash-share': (result.projected / maxChecking * 100) + '%' } as CSSProperties}>
          <div className="v4-bar" style={{ width: (scenario.checking / maxChecking * 100) + '%' }}>
            <span className="v4-phone" style={{ flexGrow: scenario.phoneBill }}><span className="sr-only">Expected phone bill </span><span className="unfold-value">{money(scenario.phoneBill)}</span></span>
            <span className="v4-paid" style={{ flexGrow: result.payment }}><span className="sr-only">Card payment </span><span className="unfold-value">{money(result.payment)}</span></span>
            <span className="v4-kept" style={{ flexGrow: result.projected }}><span className="sr-only">Projected cash before payday </span><span className="unfold-value">{money(result.projected)}</span></span>
          </div>
          <p>Statement {money(scenario.statement)} <span>·</span> {money(result.remaining)} left unpaid</p>
        </div>
      </div>)}
    </figure>
    <details className="v4-math">
      <summary>See the cash calculations</summary>
      {months.map(({ scenario, result }) => <p key={scenario.month}><strong>{scenario.monthName}</strong>{explain('projected', result.payment, 'predicted', scenario).math}</p>)}
    </details>
  </section>;
}

export function Homepage({ entry, closing }: { entry: ReactNode; closing: ReactNode }) {
  const home = useRef<HTMLDivElement>(null);
  const cue = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    const id = location.hash.slice(1);
    if (['feature', 'how', 'entry', 'optical-field'].includes(id)) document.getElementById(id)?.scrollIntoView({ behavior: 'instant' });
  }, []);
  // The scroll cue fades once the page has left the top, and returns near it.
  useEffect(() => {
    const link = cue.current!;
    let frame = 0;
    const paint = () => { frame = 0; link.classList.toggle('is-away', window.scrollY > 40); };
    const request = () => { if (!frame) frame = requestAnimationFrame(paint); };
    window.addEventListener('scroll', request, { passive: true });
    paint();
    return () => { cancelAnimationFrame(frame); window.removeEventListener('scroll', request); };
  }, []);
  // Chapter headings rise into focus as they enter; the bars and the Context Lens wait until more of them is in view.
  useEffect(() => {
    const root = home.current!;
    const headings = root.querySelectorAll('[data-reveal]');
    const figures = root.querySelectorAll('.v4-graph, .elens');
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      for (const node of [...headings, ...figures]) node.classList.add('is-in');
      return;
    }
    const reveal = (threshold: number) => new IntersectionObserver((entries, observer) => {
      for (const entry of entries) if (entry.isIntersecting) { entry.target.classList.add('is-in'); observer.unobserve(entry.target); }
    }, { threshold, rootMargin: '0px 0px -6% 0px' });
    const early = reveal(.18), late = reveal(.45);
    headings.forEach(node => early.observe(node));
    figures.forEach(node => late.observe(node));
    return () => { early.disconnect(); late.disconnect(); };
  }, []);
  const line = (text: string, delay: number) => <span><span style={{ '--d': delay + 'ms' } as CSSProperties}>{text}</span></span>;
  return <div ref={home} className="v4-home v4-refined v4-spatial v4-composed rp-story">
    <section className="v4-opening" aria-labelledby="v4-title">
      {/* The approved hero film (December 3, 2026). The earlier film: source="/assets/homepage/editorial-v3/window-seat", no other props. */}
      <div className="v4-film"><WindowSeat source="/assets/homepage/hero/nudge-hero" width={1280} height={720} alt="Hands typing on a laptop on a small round table." /></div>
      <div className="v4-hero-copy">
        <h1 id="v4-title">{line('Understand', 40)} {line('your money', 125)} {line('while you decide.', 210)}</h1>
        <div className="v4-invite"><p>See what’s due, what you could pay, and what you’d have left.</p>{entry}</div>
      </div>
      <a ref={cue} className="v4-scroll" href="#how" aria-label="Scroll to product overview">
        <svg width="16" height="18" viewBox="0 0 16 18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 3.5 8 8.5 13 3.5" /><path d="M3 9.5 8 14.5 13 9.5" />
        </svg>
      </a>
    </section>
    <div className="v4-passage">
      <CompareStage />
      <EditorialContextLens />
      <section className="v4-reflect undertow-chapter" id="optical-field" aria-labelledby="v4-reason">
        <UndertowField room="mineral-teal-refined" />
        <div className="v4-reflect-copy">
          <h2 id="v4-reason" data-reveal>What you learn <span>carries forward.</span></h2>
          <p className="v4-reflect-lede" data-reveal style={{ '--rd': '110ms' } as CSSProperties}>Remember why you made a choice. Revisit it when your finances change.</p>
          <figure className="v4-saved-reason">
            <figcaption>Alex’s saved reason · October</figcaption>
            <blockquote>“{reasonTags[0]}”</blockquote>
          </figure>
        </div>
      </section>
    </div>
    <Growth />
    <section className="v4-close v4-measure" aria-labelledby="v4-close-title">
      <h2 id="v4-close-title">Decide with your own numbers.</h2>{closing}
    </section>
  </div>;
}
