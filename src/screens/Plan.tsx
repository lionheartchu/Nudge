import { CalendarDotsIcon, CreditCardIcon } from '@phosphor-icons/react';
import { demo, paymentSummary } from '../data';
import { AppHeader, CashSummary, EducationNote, FinancialAmount, PrimaryButton, RoundedCard, ToggleSwitch } from '../components/ui';

export function Plan({ amount, reminder, onReminder, onBack, onContinue }: {
  amount: number; reminder: boolean; onReminder: (enabled: boolean) => void; onBack: () => void; onContinue: () => void;
}) {
  const { stillOwed } = paymentSummary(amount);
  return <section className="screen screen--plan" aria-labelledby="screen-title">
    <AppHeader title="Your plan" onBack={onBack} />
    <RoundedCard variant="sheet" className="plan-sheet">
      <h1 id="screen-title" className="sr-only" tabIndex={-1}>Your payment plan</h1>
      <div className="plan-content">
        <div className="plan-selection">
          <div className="plan-card-icon"><CreditCardIcon weight="fill" aria-hidden="true" /></div>
          <p className="eyebrow">You chose</p><FinancialAmount amount={amount} /><p className="pay-by">Pay by {demo.dueDate}</p>
        </div>
        <CashSummary amount={amount} variant="rows" />
        <EducationNote compact>{stillOwed > 0 ? 'Interest may apply to the remaining balance and new purchases.' : 'Full payment may avoid purchase interest when the applicable grace-period conditions are met.'}</EducationNote>
        <div className="reminder-row"><div className="calendar-icon"><CalendarDotsIcon aria-hidden="true" /></div><div className="reminder-copy"><p>Review after payday</p><span>{demo.payday}</span></div><ToggleSwitch checked={reminder} onChange={onReminder} /></div>
        <PrimaryButton icon="external" onClick={onContinue}>Continue to Chase</PrimaryButton>
        <p className="handoff-caption">You complete the payment in Chase.</p>
      </div>
    </RoundedCard>
  </section>;
}
