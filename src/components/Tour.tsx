import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { ArrowLeft, ArrowRight, X } from '@phosphor-icons/react';
import '../styles/tour.css';

// A short, skippable tour of a page. Each step points at an element marked data-tour="<target>"; a step whose
// target isn't on the page (a section a redesign removed, a row that isn't shown) is skipped rather than
// breaking the tour. The page stays usable: the tour only dims it and moves focus to its own card.
export interface TourStep { target: string; title: string; body: string }

const GAP = 12; // px between the highlighted element and the card
const PAD = 6; // px of breathing room around the highlighted element
const CARD = 340; // card width, px

type Box = { top: number; left: number; width: number; height: number };
const find = (target: string) => document.querySelector<HTMLElement>(`[data-tour="${target}"]`);

export function Tour({ steps, onClose }: { steps: TourStep[]; onClose: (finished: boolean) => void }) {
  // Which steps have a target is read once the page has rendered, not while it renders.
  const [shown, setShown] = useState<TourStep[] | null>(null);
  useLayoutEffect(() => { setShown(steps.filter(step => find(step.target))); }, [steps]);
  const [index, setIndex] = useState(0);
  const [box, setBox] = useState<Box | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const step = shown?.[index];

  const measure = useCallback(() => {
    const el = step && find(step.target);
    if (!el) return setBox(null);
    const r = el.getBoundingClientRect();
    setBox({ top: r.top - PAD, left: r.left - PAD, width: r.width + PAD * 2, height: r.height + PAD * 2 });
  }, [step]);

  // Bring the step into view, then follow it while the page scrolls or resizes.
  useLayoutEffect(() => {
    const el = step && find(step.target);
    if (!el) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
    measure();
    const frame = window.setInterval(measure, 120); // covers smooth scrolling and late layout
    const stop = window.setTimeout(() => window.clearInterval(frame), 900);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => { window.clearInterval(frame); window.clearTimeout(stop); window.removeEventListener('resize', measure); window.removeEventListener('scroll', measure, true); };
  }, [step, measure]);

  // Focus moves to the card, after the page has placed its own focus on arrival.
  useEffect(() => {
    const timer = window.setTimeout(() => heading.current?.focus({ preventScroll: true }), 80);
    return () => window.clearTimeout(timer);
  }, [index, shown]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); onClose(false); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  useEffect(() => { if (shown && !shown.length) onClose(false); }, [shown, onClose]);
  if (!shown || !step) return null;

  const last = index === shown.length - 1;
  const next = () => (last ? onClose(true) : setIndex(index + 1));
  // The card sits below the element when there is room, otherwise above it; it never leaves the window.
  const vw = window.innerWidth, vh = window.innerHeight;
  const width = Math.min(CARD, vw - 32);
  let style: CSSProperties = { width, left: 16, bottom: 16 };
  if (box) {
    const below = box.top + box.height + GAP;
    const fitsBelow = below + 200 < vh;
    const left = Math.max(16, Math.min(box.left, vw - width - 16));
    style = fitsBelow ? { width, left, top: Math.max(16, below) } : { width, left, bottom: Math.max(16, vh - box.top + GAP) };
  }

  return <div className="tour" data-testid="tour">
    {box && <div className="tour-spotlight" aria-hidden="true" style={box} />}
    <div className="tour-card" role="dialog" aria-modal="false" aria-labelledby="tour-title" aria-describedby="tour-body" style={style}>
      <div className="tour-top">
        <p className="tour-count">Tour · {index + 1} of {shown.length}</p>
        <button type="button" className="tour-close" aria-label="Skip tour" onClick={() => onClose(false)}><X size={16} aria-hidden /></button>
      </div>
      <h2 id="tour-title" ref={heading} tabIndex={-1}>{step.title}</h2>
      <p id="tour-body">{step.body}</p>
      <div className="tour-actions">
        <button type="button" className="btn btn-quiet btn-small" onClick={() => onClose(false)}>Skip tour</button>
        <span className="tour-nav">
          {index > 0 && <button type="button" className="btn btn-quiet btn-small" onClick={() => setIndex(index - 1)}><ArrowLeft size={16} aria-hidden /> Back</button>}
          <button type="button" className="btn btn-primary btn-small" onClick={next}>{last ? 'Done' : <>Next <ArrowRight size={16} aria-hidden /></>}</button>
        </span>
      </div>
    </div>
  </div>;
}
