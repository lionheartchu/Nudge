import { useEffect, useReducer, useRef, useState } from 'react';
import { recordsOf, reducer, scenarioOf, viewOf, type View } from './flow';
import { restore, persist } from './persist';
import { study } from './connect/study';
import { LearnProvider } from './components/Tip';
import { Connect, showLanding } from './views/Connect';
import { Dashboard } from './views/Dashboard';
import { Overview } from './views/Overview';
import { Header } from './views/Header';
import { Workspace } from './views/Workspace';
import { CompareSplit, compareVariant } from './views/CompareSplit';
import { Decisions } from './views/Decisions';
import { Revisit } from './views/Revisit';
import { ResearchPanel } from './connect/ResearchPanel';
import { plaidAvailable, type PlaidStatus } from './plaid/link';
import './styles/product.css';

// One reducer and learning context for the whole journey: Overview, Card decision, Compare, My decisions and the
// November check-in. Outside Study A sessions each view is a browser history entry, so Back and Forward move
// between views, and a refresh returns to the same view.
export function App() {
  const [state, dispatch] = useReducer(reducer, undefined, restore);
  const s = scenarioOf(state);
  const view = viewOf(state);
  const main = useRef<HTMLElement>(null);
  const studying = study().active;

  useEffect(() => { persist(state); }, [state]);

  // The optional Plaid Sandbox connection shows only where the server has Sandbox keys. The app asks once, when the
  // product views open (never on the homepage or a study route: a session, its researcher view, the link-test pages).
  const [plaid, setPlaid] = useState<PlaidStatus>({ configured: false, mock: false });
  const asked = useRef(false);
  const inProduct = !studying && !study().researcher && !location.pathname.startsWith('/link-test') && view !== null;
  useEffect(() => {
    if (!inProduct || asked.current) return;
    asked.current = true;
    plaidAvailable().then(status => { if (status.configured) setPlaid(status); });
  }, [inProduct]);

  // Each view starts at the top with its heading focused (also when Compare or the result dialog closes).
  useEffect(() => {
    if (!view || view === 'compare') return;
    const heading = main.current?.querySelector('h1');
    if (heading) { heading.tabIndex = -1; heading.focus({ preventScroll: true }); }
    window.scrollTo(0, 0);
  }, [view, state.month]);

  // Browser history: one entry per view.
  useEffect(() => {
    if (studying || !view) return;
    const current = (history.state as { nudgeView?: View } | null)?.nudgeView;
    if (current === view) return;
    if (current) history.pushState({ nudgeView: view }, '');
    else history.replaceState({ nudgeView: view }, '');
  }, [view, studying]);
  useEffect(() => {
    if (studying) return;
    const onPop = (event: PopStateEvent) => {
      const next = (event.state as { nudgeView?: View } | null)?.nudgeView;
      if (next) dispatch({ type: 'go', view: next });
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [studying]);

  const page = view === 'overview' ? 'overview' : view === 'decision' ? 'decision' : view === 'decisions' ? 'decisions' : view === 'revisit' ? 'revisit' : undefined;
  const reset = () => { dispatch({ type: 'reset' }); if (!studying) history.replaceState(null, ''); };
  return <LearnProvider value={{ bill: state.bill, payment: state.paid ?? s.statement, completed: state.paid !== null, scenario: s, goalSet: state.goalSet, anchored: !studying }}>
    <div className="app">
      {!showLanding(state) && <div inert={state.workspace}><Header onReset={reset} showReset={view !== null || state.stage === 'connected'}
        page={page} month={s.monthName} completed={state.paid !== null} saved={recordsOf(state).length} sandbox={!!state.plaid} mock={!!state.plaid?.mock}
        onOverview={() => dispatch({ type: 'show-overview' })} onDecision={() => dispatch({ type: 'show-discovery' })} onDecisions={() => dispatch({ type: 'show-decisions' })} /></div>}
      <main ref={main} className={showLanding(state) ? 'main main-landing' : 'main'} inert={state.workspace}>
        {state.stage === 'overview' ? <Overview state={state} dispatch={dispatch} plaidReady={plaid.configured} plaidMock={plaid.mock} />
          : state.stage === 'dashboard' ? <Dashboard state={state} dispatch={dispatch} />
            : state.stage === 'decisions' ? <Decisions state={state} dispatch={dispatch} />
              : state.stage === 'revisit' ? <Revisit state={state} dispatch={dispatch} />
                : <Connect state={state} dispatch={dispatch} />}
      </main>
      {/* Compare: the Aperture Split in the product; the original Compare in study sessions, and with ?compare=classic while it is reviewed. */}
      {state.stage === 'dashboard' && state.workspace && (studying || compareVariant() === 'classic'
        ? <Workspace state={state} dispatch={dispatch} /> : <CompareSplit state={state} dispatch={dispatch} />)}
      <ResearchPanel />
    </div>
  </LearnProvider>;
}
