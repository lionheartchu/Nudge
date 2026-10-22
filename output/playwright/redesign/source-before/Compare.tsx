import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CalendarBlankIcon } from '@phosphor-icons/react';
import { checkPayment, expectedCost, money, optionName, optionsFor, outcome, signedMoney, tradeoffs, type Inputs, type MonthSnapshot, type Outcome, type PayOption } from '../data';
import { useDemo } from '../demo';
import { ensureCompare, lastAmountFor } from '../state';
import {
  ActionBar, AmountField, AmountSlider, AppHeader, DefinedTerm, Disclosure, MoneyText, PrimaryButton, RoundedCard, SecondaryButton, Tag, TextButton,
} from '../components/ui';

type Side = 'left' | 'right';

export function Compare() {
  const { state, dispatch, nav, month, m, d, inputs } = useDemo();
  const lastAmount = lastAmountFor(state, month);
  const compare = ensureCompare(state, month);
  const [sheet, setSheet] = useState<Side | null>(null);

  const options = optionsFor(m, inputs, lastAmount);
  const columns = (['left', 'right'] as Side[]).map(side => {
    const amount = compare[side];
    const known = options.find(o => o.amount === amount);
    return { side, amount, o: outcome(m, inputs, amount), name: known?.name ?? (amount === lastAmount ? 'Same as last time' : 'Your amount'), usual: amount === m.statement };
  });
  // A selection only counts while it is on screen and still possible to simulate.
  const selected = columns.find(c => c.amount === compare.selected && c.o.canSimulate) ?? null;
  // Any pick or swap is stored, so Back and return keep exactly what the user chose.
  const select = (amount: number) => dispatch({ type: 'set-compare', month, compare: { ...compare, selected: amount, touched: true } });
  const replace = (side: Side, amount: number) => dispatch({ type: 'set-compare', month, compare: { ...compare, [side]: amount, selected: compare.selected === compare[side] ? null : compare.selected, touched: true } });
  const bill = m.expectedName.toLowerCase();
  const billCounted = expectedCost(inputs) > 0;

  const rows: { key: string; term: string; definition: string; value: (o: Outcome) => string; sub?: (o: Outcome) => { text: string; tone: string } | null; strong?: boolean }[] = [
    {
      key: 'projected', term: 'Projected cash before payday', strong: true,
      definition: billCounted
        ? `Checking after this payment and your ${money(expectedCost(inputs))} ${bill} around ${d.expected}, before payday on ${d.payday}. A projection from the items on Home, not your current balance.`
        : `Checking after this payment, before payday on ${d.payday}. You said there’s no ${bill} this month. A projection, not your current balance.`,
      value: o => signedMoney(o.projected),
      sub: o => o.standing === 'overdraft' ? { text: `${money(-o.projected)} short · overdraft risk`, tone: 'alert' }
        : o.standing === 'at' ? { text: `At your ${money(inputs.goal)} goal`, tone: 'goal' }
        : { text: `${money(Math.abs(o.goalGap))} ${o.standing === 'below' ? 'below' : 'above'} goal`, tone: 'neutral' },
    },
    {
      key: 'unpaid', term: 'Bill left unpaid',
      definition: `The part of this ${money(m.statement)} statement you don’t pay now. It isn’t your total card debt, and it isn’t an exact interest calculation.`,
      value: o => money(o.billLeft),
      sub: o => ({ text: o.billLeft > 0 ? 'May accrue interest' : 'Statement paid', tone: 'neutral' }),
    },
    {
      key: 'after', term: 'Balance right after paying',
      definition: billCounted
        ? `What checking shows on ${d.payment}, right after the payment and before your ${bill}. Looking only at this number can make a payment seem safer than it is.`
        : `What checking shows on ${d.payment}, right after the payment.`,
      value: o => money(o.cashAfterPayment),
    },
    {
      key: 'minimum', term: `Minimum ${money(m.minimum)} met`,
      definition: `Paying at least the ${money(m.minimum)} minimum by ${d.due} generally avoids a late fee. It doesn’t stop interest on what’s left unpaid.`,
      value: o => (o.meetsMinimum ? 'Yes' : 'No'),
    },
  ];

  return <section className="screen screen--compare" aria-labelledby="screen-title">
    <AppHeader title="Compare options" subtitle={`${money(m.statement)} statement · due ${d.due}`} onBack={nav.back} />
    <RoundedCard variant="sheet" className="flow-sheet">
      <div className="flow-content">
        <h1 id="screen-title" tabIndex={-1} className="flow-title">Which payment fits this month?</h1>
        <p className="compare-when"><CalendarBlankIcon aria-hidden="true" />
          <span><MoneyText>{`Both options pay on ${d.payment}. ${billCounted ? `${m.expectedName} around ${d.expected}, payday ${d.payday}.` : `Payday ${d.payday}.`}`}</MoneyText></span>
        </p>

        <div className="compare" role="group" aria-label="Two payment options side by side">
          <fieldset className="compare-heads">
            <legend className="sr-only">Choose the payment to review</legend>
            {columns.map(col => <div key={col.side} className={`compare-head ${selected?.side === col.side ? 'is-selected' : ''}`}>
              <p className="compare-name">{col.name}</p>
              <p className="compare-amount money">{money(col.amount)}</p>
              <div className="compare-tags">
                {col.usual && <Tag>Your usual</Tag>}
                {col.o.standing === 'at' && <Tag tone="goal">At your goal</Tag>}
              </div>
              {col.o.canSimulate
                ? <label className="compare-pick">
                    <input type="radio" name={`pick-${month}`} checked={selected?.side === col.side} onChange={() => select(col.amount)} />
                    <span>{selected?.side === col.side ? 'Selected' : 'Choose'}</span>
                  </label>
                : <p className="compare-blocked">Not enough before payday</p>}
              <TextButton className="compare-change" onClick={() => setSheet(col.side)} aria-label={`Change ${col.side === 'left' ? 'first' : 'second'} option, now ${money(col.amount)}`}>Change</TextButton>
            </div>)}
          </fieldset>
          {rows.map(row => <div key={row.key} className={`compare-row ${row.strong ? 'is-strong' : ''}`}>
            <div className="compare-term"><DefinedTerm term={row.term}>{row.definition}</DefinedTerm></div>
            <div className="compare-values">
              {columns.map(col => {
                const sub = row.sub?.(col.o) ?? null;
                return <div key={col.side} className={`compare-cell ${selected?.side === col.side ? 'is-selected' : ''}`}>
                  <span className="sr-only"><MoneyText>{`${col.name}, ${money(col.amount)}: `}</MoneyText></span>
                  <span className="compare-value"><MoneyText>{row.value(col.o)}</MoneyText></span>
                  {sub && <span className={`compare-sub compare-sub--${sub.tone}`}><MoneyText>{sub.text}</MoneyText></span>}
                </div>;
              })}
            </div>
          </div>)}
        </div>

        {columns.some(col => !col.o.canSimulate) && <p className="compare-hint">
          <MoneyText>{`To use a payment marked “Not enough before payday”, pay less now and the rest after payday on ${d.payday}, or change the amount.`}</MoneyText>
        </p>}

        <section className="tradeoff" aria-labelledby="tradeoff-title">
          <h2 id="tradeoff-title">What you trade</h2>
          <ul>{tradeoffs(m, inputs, compare.left, compare.right).map(line => <li key={line}><MoneyText>{line}</MoneyText></li>)}</ul>
        </section>

        <div className="compare-basis"><p><MoneyText>{`Using your ${money(inputs.goal)} goal and ${billCounted ? `a ${money(expectedCost(inputs))} ${bill} before payday` : `no ${bill} this month`}.`}</MoneyText></p>
          <TextButton onClick={nav.home}>Change these on Home</TextButton>
        </div>

        <Disclosure summary="Why your balance isn’t cash before payday">
          <p><MoneyText>{billCounted
            ? `Your balance shows what’s in checking now. Your ${money(expectedCost(inputs))} ${bill} still comes out around ${d.expected}, before payday on ${d.payday}, so the cash you can count on is lower than the balance right after paying.`
            : `Your balance shows what’s in checking now. With no ${bill} this month, the balance right after paying is also your projected cash before payday on ${d.payday}.`}</MoneyText></p>
        </Disclosure>
        <Disclosure summary="Minimum payment vs paying in full">
          <p><MoneyText>{`The ${money(m.minimum)} minimum is what your card requires by ${d.due}; paying it on time generally avoids a late fee. Paying the full ${money(m.statement)} statement balance may avoid purchase interest when a grace period applies. Paying part sits in between: the unpaid part may accrue interest, depending on your card’s terms.`}</MoneyText></p>
        </Disclosure>
      </div>
      <ActionBar note={selected ? null : <span>Choose an option above to review it.</span>}>
        <PrimaryButton disabled={!selected} onClick={() => selected && nav.go('review')}>
          {selected ? `Review ${money(selected.amount)} payment` : 'Review payment'}
        </PrimaryButton>
      </ActionBar>
    </RoundedCard>
    {sheet && <OptionSheet side={sheet} current={compare[sheet]} other={compare[sheet === 'left' ? 'right' : 'left']}
      options={options} m={m} inputs={inputs} lastAmount={lastAmount}
      onApply={amount => { replace(sheet, amount); setSheet(null); }} onClose={() => setSheet(null)} />}
  </section>;
}

// Swap in another option or type an amount. A native modal dialog: focus is contained and Escape closes it.
function OptionSheet({ side, current, other, options, m, inputs, lastAmount, onApply, onClose }: {
  side: Side; current: number; other: number; options: PayOption[]; m: MonthSnapshot; inputs: Inputs; lastAmount: number | null;
  onApply: (amount: number) => void; onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const isPreset = options.some(o => o.amount === current);
  const [choice, setChoice] = useState<number | 'other'>(isPreset ? current : 'other');
  const [text, setText] = useState(String(current));
  const [touched, setTouched] = useState(false);
  useEffect(() => { dialog.current?.showModal(); }, []);

  const typed = checkPayment(m, text);
  const typedError = !typed.ok ? typed.message : typed.amount === other ? 'That amount is already in the other column.' : null;
  const amount = choice === 'other' ? (typed.ok && !typedError ? typed.amount : null) : choice;
  const sliderValue = typed.ok ? typed.amount : Math.min(m.statement, Math.max(m.minimum, current));
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setTouched(true);
    if (amount !== null) onApply(amount);
  };
  const titleId = `sheet-title-${side}`;
  return <dialog ref={dialog} className="option-sheet" aria-labelledby={titleId} onClose={onClose}>
    <form onSubmit={submit}>
      <h2 id={titleId}>Change the {side === 'left' ? 'first' : 'second'} option</h2>
      <fieldset className="sheet-options">
        <legend className="sr-only">Payment to compare</legend>
        {options.map(o => {
          const oc = outcome(m, inputs, o.amount);
          return <label key={o.amount} className={`sheet-option ${o.amount === other ? 'is-disabled' : ''}`}>
            <input type="radio" name={`sheet-${side}`} checked={choice === o.amount} disabled={o.amount === other} onChange={() => setChoice(o.amount)} />
            <span className="sheet-option-text">
              <span className="sheet-option-name"><MoneyText>{`${optionName(m, o.amount, lastAmount)} · ${money(o.amount)}`}</MoneyText></span>
              <span className="sheet-option-sub"><MoneyText>{o.amount === other ? 'In the other column' : `${signedMoney(oc.projected)} before payday · ${money(oc.billLeft)} unpaid`}</MoneyText></span>
            </span>
          </label>;
        })}
        <label className="sheet-option">
          <input type="radio" name={`sheet-${side}`} checked={choice === 'other'} onChange={() => setChoice('other')} />
          <span className="sheet-option-text"><span className="sheet-option-name">Another amount</span></span>
        </label>
      </fieldset>
      {choice === 'other' && <div className="sheet-other">
        <AmountField id={`amount-${side}`} label="Amount to pay" value={text} onChange={value => { setText(value); setTouched(true); }}
          hint={`Between the ${money(m.minimum)} minimum and the ${money(m.statement)} statement`} error={touched ? typedError : null} />
        <AmountSlider label="Adjust the amount" value={sliderValue} min={m.minimum} max={m.statement} onChange={value => { setText(String(value)); setTouched(true); }} />
      </div>}
      <div className="sheet-actions">
        <PrimaryButton type="submit" icon="none" disabled={amount === null}>{amount === null ? 'Compare this amount' : `Compare ${money(amount)}`}</PrimaryButton>
        <SecondaryButton type="button" onClick={() => dialog.current?.close()}>Cancel</SecondaryButton>
      </div>
    </form>
  </dialog>;
}
