import { useEffect, useLayoutEffect, type ReactNode } from 'react';
import { ArrowRight, Bank, CheckCircle, CreditCard, Receipt, Wallet } from '@phosphor-icons/react';
import { LINKED_TOTAL, type Action, type State } from '../flow';
import { T } from '../components/Tip';
import '../styles/connect.css';

const sources: { icon: typeof Bank; name: string; term?: 'history'; note: ReactNode }[] = [
  { icon: Bank, name: 'Chase checking', note: <><T id="checking">Checking balance</T> and recent activity</> },
  { icon: CreditCard, name: 'Chase credit card', note: <><T id="statement">Statement balance</T> and <T id="due">due date</T></> },
  { icon: Receipt, name: 'Transaction history', term: 'history', note: 'Recurring bills and spending patterns' },
  { icon: Wallet, name: 'Payroll deposits', note: <><T id="payroll">Deposit history</T> and expected <T id="payday">payday</T></> },
];

export function Connect({ state, dispatch }: { state: State; dispatch: (a: Action) => void }) {
  const { stage, linked } = state;
  // Simulated connection: each source "links" in turn. Nothing leaves the browser.
  useEffect(() => {
    if (stage !== 'connecting') return;
    const timer = window.setTimeout(() => dispatch({ type: 'link-next' }), 650);
    return () => window.clearTimeout(timer);
  }, [stage, linked, dispatch]);
  // All inputs are local. Finish discovery before painting an intermediate screen.
  useLayoutEffect(() => {
    if (stage === 'analyzing') dispatch({ type: 'analysis-done' });
  }, [stage, dispatch]);

  if (stage === 'analyzing') return null;
  const connecting = stage === 'connecting';
  const done = stage === 'connected';
  return <section className="center-stage connect-stage">
    <div className="panel connect connect--warm">
      <div className="connect-intro">
        <h1 className="h-large">{done
          ? <><span className="headline-line">Your demo accounts</span>{' '}<span className="headline-line headline-accent">are connected</span></>
          : <><span className="headline-line">Understand</span>{' '}<span className="headline-line">your money</span>{' '}<span className="headline-line headline-accent">while you decide</span></>}</h1>
        <p className="lede">{done
          ? 'Next, Nudge checks how upcoming bills and payday affect a card payment.'
          : 'See how a payment affects your cash, compare your options, and learn as you decide.'}</p>
        <div className="connect-action">
          {!connecting && !done && <button type="button" className="btn btn-primary btn-large" onClick={() => dispatch({ type: 'connect' })}>Connect demo accounts <ArrowRight size={20} aria-hidden /></button>}
          {connecting && <button type="button" className="btn btn-primary btn-large" disabled>Connecting {Math.min(linked + 1, LINKED_TOTAL)} of {LINKED_TOTAL}…</button>}
          {done && <button type="button" className="btn btn-primary btn-large" onClick={() => dispatch({ type: 'continue' })}>Continue <ArrowRight size={20} aria-hidden /></button>}
          <p className="consent">No bank login required.</p>
        </div>
      </div>
      <div className="connect-context">
        <img className="connect-art" src="/assets/nudge-hero-b.png" width="1448" height="1086" alt="" aria-hidden="true" />
        <div className="connect-sources">
          <h2 className="h-small">Your financial sources</h2>
          <ul className="source-list" aria-label="Financial sources">
            {sources.map((source, index) => {
              const Icon = source.icon;
              const ready = index < linked || done;
              const active = connecting && index === linked;
              return <li key={source.name} className={ready ? 'source ready' : active ? 'source active' : 'source'}>
                <span className="source-icon"><Icon size={24} aria-hidden /></span>
                <span className="source-text"><strong>{source.term ? <T id={source.term}>{source.name}</T> : source.name}</strong><span>{source.note}</span></span>
                <span className="source-state" aria-live="polite">{ready ? <><CheckCircle size={20} weight="fill" aria-hidden /><span className="sr-only">Connected</span></> : active ? 'Connecting…' : ''}</span>
              </li>;
            })}
          </ul>
          <p className="learn-tip"><span className="tm tm-sample">Dotted terms</span> open explanations.</p>
        </div>
      </div>
    </div>
  </section>;
}
