import { ArrowRight, Bank, CreditCard, PiggyBank } from '@phosphor-icons/react';
import { FlowCard } from './parts';

const steps = [
  { title: 'Choose your bank', body: 'Or your card issuer or brokerage.' },
  { title: 'Review access', body: 'See what Nudge would access and why.' },
  { title: 'Sign in with your bank', body: 'You’d approve access on your bank’s own site.' },
];

// Decorative: separate accounts flowing into one Nudge view. CSS and inline SVG only; still under reduced motion.
function Together() {
  return <div className="link-illustration" aria-hidden="true">
    <ul className="link-illustration-accounts">
      <li><Bank size={18} />Checking</li>
      <li><CreditCard size={18} />Credit card</li>
      <li><PiggyBank size={18} />Savings</li>
    </ul>
    <svg className="link-illustration-flow" viewBox="0 0 120 116" preserveAspectRatio="none">
      <path d="M0 16 C60 16 60 58 120 58" /><path d="M0 58 H120" /><path d="M0 100 C60 100 60 58 120 58" />
    </svg>
    <div className="link-illustration-nudge">
      <span className="link-illustration-mark"><img src="/assets/nudge-fold.svg" alt="" width="18" height="18" />nudge</span>
      <i /><i /><i />
    </div>
  </div>;
}

// Shown after "Connect your accounts" and before institution selection. Identical in variants A and B.
// The secondary action is the alternative to connecting, so no separate "optional" note is needed.
export function ConnectIntro({ exploreLabel, onBack, onDemo, onStart, busy = false, error = null }: {
  exploreLabel: string | null; onBack: () => void; onDemo: () => void; onStart: () => void; busy?: boolean; error?: string | null;
}) {
  return <FlowCard wide onBack={onBack} note={error ?? undefined} actions={<>
    {exploreLabel && <button type="button" className="btn btn-secondary btn-large" onClick={onDemo} disabled={busy}>{exploreLabel}</button>}
    <button type="button" className="btn btn-primary btn-large" onClick={onStart} disabled={busy}>{busy ? 'Opening Plaid…' : <>Choose your bank <ArrowRight size={20} aria-hidden /></>}</button>
  </>}>
    <div className="link-intro">
      <div className="link-illustration-stage"><Together /></div>
      <h1 className="link-title">Bring your accounts together</h1>
      <p className="link-lede">See balances, upcoming bills and card statements in one place, so you notice conflicts before you pay.</p>
      <ol className="link-intro-steps" aria-label="How connecting works">
        {steps.map((step, i) => <li key={step.title}><span className="link-step-mark" aria-hidden="true">{i + 1}</span><strong>{step.title}</strong><span>{step.body}</span></li>)}
      </ol>
    </div>
  </FlowCard>;
}
