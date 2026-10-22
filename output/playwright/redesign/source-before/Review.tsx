import { useState } from 'react';
import { accounts, interestNote, money, outcome, signedMoney, standingText } from '../data';
import { useDemo } from '../demo';
import { ActionBar, AppHeader, Eyebrow, IconCircle, ListRow, MoneyText, PrimaryButton, PrototypeTag, RoundedCard, SecondaryButton } from '../components/ui';

// S3: review the action before anything is simulated. Back or "Back to compare" records nothing.
export function Review() {
  const { state, dispatch, nav, month, m, d, inputs, monthState } = useDemo();
  const [pending, setPending] = useState(false);
  const amount = monthState.compare?.selected ?? null;
  const o = amount === null ? null : outcome(m, inputs, amount);

  if (monthState.payment || amount === null || !o?.canSimulate) {
    return <section className="screen screen--review" aria-labelledby="screen-title">
      <AppHeader title="Review payment" onBack={nav.back} backLabel="Back to compare" />
      <RoundedCard variant="sheet" className="flow-sheet"><div className="flow-content">
        <h1 id="screen-title" tabIndex={-1} className="flow-title">{monthState.payment ? 'This month’s demo payment is already done' : 'Choose a payment first'}</h1>
        <p className="flow-lead">{monthState.payment ? 'You can see it on Home.' : 'Go back and choose an option that leaves enough before payday.'}</p>
      </div><ActionBar><SecondaryButton onClick={monthState.payment ? nav.home : nav.back}>{monthState.payment ? 'Go to Home' : 'Back to compare'}</SecondaryButton></ActionBar></RoundedCard>
    </section>;
  }

  const simulate = () => {
    if (pending) return;
    setPending(true);
    dispatch({ type: 'simulate', month, amount });
    nav.openRecord(`${month}-decision`, true);
  };

  return <section className="screen screen--review" aria-labelledby="screen-title">
    <AppHeader title="Review payment" subtitle="Nothing has happened yet" onBack={nav.back} backLabel="Back to compare" />
    <RoundedCard variant="sheet" className="flow-sheet">
      <div className="flow-content">
        <div className="review-summary">
          <Eyebrow>You’re about to simulate</Eyebrow>
          <h1 id="screen-title" tabIndex={-1} className="review-amount"><span className="money">{money(amount)}</span><span className="sr-only"> card payment on {d.payment}</span></h1>
          <p className="review-route">{accounts.checking} → {accounts.card} · {d.payment}</p>
        </div>
        <ul className="detail-list">
          <li><ListRow label="From" detail={`Demo account · ${money(m.checking)} on ${d.today}`} trailing={accounts.checking} /></li>
          <li><ListRow label="To" detail={`Demo statement · ${money(m.statement)}, due ${d.due}`} trailing={<span className="to-card"><IconCircle size="xsmall" tone="outline" className="bank-mark" aria-hidden="true"><span /></IconCircle>{accounts.card}</span>} /></li>
          <li><ListRow label="Date" detail="Simulated payment date" trailing={d.payment} /></li>
        </ul>
        <h2 className="section-title">What this leaves</h2>
        <ul className="detail-list">
          <li><ListRow label="Projected cash before payday" detail={`${standingText(o, state.goal)} · ${d.payday}`} trailing={signedMoney(o.projected)} /></li>
          <li><ListRow label="Bill left unpaid" detail={o.billLeft > 0 ? 'Still on this statement after this payment' : 'Statement paid in full'} trailing={money(o.billLeft)} className={o.billLeft > 0 ? 'is-emphasis' : ''} /></li>
          <li><ListRow label={`Minimum ${money(m.minimum)}`} detail={`Due ${d.due}`} trailing={o.meetsMinimum ? 'Met' : 'Not met'} /></li>
        </ul>
        {o.billLeft > 0 && <p className="flow-note"><MoneyText>{`${interestNote} After this, you can add a “Review after payday” to-do for the ${money(o.billLeft)}.`}</MoneyText></p>}
      </div>
      <ActionBar note={<><PrototypeTag /> <span>Simulate payment only updates this demo. Nothing is sent to a bank.</span></>}>
        <PrimaryButton icon="none" onClick={simulate} disabled={pending}>Simulate payment</PrimaryButton>
        <SecondaryButton onClick={nav.back}>Back to compare</SecondaryButton>
      </ActionBar>
    </RoundedCard>
  </section>;
}
