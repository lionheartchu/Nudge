// Financial definitions open intentionally by click, Enter or tap; never on hover.
// In the product (`anchored`), a definition is a light note anchored beside its term: title, a short body with
// a few figures emphasised, and an optional calculation. It doesn't block the page and closes on an outside click,
// Escape, scrolling, resizing or clicking the term again. Study sessions and Study B keep the definition dialog.
import { createContext, useContext, useEffect, useId, useLayoutEffect, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import { createPortal } from 'react-dom';
import { X } from '@phosphor-icons/react';
import { Dialog } from './Dialog';
import { term, type Entry, type LearnCtx, type Mark, type TermId } from '../learn';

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

// The body with its marked phrases emphasised (first occurrence each; phrases that aren't in the text are skipped).
function Marked({ text, marks = [] }: { text: string; marks?: Mark[] }) {
  const spans: { start: number; end: number; tone: Mark['tone'] }[] = [];
  for (const mark of marks) {
    let from = 0;
    while (from <= text.length) {
      const start = text.indexOf(mark.text, from);
      if (start < 0) break;
      const end = start + mark.text.length;
      if (spans.every(s => end <= s.start || start >= s.end)) { spans.push({ start, end, tone: mark.tone }); break; }
      from = start + 1;
    }
  }
  spans.sort((a, b) => a.start - b.start);
  const out: ReactNode[] = [];
  let at = 0;
  spans.forEach((s, i) => {
    if (s.start > at) out.push(text.slice(at, s.start));
    out.push(<strong key={i} className={`num em-${s.tone}`}>{text.slice(s.start, s.end)}</strong>);
    at = s.end;
  });
  out.push(text.slice(at));
  return <>{out}</>;
}

function Annotation({ id, anchor, entry, close }: { id: string; anchor: HTMLButtonElement; entry: Entry; close: (refocus: boolean) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<{ left: number; top: number } | null>(null);
  const [shown, setShown] = useState(false);
  const closing = useRef(close);
  closing.current = close;
  const placedAt = useRef<DOMRect | null>(null);
  // 8px below the term, above it near the bottom of the window, kept 12–16px inside the edges. Measured and placed
  // before the first paint, so the unplaced note is never seen (no visibility toggle, which children would inherit).
  useLayoutEffect(() => {
    const el = box.current!;
    const r = anchor.getBoundingClientRect();
    placedAt.current = r;
    const left = Math.max(12, Math.min(r.left, innerWidth - el.offsetWidth - 16));
    let top = r.bottom + 8;
    if (top + el.offsetHeight > innerHeight - 16) top = Math.max(12, r.top - el.offsetHeight - 8);
    setPlace({ left, top });
    el.focus({ preventScroll: true });
    const frame = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(frame);
  }, [anchor]);
  useEffect(() => {
    const outside = (event: Event) => { const t = event.target as Node; if (!box.current?.contains(t) && !anchor.contains(t)) closing.current(false); };
    const key = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault(); // also keeps an open Compare or Review dialog from closing
      event.stopPropagation();
      closing.current(true);
    };
    // Scrolling the term away closes the note. A scroll that leaves the term where it was (the browser's scroll
    // anchoring when content above changes, such as the Overview welcome note going) doesn't.
    const scroll = (event: Event) => {
      if (box.current?.contains(event.target as Node)) return;
      const r = anchor.getBoundingClientRect(), was = placedAt.current;
      if (was && Math.abs(r.top - was.top) < 1 && Math.abs(r.left - was.left) < 1) return;
      closing.current(false);
    };
    const resize = () => closing.current(false);
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('keydown', key, true);
    document.addEventListener('scroll', scroll, true);
    window.addEventListener('resize', resize);
    return () => {
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('keydown', key, true);
      document.removeEventListener('scroll', scroll, true);
      window.removeEventListener('resize', resize);
    };
  }, [anchor]);
  const math = entry.math?.split(' = ');
  return createPortal(<div ref={box} id={`${id}-note`} className={`annotation${shown ? ' is-open' : ''}`} role="dialog" aria-labelledby={`${id}-title`} tabIndex={-1}
    style={place ?? { left: 0, top: 0 }}>
    <div className="ann-head">
      <strong id={`${id}-title`} className="ann-title">{entry.title}</strong>
      <button type="button" className="ann-close" aria-label="Close definition" onClick={() => closing.current(true)}><X size={14} aria-hidden /></button>
    </div>
    <p className="ann-body"><Marked text={entry.body} marks={entry.marks} /></p>
    {math && <p className="ann-math num">{math.length > 1
      ? <>{math.slice(0, -1).join(' = ')} = <span className={entry.mathTone ? `em-${entry.mathTone}` : undefined}>{math.at(-1)}</span></>
      : entry.math}</p>}
  </div>, anchor.closest('dialog') ?? document.body);
}

// A dotted term with a given definition. T looks definitions up in learn.ts; Study B passes its own glossary.
export function Term({ name, entry, children }: { name: string; entry: Entry; children: ReactNode }) {
  const ctx = useContext(LearnContext)!;
  const id = useId();
  const anchor = useRef<HTMLButtonElement>(null);
  const open = ctx.open === id;
  return <>
    <button type="button" ref={anchor} className={open ? 'tm open' : 'tm'} data-term={name}
      aria-haspopup="dialog" aria-expanded={open} aria-controls={open && ctx.anchored ? `${id}-note` : undefined}
      onClick={event => { event.currentTarget.focus(); ctx.setOpen(open ? null : id); }}>{children}</button>
    {open && anchor.current && (ctx.anchored
      ? <Annotation id={id} anchor={anchor.current} entry={entry} close={refocus => { ctx.setOpen(null); if (refocus) anchor.current?.focus({ preventScroll: true }); }} />
      : <Definition id={id} anchor={anchor.current} entry={entry} close={() => ctx.setOpen(null)} />)}
  </>;
}

// An ordinary label (checking, due date, payday…): plain text in the product, where only consequential concepts
// stay dotted; still a dotted term in study sessions, so the studies are unchanged.
export function Quiet({ id, children }: { id: TermId; children: ReactNode }) {
  return useAnchored() ? <>{children}</> : <T id={id}>{children}</T>;
}
export const useAnchored = () => Boolean(useContext(LearnContext)?.anchored);

export function T({ id, children, payment }: { id: TermId; children: ReactNode; payment?: number }) {
  const ctx = useContext(LearnContext)!;
  return <Term name={id} entry={term(id, { bill: ctx.bill, payment: payment ?? ctx.payment, completed: ctx.completed, scenario: ctx.scenario, goalSet: ctx.goalSet })}>{children}</Term>;
}
