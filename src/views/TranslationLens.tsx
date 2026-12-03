import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { bufferPayment, demo, money, outcome, signed } from '../model';
import '../styles/translation-lens.css';

const payment = bufferPayment('predicted');
const partial = outcome(payment, 'predicted');
const full = outcome(demo.statement, 'predicted');
const minimum = outcome(demo.minimum, 'predicted');
const concepts = [
  {
    term: `Grace period`,
    absBody: `The interest-free window between a statement closing date and its due date, provided the previous statement was paid in full.`,
    absFoot: `Carrying a balance from one cycle to the next can end this window.`,
    ctxEyebrow: `Paying ${money(payment)} of ${money(demo.statement)}`,
    ctxNum: `${money(partial.remaining)}`,
    ctxTone: `violet`,
    ctxNumSub: `left unpaid`,
    ctxHeadline: <>Carrying <span className="em-violet num">{money(partial.remaining)}</span> can end your interest-free window on new purchases.</>,
    ctxRule: `Paying the full ${money(demo.statement)} usually preserves it. Interest depends on your card’s terms—Nudge never estimates it.`
  },

  {
    term: `Minimum payment`,
    absBody: `The smallest payment required by your card’s due date to keep the account current and avoid a late fee.`,
    absFoot: `Set by your card issuer each billing cycle.`,
    ctxEyebrow: `Required by ${demo.dueDate}`,
    ctxNum: `${money(demo.minimum)}`,
    ctxTone: `ink`,
    ctxNumSub: `keeps account on time`,
    ctxHeadline: <>Paying <span className="num">{money(demo.minimum)}</span> usually avoids a late fee, while <span className="em-violet num">{money(minimum.remaining)}</span> carries into next month.</>,
    ctxRule: `The remaining balance may accrue interest under your card’s APR and terms.`
  },

  {
    term: `Cash buffer`,
    absBody: `A personal cushion you choose to keep in checking until payday so everyday expenses have breathing room.`,
    absFoot: `Not a bank rule—just the safety margin you set for yourself.`,
    ctxEyebrow: `Before payday · ${demo.payday}`,
    ctxNum: `${money(partial.projected)}`,
    ctxTone: `mint`,
    ctxNumSub: `kept in checking`,
    ctxHeadline: <>Holding a <span className="em-mint num">{money(partial.projected)}</span> cushion points to paying <span className="num">{money(payment)}</span> now after your <span className="num">{money(demo.phoneBill)}</span> phone bill.</>,
    ctxRule: `Adjust your buffer anytime to match how tight the week feels.`
  },

  {
    term: `Overdraft risk`,
    absBody: `What can happen when outgoing payments push your checking balance below $0 before new money arrives.`,
    absFoot: `Exact outcomes depend on your bank and account settings.`,
    ctxEyebrow: `If paid in full (${money(demo.statement)})`,
    ctxNum: `${signed(full.projected)}`,
    ctxTone: `warn`,
    ctxNumSub: `after ${demo.phoneDate} phone bill`,
    ctxHeadline: <>Paying in full drops checking <span className="em-warn num">{money(-full.projected)} below $0</span>—your bank may decline it or charge a fee.</>,
    ctxRule: `A smaller payment could leave cash in checking until ${demo.payday}.`
  }
];

function smoothstep(start: number, end: number, t: number) {
  const x = Math.max(0, Math.min(1, (t - start) / (end - start)));
  return x * x * (3 - 2 * x);
}

export default function TranslationLens() {
  const [selected, select] = useState(0);
  const [t, setFocus] = useState(1);
  const stage = useRef<HTMLDivElement>(null);
  const frame = useRef(0);
  const timer = useRef(0);
  const position = useRef(1);
  const touched = useRef(false);
  const drag = useRef<{ id: number; x: number; moved: boolean } | null>(null);
  const c = concepts[selected];
  function paint(value: number) {
    position.current = Math.min(1, Math.max(0, value));
    setFocus(position.current);
  }
  function cancel() {
    cancelAnimationFrame(frame.current);
    clearTimeout(timer.current);
  }
  function settle(target: number, duration = 520) {
    cancel();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return paint(target);
    const start = performance.now(), from = position.current;
    function tick(now: number) {
      const progress = Math.min(1, (now - start) / duration);
      paint(from + (target - from) * (1 - (1 - progress) ** 3));
      if (progress < 1) frame.current = requestAnimationFrame(tick);
    }
    frame.current = requestAnimationFrame(tick);
  }
  useEffect(() => {
    if (location.hash === '#feature') stage.current?.closest('section')?.scrollIntoView();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return cancel;
    paint(.12);
    const io = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.intersectionRatio >= .45)) return;
      io.disconnect();
      if (!touched.current) timer.current = window.setTimeout(() => settle(1, 880), 240);
    }, { threshold: .45 });
    io.observe(stage.current!);
    return () => { io.disconnect(); cancel(); };
  }, []);
  function interact() {
    touched.current = true;
    cancel();
  }
  function down(e: PointerEvent<HTMLDivElement>) {
    if (!e.isPrimary || e.button !== 0 || (e.target as Element).closest('.mode-btn')) return;
    interact();
    drag.current = { id: e.pointerId, x: e.clientX, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const gesture = drag.current;
    if (!gesture || gesture.id !== e.pointerId) return;
    if (Math.abs(e.clientX - gesture.x) > 4) gesture.moved = true;
    if (gesture.moved) {
      const box = e.currentTarget.getBoundingClientRect();
      paint(((e.clientX - box.left) / box.width - .06) / .88);
    }
  }
  const a = smoothstep(.14,.60,t), f = smoothstep(.32,.78,t), b = smoothstep(.40,.86,t);
  const optics = { '--t': t, '--line-x': (6+t*88)+'%', '--veil-op': Math.sin(t*Math.PI)*.85,
    '--abs-op': 1-a, '--abs-blur': a*2.2+'px', '--abs-y': -a*6+'px',
    '--fig-op': f, '--fig-blur': (1-f)*2.2+'px', '--fig-y': (1-f)*8+'px',
    '--copy-op': b, '--copy-blur': (1-b)*1.8+'px', '--copy-y': (1-b)*6+'px' } as CSSProperties;
  return <section id="feature" className="translation-lens" aria-label="Context Lens">
    <div className="wrap"><header className="sec-head"><div><p className="eyebrow">Context Lens</p><h2 className="sec-title">Bring card terms into focus.</h2></div>
      <div className="concept-nav" role="group" aria-label="Financial concepts">{concepts.map((item,i)=>
        <button type="button" key={item.term} className="c-pill" aria-pressed={i===selected} onClick={()=>{
          interact();
          if (i===selected) return settle(position.current>=.5?0:1);
          select(i); paint(.18); settle(1,660);
        }}>{item.term}</button>)}</div></header>
      <div ref={stage} className="focus-stage" style={optics} onPointerDown={down} onPointerMove={move}
        onPointerUp={e=>{ const g=drag.current; if(g?.id!==e.pointerId)return; drag.current=null; settle(g.moved ? Number(position.current>=.48) : Number(position.current<.5),g.moved?340:520); }}
        onPointerCancel={()=>{drag.current=null;settle(Number(position.current>=.48),340);}}>
        <div className="stage-bg-ctx" /><div className="optical-veil" />
        <div className="stage-top">{['General concept','In this decision'].map((label,i)=><button key={label} type="button" className={'mode-btn '+(i?'is-ctx ':'')+(Number(t>=.5)===i?'is-active':'')} onClick={()=>{interact();settle(i);}}>{label}</button>)}</div>
        <div className="viewport"><div className="plane-abstract" aria-hidden={t>=.5}><h3 className="abs-term">{c.term}</h3><p className="abs-body">{c.absBody}</p><p className="abs-footnote">{c.absFoot}</p></div>
          <div className="plane-context" aria-hidden={t<.5}><div className="ctx-figure-col"><div className="ctx-eyebrow">{c.ctxEyebrow}</div><div className="ctx-num num" data-tone={c.ctxTone}>{c.ctxNum}</div><div className="ctx-num-sub">{c.ctxNumSub}</div></div>
            <div className="ctx-copy-col"><p className="ctx-headline">{c.ctxHeadline}</p><p className="ctx-rule-note">{c.ctxRule}</p></div></div></div>
        <div className="optical-line" /><button type="button" className="optical-puck" role="slider" aria-label="Translation focus" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(t*100)} aria-valuetext={t>=.5?'In this decision':'General concept'} onKeyDown={e=>{
          if(!['ArrowLeft','ArrowRight','Home','End','Enter',' '].includes(e.key))return;
          e.preventDefault();interact();settle(['ArrowRight','End'].includes(e.key)?1:['ArrowLeft','Home'].includes(e.key)?0:Number(position.current<.5));
        }}>‹›</button>
      </div><footer className="stage-caption"><span>Example · Alex’s October ({money(demo.checking)} checking · {money(demo.statement)} statement due {demo.dueDate})</span><span>Choose a label or drag to shift focus</span></footer>
    </div></section>;
}
