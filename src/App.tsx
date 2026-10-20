import { useEffect, useRef, useState } from 'react';
import { defaultPayment, demo, ruleFor, validPayment, type PaymentMode, type SaveChoice, type Screen } from './data';
import { PhoneFrame } from './components/ui';
import { Notice } from './screens/Notice';
import { Decide } from './screens/Decide';
import { Confirm } from './screens/Confirm';

export function App() {
  const [screen, setScreen] = useState<Screen>('notice');
  const [amount, setAmount] = useState<number>(defaultPayment(demo));
  const [customAmount, setCustomAmount] = useState<number>(defaultPayment(demo));
  const [mode, setMode] = useState<PaymentMode>('custom');
  const [savedAmount, setSavedAmount] = useState<number>(defaultPayment(demo));
  const [reminder, setReminder] = useState(true);
  const [scheduled, setScheduled] = useState(false);
  const [saveChoice, setSaveChoice] = useState<SaveChoice>('once');
  // Saved rules are read by Your money rules (next phase).
  const [, setRules] = useState<ReturnType<typeof ruleFor>[]>([]);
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

  function openConfirm() {
    setSavedAmount(amount); setScheduled(false); setSaveChoice('once'); setScreen('confirm');
  }

  // Simulated: nothing leaves the browser. A rule is stored only when the user picks "Make it my rule".
  function schedule() {
    setScheduled(true);
    if (saveChoice === 'rule') setRules(current => [...current, ruleFor(savedAmount)]);
  }

  return <div className="prototype-stage">
    <PhoneFrame screenRef={viewport}>
      <main className="screen-container" key={screen}>
        {screen === 'notice' && <Notice onNext={() => setScreen('decide')} />}
        {screen === 'decide' && <Decide amount={amount} mode={mode} onMode={selectMode} onAmount={changeAmount} onBack={() => setScreen('notice')} onNext={openConfirm} />}
        {screen === 'confirm' && <Confirm amount={savedAmount} scheduled={scheduled} saveChoice={saveChoice} onSaveChoice={setSaveChoice}
          reminder={reminder} onReminder={setReminder} onBack={() => setScreen('decide')} onSchedule={schedule} onDone={() => setScreen('notice')} />}
      </main>
    </PhoneFrame>
  </div>;
}
