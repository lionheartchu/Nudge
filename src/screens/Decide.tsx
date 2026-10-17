import { demo, money, paymentEducation, type PaymentMode } from '../data';
import { AmountSlider, AppHeader, CashSummary, EducationNote, FinancialAmount, PrimaryButton, RoundedCard, SegmentedControl } from '../components/ui';

export function Decide({ amount, mode, onMode, onAmount, onBack, onNext }: {
  amount: number; mode: PaymentMode; onMode: (mode: PaymentMode) => void; onAmount: (amount: number) => void; onBack: () => void; onNext: () => void;
}) {
  const education = paymentEducation(amount);
  return <section className="screen screen--decide" aria-labelledby="screen-title">
    <AppHeader title={demo.accountName} subtitle={`${money(demo.statementBalance)} due ${demo.dueDate}`} onBack={onBack} />
    <RoundedCard variant="sheet" className="decision-sheet">
      <div className="decision-content">
        <h1 id="screen-title" tabIndex={-1}>How much to pay?</h1>
        <SegmentedControl value={mode} onChange={onMode} />
        <div className="payment-display"><FinancialAmount amount={amount} /><p>Pay now</p></div>
        <AmountSlider value={amount} onChange={onAmount} />
        <div aria-live="polite" aria-atomic="true"><CashSummary amount={amount} /></div>
        <EducationNote title={education.title}>{education.body}</EducationNote>
        <p className="grace-note">Full payment may avoid purchase interest when a grace period applies.</p>
        <PrimaryButton onClick={onNext}>Use this amount</PrimaryButton>
      </div>
    </RoundedCard>
  </section>;
}
