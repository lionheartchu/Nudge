import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { cashPath, dayOffsets, hasBill, money, signed, upcoming, type Bill, type CashStep, type Scenario } from '../model';
import { T } from '../components/Tip';

// Overview › Cash outlook as the Aperture Ribbon (docs/handoff: overview-cash-outlook-final.html). Two checking
// paths over calendar-proportional days: the lower one pays the statement in full, the violet one pays the
// buffer-keeping amount (or the user's draft, or their simulated payment). The band between them is cash kept
// in checking and left unpaid on the card. Hovering a date (here or in Upcoming activity) inspects that day; the
// right column always states the projection before payday. All figures come from model.ts (cashPath, outcome).

export type PathKind = 'buffer' | 'draft' | 'paid';
export interface PrimaryPath { payment: number; kind: PathKind }

const H = 268;
const PAD = { l: 68, r: 16, t: 22, b: 46 };
const MOVE_MS = 380;
const COUNT_MS = 360;
const DELTA_MS = 2600;
const TIP_KEY = 'nudge_outlook_tip_dismissed';
const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const easeOut = (raw: number) => 1 - (1 - raw) ** 3;
const tipDismissed = () => { try { return localStorage.getItem(TIP_KEY) === '1'; } catch { return false; } };
const rememberTip = () => { try { localStorage.setItem(TIP_KEY, '1'); } catch { /* storage blocked: the tip just hides */ } };

interface Model { full: CashStep[]; part: CashStep[]; split: boolean; fullEnd: number; partEnd: number; kept: number; payment: number }
function modelOf(s: Scenario, bill: Bill, primary: PrimaryPath): Model {
  const full = cashPath(s, bill, s.statement);
  const part = cashPath(s, bill, primary.payment);
  return { full, part, split: primary.payment < s.statement, fullEnd: full.at(-1)!.balance, partEnd: part.at(-1)!.balance, kept: s.statement - primary.payment, payment: primary.payment };
}

interface Pt { key: CashStep['key']; day: number; x: number; yF: number; yPrevF: number; yP: number; yPrevP: number }
interface Geom { W: number; total: number; zeroY: number; goalY: number; pts: Pt[] }
function layout(s: Scenario, m: Model, W: number): Geom {
  const plotW = W - PAD.l - PAD.r;
  const plotH = H - PAD.t - PAD.b;
  const total = Math.max(1, m.full.at(-1)!.day);
  // Strictly linear from min(0, lowest balance); the axis is never truncated, however high the balance.
  const values = [0, s.checking, s.goal, ...m.full.map(p => p.balance), ...m.part.map(p => p.balance)];
  const maxV = Math.max(...values) * 1.08;
  const lowest = Math.min(...values);
  const minV = lowest < 0 ? lowest - Math.max(36, maxV * 0.08) : 0;
  const span = Math.max(1, maxV - minV);
  const y = (v: number) => PAD.t + (maxV - v) / span * plotH;
  const pts = m.part.map((p, i) => ({
    key: p.key, day: p.day, x: PAD.l + p.day / total * plotW,
    yP: y(p.balance), yPrevP: y(i ? m.part[i - 1].balance : p.balance),
    yF: y(m.full[i].balance), yPrevF: y(i ? m.full[i - 1].balance : m.full[i].balance),
  }));
  return { W, total, zeroY: y(0), goalY: y(s.goal), pts };
}
const xOfDay = (g: Geom, day: number) => PAD.l + day / g.total * (g.W - PAD.l - PAD.r);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const tween = (a: Geom, b: Geom, t: number): Geom => ({
  ...b, zeroY: lerp(a.zeroY, b.zeroY, t), goalY: lerp(a.goalY, b.goalY, t),
  pts: b.pts.map((p, i) => ({ ...p, yF: lerp(a.pts[i].yF, p.yF, t), yPrevF: lerp(a.pts[i].yPrevF, p.yPrevF, t), yP: lerp(a.pts[i].yP, p.yP, t), yPrevP: lerp(a.pts[i].yPrevP, p.yPrevP, t) })),
});

const f = (n: number) => n.toFixed(1);
type YKey = 'yF' | 'yP';
const prevOf = (k: YKey) => (k === 'yF' ? 'yPrevF' : 'yPrevP');
const stepPath = (pts: Pt[], k: YKey) => pts.map((p, i) => (i ? `L ${f(p.x)} ${f(p[prevOf(k)])} L ${f(p.x)} ${f(p[k])}` : `M ${f(p.x)} ${f(p[k])}`)).join(' ');
const areaToZero = (pts: Pt[], k: YKey, zeroY: number) => `${stepPath(pts, k)} L ${f(pts.at(-1)!.x)} ${f(zeroY)} L ${f(pts[0].x)} ${f(zeroY)} Z`;
function bandPath(pts: Pt[]) {
  const slice = pts.slice(pts.findIndex(p => p.key === 'payment'));
  let d = `M ${f(slice[0].x)} ${f(slice[0].yP)}`;
  for (let i = 1; i < slice.length; i++) d += ` L ${f(slice[i].x)} ${f(slice[i].yPrevP)} L ${f(slice[i].x)} ${f(slice[i].yP)}`;
  d += ` L ${f(slice.at(-1)!.x)} ${f(slice.at(-1)!.yF)}`;
  for (let i = slice.length - 1; i >= 1; i--) d += ` L ${f(slice[i].x)} ${f(slice[i].yPrevF)} L ${f(slice[i - 1].x)} ${f(slice[i - 1].yF)}`;
  return `${d} Z`;
}

// Animates the geometry towards a new target when `animateKey` changes (a bill was included or excluded) and the
// steps are the same; any other change (another scenario, a resize) shows the new geometry at once.
function useGeometry(target: Geom, animateKey: string) {
  const [frame, setFrame] = useState<Geom | null>(null);
  const shown = frame ?? target;
  const last = useRef({ shown, key: animateKey });
  useLayoutEffect(() => {
    const start = last.current.shown;
    const changed = last.current.key !== animateKey;
    last.current.key = animateKey;
    const same = start.W === target.W && start.pts.length === target.pts.length && start.pts.every((p, i) => p.key === target.pts[i].key);
    if (!changed || !same || reducedMotion()) { setFrame(null); return; }
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const raw = Math.min(1, (now - t0) / MOVE_MS);
      setFrame(raw < 1 ? tween(start, target, easeOut(raw)) : null);
      if (raw < 1) raf = requestAnimationFrame(tick);
    };
    setFrame(start);
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, animateKey]);
  last.current.shown = shown;
  return shown;
}

// A figure that counts to its new value instead of jumping (skipped under reduced motion).
function Count({ value, signedValue = false }: { value: number; signedValue?: boolean }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = from.current;
    from.current = value;
    if (start === value || reducedMotion()) { setShown(value); return; }
    let frame = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const raw = Math.min(1, (now - t0) / COUNT_MS);
      setShown(raw < 1 ? lerp(start, value, easeOut(raw)) : value);
      if (raw < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  const n = Math.round(shown);
  return <>{signedValue ? signed(n) : money(n)}</>;
}

// Cash standing: below $0, at or above the buffer, or positive but below it.
const standing = (v: number, goal: number) => (v < 0 ? 'is-bad' : v >= goal ? 'is-mint' : '');

interface Causal { id: number; payDelta: number; fullDelta: number; billOn: boolean }

export function CashOutlookRibbon({ s, bill, primary, goalSet, canToggleBill, allowTip, hoveredDay, onHover, onAdjust }: {
  s: Scenario; bill: Bill; primary: PrimaryPath; goalSet: boolean; canToggleBill: boolean; allowTip: boolean;
  hoveredDay: number | null; onHover: (day: number | null) => void; onAdjust: (() => void) | null;
}) {
  const m = useMemo(() => modelOf(s, bill, primary), [s, bill, primary]);
  const days = dayOffsets(s);
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(860);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => setW(Math.max(300, Math.round(el.getBoundingClientRect().width)));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Including or excluding a bill: animate the paths, ripple the nodes that moved and show the change for a moment.
  const [causal, setCausal] = useState<Causal | null>(null);
  const last = useRef({ bill, m });
  useLayoutEffect(() => {
    const before = last.current;
    last.current = { bill, m };
    if (before.bill === bill) return;
    setCausal(c => ({ id: (c?.id ?? 0) + 1, payDelta: primary.kind === 'buffer' ? m.payment - before.m.payment : 0, fullDelta: m.fullEnd - before.m.fullEnd, billOn: bill !== 'rejected' }));
  }, [bill, m, primary.kind]);
  useEffect(() => {
    if (!causal) return;
    const timer = window.setTimeout(() => setCausal(null), DELTA_MS);
    return () => window.clearTimeout(timer);
  }, [causal]);

  const [tip, setTip] = useState(() => allowTip && !tipDismissed());
  const dismissTip = () => { if (tip) { rememberTip(); setTip(false); } };
  useEffect(() => { if (causal) dismissTip(); }, [causal]);

  const target = useMemo(() => layout(s, m, W), [s, m, W]);
  const g = useGeometry(target, bill);

  const fullBad = m.fullEnd < 0;
  const split = m.split;
  const goal = s.goal;
  const reachable = goal <= s.checking - upcoming(bill, s) - s.minimum;
  const pathName = primary.kind === 'paid' ? 'Simulated payment' : primary.kind === 'draft' ? 'Your draft' : reachable ? 'Buffer path' : 'Most cash';
  const primaryLabel = primary.kind === 'paid' ? `Your ${money(primary.payment)} payment` : primary.kind === 'draft' ? `Your ${money(primary.payment)} draft`
    : reachable ? `Keep ${money(goal)} buffer` : `Pay the ${money(s.minimum)} minimum`;

  // The inspected day: a dated step, the card due date, or nothing (outside the chart's days).
  const inRange = hoveredDay !== null && hoveredDay >= 0 && hoveredDay <= g.total;
  const at = (path: CashStep[], day: number) => [...path].reverse().find(p => p.day <= day) ?? path[0];
  const exact = inRange ? m.part.find(p => p.day === hoveredDay) : undefined;
  const hoveredTitle = exact ? exact.title : hoveredDay === days.due ? 'Card due date' : '';
  const hoveredDate = exact ? exact.date : hoveredDay === days.due ? s.dueDate : '';

  const nearestDay = (sx: number) => g.pts.reduce((best, p) => (Math.abs(p.x - sx) < Math.abs(best.x - sx) ? p : best), g.pts[0]).day;
  const inspect = (day: number | null) => { if (day !== null) dismissTip(); if (day !== hoveredDay) onHover(day); };
  const onKey = (event: KeyboardEvent) => {
    const list = g.pts.map(p => p.day);
    const i = hoveredDay === null ? -1 : list.indexOf(hoveredDay);
    const next = event.key === 'ArrowRight' ? list[Math.min(list.length - 1, i + 1)] : event.key === 'ArrowLeft' ? list[Math.max(0, i < 0 ? 0 : i - 1)]
      : event.key === 'Home' ? list[0] : event.key === 'End' ? list.at(-1)! : event.key === 'Escape' ? null : undefined;
    if (next === undefined) return;
    event.preventDefault();
    inspect(next);
  };

  const bottom = H - PAD.b;
  const right = g.W - PAD.r;
  const startPt = g.pts[0];
  const payPt = g.pts.find(p => p.key === 'payment')!;
  const endPt = g.pts.at(-1)!;
  const bandHeight = Math.abs(endPt.yF - endPt.yP);
  const showGoalLabel = Math.abs(g.goalY - g.zeroY) > 22 && Math.abs(g.goalY - startPt.yP) > 22;
  const showStartLabel = Math.abs(startPt.yP - g.zeroY) > 16;
  const lower: YKey = split ? 'yF' : 'yP';
  const billIn = bill !== 'rejected';
  const fullTone = fullBad ? 'rb-bad' : 'rb-full';
  const caption = (key: CashStep['key']) => (key === 'start' ? 'Today' : key === 'payment' ? 'Card pay' : key === 'payday' ? 'Payday' : 'Phone');
  // Date labels: centred under their tick; neighbours that would collide lean apart, and the last never runs off.
  const anchors = g.pts.map(() => ({ anchor: 'middle' as 'middle' | 'start' | 'end', dx: 0 }));
  for (let i = 1; i < g.pts.length; i++) {
    if (g.pts[i].x - g.pts[i - 1].x >= 52) continue;
    anchors[i - 1] = { anchor: 'end', dx: 3 };
    anchors[i] = { anchor: 'start', dx: -3 };
  }
  if (g.W - g.pts.at(-1)!.x < 26) anchors[anchors.length - 1] = { anchor: 'end', dx: 4 };

  const verdict: ReactNode = split
    ? <>{primary.kind === 'paid' ? 'Your simulated payment of ' : primary.kind === 'draft' ? 'Your draft of ' : 'Paying '}<strong className="num">{money(primary.payment)}</strong> keeps <strong className="num">{money(m.kept)}</strong> more in checking than paying in full, and leaves <strong className="num">{money(m.kept)}</strong> unpaid.</>
    : m.fullEnd >= goal
      ? <>Paying <strong className="num">{money(s.statement)}</strong> in full meets {goalSet ? 'your' : 'a'} <T id="buffer">{money(goal)} buffer</T>.</>
      : <>Paying in full leaves <strong className={`num${fullBad ? ' bad' : ''}`}>{signed(m.fullEnd)}</strong> before payday.</>;
  const fullMath = `Full payment: ${money(s.checking)} − ${money(s.statement)}${hasBill(s) && billIn ? ` − ${money(s.phoneBill)} bill` : ''} = ${signed(m.fullEnd)}`;

  return <section className="cash-outlook outlook-section" aria-labelledby="outlook-title">
    <div className="outlook-top">
      <h2 id="outlook-title">Cash outlook</h2>
      <p className="outlook-verdict">{verdict}</p>
    </div>
    {tip && <div className="onboard-tip" role="note">
      <span className="onboard-tip-text"><i className="onboard-dot" aria-hidden="true" />{hasBill(s) && canToggleBill ? 'Hover any date on the timeline to inspect daily balances, or include/exclude bills above.' : 'Hover any date on the timeline to inspect daily balances.'}</span>
      <button type="button" className="onboard-dismiss" onClick={dismissTip}>Got it</button>
    </div>}
    <div className="outlook-stage">
      <div className="stage-bar">
        <p className="probe-readout" id="outlook-probe" aria-live="polite">{inRange && hoveredTitle
          ? <>
            <span className="probe-tag">On {hoveredDate}</span>
            <span className="probe-date">{hoveredTitle}</span>
            {split
              ? <>
                <span className="probe-item"><i className="probe-dot dot-violet" />{pathName} <strong className="probe-val v-violet num">{signed(at(m.part, hoveredDay!).balance)}</strong></span>
                <span className="probe-item"><i className={`probe-dot ${fullBad ? 'dot-bad' : 'dot-full'}`} />Full payment <strong className={`probe-val num${at(m.full, hoveredDay!).balance < 0 ? ' v-bad' : ''}`}>{signed(at(m.full, hoveredDay!).balance)}</strong></span>
              </>
              : <span className="probe-item"><i className="probe-dot dot-violet" />Balance <strong className={`probe-val num${at(m.part, hoveredDay!).balance < 0 ? ' v-bad' : ' v-violet'}`}>{signed(at(m.part, hoveredDay!).balance)}</strong></span>}
          </>
          : <span className="probe-idle">Daily balance · {days.start} – {s.payday}</span>}</p>
      </div>
      <div className="outlook-body">
        <div ref={box} className="ribbon-box" tabIndex={0} role="group" aria-describedby="outlook-probe"
          aria-label={`Checking balance from ${days.start} to ${s.payday}. Use the left and right arrow keys to inspect each date.`}
          onKeyDown={onKey} onBlur={() => inspect(null)}
          onMouseMove={event => { const r = event.currentTarget.getBoundingClientRect(); inspect(nearestDay((event.clientX - r.left) / r.width * g.W)); }}
          onMouseLeave={() => inspect(null)}>
          <svg className="ribbon-svg" viewBox={`0 0 ${g.W} ${H}`} width={g.W} height={H} aria-hidden="true">
            <defs>
              <linearGradient id="aperture-band" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" className="rb-band-top" />
                <stop offset="100%" className="rb-band-bottom" />
              </linearGradient>
            </defs>
            {g.zeroY < bottom && <rect className="rb-shortfall" x={PAD.l} y={f(g.zeroY)} width={f(g.W - PAD.l - PAD.r)} height={f(bottom - g.zeroY)} />}
            <path className="rb-floor" d={areaToZero(g.pts, lower, g.zeroY)} />
            {split && <path className="rb-band" d={bandPath(g.pts)} fill="url(#aperture-band)" />}
            {split && bandHeight >= 46 && <g transform={`translate(${f((payPt.x + endPt.x) / 2)}, ${f((endPt.yP + endPt.yF) / 2)})`}>
              <text className="rb-band-kept num" textAnchor="middle" y={-2}>+{money(m.kept)} kept</text>
              <text className="rb-band-unpaid num" textAnchor="middle" y={13}>{money(m.kept)} unpaid</text>
            </g>}
            <line className="rb-goal" x1={PAD.l} x2={right} y1={f(g.goalY)} y2={f(g.goalY)} />
            {showGoalLabel && <>
              <text className="rb-goal-label num" x={PAD.l - 12} y={f(g.goalY + 3.5)} textAnchor="end">{money(goal)}</text>
              <text className="rb-goal-caption" x={PAD.l - 12} y={f(g.goalY + 14.5)} textAnchor="end">buffer</text>
            </>}
            <line className="rb-zero" x1={PAD.l} x2={right} y1={f(g.zeroY)} y2={f(g.zeroY)} />
            <text className="rb-axis-label num" x={PAD.l - 12} y={f(g.zeroY + 4)} textAnchor="end">$0</text>
            {showStartLabel && <text className="rb-start-label num" x={PAD.l - 12} y={f(startPt.yP + 4)} textAnchor="end">{money(s.checking)}</text>}
            {inRange && <line className="rb-guide" x1={f(xOfDay(g, hoveredDay!))} x2={f(xOfDay(g, hoveredDay!))} y1={PAD.t} y2={bottom} />}
            {causal && g.pts.map(p => (p.key === 'bill' ? <circle key={`r-${causal.id}-bill`} className={`ripple-ring ${causal.billOn ? 'rb-ring-bad' : 'rb-ring-mint'}`} cx={f(p.x)} cy={f(p.yP)} r={5} />
              : p.key === 'payment' && causal.payDelta !== 0 ? <circle key={`r-${causal.id}-pay`} className="ripple-ring rb-ring-violet" cx={f(p.x)} cy={f(p.yP)} r={5} /> : null))}
            {split && <path className={`rb-path-full ${fullTone}`} d={stepPath(g.pts, 'yF')} />}
            <path className="rb-path" d={stepPath(g.pts, 'yP')} />
            {g.pts.map(p => {
              const hov = hoveredDay === p.day;
              if (p.key === 'bill') return <g key={p.key}>
                {billIn
                  ? <>
                    <circle className="rb-node-ring" cx={f(p.x)} cy={f(p.yP)} r={hov ? 5 : 3.5} />
                    {split && <circle className={`rb-node-ring-full ${fullTone}`} cx={f(p.x)} cy={f(p.yF)} r={hov ? 4.5 : 3} />}
                    {(hov || Math.abs(p.yP - p.yPrevP) > 8) && <text className={`rb-bill-amount num${hov ? ' is-hover' : ''}`} x={f(p.x)} y={f(Math.min(p.yPrevP, p.yP) - 10)} textAnchor="middle">−{money(s.phoneBill)}</text>}
                  </>
                  : <circle className="rb-node-off" cx={f(p.x)} cy={f(p.yP)} r={3} />}
              </g>;
              return <g key={p.key}>
                <circle className={p.key === 'start' ? 'rb-node-start' : 'rb-node'} cx={f(p.x)} cy={f(p.yP)} r={p.key === 'payment' ? 4 : 3.8} />
                {split && p.key !== 'start' && <circle className={`rb-node-full ${fullTone}`} cx={f(p.x)} cy={f(p.yF)} r={p.key === 'payment' ? 3.5 : 3.8} />}
              </g>;
            })}
            <line className="rb-axis" x1={PAD.l} x2={right} y1={bottom} y2={bottom} />
            {g.pts.map((p, i) => {
              const hov = hoveredDay === p.day;
              const off = p.key === 'bill' && !billIn;
              return <g key={`d-${p.key}`}>
                <line className={`rb-tick${hov ? ' is-hover' : ''}`} x1={f(p.x)} x2={f(p.x)} y1={bottom} y2={bottom + 4} />
                <g transform={`translate(${f(p.x + anchors[i].dx)}, ${bottom + 18})`}>
                  <text className={`rb-date${hov ? ' is-hover' : ''}${off ? ' is-off' : ''}${p.key === 'payday' ? ' is-payday' : ''}`} textAnchor={anchors[i].anchor}>{m.part.find(c => c.key === p.key)?.date}</text>
                  <text className={`rb-date-caption${off ? ' is-off' : ''}`} y={14} textAnchor={anchors[i].anchor}>{caption(p.key)}</text>
                </g>
              </g>;
            })}
          </svg>
        </div>
        <aside className="payday-col" aria-label={`Projected cash before payday, ${s.payday}`}>
          <p className="payday-eyebrow">Before payday · {s.payday}</p>
          {split && <div className={`po-item${causal?.payDelta ? ' is-flash-vio' : ''}`}>
            <span className="po-label"><i className="po-dot dot-violet" />{primaryLabel}</span>
            <strong className="po-val is-violet num"><Count value={m.partEnd} signedValue /></strong>
            <span className="po-sub">Pay <span className="num"><Count value={primary.payment} /></span> · <span className="num"><Count value={m.kept} /></span> unpaid</span>
            <span className={`po-delta is-vio num${causal?.payDelta ? ' is-show' : ''}`}>{causal?.payDelta ? `${causal.payDelta > 0 ? '+' : '−'}${money(Math.abs(causal.payDelta))} payment` : ''}</span>
          </div>}
          <div className={`po-item${causal?.fullDelta ? causal.fullDelta > 0 ? ' is-flash-pos' : ' is-flash-neg' : ''}`}>
            <span className="po-label"><i className={`po-dot ${split ? fullBad ? 'dot-bad' : 'dot-full' : 'dot-violet'}`} />{split || primary.kind === 'buffer' ? 'Pay in full' : primary.kind === 'draft' ? 'Your draft · pay in full' : 'Your payment · paid in full'}</span>
            <strong className={`po-val num ${standing(m.fullEnd, goal)}`}><Count value={m.fullEnd} signedValue /></strong>
            <span className="po-sub">Pay {money(s.statement)} · {!split && m.fullEnd >= goal ? 'meets buffer' : '$0 unpaid'}</span>
            <span className={`po-delta num ${causal && causal.fullDelta > 0 ? 'is-pos' : 'is-neg'}${causal?.fullDelta ? ' is-show' : ''}`}>{causal?.fullDelta ? `${causal.fullDelta > 0 ? '+' : '−'}${money(Math.abs(causal.fullDelta))} available cash` : ''}</span>
          </div>
        </aside>
      </div>
      <div className="ribbon-foot">
        <div className="ribbon-foot-math">
          <span className="num">{fullMath}</span>
          <details className="outlook-source disclosure">
            <summary>How this was calculated</summary>
            <p>{!hasBill(s) ? 'No recurring bills were found before payday.' : bill === 'predicted' ? 'The expected phone bill comes from past transactions.' : bill === 'confirmed' ? 'You confirmed the phone bill for this projection.' : 'You excluded the phone bill from this projection.'} Future income and other spending aren’t included.{s.plaid?.rounded && ' Amounts are rounded to whole dollars.'}</p>
            {split && <p className="num">{primary.kind === 'buffer' ? primaryLabel : pathName}: {money(s.checking)} − {money(primary.payment)}{hasBill(s) && billIn ? ` − ${money(s.phoneBill)} bill` : ''} = {signed(m.partEnd)}</p>}
          </details>
        </div>
        {onAdjust && <button type="button" className="ribbon-foot-link" onClick={onAdjust}>Adjust payment in Compare →</button>}
      </div>
    </div>
  </section>;
}
