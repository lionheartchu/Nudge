import { useEffect, useRef, type ReactNode } from 'react';
import { ArrowDown, ArrowRight, CheckCircle, ClockCounterClockwise, CreditCard, Desktop } from '@phosphor-icons/react';
import { demo, money, outcome, scenarios, signed } from '../model';
import { reasonTags } from '../data';
import '../styles/landing.css';

// The public homepage (/, outside Study A sessions and previews). Every figure is the demo scenario, computed by
// the same model the product uses: Alex's $485 statement before payday, and what each payment leaves.
const full = outcome(demo.statement, 'confirmed');
const partial = outcome(280, 'confirmed');
const nov = scenarios.nov;

// The sculptural ribbon: Nudge's hero asset, here sitting behind the decision as the different paths it can take.
function Ribbon() {
  return <picture className="lp-ribbon" aria-hidden="true">
    <source type="image/webp" srcSet="/assets/nudge-ribbon-760.webp 760w, /assets/nudge-ribbon-1400.webp 1400w" sizes="(max-width: 760px) 100vw, 50vw" />
    <img src="/assets/nudge-hero-b.png" alt="" width="1448" height="1086" decoding="async" />
  </picture>;
}

// The hero's one visual: the bill, and what each payment leaves before payday.
function DecisionPanel() {
  const rows = [{ name: 'Pay in full', o: full }, { name: 'Pay part', o: partial }];
  const scale = Math.max(...rows.map(r => Math.abs(r.o.projected)), demo.goal) * 1.15;
  return <div className="lp-card lp-decision">
    <div className="lp-decision-head">
      <p className="lp-card-label"><CreditCard size={16} aria-hidden /> Chase credit card</p>
      <p className="lp-decision-bill"><span className="num">{money(demo.statement)}</span><span>due {demo.dueDate}</span></p>
    </div>
    <p className="lp-decision-title">Cash left before payday, {demo.payday}</p>
    <ul>{rows.map(({ name, o }) => <li key={o.payment}>
      <span className="lp-pay"><span>{name}</span><strong className="num">{money(o.payment)}</strong></span>
      <span className="lp-bar" aria-hidden="true"><i className={o.shortfall ? 'is-short' : ''} style={{ width: `${Math.max(3, Math.abs(o.projected) / scale * 100)}%` }} /></span>
      <span className={`lp-result num${o.shortfall ? ' bad' : ' good'}`}>{signed(o.projected)}</span>
    </li>)}</ul>
    <p className="lp-decision-foot">After the {money(demo.phoneBill)} phone bill on {demo.phoneDate}</p>
  </div>;
}

function CompareWindow() {
  const options = [
    { key: 'A', o: full, note: 'Clears the statement' },
    { key: 'B', o: partial, note: 'The unpaid part may accrue interest' },
  ];
  const days = [
    { d: demo.paymentDate, label: 'Card payment' },
    { d: demo.phoneDate, label: `Phone bill ${money(demo.phoneBill)}` },
    { d: demo.dueDate, label: 'Card due' },
    { d: demo.payday, label: 'Payday' },
  ];
  return <div className="lp-window" role="img" aria-label={`Comparing two payments of the ${money(demo.statement)} statement: paying ${money(full.payment)} leaves ${signed(full.projected)} before payday; paying ${money(partial.payment)} leaves ${money(partial.projected)} and ${money(partial.remaining)} unpaid.`}>
    <div className="lp-window-bar" aria-hidden="true"><i /><i /><i /><span>Compare your payment</span></div>
    <div className="lp-window-body" aria-hidden="true">
      <p className="lp-window-context">Chase credit card · {money(demo.statement)} due {demo.dueDate} · Payday {demo.payday}</p>
      <div className="lp-options">{options.map(({ key, o, note }) => <div key={key} className={`lp-option${key === 'B' ? ' is-selected' : ''}`}>
        <p className="lp-option-name">Option {key}</p>
        <p className="lp-option-pay"><span>Pay</span><strong className="num">{money(o.payment)}</strong></p>
        <dl>
          <div><dt>Cash before payday</dt><dd className={`num${o.shortfall ? ' bad' : ' good'}`}>{signed(o.projected)}</dd></div>
          <div><dt>Statement left unpaid</dt><dd className="num">{money(o.remaining)}</dd></div>
        </dl>
        <p className="lp-option-note">{note}</p>
      </div>)}</div>
      <p className="lp-window-diff"><strong>The difference</strong> Option A pays {money(full.payment - partial.payment)} more now, so it leaves {money(full.payment - partial.payment)} less in checking before payday.</p>
      <ol className="lp-dates">{days.map(x => <li key={x.d}><strong>{x.d}</strong><span>{x.label}</span></li>)}</ol>
    </div>
  </div>;
}

// Scroll-in reveal for story sections; everything is visible without motion.
function useReveal() {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const items = root.current?.querySelectorAll('[data-reveal]');
    if (!items || matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) { items?.forEach(el => el.classList.add('is-in')); return; }
    const io = new IntersectionObserver(entries => entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -10% 0px' });
    items.forEach(el => io.observe(el));
    return () => io.disconnect();
  }, []);
  return root;
}

function Story({ eyebrow, title, children, visual, flip = false, tone }: { eyebrow: string; title: ReactNode; children: ReactNode; visual: ReactNode; flip?: boolean; tone?: 'lavender' | 'mint' }) {
  return <section className={`lp-story${flip ? ' is-flipped' : ''}${tone ? ` tone-${tone}` : ''}`} aria-labelledby={`${eyebrow}-title`}>
    <div className="lp-story-copy" data-reveal>
      <p className="lp-eyebrow">{eyebrow}</p>
      <h2 id={`${eyebrow}-title`}>{title}</h2>
      {children}
    </div>
    <div className="lp-story-visual" data-reveal>{visual}</div>
  </section>;
}

export function Landing({ onStart }: { onStart: () => void }) {
  const root = useReveal();
  const start = <button type="button" className="btn btn-primary btn-large lp-start" onClick={onStart}>Try the interactive demo <ArrowRight size={20} aria-hidden /></button>;

  return <div className="landing" ref={root}>
    <header className="lp-nav">
      <span className="wordmark" aria-label="nudge"><img src="/assets/nudge-fold.svg" alt="" width="18" height="18" />nudge</span>
      <nav aria-label="Homepage">
        <a href="#how">How it works</a>
        <button type="button" className="btn btn-secondary btn-small" onClick={onStart}>Try the demo</button>
      </nav>
    </header>

    <div className="lp-main">
      <section className="lp-hero" aria-labelledby="lp-hero-title">
        <div className="lp-hero-copy">
          <h1 id="lp-hero-title" className="lp-title"><span>Understand</span> <span>your money</span> <span className="lp-accent">while you decide</span></h1>
          <p className="lp-lede">Nudge spots what’s due before payday, lays out your options side by side, and shows what each one leaves you.</p>
          <div className="lp-actions">{start}<a className="btn btn-quiet btn-large lp-how" href="#how">See how it works <ArrowDown size={18} aria-hidden /></a></div>
          <p className="lp-fineprint">An interactive demo with sample data. No sign-up.</p>
          <p className="lp-desktop-note"><Desktop size={16} aria-hidden /> The interactive demo is designed for a laptop or desktop.</p>
        </div>
        <div className="lp-hero-stage">
          <Ribbon />
          <DecisionPanel />
        </div>
      </section>

      <section id="how" className="lp-showcase" aria-labelledby="Compare-title">
        <div className="lp-showcase-copy" data-reveal>
          <p className="lp-eyebrow">Compare</p>
          <h2 id="Compare-title">One decision, different outcomes.</h2>
          <p>Each option shows what it leaves in checking before payday and what stays on the card, on the same dates, so the trade-off is visible before you pay.</p>
        </div>
        <div className="lp-showcase-visual" data-reveal><CompareWindow /></div>
      </section>

      <Story eyebrow="Understand" flip tone="lavender" title="Understand as you decide."
        visual={<div className="lp-explain">
          <p className="lp-explain-row"><span className="lp-term">Cash before payday</span><strong className="num good">{money(partial.projected)}</strong></p>
          <div className="lp-card lp-popover">
            <p className="lp-popover-title">Projected cash before payday</p>
            <p>What checking would hold just before payday, after the card payment and the phone bill.</p>
            <p className="lp-math num">{money(demo.checking)} − {money(partial.payment)} − {money(demo.phoneBill)} = {money(partial.projected)}</p>
          </div>
        </div>}>
        <p>Tap any term to see what it means, worked through with your own numbers, without leaving the decision.</p>
      </Story>

      <Story eyebrow="Return" tone="mint" title="Return with more confidence."
        visual={<div className="lp-return">
          <div className="lp-card lp-record">
            <p className="lp-card-label"><CheckCircle size={16} weight="fill" aria-hidden /> October · Simulated payment</p>
            <p className="lp-record-title">Paid <span className="num">{money(partial.payment)}</span> of the <span className="num">{money(demo.statement)}</span> statement</p>
            <p className="lp-reason"><span>Your reason</span><em>{reasonTags[0]}</em></p>
          </div>
          <div className="lp-card lp-checkin">
            <p className="lp-card-label"><ClockCounterClockwise size={16} aria-hidden /> November check-in</p>
            <p>Last month, <span className="num">{money(partial.remaining)}</span> was left after your <span className="num">{money(partial.payment)}</span> payment. Did you pay it after payday?</p>
            <p className="lp-chips" aria-hidden="true"><span className="is-on">Yes, I paid it</span><span>Not yet</span></p>
            <p className="lp-changed">Checking <span className="num">{money(demo.checking)}</span> → <strong className="num">{money(nov.checking)}</strong> · Statement <span className="num">{money(demo.statement)}</span> → <strong className="num">{money(nov.statement)}</strong></p>
          </div>
        </div>}>
        <p>Each decision is kept with your reason and what’s still open. Next month, Nudge starts from what happened, then recalculates.</p>
      </Story>

      <section className="lp-close" aria-labelledby="lp-close-title">
        <h2 id="lp-close-title">See what your next payment leaves you.</h2>
        <p>Follow Alex’s card bill from noticing it to deciding, and coming back a month later.</p>
        {start}
        <p className="lp-desktop-note"><Desktop size={16} aria-hidden /> Best on a laptop or desktop.</p>
      </section>
    </div>

    <footer className="lp-foot">
      <span className="wordmark" aria-label="nudge"><img src="/assets/nudge-fold.svg" alt="" width="16" height="16" />nudge</span>
      <p>A product prototype. The interactive demo uses fictional sample data for Alex; account connections and payments are simulated.</p>
    </footer>
  </div>;
}
