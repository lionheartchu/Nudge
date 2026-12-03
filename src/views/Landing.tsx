import { lazy, Suspense, useRef, useState } from 'react';
import { ArrowRight, ArrowUp } from '@phosphor-icons/react';
import { Homepage } from './Homepage';
import EditorialContextLens from './EditorialContextLens';
import { PlaidConnect } from '../plaid/PlaidConnect';
import { plaidAvailable, type PlaidStatus } from '../plaid/link';
import type { PlaidSession } from '../flow';
import '../styles/landing.css';

const TranslationLens = lazy(() => import('./TranslationLens'));
const useTranslation = import.meta.env.DEV && new URLSearchParams(location.search).get('lens') === 'b';

export function Landing({ onSample, onConnect }: { onSample: () => void; onConnect: (session: PlaidSession) => void }) {
  const primary = useRef<HTMLButtonElement>(null);
  const [connection, setConnection] = useState<PlaidStatus | null>(null);
  const [checking, setChecking] = useState(false);
  async function connect() {
    setChecking(true);
    try { setConnection(await plaidAvailable()); }
    finally { setChecking(false); }
  }
  function returnToEntry() {
    primary.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  }
  const mark = <span className="wordmark" aria-label="nudge"><img src="/assets/nudge-fold.svg" alt="" width="18" height="18" />nudge</span>;
  const entry = <div id="entry"><div className="entry-actions">
    <button ref={primary} type="button" className="btn btn-primary btn-large lp-start" aria-busy={checking} disabled={checking} onClick={connect}>Connect accounts <ArrowRight size={20} aria-hidden /></button>
    <button type="button" className="entry-link" onClick={onSample}>Explore with sample data</button>
  </div><small role="status">{connection && !connection.configured ? 'Sandbox connection is unavailable. You can explore with sample data.' : 'Plaid Sandbox test accounts · No real money moves.'}</small></div>;
  return <div className="landing">
    <header className="lp-nav">{mark}<nav aria-label="Homepage"><a href="#how">How it works</a></nav></header>
    <Homepage entry={entry} lens={useTranslation ? <Suspense fallback={null}><TranslationLens /></Suspense> : <EditorialContextLens />}
      closing={<button type="button" className="btn btn-primary btn-large" onClick={returnToEntry}>Get started <ArrowUp size={18} aria-hidden /></button>} />
    <footer className="lp-foot">{mark}<p>Plaid Sandbox test accounts and sample data · Payments are simulated.</p></footer>
    {connection?.configured && <PlaidConnect mock={connection.mock} replacing={false} onClose={() => {setConnection(null);primary.current?.focus();}} onConnect={onConnect} onUseSample={onSample} />}
  </div>;
}
