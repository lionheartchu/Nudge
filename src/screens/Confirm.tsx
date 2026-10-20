import { CalendarCheckIcon, CalendarDotsIcon, CreditCardIcon } from '@phosphor-icons/react';
import { demo, gracePeriodNote, money, paymentSummary, ruleFor, type SaveChoice as SaveChoiceValue } from '../data';
import { AppHeader, CashSummary, EducationNote, Eyebrow, FinancialAmount, IconCircle, ListRow, PrimaryButton, PrototypeTag, RoundedCard, SaveChoice, ToggleSwitch } from '../components/ui';

export function Confirm({ amount, scheduled, saveChoice, onSaveChoice, reminder, onReminder, onBack, onSchedule, onDone }: {
  amount: number; scheduled: boolean; saveChoice: SaveChoiceValue; onSaveChoice: (value: SaveChoiceValue) => void;
  reminder: boolean; onReminder: (enabled: boolean) => void; onBack: () => void; onSchedule: () => void; onDone: () => void;
}) {
  const { stillOwed } = paymentSummary(amount);
  const rule = ruleFor(amount);
  return <section className="screen screen--confirm" aria-labelledby="screen-title">
    <AppHeader title="Confirm & save" onBack={onBack} />
    <RoundedCard variant="sheet" className="confirm-sheet">
      <h1 id="screen-title" className="sr-only" tabIndex={-1}>Confirm and save your payment</h1>
      <div className="confirm-content">
        <div className="confirm-selection" role="status">
          {scheduled
            ? <IconCircle size="tile" tone="neutral" className="confirm-card-icon"><CalendarCheckIcon weight="fill" aria-hidden="true" /></IconCircle>
            : <IconCircle size="tile" tone="neutral" className="confirm-card-icon"><CreditCardIcon weight="fill" aria-hidden="true" /></IconCircle>}
          <Eyebrow>{scheduled ? <>Scheduled <PrototypeTag /></> : 'You chose'}</Eyebrow>
          <FinancialAmount amount={amount} />
          <p className="pay-by">{scheduled ? `Scheduled for ${demo.dueDate}` : `Pay by ${demo.dueDate}`}</p>
        </div>
        <CashSummary amount={amount} variant="rows" />
        <EducationNote compact>{stillOwed > 0 ? `The ${money(stillOwed)} still owed and new purchases may accrue interest.` : gracePeriodNote}</EducationNote>
        {scheduled
          ? <EducationNote compact>{saveChoice === 'rule' ? `Saved as your rule: “${rule.label}”. You can edit or delete it later.` : 'Saved for this time only. Nudge asks again next month.'}</EducationNote>
          : <SaveChoice value={saveChoice} onChange={onSaveChoice} ruleLabel={rule.label} />}
        <ListRow className="reminder-row" icon={<IconCircle size="medium" tone="neutral" className="calendar-icon"><CalendarDotsIcon aria-hidden="true" /></IconCircle>}
          label="Review after payday" detail={<>{demo.payday} <PrototypeTag /></>} trailing={<ToggleSwitch checked={reminder} onChange={onReminder} />} />
        {scheduled
          ? <PrimaryButton onClick={onDone}>Done</PrimaryButton>
          : <PrimaryButton onClick={onSchedule}>Schedule payment</PrimaryButton>}
        <p className="action-caption"><PrototypeTag /> {scheduled ? 'No money moved. Nothing was sent to Chase.' : 'No money moves in this prototype.'}</p>
      </div>
    </RoundedCard>
  </section>;
}
