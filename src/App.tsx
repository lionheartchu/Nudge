import { useEffect, useRef, useState } from 'react';
import { demo, validPayment, type PaymentMode, type Screen } from './data';
import { HandoffDialog, PhoneFrame } from './components/ui';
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
  const viewport = useRef<HTMLDivElement>(null);
  const firstRender = useRef(true);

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
    <PhoneFrame screenRef={viewport}>
      <main className="screen-container" key={screen}>
        {screen === 'notice' && <Notice onNext={() => setScreen('decide')} />}
        {screen === 'decide' && <Decide amount={amount} mode={mode} onMode={selectMode} onAmount={changeAmount} onBack={() => setScreen('notice')} onNext={() => { setSavedAmount(amount); setScreen('plan'); }} />}
        {screen === 'plan' && <Plan amount={savedAmount} reminder={reminder} onReminder={setReminder} onBack={() => setScreen('decide')} onContinue={() => setHandoff(true)} />}
      </main>
    </PhoneFrame>
    <HandoffDialog open={handoff} amount={savedAmount} reminder={reminder} onClose={() => setHandoff(false)} />
  </div>;
}
