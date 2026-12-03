import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { ArrowRight, Bank, CheckCircle, CreditCard, Receipt, Wallet } from '@phosphor-icons/react';
import { LINKED_TOTAL, type Action, type State } from '../flow';
import { T } from '../components/Tip';
import { ConnectFlow, nextJourneyStep } from '../connect/ConnectFlow';
import { record, study } from '../connect/study';
import { Landing } from './Landing';
import '../styles/connect.css';

// The public homepage replaces the entry for the product (/). Study A sessions and the consent-variant previews
// (?variant=A|B) keep the existing Connect entry, unchanged.
export const showLanding = (state: Pick<State, 'stage' | 'link'>) =>
  state.stage === 'welcome' && !state.link.step && !study().active && !new URLSearchParams(location.search).has('variant');

const sources: { icon: typeof Bank; name: string; term?: 'history'; note: ReactNode }[] = [
  { icon: Bank, name: 'Chase checking', note: <><T id="checking">Checking balance</T> and recent activity</> },
  { icon: CreditCard, name: 'Chase credit card', note: <><T id="statement">Statement balance</T> and <T id="due">due date</T></> },
  { icon: Receipt, name: 'Transaction history', term: 'history', note: 'Recurring bills and spending patterns' },
  { icon: Wallet, name: 'Payroll deposits', note: <><T id="payroll">Deposit history</T> and expected <T id="payday">payday</T></> },
];
// Study welcome: the kinds of information Nudge works with, as plain categories. No sample names, and no
// "together" framing, so it doesn't favor a combined view before #19 asks.
const studySources: { icon: typeof Bank; name: string; note: string }[] = [
  { icon: Bank, name: 'Checking accounts', note: 'Balances and activity' },
  { icon: CreditCard, name: 'Credit cards', note: 'Statements and due dates' },
  { icon: Receipt, name: 'Bills', note: 'Upcoming expenses' },
  { icon: Wallet, name: 'Paychecks', note: 'Income timing' },
];

export function Connect({ state, dispatch }: { state: State; dispatch: (a: Action) => void }) {
  const { stage, linked, link } = state;
  const connectButton = useRef<HTMLButtonElement>(null);
  const continueButton = useRef<HTMLButtonElement>(null);
  // Product demo: when the demo accounts finish connecting, focus moves to Continue (the button that started it is
  // gone). Study A sessions keep their existing behaviour.
  useEffect(() => { if (stage === 'connected' && !study().active) continueButton.current?.focus({ preventScroll: true }); }, [stage]);
  const previousStep = useRef(link.step);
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
  // Leaving the Connect flow (Back or Not now) returns focus to the choice that started it.
  useEffect(() => {
    if (previousStep.current && !link.step && connectButton.current) { connectButton.current.focus({ preventScroll: true }); window.scrollTo(0, 0); }
    previousStep.current = link.step;
  }, [link.step]);

  if (stage === 'analyzing') return null;
  if (showLanding(state)) return <Landing onSample={() => { record('demo_option_selected', 'entry'); dispatch({ type: 'sample-start' }); }}
    onConnect={session => dispatch({ type: 'plaid-connect', session })} />;
  if (stage === 'welcome' && link.step) return <ConnectFlow link={link} dispatch={dispatch} />;
  const connecting = stage === 'connecting';
  const done = stage === 'connected';
  // Study sessions: the entry is a plain welcome. Get started leads to #19, then #10, then #18 (the Connect
  // intro); nothing here asks to connect or uses demo, sample or prototype wording. Declining later returns
  // here to say plainly that the data is fictional.
  const studying = study().active;
  const neutral = studying && stage === 'welcome';
  return <section className="center-stage connect-stage" data-study-prereveal={neutral || undefined}>
    <div className="panel connect connect--warm">
      <div className="connect-intro">
        <h1 className="h-large">{done
          ? studying
            ? <><span className="headline-line">Your sample accounts</span>{' '}<span className="headline-line headline-accent">are ready</span></>
            : <><span className="headline-line">Your demo accounts</span>{' '}<span className="headline-line headline-accent">are connected</span></>
          : <><span className="headline-line">Understand</span>{' '}<span className="headline-line">your money</span>{' '}<span className="headline-line headline-accent">while you decide</span></>}</h1>
        <p className="lede">{done
          ? 'Next, Nudge checks how upcoming bills and payday affect a card payment.'
          : neutral
            ? 'Know what’s coming up before payday, and how a card payment fits in.'
            : 'See your accounts together, notice what’s coming up, and compare your choices before you pay.'}</p>
        <div className="connect-action">
          {neutral && <div className="connect-choices">
            <button ref={connectButton} type="button" className="btn btn-primary btn-large" onClick={() => { record('get_started_selected', 'entry'); dispatch({ type: 'link', action: nextJourneyStep() }); }}>Get started <ArrowRight size={20} aria-hidden /></button>
          </div>}
          {!neutral && !connecting && !done && <div className="connect-choices">
            <button ref={connectButton} type="button" className="btn btn-primary btn-large" onClick={() => { record('connect_option_selected', 'entry'); dispatch({ type: 'link', action: { type: 'start' } }); }}>Connect your accounts <ArrowRight size={20} aria-hidden /></button>
            {/* The existing demo path, unchanged from here on. */}
            <button type="button" className="btn btn-secondary btn-large" onClick={() => { record('demo_option_selected', 'entry'); dispatch({ type: 'connect' }); }}>{studying ? 'Explore without connecting' : 'Explore with demo data'}</button>
          </div>}
          {connecting && <button type="button" className="btn btn-primary btn-large" disabled>{studying ? 'Loading sample data' : 'Connecting'} {Math.min(linked + 1, LINKED_TOTAL)} of {LINKED_TOTAL}…</button>}
          {done && <button ref={continueButton} type="button" className="btn btn-primary btn-large" onClick={() => dispatch({ type: 'continue' })}>Continue <ArrowRight size={20} aria-hidden /></button>}
          {!neutral && <p className="consent">{studying
            ? 'You’re exploring Nudge with fictional sample data for Alex. No bank account is connected.'
            : 'Demo data uses sample accounts for Alex, a fictional person. No bank login required.'}</p>}
        </div>
      </div>
      <div className="connect-context">
        <img className="connect-art" src="/assets/nudge-hero-b.png" width="1448" height="1086" alt="" aria-hidden="true" loading={study().active ? undefined : 'lazy'} />
        {neutral && <div className="connect-sources">
          <h2 className="h-small" id="works-with">What Nudge works with</h2>
          <ul className="source-list" aria-labelledby="works-with">
            {studySources.map(source => {
              const Icon = source.icon;
              return <li key={source.name} className="source">
                <span className="source-icon"><Icon size={24} aria-hidden /></span>
                <span className="source-text"><strong>{source.name}</strong><span>{source.note}</span></span>
              </li>;
            })}
          </ul>
        </div>}
        {!neutral && <div className="connect-sources">
          <h2 className="h-small">What the demo brings together</h2>
          <ul className="source-list" aria-label="Financial sources">
            {sources.map((source, index) => {
              const Icon = source.icon;
              const ready = index < linked || done;
              const active = connecting && index === linked;
              return <li key={source.name} className={ready ? 'source ready' : active ? 'source active' : 'source'}>
                <span className="source-icon"><Icon size={24} aria-hidden /></span>
                <span className="source-text"><strong>{source.term ? <T id={source.term}>{source.name}</T> : source.name}</strong><span>{source.note}</span></span>
                <span className="source-state" aria-live="polite">{ready ? <><CheckCircle size={20} weight="fill" aria-hidden /><span className="sr-only">{studying ? 'Ready' : 'Connected'}</span></> : active ? (studying ? 'Loading…' : 'Connecting…') : ''}</span>
              </li>;
            })}
          </ul>
          <p className="learn-tip"><span className="tm tm-sample">Dotted terms</span> open explanations.</p>
        </div>}
      </div>
    </div>
  </section>;
}
