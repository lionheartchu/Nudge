import { ArrowRight, Bank, CreditCard, Eye, IdentificationCard, Receipt } from '@phosphor-icons/react';
import { accessPurpose, dataAccess, institutionsById, plannedControls, plannedPermissions, whyNeeded, type DataAccessId } from './fixtures';
import { FlowCard, InstitutionLogo } from './parts';
import type { Variant } from './study';

const accessIcons: Record<DataAccessId, typeof Bank> = { balances: Bank, transactions: Receipt, credit: CreditCard, accounts: IdentificationCard };

// Critical study screen. A and B share the summary, purpose, planned permissions, details, exits and CTA;
// B adds only "How access would work". The card's fixed height keeps the CTA in the same place in both.
// `prototypeNote` is off in study sessions, where research consent covers it; the reveal follows the CTA.
export function Consent({ providerId, variant, prototypeNote, onBack, onNotNow, onContinue }: {
  providerId: string; variant: Variant; prototypeNote: boolean; onBack: () => void; onNotNow: () => void; onContinue: () => void;
}) {
  const institution = institutionsById([providerId])[0];
  const name = institution?.name ?? 'your institution';
  // Opening Details scrolls it into view inside the card's scrolling body, clear of the footer.
  const reveal = (details: HTMLDetailsElement) => { if (details.open) requestAnimationFrame(() => details.scrollIntoView({ block: 'nearest' })); };

  return <FlowCard step="consent" onBack={onBack} data-variant={variant}
    note={prototypeNote ? 'Prototype study · No credentials will be requested.' : undefined}
    actions={<>
      <button type="button" className="btn btn-quiet" onClick={onNotNow}>Not now</button>
      <button type="button" className="btn btn-primary btn-large" onClick={onContinue}>Continue to {name} sign-in <ArrowRight size={20} aria-hidden /></button>
    </>}>
    <div className="link-consent">
      <div className="consent-head">
        <InstitutionLogo institution={institution} />
        <h1 className="link-title consent-title">Review access for <span className="link-title-accent">{name}</span></h1>
      </div>
      <p className="link-lede">{accessPurpose}</p>
      <ul className="access-grid" aria-label="Information Nudge would request">
        {dataAccess.map(item => {
          const Icon = accessIcons[item.id];
          return <li key={item.id}><span className="access-icon" aria-hidden="true"><Icon size={20} /></span><span><strong>{item.title}</strong><span>{item.detail}</span></span></li>;
        })}
      </ul>
      <p className="access-permissions"><Eye className="link-icon" aria-hidden /><span>{plannedPermissions}</span></p>
      {variant === 'B' && <section className="planned" aria-labelledby="planned-title">
        <h2 id="planned-title">How access would work</h2>
        <ul>{plannedControls.map(control => <li key={control.title}><strong>{control.title}:</strong> {control.body}</li>)}</ul>
      </section>}
      <details className="disclosure link-details" onToggle={event => reveal(event.currentTarget)}>
        <summary>Details: why each item is needed</summary>
        <dl>{dataAccess.map(item => <div key={item.id}><dt>{item.title}</dt><dd>{item.why}</dd></div>)}</dl>
        <p>{whyNeeded}</p>
      </details>
    </div>
  </FlowCard>;
}
