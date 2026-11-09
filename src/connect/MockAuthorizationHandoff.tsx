import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Info, LockKey } from '@phosphor-icons/react';
import { institutionsById, listNames } from './fixtures';
import { FlowCard } from './parts';
import type { Variant } from './study';

// TEAM BOUNDARY: the isolated mock authorization handoff.
// Entered only from the consent CTA, after `continue_to_authorization_clicked` has been recorded.
// It must never show a bank sign-in, OAuth or bank redirect, password, MFA or any credential field, and
// never claim that an account was linked. Extend the simulation inside this module (and the fixtures)
// without changing the institution or consent screens. No credentials, authorization tokens or live
// financial data cross this boundary: only the props below go in, only the callbacks come out.
// How to extend (for example, a modal styled after real connection flows): docs/connect-flow-handoff.md §7.
export interface MockAuthorizationHandoffProps {
  providerIds: string[]; // institution IDs from fixtures.ts; one today, a list for future multi-institution use
  variant: Variant; // consent variant the participant saw
  sessionId: string | null; // pseudonymous study session, or null outside a study
  onBack: () => void; // back to institution selection
  onDemoContinue: () => void; // continue with fictional demo data
  onAbort?: () => void; // optional exit to the Connect entry; not offered by default
  // PROPOSED (needs team approval, preview with ?handoff=transition): a short transition before the reveal.
  transition?: boolean; // read once at mount; false keeps the approved immediate reveal
  onRevealShown?: () => void; // called once when the reveal actually appears after a transition
}

const TRANSITION_MS = 2200;

export function MockAuthorizationHandoff({ providerIds, variant, sessionId, onBack, onDemoContinue, onAbort, transition = false, onRevealShown }: MockAuthorizationHandoffProps) {
  const names = institutionsById(providerIds).map(institution => institution.name);
  const [phase, setPhase] = useState<'transition' | 'reveal'>(() => (transition ? 'transition' : 'reveal'));
  const revealed = useRef(false);

  // The transition is nonfunctional: no input, no redirect, no network. It ends in the reveal on its own.
  useEffect(() => {
    if (phase !== 'transition') return;
    const timer = window.setTimeout(() => setPhase('reveal'), TRANSITION_MS);
    return () => window.clearTimeout(timer);
  }, [phase]);
  useEffect(() => {
    if (phase === 'reveal' && transition && !revealed.current) { revealed.current = true; onRevealShown?.(); }
  }, [phase, transition, onRevealShown]);

  if (phase === 'transition') return <FlowCard step="handoff" data-variant={variant} data-session={sessionId ?? undefined} actions={<>
    <button type="button" className="btn btn-secondary" onClick={onBack}>Cancel</button>
  </>}>
    <div className="handoff handoff-transition" aria-live="polite" aria-busy="true">
      <span className="handoff-icon" aria-hidden="true"><LockKey size={26} /></span>
      <h1 className="link-title">Preparing a secure connection to {listNames(names)}</h1>
      <p className="handoff-lead">In a full version, you’d now leave Nudge and sign in on {names.length > 1 ? 'each institution’s' : `${names[0]}’s`} own page.</p>
      <div className="handoff-progress" role="progressbar" aria-label="Preparing connection"><span /></div>
      <ul className="handoff-steps">
        <li>Nudge never sees your username or password.</li>
        <li>You’d choose which accounts to share.</li>
        <li>Access is read-only, and you can disconnect anytime.</li>
      </ul>
    </div>
  </FlowCard>;

  return <FlowCard step="handoff" data-variant={variant} data-session={sessionId ?? undefined} actions={<>
    <button type="button" className="btn btn-secondary" onClick={onBack}>Back to account selection</button>
    {onAbort && <button type="button" className="btn btn-quiet" onClick={onAbort}>Exit</button>}
    <button type="button" className="btn btn-primary btn-large" onClick={onDemoContinue}>Continue with demo data <ArrowRight size={20} aria-hidden /></button>
  </>}>
    <div className="handoff">
      <span className="handoff-icon" aria-hidden="true"><Info size={26} /></span>
      <h1 className="link-title">You’ve reached the end of the simulated connection flow.</h1>
      <p className="handoff-lead">No bank account was linked and no credentials were collected.</p>
      <p>In a full version, you’d now sign in on {names.length > 1 ? 'each institution’s' : `${names[0]}’s`} own page. This prototype stops before that step.</p>
      <dl className="handoff-summary"><div><dt>You chose</dt><dd>{listNames(names)}</dd></div></dl>
      <p className="fine">Your choice stayed in this browser and wasn’t sent anywhere. You can keep going with Alex’s fictional demo accounts.</p>
    </div>
  </FlowCard>;
}
