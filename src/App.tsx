import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { demo, validPayment, type PaymentMode, type Screen } from './data';
import { HandoffDialog, StatusBar } from './components/ui';
import { Notice } from './screens/Notice';
import { Decide } from './screens/Decide';
import { Plan } from './screens/Plan';

export function App() {
  const [screen, setScreen] = useState<Screen>('notice');
  const [amount, setAmount] = useState<number>(demo.defaultPayment);
  const [customAmount, setCustomAmount] = useState<number>(demo.defaultPayment);
  const [mode, setMode] = useState<PaymentMode>('custom');
  const [savedAmount, setSavedAmount] = useState<number>(demo.defaultPayment);
  const [reminder, setReminder] = useState(true);
  const [handoff, setHandoff] = useState(false);
  const [scale, setScale] = useState(1);
  const viewport = useRef<HTMLDivElement>(null);
  const firstRender = useRef(true);

  useLayoutEffect(() => {
    function resize() {
      const style = getComputedStyle(document.documentElement);
      const width = parseFloat(style.getPropertyValue('--phone-width'));
      const height = parseFloat(style.getPropertyValue('--phone-height'));
      const bezel = parseFloat(style.getPropertyValue('--phone-bezel'));
      setScale(Math.min(1, (window.innerHeight - 48) / (height + bezel * 2), (window.innerWidth - 48) / (width + bezel * 2)));
    }
    resize();
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);

  useEffect(() => {
    if (firstRender.current) { firstRender.current = false; return; }
    viewport.current?.scrollTo({ top: 0, behavior: 'instant' });
    viewport.current?.querySelector<HTMLElement>('#screen-title')?.focus({ preventScroll: true });
  }, [screen]);

  function selectMode(nextMode: PaymentMode) {
    setMode(nextMode);
    setAmount(nextMode === 'full' ? demo.statementBalance : nextMode === 'minimum' ? demo.minimumPayment : customAmount);
  }

  function changeAmount(nextAmount: number) {
    const payment = validPayment(nextAmount);
    setMode('custom'); setAmount(payment); setCustomAmount(payment);
  }

  return <div className="prototype-stage">
    <div className="phone-space" style={{ '--phone-scale': scale } as CSSProperties}>
      <div className="phone-frame" data-testid="phone-frame">
        <div className="phone-screen" data-testid="device-screen" ref={viewport}>
          <div className="app-surface">
            <StatusBar />
            <main className="screen-container" key={screen}>
              {screen === 'notice' && <Notice onNext={() => setScreen('decide')} />}
              {screen === 'decide' && <Decide amount={amount} mode={mode} onMode={selectMode} onAmount={changeAmount} onBack={() => setScreen('notice')} onNext={() => { setSavedAmount(amount); setScreen('plan'); }} />}
              {screen === 'plan' && <Plan amount={savedAmount} reminder={reminder} onReminder={setReminder} onBack={() => setScreen('decide')} onContinue={() => setHandoff(true)} />}
            </main>
            <div className="home-indicator" aria-hidden="true"><span /></div>
          </div>
        </div>
      </div>
    </div>
    <HandoffDialog open={handoff} amount={savedAmount} reminder={reminder} onClose={() => setHandoff(false)} />
  </div>;
}
