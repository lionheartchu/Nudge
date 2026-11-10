import type { ReactNode } from 'react';
import { ArrowLeft, Bank, ChartLineUp, Check, CreditCard, PiggyBank } from '@phosphor-icons/react';
import type { AccountType, Institution, InstitutionCategory } from './fixtures';
import type { LinkStep } from './state';

// Plain category icons, as in Overview; also the fallback for an institution without a logo.
export const categoryIcons: Record<InstitutionCategory, typeof Bank> = { bank: Bank, card: CreditCard, investment: ChartLineUp };
export const accountIcons: Record<AccountType, typeof Bank> = { checking: Bank, savings: PiggyBank, credit: CreditCard, investments: ChartLineUp };

// The institution's local brand mark on a white circle (IconCircle xsmall or medium), or its category icon.
// Decorative: the institution's name is always shown next to it.
export function InstitutionLogo({ institution, size = 'xsmall' }: { institution?: Institution; size?: 'xsmall' | 'medium' }) {
  const Icon = categoryIcons[institution?.categories[0] ?? 'bank'];
  return <span className={`institution-logo institution-logo-${size}`} aria-hidden="true">
    {institution?.logo ? <img src={institution.logo} alt="" /> : <Icon />}
  </span>;
}

const connectSteps: { id: LinkStep; label: string }[] = [
  { id: 'providers', label: 'Institution' }, { id: 'consent', label: 'Data access' }, { id: 'handoff', label: 'Sign in' },
];
const demoSteps: { id: LinkStep; label: string }[] = [{ id: 'accounts', label: 'Sample accounts' }, { id: 'review', label: 'Review' }];

// The reveal is a boundary: before it, "Connect accounts"; after it, a separate "Demo setup" sequence.
export function Steps({ current }: { current: LinkStep }) {
  const demo = demoSteps.some(step => step.id === current);
  const steps = demo ? demoSteps : connectSteps;
  const index = steps.findIndex(step => step.id === current);
  return <div className="link-steps">
    <p className="link-phase">{demo ? 'Demo setup' : 'Connect accounts'}</p>
    <ol aria-label={`${demo ? 'Demo setup' : 'Connection'} steps, step ${index + 1} of ${steps.length}`}>
      {steps.map((step, i) => <li key={step.id} className={i < index ? 'is-done' : i === index ? 'is-current' : undefined} aria-current={i === index ? 'step' : undefined}>
        <span className="link-step-mark" aria-hidden="true">{i < index ? <Check size={12} weight="bold" /> : i + 1}</span>
        <span className="link-step-label">{step.label}</span>{i < index && <span className="sr-only"> (done)</span>}
      </li>)}
    </ol>
  </div>;
}

// One centered surface per step: Back and progress on top, content, then the actions. The card keeps a
// fixed minimum height, so the footer (and the consent CTA in both variants) sits in the same place;
// when content runs longer, the footer sticks to the bottom of the window.
export function FlowCard({ step, onBack, note, actions, wide = false, children, ...data }: {
  step?: LinkStep; onBack?: () => void; note?: ReactNode; actions?: ReactNode; wide?: boolean; children: ReactNode;
  'data-variant'?: string; 'data-session'?: string;
}) {
  return <div className={wide ? 'link-card link-card-wide' : 'link-card'} {...data}>
    <div className="link-card-head">
      {onBack ? <button type="button" className="btn btn-quiet link-back" onClick={onBack}><ArrowLeft size={18} aria-hidden /> Back</button> : <span />}
      {step && <Steps current={step} />}
    </div>
    <div className="link-card-body">{children}</div>
    {(note || actions) && <div className="link-card-foot">
      {note && <p className="link-card-note" aria-live="polite">{note}</p>}
      <div className="link-card-actions">{actions}</div>
    </div>}
  </div>;
}
