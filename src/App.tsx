import { useEffect, useReducer, useRef } from 'react';
import { reducer, scenarioOf, viewOf, type View } from './flow';
import { restore, persist } from './persist';
import { study } from './connect/study';
import { LearnProvider } from './components/Tip';
import { Connect, showLanding } from './views/Connect';
import { Dashboard } from './views/Dashboard';
import { Overview } from './views/Overview';
import { Header } from './views/Header';
import { Workspace } from './views/Workspace';
import { Decisions } from './views/Decisions';
import { Revisit } from './views/Revisit';
import { ResearchPanel } from './connect/ResearchPanel';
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
  return <LearnProvider value={{ bill: state.bill, payment: state.paid ?? s.statement, completed: state.paid !== null, scenario: s, goalSet: state.goalSet }}>
    <div className="app">
      {!showLanding(state) && <div inert={state.workspace}><Header onReset={reset} showReset={view !== null || state.stage === 'connected'}
        page={page} month={s.monthName} completed={state.paid !== null} saved={state.decisions.length}
        onOverview={() => dispatch({ type: 'show-overview' })} onDecision={() => dispatch({ type: 'show-discovery' })} onDecisions={() => dispatch({ type: 'show-decisions' })} /></div>}
      <main ref={main} className={showLanding(state) ? 'main main-landing' : 'main'} inert={state.workspace}>
        {state.stage === 'overview' ? <Overview state={state} dispatch={dispatch} />
          : state.stage === 'dashboard' ? <Dashboard state={state} dispatch={dispatch} />
            : state.stage === 'decisions' ? <Decisions state={state} dispatch={dispatch} />
              : state.stage === 'revisit' ? <Revisit state={state} dispatch={dispatch} />
                : <Connect state={state} dispatch={dispatch} />}
      </main>
      {state.stage === 'dashboard' && state.workspace && <Workspace state={state} dispatch={dispatch} />}
      <ResearchPanel />
    </div>
  </LearnProvider>;
}
