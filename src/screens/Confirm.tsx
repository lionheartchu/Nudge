import { CalendarCheckIcon, CalendarDotsIcon } from '@phosphor-icons/react';
import { demo, gracePeriodNote, keepsCashGoal, money, paymentSummary, ruleFor, type SaveChoice as SaveChoiceValue } from '../data';
import { ActionBar, AppHeader, CashSummary, EducationNote, Eyebrow, FinancialAmount, IconCircle, ListRow, PrimaryButton, PrototypeTag, RoundedCard, SaveChoice, ToggleSwitch } from '../components/ui';

export function Confirm({ amount, scheduled, saveChoice, onSaveChoice, reminder, onReminder, onBack, onSchedule, onDone }: {
  amount: number; scheduled: boolean; saveChoice: SaveChoiceValue; onSaveChoice: (value: SaveChoiceValue) => void;
  reminder: boolean; onReminder: (enabled: boolean) => void; onBack: () => void; onSchedule: () => void; onDone: () => void;
}) {
  const { stillOwed } = paymentSummary(amount);
  const rule = ruleFor(amount);
  // The neutral Cash kept fill needs a text signal too: say it when the payment is below the goal.
  const goalNote = keepsCashGoal(amount) ? '' : `Below your ${money(demo.cashBufferGoal)} cash goal. `;
  const interestNote = goalNote + (stillOwed > 0 ? `The ${money(stillOwed)} still owed and new purchases may accrue interest.` : gracePeriodNote);
  const savedNote = saveChoice === 'rule'
    ? `Saved as your rule: “${rule.label}”.${rule.changesGoal ? ` ${rule.changesGoal}.` : ''} You can edit or delete it later.`
    : 'Saved for this time only. Nudge asks again next month.';
  return <section className="screen screen--confirm" aria-labelledby="screen-title">
    <AppHeader title="Confirm & save" onBack={onBack} />
    <RoundedCard variant="sheet" className="confirm-sheet">
      <h1 id="screen-title" className="sr-only" tabIndex={-1}>Confirm and save your payment</h1>
      <div className="confirm-content">
        <div className="confirm-selection" role="status">
          {scheduled && <IconCircle size="tile" tone="neutral" className="confirm-card-icon"><CalendarCheckIcon weight="fill" aria-hidden="true" /></IconCircle>}
          <Eyebrow>{scheduled ? 'Scheduled' : 'You chose'}</Eyebrow>
          <FinancialAmount amount={amount} />
          <p className="pay-by">{scheduled ? `Pay on ${demo.dueDate}` : `Pay by ${demo.dueDate}`}</p>
        </div>
        <CashSummary amount={amount} variant="rows" />
        <EducationNote compact>{scheduled ? `${interestNote} ${savedNote}` : interestNote}</EducationNote>
        {scheduled
          ? <ListRow className="reminder-row" icon={<IconCircle size="medium" tone="neutral" className="calendar-icon"><CalendarDotsIcon aria-hidden="true" /></IconCircle>}
              label="Review after payday" detail={demo.payday} trailing={<ToggleSwitch checked={reminder} onChange={onReminder} />} />
          : <SaveChoice value={saveChoice} onChange={onSaveChoice} ruleDescription={rule.description} ruleNote={rule.changesGoal} />}
      </div>
      <ActionBar>
        {scheduled
          ? <PrimaryButton onClick={onDone}>Done</PrimaryButton>
          : <PrimaryButton onClick={onSchedule}>Schedule payment</PrimaryButton>}
        <p className="action-caption"><PrototypeTag /> {scheduled ? 'No money moved and no reminder will be sent.' : 'Scheduling won’t move any money.'}</p>
      </ActionBar>
    </RoundedCard>
  </section>;
}
