import { useState } from 'react';
import { CheckCircleIcon } from '@phosphor-icons/react';
import { accounts, money, months, reasonTags, signedMoney, type ReasonTag } from '../data';
import { useDemo } from '../demo';
import type { Scope } from '../state';
import { ActionBar, AppHeader, IconCircle, ListRow, MoneyText, PrimaryButton, PrototypeTag, RoundedCard, SecondaryButton } from '../components/ui';

// S4: the simulated result, then what Nudge will remember. The user picks the reason and scope;
// nothing is inferred and neither scope grants automatic payments.
export function Record() {
  const { state, dispatch, nav, record: target } = useDemo();
  const record = target ? state.decisions.find(d => d.id === target.id) ?? null : null;
  const isNew = target?.isNew ?? false;
  const [reasons, setReasons] = useState<ReasonTag[]>(record?.reasons ?? []);
  const [note, setNote] = useState(record?.note ?? '');
  const [scope, setScope] = useState<Scope>(record?.scope ?? 'this-decision');
  const [preferenceConfirmed, setPreferenceConfirmed] = useState(record?.scope === 'preference');
  const [todo, setTodo] = useState(record ? record.nextStep !== null : true);

  if (!record) return <section className="screen screen--record" aria-labelledby="screen-title">
    <AppHeader title="Decision" onBack={nav.home} backLabel="Back to Home" />
    <RoundedCard variant="sheet" className="flow-sheet"><div className="flow-content">
      <h1 id="screen-title" tabIndex={-1} className="flow-title">This memory was deleted</h1>
    </div><ActionBar><SecondaryButton onClick={nav.home}>Go to Home</SecondaryButton></ActionBar></RoundedCard>
  </section>;

  const m = months[record.month];
  const s = record.snapshot;
  const payday = `${m.monthShort} ${m.paydayDay}`;
  const toggle = (tag: ReasonTag) => setReasons(current => (current.includes(tag) ? current.filter(t => t !== tag) : [...current, tag]));
  const reasonText = [reasons.join(', '), note.trim() ? `“${note.trim()}”` : ''].filter(Boolean).join(' · ') || 'No reason added';
  const canSave = scope === 'this-decision' || preferenceConfirmed;
  const save = () => {
    if (!canSave) return;
    dispatch({
      type: 'save-record', id: record.id, reasons, note, scope,
      nextStep: s.billLeft > 0 && todo ? { label: 'Review after payday', due: payday, done: record.nextStep?.done ?? false } : null,
    });
    nav.home();
  };

  return <section className="screen screen--record" aria-labelledby="screen-title">
    <AppHeader title={isNew ? 'Payment simulated' : 'Edit decision'} onBack={isNew ? nav.home : nav.back} backLabel={isNew ? 'Back to Home' : 'Go back'} />
    <RoundedCard variant="sheet" className="flow-sheet">
      <div className="flow-content">
        {isNew ? <div className="result">
          <IconCircle size="tile" tone="neutral" className="result-icon"><CheckCircleIcon weight="fill" aria-hidden="true" /></IconCircle>
          <h1 id="screen-title" tabIndex={-1} className="flow-title">Demo payment completed</h1>
          <p className="result-line"><MoneyText>{`${money(record.amount)} from ${accounts.checking} to ${accounts.card} · ${record.paidOn}`}</MoneyText></p>
          <ul className="detail-list">
            <li><ListRow label="Still unpaid on this statement" detail={s.billLeft > 0 ? `Was ${money(s.statement)} · pay the rest after payday` : 'Statement paid'} trailing={money(s.billLeft)} className={s.billLeft > 0 ? 'is-emphasis' : ''} /></li>
            <li><ListRow label="Checking after payment" detail={`Was ${money(s.checking)} before this payment`} trailing={money(s.cashAfterPayment)} /></li>
            <li><ListRow label="Projected before payday" detail={`${payday}${s.expected > 0 ? ' · after your phone bill' : ''}`} trailing={signedMoney(s.projected)} /></li>
          </ul>
        </div> : <>
          <h1 id="screen-title" tabIndex={-1} className="flow-title">Edit what Nudge remembers</h1>
          <p className="flow-lead"><MoneyText>{`Demo payment of ${money(record.amount)} on ${record.paidOn}. Editing this memory doesn’t change or undo the payment.`}</MoneyText></p>
        </>}

        <section className="memory-editor" aria-labelledby="memory-title">
          <h2 id="memory-title" className="section-title">{isNew ? 'Save why you chose this' : 'Your decision'}</h2>
          <p className="memory-intro">Nudge remembers only what you confirm here. It doesn’t guess your reasons.</p>

          <fieldset className="chips">
            <legend><MoneyText>{`Why ${money(record.amount)}? Pick any that fit (optional)`}</MoneyText></legend>
            <div className="chip-row">
              {reasonTags.map(tag => <label key={tag} className={`chip ${reasons.includes(tag) ? 'is-on' : ''}`}>
                <input type="checkbox" checked={reasons.includes(tag)} onChange={() => toggle(tag)} /><span>{tag}</span>
              </label>)}
            </div>
          </fieldset>
          <div className="text-field">
            <label htmlFor="own-words">In your own words (optional)</label>
            <textarea id="own-words" rows={2} maxLength={140} value={note} onChange={event => setNote(event.target.value)} />
          </div>

          <fieldset className="scope">
            <legend>Use this for</legend>
            <label className={`radio-card ${scope === 'this-decision' ? 'is-on' : ''}`}>
              <input type="radio" name="scope" checked={scope === 'this-decision'} onChange={() => setScope('this-decision')} />
              <span><span className="radio-title">Just this decision</span><span className="radio-detail">Kept as context for next time. Nothing changes automatically.</span></span>
            </label>
            <label className={`radio-card ${scope === 'preference' ? 'is-on' : ''}`}>
              <input type="radio" name="scope" checked={scope === 'preference'} onChange={() => setScope('preference')} />
              <span><span className="radio-title">My preference going forward</span><span className="radio-detail">Next time, start from this kind of choice. You still review every payment.</span></span>
            </label>
            {scope === 'preference' && <label className="check-row">
              <input type="checkbox" checked={preferenceConfirmed} onChange={event => setPreferenceConfirmed(event.target.checked)} />
              <span>Yes, update my preference</span>
            </label>}
            <p className="scope-note">Neither option lets Nudge pay automatically.</p>
          </fieldset>

          {s.billLeft > 0 && <fieldset className="next-step">
            <legend>Next step</legend>
            <label className="check-row">
              <input type="checkbox" checked={todo} onChange={event => setTodo(event.target.checked)} />
              <span><MoneyText>{`Add a to-do: Review after payday · ${payday}`}</MoneyText></span>
            </label>
            <p className="scope-note"><MoneyText>{`${money(s.billLeft)} stays on this statement until you pay it.`}</MoneyText></p>
          </fieldset>}

          <div className="memory-preview" aria-live="polite">
            <p className="eyebrow">Nudge will remember</p>
            <dl className="decision-fields">
              <div><dt>Choice</dt><dd><MoneyText>{`${money(record.amount)} of the ${money(s.statement)} statement · demo payment completed`}</MoneyText></dd></div>
              <div><dt>Your reason</dt><dd>{reasonText}</dd></div>
              <div><dt>Applies to</dt><dd>{scope === 'this-decision' ? 'Just this decision' : preferenceConfirmed ? 'My preference going forward' : 'Confirm the preference above'}</dd></div>
              <div><dt>Next step</dt><dd><MoneyText>{s.billLeft > 0 && todo ? `Review after payday · ${payday}` : 'None'}</MoneyText></dd></div>
            </dl>
          </div>
        </section>
      </div>
      <ActionBar note={isNew ? <><PrototypeTag /> <span>No money moved. These are demo balances.</span></> : null}>
        <PrimaryButton icon="none" onClick={save} disabled={!canSave}>Save to my decisions</PrimaryButton>
        <SecondaryButton onClick={nav.home}>{isNew ? 'Not now' : 'Cancel'}</SecondaryButton>
      </ActionBar>
    </RoundedCard>
  </section>;
}
