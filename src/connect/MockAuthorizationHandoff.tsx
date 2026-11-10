import { useEffect, useRef } from 'react';
import { ArrowRight, Info } from '@phosphor-icons/react';
import { Dialog } from '../components/Dialog';
import { institutionsById, listNames } from './fixtures';
import { FlowCard, InstitutionLogo } from './parts';
import type { Variant } from './study';

// TEAM BOUNDARY: the isolated mock authorization handoff (a dialog, then the reveal).
// Entered only from the consent CTA, after `continue_to_authorization_clicked` has been recorded.
// It must never show a bank sign-in, OAuth or bank redirect, password, MFA or any credential field, and
// never claim that an account was linked. Extend the simulation inside this module (and the fixtures)
// without changing the institution or consent screens. No credentials, authorization tokens or live
// financial data cross this boundary: only the props below go in, only the callbacks come out.
// How to extend: docs/connect-flow-handoff.md §7.

// Step 1: a user-controlled handoff dialog over the consent screen. No timer, no inputs, no claim that
// anything is connecting; Continue opens the reveal, Cancel (or Escape) returns to consent.
export function AuthorizationHandoffDialog({ providerIds, onContinue, onCancel }: {
  providerIds: string[]; onContinue: () => void; onCancel: () => void;
}) {
  const institution = institutionsById(providerIds)[0];
  const name = institution?.name ?? 'your institution';
  const heading = useRef<HTMLHeadingElement>(null);
  // The dialog opens where the participant just clicked; ignore a double-click's second click.
  const openedAt = useRef(performance.now());
  useEffect(() => { heading.current?.focus(); }, []);

  return <Dialog className="dialog handoff-dialog" labelledBy="handoff-title" onClose={onCancel}>
    <p className="link-phase">Account connection</p>
    <div className="handoff-parties" aria-hidden="true">
      <span className="handoff-party"><span className="institution-logo institution-logo-medium"><img src="/assets/nudge-fold.svg" alt="" /></span>nudge</span>
      <ArrowRight size={20} className="handoff-parties-arrow" />
      <span className="handoff-party handoff-party-institution"><InstitutionLogo institution={institution} size="medium" />{name}</span>
    </div>
    <h2 id="handoff-title" ref={heading} tabIndex={-1}>Continue to {name}</h2>
    <p className="handoff-dialog-lead">You would now review and authorize account access directly with {name}.</p>
    <p className="handoff-dialog-privacy">Nudge wouldn’t see your sign-in details.</p>
    <div className="dialog-actions">
      <button type="button" className="btn btn-quiet" onClick={onCancel}>Cancel</button>
      <button type="button" className="btn btn-primary btn-large" onClick={() => { if (performance.now() - openedAt.current >= 400) onContinue(); }}>
        Continue <ArrowRight size={20} aria-hidden />
      </button>
    </div>
  </Dialog>;
}

// Step 2: the explicit prototype reveal.
export interface MockAuthorizationHandoffProps {
  providerIds: string[]; // institution IDs from fixtures.ts; one today, a list for future multi-institution use
  variant: Variant; // consent variant the participant saw
  sessionId: string | null; // pseudonymous study session, or null outside a study
  onBack: () => void; // back to institution selection
  onDemoContinue: () => void; // continue with fictional demo data
  onAbort?: () => void; // optional exit to the Connect entry; not offered by default
}

export function MockAuthorizationHandoff({ providerIds, variant, sessionId, onBack, onDemoContinue, onAbort }: MockAuthorizationHandoffProps) {
  const names = institutionsById(providerIds).map(institution => institution.name);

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
