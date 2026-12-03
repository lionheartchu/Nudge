import { useEffect, useId, useRef, useState } from 'react';
import { ArrowRight } from '@phosphor-icons/react';
import { Dialog } from '../components/Dialog';
import { money } from '../model';
import type { PlaidSession } from '../flow';
import { checkDay, investmentKind, readSnapshot, type PlaidReading } from './adapter';
import { prepareLink, readAccounts, type PlaidAccount } from './link';
import '../styles/plaid.css';

type Step =
  | { name: 'intro'; note?: string }
  | { name: 'opening' }
  | { name: 'linking' } // Plaid Link is open; Nudge's dialog steps aside
  | { name: 'reading' }
  | { name: 'review'; reading: PlaidReading }
  | { name: 'error'; message: string };

const isInvestment = (a: PlaidAccount) => a.type === 'investment' || a.type === 'brokerage';
const kind = (a: PlaidAccount) => `${isInvestment(a) ? investmentKind(a.subtype) : a.subtype ? `${a.subtype[0].toUpperCase()}${a.subtype.slice(1)}` : a.type}${a.mask ? ` ••${a.mask}` : ''}`;
// Cash accounts show what's available; a card shows what's owed (Plaid's `available` is the unused credit).
function amount(a: PlaidAccount) {
  const value = a.type === 'credit' || isInvestment(a) ? a.current : a.available ?? a.current;
  return value === null ? '—' : a.type === 'credit' ? `${money(value)} owed` : money(value);
}

function DateField({ label, hint, value, error, min, max, onChange }: {
  label: string; hint: string; value: string; error: string | null; min: string; max: string; onChange: (value: string) => void;
}) {
  const id = useId();
  return <div className="plaid-field">
    <label className="reason-input" htmlFor={id}><span>{label}</span>
      <input id={id} type="date" min={min} max={max} value={value} aria-invalid={!!error}
        aria-describedby={`${id}-hint${error ? ` ${id}-error` : ''}`} onChange={event => onChange(event.target.value)} /></label>
    <p id={`${id}-hint`} className="fine">{hint}</p>
    {error && <p id={`${id}-error`} className="field-error">{error}</p>}
  </div>;
}

// "Connect your accounts" (Plaid Sandbox), opened from the Overview. Plaid Link runs in Plaid's own frame; Nudge
// then shows the connected accounts, asks only for what the comparison needs and the accounts don't include (the
// card's due date, the next payday), and continues into the same Overview. Accounts that can't be compared say
// why, with the sample data one step away. Test sign-in details stay in a disclosure (and in the docs).
// In the local mock (PLAID_MOCK=1 npm run dev) the same screens run on fixtures, labeled as a mock throughout.
export function PlaidConnect({ mock = false, replacing, onClose, onConnect, onUseSample }: {
  mock?: boolean; replacing: boolean; onClose: () => void; onConnect: (session: PlaidSession) => void; onUseSample: () => void;
}) {
  const [step, setStep] = useState<Step>({ name: 'intro' });
  const [due, setDue] = useState('');
  const [payday, setPayday] = useState('');
  const [tried, setTried] = useState(false);
  const live = useRef(true);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { live.current = true; return () => { live.current = false; }; }, []);
  useEffect(() => { heading.current?.focus(); }, [step.name]);

  const start = async () => {
    setStep({ name: 'opening' });
    try {
      const open = await prepareLink();
      if (!live.current) return;
      setStep({ name: 'linking' });
      const result = await open();
      if (!live.current) return;
      if (result.status === 'exit') return setStep({ name: 'intro', note: 'Plaid closed before any accounts were connected.' });
      if (result.status === 'error') return setStep({ name: 'error', message: result.message });
      setStep({ name: 'reading' });
      const snapshot = await readAccounts(result.publicToken);
      if (!live.current) return;
      setDue(''); setPayday(''); setTried(false);
      setStep({ name: 'review', reading: readSnapshot(snapshot, result.institution) });
    } catch (error) {
      if (live.current) setStep({ name: 'error', message: error instanceof Error ? error.message : 'Plaid didn’t connect.' });
    }
  };

  if (step.name === 'linking') return null;
  const title = 'plaid-connect-title';
  const head = (text: string, tag = mock ? 'Plaid mock · Local development only' : 'Plaid Sandbox') => <>
    <p className="plaid-tag">{tag}</p>
    <h2 id={title} ref={heading} tabIndex={-1}>{text}</h2>
  </>;

  if (step.name === 'intro' || step.name === 'opening') return <Dialog className="dialog plaid-dialog" labelledBy={title} onClose={onClose}>
    {head('Connect your accounts', mock ? undefined : 'Plaid Sandbox · Test accounts only')}
    <p>Connect a checking account and a credit card to see your card payment options with their balances and dates. Investment accounts, if you have them, appear beside them. {mock ? 'Plaid isn’t contacted: you’ll choose mock test accounts next.' : 'Use a Plaid test sign-in, not a real bank login.'}</p>
    {!mock && <details className="disclosure plaid-details">
      <summary>Test sign-in details</summary>
      <ul>
        <li><strong>user_nudge</strong>, any password: a month like the sample data, when your team has set it up.</li>
        <li><strong>user_good</strong> / <strong>pass_good</strong>: Plaid’s standard test user.</li>
      </ul>
      <p>Nudge reads balances, the card statement, recent transactions and any investment holdings once, and doesn’t keep the connection. user_good includes test retirement accounts.</p>
    </details>}
    {step.name === 'intro' && step.note && <p className="plaid-note" role="status">{step.note}</p>}
    <div className="dialog-actions">
      <button type="button" className="btn btn-quiet" onClick={onClose}>Cancel</button>
      <button type="button" className="btn btn-primary" disabled={step.name === 'opening'} onClick={start}>{step.name === 'opening' ? 'Opening Plaid…' : <>Continue to Plaid <ArrowRight size={18} aria-hidden /></>}</button>
    </div>
  </Dialog>;

  if (step.name === 'reading') return <Dialog className="dialog plaid-dialog" labelledBy={title} onClose={onClose}>
    {head('Connecting…')}
    <p className="dialog-note" role="status">Reading balances and recent transactions.</p>
  </Dialog>;

  if (step.name === 'error') return <Dialog className="dialog plaid-dialog" labelledBy={title} onClose={onClose}>
    {head('Couldn’t connect')}
    <p>{step.message}</p>
    <div className="dialog-actions">
      <button type="button" className="btn btn-quiet" onClick={onClose}>Close</button>
      <button type="button" className="btn btn-primary" onClick={start}>Try again</button>
    </div>
  </Dialog>;

  const { reading } = step;
  const accounts = <ul className="plaid-accounts" aria-label="Connected accounts">{reading.accounts.map(a => <li key={a.id}>
    <span><strong>{a.name}</strong><span>{kind(a)}</span></span>
    <span className="num">{amount(a)}</span>
  </li>)}</ul>;

  if (reading.problems.length) return <Dialog className="dialog plaid-dialog" labelledBy={title} onClose={onClose}>
    {head('These accounts can’t be compared yet')}
    <p className="dialog-note">{reading.institution}</p>
    {accounts}
    <ul className="plaid-problems">{reading.problems.map(p => <li key={p}>{p}</li>)}</ul>
    <div className="dialog-actions">
      <button type="button" className="btn btn-quiet" onClick={start}>Try other accounts</button>
      <button type="button" className="btn btn-primary" onClick={onUseSample}>Use sample data</button>
    </div>
  </Dialog>;

  const dueValue = reading.bankDue ?? due;
  const paydayValue = reading.estimatedPayday ?? payday;
  const dueError = reading.bankDue ? null : checkDay(due, reading, 'due');
  const paydayError = reading.estimatedPayday ? null : checkDay(payday, reading, 'payday');
  const asks = Number(!reading.bankDue) + Number(!reading.estimatedPayday);
  const proceed = () => {
    setTried(true);
    if (dueError || paydayError) return;
    onConnect({ id: Math.random().toString(36).slice(2, 10), scenario: reading.build(dueValue, paydayValue), decisions: [], ...(mock ? { mock: true as const } : {}) });
  };
  return <Dialog className="dialog plaid-dialog" labelledBy={title} onClose={onClose}>
    {head('Accounts connected')}
    <p className="dialog-note">{reading.institution}</p>
    {accounts}
    {asks > 0 && <section className="plaid-section" aria-labelledby="plaid-needed">
      <h3 id="plaid-needed">{asks === 1 ? 'One date to add' : 'Two dates to add'}</h3>
      {!reading.bankDue && <DateField label="Card due date" hint="Not included with these accounts. Use the date on the card statement."
        value={due} error={tried ? dueError : null} min={reading.firstDay} max={reading.lastDay} onChange={setDue} />}
      {!reading.estimatedPayday && <DateField label="Next payday" hint="No regular payroll deposits were found."
        value={payday} error={tried ? paydayError : null} min={reading.firstDay} max={reading.lastDay} onChange={setPayday} />}
    </section>}
    {replacing && <p className="dialog-note">This replaces the accounts in view and their saved decisions.</p>}
    <div className="dialog-actions">
      <button type="button" className="btn btn-quiet" onClick={onClose}>Cancel</button>
      <button type="button" className="btn btn-primary" onClick={proceed}>Continue <ArrowRight size={18} aria-hidden /></button>
    </div>
  </Dialog>;
}
