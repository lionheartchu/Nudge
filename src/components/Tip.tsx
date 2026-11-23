// Financial definitions open intentionally by click, Enter or tap; never on hover.
import { createContext, useContext, useId, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import { createPortal } from 'react-dom';
import { X } from '@phosphor-icons/react';
import { Dialog } from './Dialog';
import { term, type Entry, type LearnCtx, type TermId } from '../learn';

interface Ctx extends LearnCtx { open: string | null; setOpen: Dispatch<SetStateAction<string | null>> }
const LearnContext = createContext<Ctx | null>(null);

export function LearnProvider({ value, children }: { value: LearnCtx; children: ReactNode }) {
  const [open, setOpen] = useState<string | null>(null);
  return <LearnContext.Provider value={{ ...value, open, setOpen }}>{children}</LearnContext.Provider>;
}

export function LearnScope({ value, children }: { value: Partial<LearnCtx>; children: ReactNode }) {
  const parent = useContext(LearnContext)!;
  return <LearnContext.Provider value={{ ...parent, ...value }}>{children}</LearnContext.Provider>;
}

function Definition({ id, anchor, entry, close }: { id: string; anchor: HTMLButtonElement; entry: Entry; close: () => void }) {
  return createPortal(<Dialog className="dialog definition-dialog" labelledBy={`${id}-title`} onClose={close}>
    <div className="dialog-heading"><h2 id={`${id}-title`}>{entry.title}</h2><button type="button" className="icon-button" aria-label="Close definition" onClick={close}><X size={22} aria-hidden /></button></div>
    <p>{entry.body}</p>
    {entry.math && <p className="math num">{entry.math}</p>}
  </Dialog>, anchor.closest('dialog') ?? document.body);
}

// A dotted term with a given definition. T looks definitions up in learn.ts; Study B passes its own glossary.
export function Term({ name, entry, children }: { name: string; entry: Entry; children: ReactNode }) {
  const ctx = useContext(LearnContext)!;
  const id = useId();
  const anchor = useRef<HTMLButtonElement>(null);
  const open = ctx.open === id;
  return <>
    <button type="button" ref={anchor} className={open ? 'tm open' : 'tm'} data-term={name}
      aria-haspopup="dialog" aria-expanded={open}
      onClick={event => { event.currentTarget.focus(); ctx.setOpen(open ? null : id); }}>{children}</button>
    {open && anchor.current && <Definition id={id} anchor={anchor.current} entry={entry} close={() => ctx.setOpen(null)} />}
  </>;
}

export function T({ id, children, payment }: { id: TermId; children: ReactNode; payment?: number }) {
  const ctx = useContext(LearnContext)!;
  return <Term name={id} entry={term(id, { bill: ctx.bill, payment: payment ?? ctx.payment, completed: ctx.completed, scenario: ctx.scenario, goalSet: ctx.goalSet })}>{children}</Term>;
}
