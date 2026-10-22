import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { PhoneFrame } from './components/ui';
import { DemoContext, type Nav, type Screen } from './demo';
import { loadState, reducer, saveState } from './state';
import { Home } from './screens/Home';
import { Compare } from './screens/Compare';
import { Review } from './screens/Review';
import { Record } from './screens/Record';
import { Recheck } from './screens/Recheck';

export function App() {
  const [state, dispatch] = useReducer(reducer, undefined, loadState);
  const [stack, setStack] = useState<Screen[]>(['home']);
  const [record, setRecord] = useState<{ id: string; isNew: boolean } | null>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const screen = stack[stack.length - 1];

  // Local persistence: a refresh restores confirmations, payments and memories on this device.
  useEffect(() => { saveState(state); }, [state]);

  // Move to the top and announce the new screen. Compare with the previous screen rather than a
  // first-render flag, which StrictMode's double-run effects defeat.
  const shownScreen = useRef(screen);
  const navigatedAt = useRef(0);
  useEffect(() => {
    if (shownScreen.current === screen) return;
    shownScreen.current = screen;
    navigatedAt.current = performance.now();
    viewport.current?.scrollTo({ top: 0, behavior: 'instant' });
    viewport.current?.querySelector<HTMLElement>('#screen-title')?.focus({ preventScroll: true });
  }, [screen]);

  // Ghost-tap guard: the second tap of a double tap (click count 2+) right after a screen change must not
  // activate whatever the next screen shows in the same place (Simulate payment, then Save to my decisions).
  // Single taps are never blocked.
  useEffect(() => {
    const surface = viewport.current;
    if (!surface) return;
    const swallow = (event: MouseEvent) => {
      if (event.detail > 1 && performance.now() - navigatedAt.current < 600) { event.preventDefault(); event.stopPropagation(); }
    };
    surface.addEventListener('click', swallow, true);
    return () => surface.removeEventListener('click', swallow, true);
  }, []);

  const nav = useMemo<Nav>(() => ({
    go: next => setStack(current => [...current, next]),
    back: () => setStack(current => (current.length > 1 ? current.slice(0, -1) : current)),
    home: () => setStack(['home']),
    openRecord: (id, isNew) => {
      setRecord({ id, isNew });
      setStack(current => (isNew ? ['home', 'record'] : [...current, 'record']));
    },
    startRecheck: () => setStack(['home', 'recheck']),
  }), []);

  const context = useMemo(() => ({ state, dispatch, nav, record }), [state, nav, record]);

  return <DemoContext.Provider value={context}>
    <div className="prototype-stage">
      <PhoneFrame screenRef={viewport}>
        <main className="screen-container" key={`${state.month}-${screen}`}>
          {screen === 'home' && <Home />}
          {screen === 'compare' && <Compare />}
          {screen === 'review' && <Review />}
          {screen === 'record' && <Record />}
          {screen === 'recheck' && <Recheck />}
        </main>
      </PhoneFrame>
    </div>
  </DemoContext.Provider>;
}
