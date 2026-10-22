import { useId, useLayoutEffect, useState, type ButtonHTMLAttributes, type CSSProperties, type ElementType, type HTMLAttributes, type ReactNode, type Ref } from 'react';
import {
  ArrowRightIcon, CaretDownIcon, CaretLeftIcon, CheckCircleIcon, ClockCounterClockwiseIcon, CreditCardIcon, DatabaseIcon,
  HouseIcon, InfoIcon, SlidersHorizontalIcon, UserIcon, WifiHighIcon, CellSignalFullIcon, BatteryFullIcon,
} from '@phosphor-icons/react';
import { money, type weekFor } from '../data';

const moneyPattern = /(−?\$\d[\d,]*(?:\.\d+)?)/;

// The shared money utility: every dollar amount renders inside `.money` (tabular numerals).
export function MoneyText({ children }: { children: ReactNode }) {
  if (typeof children !== 'string') return <>{children}</>;
  return <>{children.split(moneyPattern).map((part, index) => index % 2 ? <span className="money" key={index}>{part}</span> : part)}</>;
}

export function Tag({ children, tone = 'neutral', className = '' }: { children: ReactNode; tone?: 'neutral' | 'goal' | 'alert'; className?: string }) {
  return <span className={`tag tag--${tone} ${className}`}><MoneyText>{children}</MoneyText></span>;
}

// One per screen, followed by one sentence that covers every simulated action on that screen.
export function PrototypeTag({ children = 'Simulated' }: { children?: ReactNode }) {
  return <Tag className="prototype-tag">{children}</Tag>;
}

// Where a number comes from: a demo account fact, a system inference, the user's confirmation or setting.
export type SourceKind = 'fact' | 'inferred' | 'confirmed' | 'setting';
const sourceIcons = { fact: DatabaseIcon, inferred: ClockCounterClockwiseIcon, confirmed: CheckCircleIcon, setting: SlidersHorizontalIcon };
export function SourceTag({ kind, children }: { kind: SourceKind; children: ReactNode }) {
  const Icon = sourceIcons[kind];
  return <span className={`source-tag source-tag--${kind}`}><Icon weight={kind === 'confirmed' ? 'fill' : 'regular'} aria-hidden="true" /><span>{children}</span></span>;
}

// Illustrative device chrome for the desktop presentation frame only; hidden on a real phone.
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

export function Eyebrow({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <p className={`eyebrow ${className}`}>{children}</p>;
}

export function AppHeader({ variant = 'flow', title, subtitle, onBack, backLabel = 'Go back' }: {
  variant?: 'home' | 'flow'; title?: string; subtitle?: string; onBack?: () => void; backLabel?: string;
}) {
  if (variant === 'home') return <header className="app-header app-header--home">
    <span className="wordmark" aria-label="Nudge">nudge</span>
    <div className="app-header-end">
      <Tag className="demo-tag">Demo · sample data</Tag>
      <IconCircle as="button" size="small" tone="surface" className="avatar" disabled aria-label="Profile, unavailable in this demo" title="Profile is outside this demo">A</IconCircle>
    </div>
  </header>;
  return <header className="app-header app-header--flow">
    <button className="icon-button back-button" onClick={onBack} aria-label={backLabel}><CaretLeftIcon aria-hidden="true" /></button>
    <div className="header-titles"><span className="header-title"><MoneyText>{title}</MoneyText></span>{subtitle && <span className="header-subtitle"><MoneyText>{subtitle}</MoneyText></span>}</div>
  </header>;
}

export function BottomNavigation() {
  return <nav className="bottom-navigation" aria-label="Main navigation">
    <button className="nav-item is-active" aria-current="page" aria-label="Home"><HouseIcon weight="fill" aria-hidden="true" /><span>Home</span></button>
    <button className="nav-item" disabled title="Accounts is outside this demo"><CreditCardIcon weight="light" aria-hidden="true" /><span>Accounts</span></button>
    <button className="nav-item" disabled title="Profile is outside this demo"><UserIcon weight="light" aria-hidden="true" /><span>Profile</span></button>
  </nav>;
}

export function PrimaryButton({ children, icon = 'arrow', className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { icon?: 'arrow' | 'none' }) {
  return <button className={`primary-button ${className}`} {...props}><span><MoneyText>{children}</MoneyText></span>{icon === 'arrow' && <ArrowRightIcon weight="light" aria-hidden="true" />}</button>;
}

export function SecondaryButton({ children, className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button className={`secondary-button ${className}`} {...props}><MoneyText>{children}</MoneyText></button>;
}

// Quiet inline action (Edit, Change, Undo). Keeps a 44px hit area.
export function TextButton({ children, className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" className={`text-button ${className}`} {...props}>{children}</button>;
}

export function RoundedCard({ children, variant = 'surface', className = '' }: {
  children: ReactNode; variant?: 'surface' | 'sheet' | 'mint' | 'lavender' | 'neutral'; className?: string;
}) {
  return <div className={`rounded-card rounded-card--${variant} ${className}`}>{children}</div>;
}

export function ListRow({ label, detail, icon, trailing, className = '' }: {
  label: ReactNode; detail?: ReactNode; icon?: ReactNode; trailing?: ReactNode; className?: string;
}) {
  return <div className={`list-row ${className}`}>
    {icon}
    <div className="list-row-text"><span className="list-row-label"><MoneyText>{label}</MoneyText></span>{detail && <span className="list-row-detail"><MoneyText>{detail}</MoneyText></span>}</div>
    {trailing && <div className="list-row-trailing">{typeof trailing === 'string' ? <MoneyText>{trailing}</MoneyText> : trailing}</div>}
  </div>;
}

// Non-interactive week strip: seven days with only the days that matter marked. Reused by every month.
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

// Sticky bottom action bar on glass: content scrolls above it. Each flow screen's primary action lives here.
export function ActionBar({ children, note }: { children: ReactNode; note?: ReactNode }) {
  return <div className="action-bar">{note && <div className="action-note">{note}</div>}<div className="action-buttons">{children}</div></div>;
}

// Tap-to-open explanation. Never hover-only.
export function Disclosure({ summary, children, className = '' }: { summary: ReactNode; children: ReactNode; className?: string }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return <div className={`disclosure ${open ? 'is-open' : ''} ${className}`}>
    <button type="button" className="disclosure-toggle" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
      <span>{summary}</span><CaretDownIcon aria-hidden="true" className="disclosure-caret" />
    </button>
    <div className="disclosure-body" id={id} hidden={!open}>{children}</div>
  </div>;
}

// A term whose definition opens on tap, shown inline under the label.
export function DefinedTerm({ term, children }: { term: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return <>
    <button type="button" className="defined-term" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
      <span><MoneyText>{term}</MoneyText></span><InfoIcon aria-hidden="true" />
    </button>
    <p className="definition" id={id} hidden={!open}><MoneyText>{children}</MoneyText></p>
  </>;
}

// Whole-dollar amount entry with a visible label and an inline error.
export function AmountField({ id, label, value, onChange, error, hint, autoFocus = false }: {
  id: string; label: string; value: string; onChange: (value: string) => void; error?: string | null; hint?: string; autoFocus?: boolean;
}) {
  const describedBy = [hint ? `${id}-hint` : '', error ? `${id}-error` : ''].filter(Boolean).join(' ') || undefined;
  return <div className="amount-field">
    <label htmlFor={id}>{label}</label>
    {hint && <span className="amount-hint" id={`${id}-hint`}><MoneyText>{hint}</MoneyText></span>}
    <div className="amount-input"><span aria-hidden="true">$</span>
      <input id={id} inputMode="numeric" autoComplete="off" value={value} onChange={event => onChange(event.target.value)}
        aria-invalid={error ? true : undefined} aria-describedby={describedBy} autoFocus={autoFocus} />
    </div>
    {error && <p className="field-error" id={`${id}-error`}><MoneyText>{error}</MoneyText></p>}
  </div>;
}

// Secondary amount control inside the option sheet. The side-by-side comparison stays primary.
export function AmountSlider({ value, min, max, onChange, label }: { value: number; min: number; max: number; onChange: (amount: number) => void; label: string }) {
  const progress = (value - min) / (max - min) * 100;
  return <div className="amount-slider">
    <input type="range" min={min} max={max} step="1" value={value} aria-label={label} aria-valuetext={money(value)}
      onChange={event => onChange(Number(event.target.value))} style={{ '--range-progress': `${progress}%` } as CSSProperties} />
    <div className="slider-endpoints" aria-hidden="true"><span className="money">{money(min)}</span><span className="money">{money(max)}</span></div>
  </div>;
}

// "Last time" vs "This time" for the next-month recheck. A table, so each value is read with its row and column.
export function ComparisonCard({ rows, note, caption }: {
  rows: { label: string; last: string; now: string }[]; note?: string; caption: string;
}) {
  return <div className="comparison-card">
    <table className="comparison-table">
      <caption className="sr-only">{caption}</caption>
      <thead><tr><th scope="col"><span className="sr-only">Item</span></th><th scope="col">Last time</th><th scope="col">This time</th></tr></thead>
      <tbody>{rows.map(row => <tr key={row.label} className={row.last === row.now ? '' : 'is-changed'}>
        <th scope="row">{row.label}</th>
        <td><MoneyText>{row.last}</MoneyText></td>
        <td><MoneyText>{row.now}</MoneyText></td>
      </tr>)}</tbody>
    </table>
    {note && <p className="comparison-note"><MoneyText>{note}</MoneyText></p>}
  </div>;
}
