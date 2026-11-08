import { ArrowCounterClockwise, Info } from '@phosphor-icons/react';
import { T } from '../components/Tip';

export function Header({ onReset, showReset, page, completed, onOverview, onDecision }: {
  onReset: () => void; showReset: boolean; page?: 'overview' | 'decision' | 'compare'; completed?: boolean;
  onOverview?: () => void; onDecision?: () => void;
}) {
  return <header className="topbar">
    <span className="wordmark" aria-label="nudge"><img src="/assets/nudge-fold.svg" alt="" width="18" height="18" />nudge</span>
    {page && <nav className="page-nav" aria-label="Main navigation">
      <button type="button" aria-current={page === 'overview' ? 'page' : undefined} onClick={onOverview}>Overview</button>
      <button type="button" aria-current={page === 'decision' ? 'page' : undefined} aria-label={page === 'compare' ? 'Back to Card decision' : undefined} onClick={onDecision}>{completed ? 'Demo result' : 'Card decision'}</button>
      {page === 'compare' && <span className="page-nav-section" aria-current="page">Compare</span>}
    </nav>}
    <div className="topbar-right">
      <span className="demo-tag"><T id="demoData">Demo · Sample data <Info size={15} aria-hidden /></T></span>
      {showReset && <button type="button" className="btn btn-quiet" onClick={onReset}><ArrowCounterClockwise size={18} aria-hidden /> Reset demo</button>}
    </div>
  </header>;
}
