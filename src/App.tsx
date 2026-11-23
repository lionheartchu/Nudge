import { useEffect, useReducer, useRef } from 'react';
import { initial, reducer } from './flow';
import { demo, resetDemoData } from './model';
import { LearnProvider } from './components/Tip';
import { Connect } from './views/Connect';
import { Dashboard } from './views/Dashboard';
import { Overview } from './views/Overview';
import { Header } from './views/Header';
import { Workspace } from './views/Workspace';
import { ResearchPanel } from './connect/ResearchPanel';

// Overview and Discovery share the existing reducer and learning context.
export function App() {
  const [state, dispatch] = useReducer(reducer, initial);
  const onDashboard = state.stage === 'dashboard';
  const onOverview = state.stage === 'overview';
  const main = useRef<HTMLElement>(null);
  useEffect(() => {
    if (state.stage !== 'overview' && state.stage !== 'dashboard') return;
    const heading = main.current?.querySelector('h1');
    if (heading) { heading.tabIndex = -1; heading.focus({ preventScroll: true }); }
    window.scrollTo(0, 0);
  }, [state.stage]);
  return <LearnProvider value={{ bill: state.bill, payment: state.paid ?? demo.statement, completed: state.paid !== null }}>
    <div className="app">
      <div inert={state.workspace}><Header onReset={() => { resetDemoData(); dispatch({ type: 'reset' }); }} showReset={onOverview || onDashboard || state.stage === 'connected'}
        page={onOverview ? 'overview' : onDashboard ? 'decision' : undefined}
        completed={state.paid !== null} onOverview={() => dispatch({ type: 'show-overview' })} onDecision={() => dispatch({ type: 'show-discovery' })} /></div>
      <main ref={main} className="main" inert={state.workspace}>
        {onOverview ? <Overview state={state} dispatch={dispatch} /> : onDashboard ? <Dashboard state={state} dispatch={dispatch} /> : <Connect state={state} dispatch={dispatch} />}
      </main>
      {onDashboard && state.workspace && <Workspace state={state} dispatch={dispatch} />}
      <ResearchPanel />
    </div>
  </LearnProvider>;
}
