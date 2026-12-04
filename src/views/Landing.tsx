import { useEffect, useRef, useState } from 'react';
import { ArrowRight, ArrowUp } from '@phosphor-icons/react';
import { Homepage } from './Homepage';
import { PlaidConnect } from '../plaid/PlaidConnect';
import { plaidAvailable, type PlaidStatus } from '../plaid/link';
import type { PlaidSession } from '../flow';
import '../styles/landing.css';

export function Landing({ onSample, onConnect }: { onSample: () => void; onConnect: (session: PlaidSession) => void }) {
  const primary = useRef<HTMLButtonElement>(null);
  const nav = useRef<HTMLElement>(null);
  const [connection, setConnection] = useState<PlaidStatus | null>(null);
  const [checking, setChecking] = useState(false);
  async function connect() {
    setChecking(true);
    try { setConnection(await plaidAvailable()); }
    finally { setChecking(false); }
  }
  // The nav turns to glass once the page has scrolled, and to dark glass while it is over the Undertow chapter.
  useEffect(() => {
    const bar = nav.current!;
    let frame = 0;
    const paint = () => {
      frame = 0;
      const room = document.getElementById('optical-field')?.getBoundingClientRect();
      const middle = bar.offsetHeight / 2;
      bar.classList.toggle('is-scrolled', window.scrollY > 40);
      bar.classList.toggle('is-dark', !!room && room.top <= middle && room.bottom >= middle);
    };
    const request = () => { if (!frame) frame = requestAnimationFrame(paint); };
    window.addEventListener('scroll', request, { passive: true });
    window.addEventListener('resize', request);
    paint();
    return () => { cancelAnimationFrame(frame); window.removeEventListener('scroll', request); window.removeEventListener('resize', request); };
  }, []);
  function returnToEntry() {
    primary.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  }
  const mark = <span className="wordmark" aria-label="nudge"><img src="/assets/nudge-fold.svg" alt="" width="18" height="18" />nudge</span>;
  const entry = <div id="entry"><div className="entry-actions">
    <button ref={primary} type="button" className="btn btn-primary btn-large lp-start" aria-busy={checking} disabled={checking} onClick={connect}>Connect accounts <ArrowRight size={20} aria-hidden /></button>
    <button type="button" className="entry-link" onClick={onSample}>Try sample data</button>
  </div>{connection && !connection.configured && <small role="status">Connection unavailable. Sample data is available.</small>}</div>;
  return <div className="landing">
    <header ref={nav} className="lp-nav">{mark}<nav aria-label="Homepage"><a href="#how">How it works</a></nav></header>
    <Homepage entry={entry}
      closing={<button type="button" className="btn btn-primary btn-large" onClick={returnToEntry}>Get started <ArrowUp size={18} aria-hidden /></button>} />
    <footer className="lp-foot">{mark}<p>Plaid Sandbox test accounts · Simulated payments.</p></footer>
    {connection?.configured && <PlaidConnect mock={connection.mock} replacing={false} onClose={() => {setConnection(null);primary.current?.focus();}} onConnect={onConnect} onUseSample={onSample} />}
  </div>;
}
