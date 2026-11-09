import { useEffect, useRef, type ReactNode } from 'react';
import type { Action } from '../flow';
import type { LinkAction, LinkState } from './state';
import { handoffTransition, record, recordAuthorizationContinue, study } from './study';
import { ConnectIntro } from './ConnectIntro';
import { ProviderSelect } from './ProviderSelect';
import { Consent } from './Consent';
import { MockAuthorizationHandoff } from './MockAuthorizationHandoff';
import { DemoAccounts, DemoReview } from './DemoSetup';
import { ViewStudy } from './ViewStudy';
import '../styles/connect.css';
import '../styles/link.css';

// Primary actions sit in the same card footer on every step, so the second click of a double-click
// would land on the next step's action (for example, skipping the reveal). Ignore it.
const SETTLE_MS = 500;

// Connect flow container: step routing, focus, and study events. Events are recorded in handlers,
// before the dispatch that changes the screen, and never in effects or the reducer.
export function ConnectFlow({ link, dispatch }: { link: LinkState; dispatch: (action: Action) => void }) {
  const root = useRef<HTMLDivElement>(null);
  const shownAt = useRef(0);
  const { active, variant, session } = study();
  const go = (action: LinkAction) => dispatch({ type: 'link', action });
  const guard = (handler: () => void) => () => { if (performance.now() - shownAt.current >= SETTLE_MS) handler(); };
  const counts = () => ({ providerCount: link.providers.length });
  // The proposed transition plays only when the handoff is entered from the consent CTA, never on Back.
  const transitionNext = useRef(false);

  useEffect(() => {
    shownAt.current = performance.now();
    const heading = root.current?.querySelector('h1');
    if (heading) { heading.tabIndex = -1; heading.focus({ preventScroll: true }); }
    window.scrollTo(0, 0);
  }, [link.step]);

  const toProviders = (from: string) => { record('step_back', from, { to: 'providers' }); go({ type: 'go', step: 'providers' }); };
  let screen: ReactNode = null;
  switch (link.step) {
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
        onNotNow={guard(() => { record('connection_skipped', 'providers', counts()); go({ type: 'exit' }); })}
        onContinue={guard(() => {
          if (!link.providers.length) return;
          record('consent_viewed', 'consent', counts());
          go({ type: 'go', step: 'consent' });
        })} />;
      break;
    case 'consent':
      screen = <Consent providerId={link.providers[0]} variant={variant} prototypeNote={!active}
        onBack={guard(() => { record('consent_abandoned', 'consent', { via: 'back' }); go({ type: 'go', step: 'providers' }); })}
        onNotNow={guard(() => { record('consent_abandoned', 'consent', { via: 'not_now' }); go({ type: 'exit' }); })}
        onContinue={guard(() => {
          // PRIMARY #18: recorded before the screen changes; at most one conversion per session.
          recordAuthorizationContinue(counts());
          transitionNext.current = handoffTransition();
          go({ type: 'authorize' });
          // With the proposed transition, the reveal event fires when the reveal actually appears.
          if (transitionNext.current) record('authorization_transition_shown', 'handoff');
          else record('prototype_reveal_shown', 'handoff');
        })} />;
      break;
    case 'handoff':
      screen = <MockAuthorizationHandoff providerIds={link.providers} variant={variant} sessionId={session?.sessionId ?? null}
        transition={transitionNext.current}
        onRevealShown={() => { if (transitionNext.current) { transitionNext.current = false; record('prototype_reveal_shown', 'handoff'); } }}
        onBack={guard(() => { transitionNext.current = false; toProviders('handoff'); })}
        onDemoContinue={guard(() => { record('demo_continue_selected', 'handoff'); go({ type: 'go', step: 'accounts' }); })} />;
      break;
    case 'accounts':
      screen = <DemoAccounts selected={link.demoAccounts ?? []}
        onToggle={id => { record('demo_account_selected', 'accounts', { accountId: id, selected: !link.demoAccounts?.includes(id) }); go({ type: 'toggle-demo-account', id }); }}
        onBack={guard(() => { record('step_back', 'accounts', { to: 'handoff' }); go({ type: 'go', step: 'handoff' }); record('prototype_reveal_shown', 'handoff', { repeat: true }); })}
        onContinue={guard(() => go({ type: 'go', step: 'review' }))} />;
      break;
    case 'review':
      screen = <DemoReview providerIds={link.providers} accountIds={link.demoAccounts ?? []}
        onBack={guard(() => go({ type: 'go', step: 'accounts' }))}
        onEditInstitutions={guard(() => toProviders('review'))}
        onEditAccounts={guard(() => go({ type: 'go', step: 'accounts' }))}
        onFinish={guard(() => {
          record('demo_setup_completed', 'review', { demoAccountCount: link.demoAccounts?.length ?? 0 });
          // #19 runs only in study sessions (?experiment=linking); demos go straight to the Overview.
          if (active) go({ type: 'go', step: 'views' });
          else dispatch({ type: 'link-finish' });
        })} />;
      break;
    case 'views':
      // SECONDARY #19: after the reveal and demo setup, so it can't influence the #18 decision.
      screen = <ViewStudy onBack={guard(() => go({ type: 'go', step: 'review' }))}
        onSkip={() => { record('view_study_skipped', 'secondary'); dispatch({ type: 'link-finish' }); }}
        onDone={() => dispatch({ type: 'link-finish' })} />;
      break;
  }
  // In study sessions, the header's demo label stays off until the reveal (and on the entry, see Connect.tsx);
  // research consent covers it before.
  const preReveal = active && (link.step === 'intro' || link.step === 'providers' || link.step === 'consent');
  // `connect--warm` opts the flow into the existing Connect shell: palette, Instrument Sans, header width.
  return <div ref={root} className="link-page connect--warm" data-study-prereveal={preReveal || undefined}>{screen}</div>;
}
