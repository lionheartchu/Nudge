import { ArrowRight, Bank, ChartLineUp, CheckCircle, CreditCard, PiggyBank } from '@phosphor-icons/react';
import { formatBalance, type PlaidAccount } from './plaid';
import { FlowCard } from './parts';

const iconFor = (account: PlaidAccount) =>
  account.type === 'credit' ? CreditCard
    : account.type === 'investment' ? ChartLineUp
      : account.subtype === 'savings' ? PiggyBank : Bank;

const label = (account: PlaidAccount) => [account.subtype ?? account.type, account.mask ? `ending in ${account.mask}` : null].filter(Boolean).join(' · ');

// Shown after Plaid Link succeeds (non-study sessions). Plaid sandbox accounts are test data, not real money.
export function PlaidAccounts({ institution, accounts, onBack, onContinue }: {
  institution: string; accounts: PlaidAccount[]; onBack: () => void; onContinue: () => void;
}) {
  return <FlowCard onBack={onBack} note="Plaid sandbox · test accounts, no real money"
    actions={<button type="button" className="btn btn-primary btn-large" onClick={onContinue}>Continue to overview <ArrowRight size={20} aria-hidden /></button>}>
    <p className="link-tag">Plaid sandbox</p>
    <h1 className="link-title">Your accounts are connected</h1>
    <p className="link-lede">Nudge linked {institution} through Plaid’s sandbox. Nudge now uses these balances, the card statement and recent bills on the following screens.</p>
    <ul className="provider-list" aria-label="Connected accounts">
      {accounts.map(account => {
        const Icon = iconFor(account);
        const owed = account.type === 'credit' || account.type === 'loan';
        return <li key={account.id}><div className="provider is-selected">
          <Icon className="link-icon" aria-hidden />
          <span className="provider-text"><strong>{account.name}</strong><span>{label(account)}</span></span>
          <span className="num">{owed ? 'Owed ' : ''}{formatBalance(account.current, account.currency)}</span>
        </div></li>;
      })}
    </ul>
    <p className="link-status" role="status"><CheckCircle size={20} weight="fill" aria-hidden /> {accounts.length} {accounts.length === 1 ? 'account' : 'accounts'} connected</p>
  </FlowCard>;
}
