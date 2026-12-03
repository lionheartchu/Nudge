import { ArrowCounterClockwise, Info } from '@phosphor-icons/react';
import { T, useAnchored } from '../components/Tip';

export type Page = 'overview' | 'decision' | 'compare' | 'decisions' | 'revisit';

// The product header: wordmark, the three places a person returns to, the sample-data (or Plaid Sandbox) tag and Reset.
// On phones the navigation takes its own row and Reset keeps its name for assistive tech but shows only the icon.
export function Header({ onReset, showReset, page, month, completed, saved = 0, sandbox = false, mock = false, onOverview, onDecision, onDecisions }: {
  onReset: () => void; showReset: boolean; page?: Page; month?: string; completed?: boolean; saved?: number; sandbox?: boolean; mock?: boolean;
  onOverview?: () => void; onDecision?: () => void; onDecisions?: () => void;
}) {
  // The data-source tag is a plain label in the product; study sessions keep its definition.
  const plainTag = useAnchored();
  return <header className="topbar">
    <span className="wordmark" aria-label="nudge"><img src="/assets/nudge-fold.svg" alt="" width="18" height="18" />nudge</span>
    {page && <nav className="page-nav" aria-label="Main navigation">
      <button type="button" aria-current={page === 'overview' ? 'page' : undefined} onClick={onOverview}>Overview</button>
      <button type="button" aria-current={page === 'decision' || page === 'revisit' ? 'page' : undefined} aria-label={page === 'compare' ? 'Back to Card decision' : undefined} onClick={onDecision}>{completed ? sandbox ? 'Result' : 'Demo result' : 'Card decision'}</button>
      {page === 'compare' && <span className="page-nav-section" aria-current="page">Compare</span>}
      {onDecisions && <button type="button" aria-current={page === 'decisions' ? 'page' : undefined} onClick={onDecisions}>My decisions{saved > 0 && <><span className="nav-count" aria-hidden="true">{saved}</span><span className="sr-only"> ({saved} saved)</span></>}</button>}
    </nav>}
    <div className="topbar-right">
      {month && page && <span className="month-tag">{month}</span>}
      <span className="demo-tag">{plainTag
        ? sandbox
          ? <><span className="demo-tag-long">{mock ? 'Mock · Local data' : 'Sandbox · Test data'}</span><span className="demo-tag-short">{mock ? 'Mock' : 'Sandbox'}</span></>
          : <><span className="demo-tag-long">Demo · Sample data</span><span className="demo-tag-short">Demo</span></>
        : sandbox
          ? <T id="sandboxData"><span className="demo-tag-long">{mock ? 'Mock · Local data' : 'Sandbox · Test data'}</span><span className="demo-tag-short">{mock ? 'Mock' : 'Sandbox'}</span> <Info size={15} aria-hidden /></T>
          : <T id="demoData"><span className="demo-tag-long">Demo · Sample data</span><span className="demo-tag-short">Demo</span> <Info size={15} aria-hidden /></T>}</span>
      {showReset && <button type="button" className="btn btn-quiet reset-demo" onClick={onReset}><ArrowCounterClockwise size={18} aria-hidden /><span className="reset-label"> Reset demo</span></button>}
    </div>
  </header>;
}
