import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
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
  | { name: 'reading'; institution: string } // Plaid Link has closed; Nudge is reading and checking the accounts
  | { name: 'review'; reading: PlaidReading }
  | { name: 'error'; message: string };

const isInvestment = (a: PlaidAccount) => a.type === 'investment' || a.type === 'brokerage';
const kind = (a: PlaidAccount) => `${isInvestment(a) ? investmentKind(a.subtype) : a.subtype ? `${a.subtype[0].toUpperCase()}${a.subtype.slice(1)}` : a.type}${a.mask ? ` ••${a.mask}` : ''}`;
// Cash accounts show what's available; a card shows what's owed (Plaid's `available` is the unused credit).
function amount(a: PlaidAccount) {
  const value = a.type === 'credit' || isInvestment(a) ? a.current : a.available ?? a.current;
  return value === null ? '—' : a.type === 'credit' ? `${money(value)} owed` : money(value);
}
const isoValid = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v);
// Plaid Link shows its own progress. After it closes, Nudge's reading state appears only if reading the accounts
// takes longer than this, so a quick read goes straight to the accounts (the data is never held back).
const QUIET_MS = 300;
const shortDate = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); };

// Three quiet segments: connect, Plaid (and reading), accounts.
const Dots = ({ at }: { at: number }) => <span className="step-dots" aria-hidden="true">{[0, 1, 2].map(i => <i key={i} className={i < at ? 'is-done' : i === at ? 'is-cur' : undefined} />)}</span>;

function Ledger({ accounts }: { accounts: PlaidAccount[] }) {
  return <ul className="acct-ledger" aria-label="Connected accounts">{accounts.map(a => <li key={a.id}>
    <span><span className="acct-name">{a.name}</span><span className="acct-meta">{kind(a)}</span></span>
    <span className={`acct-bal num${a.type === 'credit' ? ' is-owed' : ''}`}>{amount(a)}</span>
  </li>)}</ul>;
}

// The picker's min and max don't stop typing, so typed dates get the same check (checkDay), shown once the field is
// left with a date in it, or on Continue.
function DateField({ label, hint, value, error, min, max, onChange, onLeave }: {
  label: string; hint: string; value: string; error: string | null; min: string; max: string; onChange: (value: string) => void; onLeave: () => void;
}) {
  const id = useId();
  return <div className="df">
    <label htmlFor={id}>{label}</label>
    <input id={id} type="date" min={min} max={max} value={value} aria-invalid={!!error}
      aria-describedby={`${id}-hint${error ? ` ${id}-error` : ''}`} onChange={event => onChange(event.target.value)} onBlur={onLeave} />
    <span id={`${id}-hint`} className="df-hint">{hint}</span>
    {error && <span id={`${id}-error`} className="df-err">{error}</span>}
  </div>;
}

// Today, the card due date and the next payday in date order; a date not yet entered waits on the right.
function MiniTimeline({ today, due, payday }: { today: string; due: string; payday: string }) {
  const rest = [{ type: 'due', label: 'Card due', iso: due, order: 1 }, { type: 'payday', label: 'Next payday', iso: payday, order: 2 }]
    .sort((a, b) => (a.iso && b.iso ? a.iso.localeCompare(b.iso) || a.order - b.order : a.iso ? -1 : b.iso ? 1 : a.order - b.order));
  return <div className="mini-tl" aria-label="Your dates in order">
    {[{ type: 'today', label: 'Today', iso: today, order: 0 }, ...rest].map(n => <div key={n.type} className={`mtl-node t-${n.type}${n.iso ? ' is-set' : ''}`}>
      <i className="mtl-dot" aria-hidden="true" />
      <span className="mtl-lbl">{n.label}</span>
      <span className="mtl-date num">{n.iso ? shortDate(n.iso) : 'Add date'}</span>
    </div>)}
  </div>;
}

// "Connect your accounts" (Plaid Sandbox), from the homepage or the Overview. Plaid Link runs in Plaid's own
// frame (the local mock replaces it with a labelled stand-in); Nudge's own sheet introduces the connection,
// prepares the accounts while they are read (no added waiting), shows them with only the dates the comparison
// needs and the accounts don't include, and explains accounts that can't be compared, with sample data one step
// away. Test sign-in details stay in a disclosure (and in the docs).
export function PlaidConnect({ mock = false, replacing, onClose, onConnect, onUseSample }: {
  mock?: boolean; replacing: boolean; onClose: () => void; onConnect: (session: PlaidSession) => void; onUseSample: () => void;
}) {
  const [step, setStep] = useState<Step>({ name: 'intro' });
  const [due, setDue] = useState('');
  const [payday, setPayday] = useState('');
  const [tried, setTried] = useState(false);
  const [left, setLeft] = useState({ due: false, payday: false });
  const [buildError, setBuildError] = useState<string | null>(null);
  const live = useRef(true);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { live.current = true; return () => { live.current = false; }; }, []);
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    setSlow(false);
    if (step.name !== 'reading') return;
    const timer = setTimeout(() => setSlow(true), QUIET_MS);
    return () => clearTimeout(timer);
  }, [step.name]);
  useEffect(() => { heading.current?.focus(); }, [step.name, slow]);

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
      setStep({ name: 'reading', institution: result.institution });
      const snapshot = await readAccounts(result.publicToken);
      if (!live.current) return;
      setDue(snapshot.mockDates?.due ?? ''); setPayday(snapshot.mockDates?.payday ?? ''); setTried(false); setLeft({ due: false, payday: false }); setBuildError(null);
      const reading = readSnapshot(snapshot, result.institution);
      setStep({ name: 'review', reading });
    } catch (error) {
      if (live.current) setStep({ name: 'error', message: error instanceof Error ? error.message : 'Plaid didn’t connect.' });
    }
  };

  if (step.name === 'linking' || (step.name === 'reading' && !slow)) return null;
  const title = 'plaid-connect-title';
  const head = (text: string, at: number, institution?: string, sub?: ReactNode) => <div className="sheet-head">
    <div>
      <h2 id={title} ref={heading} tabIndex={-1} className="sheet-h2">{text}</h2>
      {institution && <p className="sheet-inst">{institution}</p>}
      {sub}
    </div>
    <Dots at={at} />
  </div>;
  const sheet = (children: ReactNode) => <Dialog className="dialog plaid-dialog" labelledBy={title} onClose={onClose}>{children}</Dialog>;

  if (step.name === 'intro' || step.name === 'opening') return sheet(<div className="sheet-body">
    {head('Connect your accounts', 0)}
    <p className="sheet-sub">{mock
      ? 'Connect a checking account and a credit card to see your payment options with their balances and dates. This is the local mock: Plaid isn’t contacted.'
      : 'Connect a checking account and a credit card through Plaid Sandbox to see your payment options with their balances and dates. Use a test sign-in, not a real bank login.'}</p>
    {!mock && <details className="cred-box">
      <summary>Test sign-in details</summary>
      <ul className="cred-list">
        <li><strong>user_nudge</strong>, any password: a month like the sample data, when your team has set it up.</li>
        <li><strong>user_good</strong> / <strong>pass_good</strong>: Plaid’s standard test user.</li>
      </ul>
      <p className="cred-note">Nudge reads balances, the card statement, recent transactions and any investment holdings once, and doesn’t keep the connection. user_good includes test retirement accounts.</p>
    </details>}
    {step.name === 'intro' && step.note && <p className="sheet-note" role="status">{step.note}</p>}
    <div className="sheet-actions">
      <button type="button" className="btn btn-quiet" onClick={onClose}>Cancel</button>
      <button type="button" className="btn btn-primary" disabled={step.name === 'opening'} onClick={start}>{step.name === 'opening' ? 'Opening Plaid…' : <>Continue to Plaid <ArrowRight size={18} aria-hidden /></>}</button>
    </div>
  </div>);

  if (step.name === 'reading') return sheet(<div className="sheet-body">
    {head('Reading your accounts…', 1, step.institution)}
    <div className="sheet-progress" role="progressbar" aria-label="Reading your accounts" aria-busy="true"><i /></div>
  </div>);

  if (step.name === 'error') return sheet(<div className="sheet-body">
    {head('Couldn’t connect', 1)}
    <p className="sheet-callout">{step.message}</p>
    <div className="sheet-actions">
      <button type="button" className="btn btn-quiet" onClick={onClose}>Close</button>
      <button type="button" className="btn btn-primary" onClick={start}>Try again</button>
    </div>
  </div>);

  const { reading } = step;
  // Accounts that can't be compared: the reason first, then only the accounts it's about (checking and cards),
  // with the way out right after them.
  const relevant = reading.accounts.filter(a => (a.type === 'depository' && a.subtype === 'checking') || a.type === 'credit');
  const others = reading.accounts.length - relevant.length;
  if (reading.problems.length) return sheet(<div className="sheet-body">
    {head('These accounts can’t be compared yet', 2, reading.institution)}
    <ul className="sheet-callout problem-list">{reading.problems.map(p => <li key={p}>{p}</li>)}</ul>
    {relevant.length > 0 && <Ledger accounts={relevant} />}
    {others > 0 && <p className="sheet-note">{others === 1 ? '1 other account isn’t' : `${others} other accounts aren’t`} used for this comparison.</p>}
    <div className="sheet-actions">
      <button type="button" className="btn btn-quiet" onClick={start}>Try other accounts</button>
      <button type="button" className="btn btn-primary" onClick={onUseSample}>Use sample data</button>
    </div>
  </div>);

  const dueValue = reading.bankDue ?? due;
  const paydayValue = reading.estimatedPayday ?? payday;
  const dueError = reading.bankDue ? null : checkDay(due, reading, 'due');
  const paydayError = reading.estimatedPayday ? null : checkDay(payday, reading, 'payday');
  const asks = Number(!reading.bankDue) + Number(!reading.estimatedPayday);
  // The timeline shows only dates that pass the check; others wait on the right as “Add date”.
  const dueShown = !dueError && isoValid(dueValue) ? dueValue : '';
  const paydayShown = !paydayError && isoValid(paydayValue) ? paydayValue : '';
  const sameDay = !!dueShown && dueShown === paydayShown;
  const shows = (field: 'due' | 'payday', value: string) => tried || (left[field] && value !== '');
  const proceed = () => {
    setTried(true);
    if (dueError || paydayError) return;
    try {
      onConnect({ id: Math.random().toString(36).slice(2, 10), scenario: reading.build(dueValue, paydayValue), decisions: [], ...(mock ? { mock: true as const } : {}) });
    } catch (error) {
      setBuildError(error instanceof Error ? error.message : 'These dates can’t be used.');
    }
  };
  return sheet(<div className="sheet-body">
    {head('Accounts connected', 2, reading.institution)}
    <Ledger accounts={reading.accounts} />
    {asks > 0 && <section className="dates-block" aria-labelledby="plaid-needed">
      <div className="dates-head">
        <h3 id="plaid-needed" className="dates-title">{asks === 1 ? 'One date to add' : 'Two dates to add'}</h3>
        {sameDay && <span className="dates-why">Same day · ordered automatically</span>}
      </div>
      <MiniTimeline today={reading.today} due={dueShown} payday={paydayShown} />
      <div className="date-fields">
        {!reading.bankDue && <DateField label="Card due date" hint={reading.dueNote ?? 'Not included with these accounts.'}
          value={due} error={shows('due', due) ? dueError : null} min={reading.firstDay} max={reading.lastDay}
          onChange={value => { setDue(value); setBuildError(null); }} onLeave={() => setLeft(l => ({ ...l, due: true }))} />}
        {!reading.estimatedPayday && <DateField label="Next payday" hint="No regular payroll deposits found."
          value={payday} error={shows('payday', payday) ? paydayError : null} min={reading.firstDay} max={reading.lastDay}
          onChange={value => { setPayday(value); setBuildError(null); }} onLeave={() => setLeft(l => ({ ...l, payday: true }))} />}
      </div>
    </section>}
    {buildError && <p className="sheet-callout" role="alert">{buildError}</p>}
    {replacing && <p className="sheet-note">This replaces the accounts in view and their saved decisions.</p>}
    <div className="sheet-actions">
      <button type="button" className="btn btn-quiet" onClick={onClose}>Cancel</button>
      <button type="button" className="btn btn-primary" onClick={proceed}>Continue <ArrowRight size={18} aria-hidden /></button>
    </div>
  </div>);
}
