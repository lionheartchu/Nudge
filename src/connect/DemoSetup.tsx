import { ArrowRight, CheckCircle } from '@phosphor-icons/react';
import { demoAccounts, institutionsById, listNames, type DemoAccount } from './fixtures';
import { accountIcons, FlowCard } from './parts';

// Fictional account masks: the dots are decorative; screen readers hear "ending in 4821".
const Mask = ({ account }: { account: DemoAccount }) => <span className="mask num"><span className="mask-dots" aria-hidden="true">····</span> <span className="sr-only">ending in </span>{account.mask}</span>;
const added = (count: number) => `${count} demo ${count === 1 ? 'account' : 'accounts'} added`;

// Post-reveal only. Every account here is a display fixture for Alex, a fictional person.
export function DemoAccounts({ selected, onToggle, onBack, onContinue }: {
  selected: string[]; onToggle: (id: string) => void; onBack: () => void; onContinue: () => void;
}) {
  // One fictional-data disclosure (tag + lede); the rest avoids repeating "demo".
  return <FlowCard step="accounts" onBack={onBack} note={`${selected.length} ${selected.length === 1 ? 'account' : 'accounts'} selected`}
    actions={<button type="button" className="btn btn-primary btn-large" onClick={onContinue}>Review demo setup <ArrowRight size={20} aria-hidden /></button>}>
    <p className="link-tag">Sample data</p>
    <h1 className="link-title">Choose sample accounts</h1>
    <p className="link-lede">These accounts belong to Alex, a fictional person. They aren’t from your institutions or any real bank.</p>
    <ul className="provider-list" aria-label="Sample accounts">
      {demoAccounts.map(account => {
        const on = selected.includes(account.id);
        const Icon = accountIcons[account.type];
        return <li key={account.id}><label className={on ? 'provider is-selected' : 'provider'}>
          <Icon className="link-icon" aria-hidden />
          <span className="provider-text"><strong id={account.id}>{account.label} <Mask account={account} /></strong><span id={`${account.id}-note`}>{account.note}</span></span>
          <input type="checkbox" checked={on} disabled={account.scenario} aria-labelledby={account.id} aria-describedby={`${account.id}-note`} onChange={() => onToggle(account.id)} />
        </label></li>;
      })}
    </ul>
  </FlowCard>;
}

export function DemoReview({ providerIds, accountIds, onBack, onEditInstitutions, onEditAccounts, onFinish }: {
  providerIds: string[]; accountIds: string[];
  onBack: () => void; onEditInstitutions: () => void; onEditAccounts: () => void; onFinish: () => void;
}) {
  const accounts = demoAccounts.filter(account => accountIds.includes(account.id));
  return <FlowCard step="review" onBack={onBack} note="Sample data · No real accounts are linked."
    actions={<button type="button" className="btn btn-primary btn-large" onClick={onFinish}>Continue to overview <ArrowRight size={20} aria-hidden /></button>}>
    <p className="link-tag">Sample data</p>
    <h1 className="link-title">Review your demo setup</h1>
    <p className="link-lede">Nudge will show Alex’s sample data next. Nothing from your institutions is included.</p>
    <section className="review-block" aria-labelledby="review-institutions">
      <div className="link-block-heading">
        <h2 id="review-institutions" className="link-subtitle">Institution you chose</h2>
        <button type="button" className="btn btn-quiet btn-small" aria-label="Edit institution" onClick={onEditInstitutions}>Edit</button>
      </div>
      <p>{listNames(institutionsById(providerIds).map(institution => institution.name))}</p>
      <p className="fine">Not connected. This prototype doesn’t link real accounts.</p>
    </section>
    <section className="review-block" aria-labelledby="review-accounts">
      <div className="link-block-heading">
        <h2 id="review-accounts" className="link-subtitle">Sample accounts</h2>
        <button type="button" className="btn btn-quiet btn-small" aria-label="Edit sample accounts" onClick={onEditAccounts}>Edit</button>
      </div>
      <ul className="review-accounts">
        {accounts.map(account => {
          const Icon = accountIcons[account.type];
          return <li key={account.id}><Icon className="link-icon" aria-hidden /><span>{account.label} <Mask account={account} /></span><span className="fine">{account.scenario ? 'Card-payment demo' : 'Sample only'}</span></li>;
        })}
      </ul>
    </section>
    <p className="link-status" role="status"><CheckCircle size={20} weight="fill" aria-hidden /> {added(accounts.length)}</p>
  </FlowCard>;
}
