import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { ArrowLeft, ArrowRight, X } from '@phosphor-icons/react';
import '../styles/tour.css';

// A short, skippable tour of a page. Each step points at an element marked data-tour="<target>"; a step whose
// target isn't on the page (a section a redesign removed, a row that isn't shown) is skipped rather than
// breaking the tour. The page stays usable: the tour only dims it and moves focus to its own card.
// Moving between steps, the page scrolls so the section and its card fit together; while it scrolls the page is
// evenly dimmed and the card is hidden, so the highlight never trails at an old position. Once the scroll settles,
// the section is cleared and the card fades in beside it, never over it unless the section alone fills the window.
export interface TourStep { target: string; title: string; body: string }

const GAP = 14; // px between the highlighted element and the card
const PAD = 10; // px of breathing room around the highlighted element
const EDGE = 16; // px kept clear at the window's edges
const CARD = 352; // card width, px (room for Done, Back and the final action on one line)

type Box = { top: number; left: number; width: number; height: number };
const find = (target: string) => document.querySelector<HTMLElement>(`[data-tour="${target}"]`);
const reduced = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const holeOf = (el: HTMLElement): Box => {
  const r = el.getBoundingClientRect();
  return { top: r.top - PAD, left: r.left - PAD, width: r.width + PAD * 2, height: r.height + PAD * 2 };
};

export function Tour({ steps, onClose, finish }: {
  steps: TourStep[];
  onClose: (finished: boolean) => void;
  // The last step can lead straight on (for example into the decision); "Done" still just ends the tour.
  finish?: { label: string; run: () => void };
}) {
  // Which steps have a target is read once the page has rendered, not while it renders.
  const [shown, setShown] = useState<TourStep[] | null>(null);
  useLayoutEffect(() => { setShown(steps.filter(step => find(step.target))); }, [steps]);
  const [index, setIndex] = useState(0);
  const [box, setBox] = useState<Box | null>(null);
  const [settled, setSettled] = useState(false);
  const card = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const step = shown?.[index];

  const measure = useCallback(() => {
    const el = step && find(step.target);
    setBox(el ? holeOf(el) : null);
  }, [step]);

  // A new step: scroll so the section and the card fit in the window together, then show them once still.
  useLayoutEffect(() => {
    const el = step && find(step.target);
    if (!el) return;
    setSettled(false);
    const vh = window.innerHeight;
    const hole = holeOf(el);
    const cardHeight = card.current?.offsetHeight ?? 200;
    const group = hole.height + GAP + cardHeight;
    // The section and its card centred together when they fit; otherwise the section's top near the window's top.
    const offset = group + EDGE * 2 <= vh ? (vh - group) / 2 : EDGE + 64;
    const target = Math.max(0, Math.min(window.scrollY + hole.top - offset, document.documentElement.scrollHeight - vh));
    let done = false;
    let quiet = 0;
    let frame = 0;
    let checking = false;
    // Show the step once the section has held still for two frames (the page may still be scrolling or settling).
    const settle = () => {
      if (done || checking) return;
      checking = true;
      let last = '';
      let still = 0;
      const tick = () => {
        if (done) return;
        const next = holeOf(el);
        const key = `${next.top}|${next.left}|${next.width}|${next.height}`;
        still = key === last ? still + 1 : 0;
        last = key;
        if (still >= 2) { done = true; setBox(next); setSettled(true); } else frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    };
    const force = () => { if (!done) { done = true; measure(); setSettled(true); } };
    if (Math.abs(target - window.scrollY) < 2) {
      settle();
      const limit = window.setTimeout(force, 1200);
      return () => { done = true; cancelAnimationFrame(frame); window.clearTimeout(limit); };
    }
    const onScroll = () => { window.clearTimeout(quiet); quiet = window.setTimeout(settle, 90); };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('scrollend', settle);
    const limit = window.setTimeout(force, 1400);
    window.scrollTo({ top: target, behavior: reduced() ? 'auto' : 'smooth' });
    onScroll();
    return () => {
      done = true;
      cancelAnimationFrame(frame);
      window.clearTimeout(quiet); window.clearTimeout(limit);
      window.removeEventListener('scroll', onScroll); window.removeEventListener('scrollend', settle);
    };
  }, [step, measure]);

  // Once shown, the highlight and card follow the section on every frame it moves (scrolling, resizing, or the
  // page's own layout changing, such as a bill being excluded), with no easing.
  useEffect(() => {
    if (!settled) return;
    let frame = 0;
    let last = '';
    const follow = () => {
      const el = step && find(step.target);
      if (el) {
        const next = holeOf(el);
        const key = `${next.top}|${next.left}|${next.width}|${next.height}`;
        if (key !== last) { last = key; setBox(next); }
      }
      frame = requestAnimationFrame(follow);
    };
    frame = requestAnimationFrame(follow);
    return () => cancelAnimationFrame(frame);
  }, [settled, step]);

  // Focus moves to the card once it is in place.
  useEffect(() => { if (settled) heading.current?.focus({ preventScroll: true }); }, [settled, index]);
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
  // Where the card goes: below the section, above it when there's no room below, and at the bottom of the window
  // only when the section alone is taller than the window allows.
  const vw = window.innerWidth, vh = window.innerHeight;
  const width = Math.min(CARD, vw - EDGE * 2);
  const cardHeight = card.current?.offsetHeight ?? 200;
  let style: CSSProperties = { width, left: EDGE, top: vh - cardHeight - EDGE };
  let place: 'below' | 'above' | 'inside' = 'inside';
  let arrow = 32;
  if (box) {
    const left = Math.max(EDGE, Math.min(box.left, vw - width - EDGE));
    arrow = Math.max(20, Math.min(width - 28, box.left + Math.min(box.width / 2, 120) - left));
    if (box.top + box.height + GAP + cardHeight + EDGE <= vh) {
      place = 'below'; style = { width, left, top: box.top + box.height + GAP };
    } else if (box.top - GAP - cardHeight - EDGE >= 0) {
      place = 'above'; style = { width, left, top: box.top - GAP - cardHeight };
    } else {
      style = { width, left: Math.max(EDGE, Math.min(box.left + box.width - width - EDGE, vw - width - EDGE)), top: vh - cardHeight - EDGE };
    }
  }

  return <div className="tour" data-testid="tour" data-settled={settled}>
    {settled && box ? <div key="spot" className="tour-spotlight" aria-hidden="true" style={box} /> : <div key="veil" className="tour-veil" aria-hidden="true" />}
    <div ref={card} className={`tour-card is-${place}${settled ? ' is-shown' : ''}`} inert={!settled} role="dialog" aria-modal="false" aria-labelledby="tour-title" aria-describedby="tour-body" style={style}>
      {place !== 'inside' && <span className="tour-arrow" aria-hidden="true" style={{ left: arrow }} />}
      <div className="tour-top">
        <p className="tour-count">Tour · {index + 1} of {shown.length}</p>
        <button type="button" className="tour-close" aria-label="Skip tour" onClick={() => onClose(false)}><X size={14} aria-hidden /></button>
      </div>
      <h2 id="tour-title" ref={heading} tabIndex={-1}>{step.title}</h2>
      <p id="tour-body">{step.body}</p>
      <div className="tour-actions">
        {last
          ? <button type="button" className="btn btn-quiet btn-small" onClick={() => onClose(true)}>Done</button>
          : <button type="button" className="btn btn-quiet btn-small" onClick={() => onClose(false)}>Skip tour</button>}
        <span className="tour-nav">
          {index > 0 && <button type="button" className="btn btn-quiet btn-small" onClick={() => setIndex(index - 1)}><ArrowLeft size={16} aria-hidden /> Back</button>}
          {!last
            ? <button type="button" className="btn btn-primary btn-small" onClick={() => setIndex(index + 1)}>Next <ArrowRight size={16} aria-hidden /></button>
            : finish
              ? <button type="button" className="btn btn-primary btn-small" onClick={() => { onClose(true); finish.run(); }}>{finish.label} <ArrowRight size={16} aria-hidden /></button>
              : <button type="button" className="btn btn-primary btn-small" onClick={() => onClose(true)}>Done</button>}
        </span>
      </div>
    </div>
  </div>;
}
