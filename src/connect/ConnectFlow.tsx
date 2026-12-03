import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Action } from '../flow';
import type { LinkAction, LinkState } from './state';
import { nextChoice, record, recordAuthorizationContinue, startSupportStudy, startViewStudy, study } from './study';
import { ConnectIntro } from './ConnectIntro';
import { ProviderSelect } from './ProviderSelect';
import { Consent } from './Consent';
import { AuthorizationHandoffDialog, MockAuthorizationHandoff } from './MockAuthorizationHandoff';
import { DemoAccounts, DemoReview } from './DemoSetup';
import { ViewStudy } from './ViewStudy';
import { SupportStudy } from './SupportStudy';
import { ChoicePreface } from './ChoiceScreen';
import '../styles/connect.css';
import '../styles/link.css';

// Primary actions sit in the same card footer on every step, so the second click of a double-click
// would land on the next step's action (for example, skipping the reveal). Ignore it.
const SETTLE_MS = 500;

// Study sessions: Get started → “Before we begin” → #19 → #10 → #18. The preface and any choice already made in
// this session (after Back, Reset demo or a reload) are never shown again. Records the next choice's start, so
// call it from a handler.
export function nextJourneyStep(): LinkAction {
  const next = nextChoice();
  if (next === 'views') startViewStudy();
  if (next === 'support') startSupportStudy();
  return { type: 'go', step: next ?? 'intro' };
}

// Connect flow container: step routing, focus, and study events. Events are recorded in handlers,
// before the dispatch that changes the screen, and never in effects or the reducer.
export function ConnectFlow({ link, dispatch }: { link: LinkState; dispatch: (action: Action) => void }) {
  const root = useRef<HTMLDivElement>(null);
  const shownAt = useRef(0);
  const { active, variant, session } = study();
  const go = (action: LinkAction) => dispatch({ type: 'link', action });
  const guard = (handler: () => void) => () => { if (performance.now() - shownAt.current >= SETTLE_MS) handler(); };
  const counts = () => ({ providerCount: link.providers.length });
  const [handoffOpen, setHandoffOpen] = useState(false);
  // `prototype_reveal_shown` is recorded once the reveal has actually rendered, not when it is requested.
  const revealPending = useRef<'first' | 'repeat' | null>(null);

  useEffect(() => {
    shownAt.current = performance.now();
    const heading = root.current?.querySelector('h1');
    if (heading) { heading.tabIndex = -1; heading.focus({ preventScroll: true }); }
    window.scrollTo(0, 0);
    if (link.step === 'handoff' && revealPending.current) {
      record('prototype_reveal_shown', 'handoff', revealPending.current === 'repeat' ? { repeat: true } : undefined);
      revealPending.current = null;
    }
  }, [link.step]);
  // Study sessions: declining to connect continues with sample data (the existing demo path).
  const decline = () => { go({ type: 'exit' }); if (active) dispatch({ type: 'connect' }); };

  const toProviders = (from: string) => { record('step_back', from, { to: 'providers' }); go({ type: 'go', step: 'providers' }); };
  let screen: ReactNode = null;
  switch (link.step) {
    case 'preface':
      screen = <ChoicePreface onContinue={guard(() => { record('choice_intro_continued', 'choice_intro'); go(nextJourneyStep()); })} />;
      break;
    case 'views':
      screen = <ViewStudy onDone={() => go(nextJourneyStep())} />;
      break;
    case 'support':
      screen = <SupportStudy onDone={() => go(nextJourneyStep())} />;
      break;
    case 'intro':
      screen = <ConnectIntro exploreLabel={active ? 'Explore without connecting' : 'Explore with demo data'}
        onBack={guard(() => { record('step_back', 'intro', { to: 'entry' }); go({ type: 'exit' }); })}
        onDemo={guard(() => { record('demo_option_selected', 'intro'); go({ type: 'exit' }); dispatch({ type: 'connect' }); })}
        onStart={guard(() => { record('intro_continued', 'intro'); go({ type: 'go', step: 'providers' }); })} />;
      break;
    case 'providers':
      screen = <ProviderSelect selected={link.providers[0] ?? null}
        onSelect={id => {
          // Which institution a participant uses is never logged.
          if (link.providers[0] !== id) record('provider_selected', 'providers', { selectedCount: 1 });
          go({ type: 'select-provider', id });
        }}
        onBack={guard(() => { record('step_back', 'providers', { to: 'intro' }); go({ type: 'go', step: 'intro' }); })}
        onNotNow={guard(() => { record('connection_skipped', 'providers', counts()); decline(); })}
        onContinue={guard(() => {
          if (!link.providers.length) return;
          record('consent_viewed', 'consent', counts());
          go({ type: 'go', step: 'consent' });
        })} />;
      break;
    case 'consent':
      screen = <Consent providerId={link.providers[0]} variant={variant} prototypeNote={!active}
        onBack={guard(() => { record('consent_abandoned', 'consent', { via: 'back' }); go({ type: 'go', step: 'providers' }); })}
        onNotNow={guard(() => { record('consent_abandoned', 'consent', { via: 'not_now' }); decline(); })}
        onContinue={guard(() => {
          // PRIMARY #18: recorded before anything else changes; at most one conversion per session.
          recordAuthorizationContinue(counts());
          record('authorization_handoff_shown', 'consent');
          setHandoffOpen(true);
        })} />;
      break;
    case 'handoff':
      screen = <MockAuthorizationHandoff providerIds={link.providers} variant={variant} sessionId={session?.sessionId ?? null}
        onBack={guard(() => toProviders('handoff'))}
        onDemoContinue={guard(() => { record('demo_continue_selected', 'handoff'); go({ type: 'go', step: 'accounts' }); })} />;
      break;
    case 'accounts':
      screen = <DemoAccounts selected={link.demoAccounts ?? []}
        onToggle={id => { record('demo_account_selected', 'accounts', { accountId: id, selected: !link.demoAccounts?.includes(id) }); go({ type: 'toggle-demo-account', id }); }}
        onBack={guard(() => { record('step_back', 'accounts', { to: 'handoff' }); revealPending.current = 'repeat'; go({ type: 'go', step: 'handoff' }); })}
        onContinue={guard(() => go({ type: 'go', step: 'review' }))} />;
      break;
    case 'review':
      screen = <DemoReview providerIds={link.providers} accountIds={link.demoAccounts ?? []}
        onBack={guard(() => go({ type: 'go', step: 'accounts' }))}
        onEditInstitutions={guard(() => toProviders('review'))}
        onEditAccounts={guard(() => go({ type: 'go', step: 'accounts' }))}
        onFinish={guard(() => {
          record('demo_setup_completed', 'review', { demoAccountCount: link.demoAccounts?.length ?? 0 });
          dispatch({ type: 'link-finish' });
        })} />;
      break;
  }
  // In study sessions, the header's demo label stays off until the reveal (and on the entry, see Connect.tsx);
  // research consent covers it before.
  const preReveal = active && ['preface', 'views', 'support', 'intro', 'providers', 'consent'].includes(link.step ?? '');
  // `connect--warm` opts the flow into the existing Connect shell: palette, Instrument Sans, header width.
  return <div ref={root} className="link-page connect--warm" data-study-prereveal={preReveal || undefined}>
    {screen}
    {link.step === 'consent' && handoffOpen && <AuthorizationHandoffDialog providerIds={link.providers}
      onCancel={() => { record('authorization_handoff_cancelled', 'consent'); setHandoffOpen(false); }}
      onContinue={() => {
        record('authorization_handoff_continued', 'consent');
        setHandoffOpen(false);
        revealPending.current = 'first';
        go({ type: 'authorize' });
      }} />}
  </div>;
}
