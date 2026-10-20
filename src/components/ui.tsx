import { useLayoutEffect, useState, type ButtonHTMLAttributes, type CSSProperties, type ElementType, type HTMLAttributes, type ReactNode, type Ref } from 'react';
import {
  ArrowRightIcon, ArrowSquareOutIcon, CaretLeftIcon, HouseIcon,
  CreditCardIcon, UserIcon, InfoIcon, WifiHighIcon, CellSignalFullIcon,
  BatteryFullIcon,
} from '@phosphor-icons/react';
import { demo, money, paymentSummary, type PaymentMode, type SaveChoice as SaveChoiceValue, type weekFor } from '../data';

const moneyPattern = /(\$\d[\d,]*(?:\.\d+)?)/;

// The shared money utility: every dollar amount renders inside `.money` (tabular numerals).
export function MoneyText({ children }: { children: ReactNode }) {
  if (typeof children !== 'string') return <>{children}</>;
  return <>{children.split(moneyPattern).map((part, index) => index % 2 ? <span className="money" key={index}>{part}</span> : part)}</>;
}

export function Tag({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <span className={`tag ${className}`}><MoneyText>{children}</MoneyText></span>;
}

export function PrototypeTag({ children = 'Simulated' }: { children?: ReactNode }) {
  return <Tag className="prototype-tag">{children}</Tag>;
}

export function StatusBar() {
  return <div className="status-bar" aria-hidden="true">
    <span className="status-time">9:41</span>
    <div className="dynamic-island" />
    <div className="status-icons"><CellSignalFullIcon weight="bold" /><WifiHighIcon weight="bold" /><BatteryFullIcon weight="fill" /></div>
  </div>;
}

export function PhoneFrame({ screenRef, children }: { screenRef: Ref<HTMLDivElement>; children: ReactNode }) {
  const [scale, setScale] = useState(1);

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

  return <div className="phone-space" style={{ '--phone-scale': scale } as CSSProperties}>
    <div className="phone-frame" data-testid="phone-frame">
      <div className="phone-screen" data-testid="device-screen" ref={screenRef}>
        <div className="app-surface">
          <StatusBar />
          {children}
          <div className="home-indicator" aria-hidden="true"><span /></div>
        </div>
      </div>
    </div>
  </div>;
}

type IconCircleProps = {
  size: 'xsmall' | 'small' | 'medium' | 'large' | 'tile'; tone: 'surface' | 'neutral' | 'outline'; as?: 'div' | 'button'; disabled?: boolean;
} & HTMLAttributes<HTMLElement>;

export function IconCircle({ size, tone, as = 'div', className = '', children, ...props }: IconCircleProps) {
  const Tag: ElementType = as;
  return <Tag className={`icon-circle icon-circle--${size} icon-circle--${tone} ${className}`} {...props}>{children}</Tag>;
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="eyebrow">{children}</p>;
}

export function AppHeader({ variant = 'flow', title, subtitle, onBack }: {
  variant?: 'notice' | 'flow'; title?: string; subtitle?: string; onBack?: () => void;
}) {
  if (variant === 'notice') return <header className="app-header app-header--notice">
    <span className="wordmark" aria-label="Nudge">nudge</span>
    <IconCircle as="button" size="small" tone="surface" className="avatar" disabled aria-label="Profile, unavailable in this prototype" title="Profile is outside this prototype">A</IconCircle>
  </header>;
  return <header className="app-header app-header--flow">
    <button className="icon-button back-button" onClick={onBack} aria-label="Go back"><CaretLeftIcon aria-hidden="true" /></button>
    <div className="header-titles"><span className="header-title"><MoneyText>{title}</MoneyText></span>{subtitle && <span className="header-subtitle"><MoneyText>{subtitle}</MoneyText></span>}</div>
  </header>;
}

export function BottomNavigation() {
  return <nav className="bottom-navigation" aria-label="Main navigation">
    <button className="nav-item is-active" aria-current="page" aria-label="Home"><HouseIcon weight="fill" aria-hidden="true" /><span>Home</span></button>
    <button className="nav-item" disabled title="Accounts is outside this prototype"><CreditCardIcon weight="light" aria-hidden="true" /><span>Accounts</span></button>
    <button className="nav-item" disabled title="Profile is outside this prototype"><UserIcon weight="light" aria-hidden="true" /><span>Profile</span></button>
  </nav>;
}

export function PrimaryButton({ children, icon = 'arrow', className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { icon?: 'arrow' | 'external' }) {
  const Icon = icon === 'external' ? ArrowSquareOutIcon : ArrowRightIcon;
  return <button className={`primary-button ${className}`} {...props}><span>{children}</span><Icon weight="light" aria-hidden="true" /></button>;
}

export function SecondaryButton({ children, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button className="secondary-button" {...props}>{children}</button>;
}

export function RoundedCard({ children, variant = 'surface', className = '' }: {
  children: ReactNode; variant?: 'surface' | 'sheet' | 'mint' | 'lavender' | 'neutral'; className?: string;
}) {
  return <div className={`rounded-card rounded-card--${variant} ${className}`}>{variant === 'sheet' && <div className="sheet-handle" aria-hidden="true" />}{children}</div>;
}

export function StatusBadge({ children }: { children: ReactNode }) {
  return <span className="status-badge">{children}</span>;
}

export function FinancialAmount({ amount, size = 'hero', className = '' }: {
  amount: number; size?: 'hero' | 'statement' | 'inline'; className?: string;
}) {
  return <span className={`money financial-amount financial-amount--${size} ${className}`}>{money(amount)}</span>;
}

export function ListRow({ label, detail, icon, trailing, className = '' }: {
  label: ReactNode; detail?: ReactNode; icon?: ReactNode; trailing?: ReactNode; className?: string;
}) {
  return <div className={`list-row ${className}`}>
    {icon}
    <div className="list-row-text"><span className="list-row-label"><MoneyText>{label}</MoneyText></span>{detail && <span className="list-row-detail"><MoneyText>{detail}</MoneyText></span>}</div>
    {trailing && <div className="list-row-trailing">{trailing}</div>}
  </div>;
}

// Non-interactive week strip: seven days with Today, Due and Payday markers. Reused by every scenario.
export function WeekStrip({ week }: { week: ReturnType<typeof weekFor> }) {
  return <div className="week-strip" role="img" aria-label={week.label}>
    {week.days.map(day => {
      const marker = week.markers.find(item => item.day === day);
      return <div className={`week-day ${marker ? `week-day--${marker.kind}` : ''}`} key={day}>
        <span className="week-date">{day}</span>
        {marker && <span className="week-marker"><span className="week-dot" />{marker.label}</span>}
      </div>;
    })}
  </div>;
}

const modes: { value: PaymentMode; label: string }[] = [
  { value: 'full', label: 'Full' }, { value: 'minimum', label: 'Minimum' }, { value: 'custom', label: 'Custom' },
];

export function SegmentedControl({ value, onChange }: { value: PaymentMode; onChange: (mode: PaymentMode) => void }) {
  return <fieldset className="segmented-control">
    <legend className="sr-only">Payment option</legend>
    {modes.map(mode => <label className={`segment ${value === mode.value ? 'is-selected' : ''}`} key={mode.value}>
      <input type="radio" name="payment-mode" value={mode.value} checked={value === mode.value} onChange={() => onChange(mode.value)} />
      <span>{mode.label}</span>
    </label>)}
  </fieldset>;
}

export function AmountSlider({ value, onChange }: { value: number; onChange: (amount: number) => void }) {
  const progress = (value - demo.minimumPayment) / (demo.statementBalance - demo.minimumPayment) * 100;
  const { cashKept, stillOwed } = paymentSummary(value);
  return <div className="amount-slider">
    <label htmlFor="payment-amount" className="sr-only">Payment amount</label>
    <input id="payment-amount" type="range" min={demo.minimumPayment} max={demo.statementBalance} step="1" value={value}
      aria-valuetext={`${money(value)} payment, ${money(cashKept)} cash kept, ${money(stillOwed)} still owed`}
      onChange={event => onChange(Number(event.target.value))} style={{ '--range-progress': `${progress}%` } as CSSProperties} />
    <div className="slider-endpoints" aria-hidden="true"><span className="money">{money(demo.minimumPayment)}</span><span className="money">{money(demo.statementBalance)}</span></div>
  </div>;
}

// Mint means the cash goal is kept; below the goal, Cash kept uses the neutral fill. The text that says so
// lives in the screen's note (Decide's note title, Confirm's note), so color is never the only signal.
export function CashSummary({ amount, variant = 'columns' }: { amount: number; variant?: 'columns' | 'rows' }) {
  const { cashKept, stillOwed } = paymentSummary(amount);
  const keepsGoal = cashKept >= demo.cashBufferGoal;
  return <div className={`cash-summary cash-summary--${variant}`}>
    <div className={`cash-kept ${keepsGoal ? 'is-goal-kept' : 'is-below-goal'}`}>
      <FinancialAmount amount={cashKept} size="inline" />
      <span className="cash-summary-label">Cash kept</span>
    </div>
    <div className="still-owed"><FinancialAmount amount={stillOwed} size="inline" /><span className="cash-summary-label">Still owed</span></div>
  </div>;
}

// Sticky bottom action bar: content scrolls above it. Use it for each flow screen's primary action.
export function ActionBar({ children }: { children: ReactNode }) {
  return <div className="action-bar">{children}</div>;
}

export function EducationNote({ title, children, compact = false }: { title?: string; children: ReactNode; compact?: boolean }) {
  return <RoundedCard variant={compact ? 'neutral' : 'lavender'} className={`education-note ${compact ? 'education-note--compact' : ''}`}>
    <InfoIcon weight="fill" className="info-icon" aria-hidden="true" />
    <div>{title && <p className="education-title"><MoneyText>{title}</MoneyText></p>}<p className="education-body"><MoneyText>{children}</MoneyText></p></div>
  </RoundedCard>;
}

export function ToggleSwitch({ checked, onChange }: { checked: boolean; onChange: (checked: boolean) => void }) {
  return <label className="toggle-switch">
    <input type="checkbox" role="switch" aria-label={`Review after payday, ${demo.payday}`} checked={checked} onChange={event => onChange(event.target.checked)} />
    <span className="toggle-track" aria-hidden="true"><span /></span>
  </label>;
}

export function SaveChoice({ value, onChange, ruleDescription, ruleNote }: {
  value: SaveChoiceValue; onChange: (value: SaveChoiceValue) => void; ruleDescription: string; ruleNote?: string | null;
}) {
  const options: { value: SaveChoiceValue; title: string; detail: string; note?: string | null }[] = [
    { value: 'once', title: 'Only this time', detail: 'Nudge asks again next month.' },
    { value: 'rule', title: 'Make it my rule', detail: ruleDescription, note: ruleNote },
  ];
  return <fieldset className="save-choice">
    <legend className="eyebrow">Save this choice</legend>
    {options.map(option => <label className={`save-option ${value === option.value ? 'is-selected' : ''}`} key={option.value}>
      <input type="radio" name="save-choice" value={option.value} checked={value === option.value} onChange={() => onChange(option.value)} />
      <span><span className="save-option-title">{option.title}</span><span className="save-option-detail"><MoneyText>{option.detail}</MoneyText></span>{option.note && <Tag className="save-option-tag">{option.note}</Tag>}</span>
    </label>)}
  </fieldset>;
}
