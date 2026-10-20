import { PencilSimpleIcon, TargetIcon } from '@phosphor-icons/react';
import { demo, money, weekFor } from '../data';
import { AppHeader, BottomNavigation, Eyebrow, FinancialAmount, IconCircle, ListRow, MoneyText, PrimaryButton, RoundedCard, WeekStrip } from '../components/ui';

export function Notice({ onNext }: { onNext: () => void }) {
  return <section className="screen screen--notice" aria-labelledby="screen-title">
    <AppHeader variant="notice" />
    <div className="notice-introduction"><p className="current-date">{demo.currentDate}</p><h1 id="screen-title" tabIndex={-1}>Your card bill is due<br /> before payday</h1></div>
    <RoundedCard variant="sheet" className="notice-sheet">
      <div className="notice-content">
        <Eyebrow>Payment to review</Eyebrow>
        <div className="statement">
          <div className="statement-account">
            <IconCircle size="small" tone="outline" className="bank-mark" aria-hidden="true"><span /></IconCircle>
            <h2>{demo.accountName}</h2>
          </div>
          <FinancialAmount amount={demo.statementBalance} size="statement" />
          <p className="statement-caption">Statement balance</p>
        </div>
        <div className="notice-cash">
          <WeekStrip week={weekFor(demo)} />
          <ListRow label="Checking" trailing={<FinancialAmount amount={demo.checkingBalance} size="inline" />} className="checking-row" />
          <RoundedCard variant="mint" className="cash-goal">
            <TargetIcon className="goal-icon" weight="bold" aria-hidden="true" />
            <div><p><MoneyText>{`Keep ${money(demo.cashBufferGoal)} until payday`}</MoneyText></p><span className="cash-goal-caption">Your cash goal</span></div>
            <button className="icon-button goal-edit" disabled aria-label="Cash goal is fixed for this prototype" title="The demo cash goal is fixed"><PencilSimpleIcon aria-hidden="true" /></button>
          </RoundedCard>
        </div>
        <PrimaryButton onClick={onNext}>Review my options</PrimaryButton>
      </div>
      <BottomNavigation />
    </RoundedCard>
  </section>;
}
