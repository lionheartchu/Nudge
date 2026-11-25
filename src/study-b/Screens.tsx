import { Fragment, useEffect, useState, type ReactNode } from 'react';
import { ArrowCounterClockwise, ArrowRight, ArrowSquareOut, Check, CircleNotch, Clock, DownloadSimple, ListChecks, SquaresFour } from '@phosphor-icons/react';
import { download } from '../connect/ResearchPanel';
import type { Tool, Topic } from './allocation';
import { checksum, exportJSON, type Choice, type StudyBRecord } from './session';
import { scenarios } from './scenarios';
import { onUploadChange, uploadStatus, type UploadStatus } from './submit';
import { TOOL_MINUTES, ToolMark, toolName } from './Task';

// ── Shell: a slim study header with neutral progress (no tool names), recovery actions and a way to stop ──
// Recovery: "Start over" before either tool, "Having trouble?" (retry or resume) after a tool period has started,
// "Restart (QA)" for QA codes only.
const parts = ['Questions', 'Decision 1', 'Questions', 'Decision 2', 'Questions', 'Final question'];
export function Shell({ part, onStop, onRestart, onStartOver, onTrouble, children }: {
  part?: number; onStop?: () => void; onRestart?: () => void; onStartOver?: () => void; onTrouble?: () => void; children: ReactNode;
}) {
  return <div className="study-b">
    <header className="sb-header">
      <p className="sb-brand">Research study</p>
      {part !== undefined && <div className="sb-progress">
        <p>Part {part + 1} of {parts.length} · {parts[part]}</p>
        <ol aria-hidden="true">{parts.map((label, i) => <li key={i} className={i < part ? 'is-done' : i === part ? 'is-current' : undefined} title={label} />)}</ol>
      </div>}
      <div className="sb-header-actions">
        {onTrouble && <button type="button" className="btn btn-quiet sb-stop sb-quiet-action" onClick={onTrouble}>Having trouble?</button>}
        {onStartOver && <button type="button" className="btn btn-quiet sb-stop sb-quiet-action" onClick={onStartOver}>Start over</button>}
        {onRestart && <button type="button" className="btn btn-quiet sb-stop sb-qa-restart" onClick={onRestart}>Restart (QA)</button>}
        {onStop && <button type="button" className="btn btn-quiet sb-stop" onClick={onStop}>Stop study</button>}
      </div>
    </header>
    <main className="sb-main">{children}</main>
  </div>;
}

// Welcome, tool intros, the final question and the end: one centred column, so each reads as its own moment.
export function Notice({ title, children }: { title: string; children: ReactNode }) {
  return <section className="sb-page sb-stage" aria-labelledby="sb-title">
    <h1 id="sb-title" className="sb-title" tabIndex={-1}>{title}</h1>
    {children}
  </section>;
}

// ── Consent: who runs the study, what is recorded and kept, ChatGPT, and withdrawal (confirmed by the team) ──
const CONTACTS = ['sw2496@cornell.edu', 'zz944@cornell.edu', 'as4639@cornell.edu'];
function Contacts() {
  return <>{CONTACTS.map((email, i) => <Fragment key={email}>{i ? (i === CONTACTS.length - 1 ? ' or ' : ', ') : ''}<a href={`mailto:${email}`}>{email}</a></Fragment>)}</>;
}
function ConsentNote() {
  return <div className="sb-consent-text">
    <p className="sb-note"><strong>About this study.</strong> A Cornell Tech course project (TECH 5900 Product Studio) by Nudge Team 621. Questions: <Contacts />.</p>
    <p className="sb-note"><strong>What we record.</strong> Your answers, choices and preferred tool, under an anonymous study code: not your name or your ChatGPT conversation, and no time stamps. Answers are stored with cloud services (Vercel and Upstash) and deleted within 90 days after the course ends.</p>
    <p className="sb-note"><strong>ChatGPT.</strong> It opens in a new tab, where you may need to sign in to your own account. Please don’t share personal information there.</p>
    <p className="sb-note"><strong>Voluntary and unpaid.</strong> You can stop at any time; answers given until then are kept. To have your answers deleted, email us the study code shown at the end.</p>
  </div>;
}

// ── Welcome: what the study is, what happens, and consent. Eligibility is screened by the researcher. ──
const outline: [string, string][] = [
  ['Answer two short sets of questions', 'On your own, before using either tool.'],
  ['Explore two decisions', `One with Nudge and one with ChatGPT, up to ${TOOL_MINUTES} minutes each, with four questions after each.`],
  ['Choose a tool', 'Tell us which one you’d prefer for a decision like these.'],
];
export function Welcome({ code, onBegin }: { code: string; onBegin: () => void }) {
  const [consent, setConsent] = useState(false);
  return <section className="sb-page sb-stage" aria-labelledby="sb-title">
    <div className="sb-stage-head">
      <p className="sb-eyebrow">About 30–35 minutes</p>
      <h1 id="sb-title" className="sb-title" tabIndex={-1}>Financial decisions study</h1>
      <p className="sb-lede">You’ll explore two fictional money decisions, one with Nudge and one with ChatGPT, and answer short questions along the way.</p>
    </div>
    <ol className="sb-steps sb-outline">{outline.map(([title, text], i) => <li key={title}>
      <span className="sb-step-mark" aria-hidden="true">{i + 1}</span>
      <div className="sb-step-body"><p className="sb-step-title">{title}</p><p className="sb-note">{text}</p></div>
    </li>)}</ol>
    <div className="sb-consent-block">
      <ConsentNote />
      <label className="sb-check sb-consent">
        <input type="checkbox" checked={consent} onChange={event => setConsent(event.target.checked)} />
        <span>I agree to take part.</span>
      </label>
    </div>
    <div className="sb-actions sb-stage-actions">
      <button type="button" className="btn btn-primary btn-large" disabled={!consent} onClick={onBegin}>Begin the study <ArrowRight size={20} aria-hidden /></button>
      <p className="sb-code">Study code {code}</p>
    </div>
  </section>;
}

// ── Public link: the same introduction, then (on a laptop or desktop) three eligibility questions and consent ──
// Protocol §2: adults 21–30 who manage at least one of their own accounts, bills or retirement decisions, are
// familiar with ChatGPT or similar, and use a desktop or laptop. Answers aren't stored: only eligible visitors get a
// slot, and their record notes eligible = true. Phones and tablets can read this page but are asked to switch.
const eligibility: [string, string][] = [
  ['age', 'Are you 21 to 30 years old?'],
  ['manage', 'Do you manage at least one of your own bank accounts, credit cards, regular bills or retirement decisions?'],
  ['genai', 'Have you used ChatGPT or another generative AI tool?'],
];
export type BeginResult = 'ok' | 'full' | 'failed';
export function PublicWelcome({ desktop, onBegin }: { desktop: boolean; onBegin: () => Promise<BeginResult> }) {
  const [answers, setAnswers] = useState<Record<string, boolean>>({});
  const [consent, setConsent] = useState(false);
  const [state, setState] = useState<'idle' | 'starting' | 'failed'>('idle');
  const answered = eligibility.every(([id]) => answers[id] !== undefined);
  const eligible = eligibility.every(([id]) => answers[id] === true);
  const begin = async () => { setState('starting'); const result = await onBegin(); if (result === 'failed') setState('failed'); };
  return <section className="sb-page sb-stage" aria-labelledby="sb-title">
    <div className="sb-stage-head">
      <p className="sb-eyebrow">About 30–35 minutes</p>
      <h1 id="sb-title" className="sb-title" tabIndex={-1}>Financial decisions study</h1>
      <p className="sb-lede">You’ll explore two fictional money decisions, one with Nudge and one with ChatGPT, and answer short questions along the way.</p>
    </div>
    <ol className="sb-steps sb-outline">{outline.map(([title, text], i) => <li key={title}>
      <span className="sb-step-mark" aria-hidden="true">{i + 1}</span>
      <div className="sb-step-body"><p className="sb-step-title">{title}</p><p className="sb-note">{text}</p></div>
    </li>)}</ol>
    {!desktop ? <div className="sb-callout sb-device" data-device="handheld">
      <p><strong>Please continue on a laptop or desktop computer.</strong> The study opens ChatGPT in a second tab and needs a larger screen.</p>
      <p>Open this page there: <span className="sb-url">{location.origin}{location.pathname}</span></p>
    </div> : <>
      <fieldset className="sb-eligibility">
        <legend className="sb-subtitle">Before you begin</legend>
        {eligibility.map(([id, question]) => <div key={id} className="sb-yesno" role="radiogroup" aria-labelledby={`sb-q-${id}`}>
          <p id={`sb-q-${id}`}>{question}</p>
          <div>{[true, false].map(value => <label key={String(value)} className={`sb-check${answers[id] === value ? ' is-on' : ''}`}>
            <input type="radio" name={`sb-${id}`} checked={answers[id] === value} onChange={() => setAnswers(a => ({ ...a, [id]: value }))} />
            <span>{value ? 'Yes' : 'No'}</span>
          </label>)}</div>
        </div>)}
      </fieldset>
      {answered && !eligible ? <p className="sb-callout" role="status" data-ineligible>Thank you for your interest. This study is for people who answer yes to all three questions, so we won’t need anything else from you. Nothing you chose here was recorded, and you can close this page.</p> : <>
        <div className="sb-consent-block">
          <ConsentNote />
          <label className="sb-check sb-consent">
            <input type="checkbox" checked={consent} onChange={event => setConsent(event.target.checked)} />
            <span>I agree to take part.</span>
          </label>
        </div>
        <div className="sb-actions sb-stage-actions">
          <button type="button" className="btn btn-primary btn-large" disabled={!eligible || !consent || state === 'starting'} onClick={begin}>
            {state === 'starting' ? 'Starting…' : <>Begin the study <ArrowRight size={20} aria-hidden /></>}
          </button>
          <p className="sb-status" role="status">{state === 'failed' ? 'The study couldn’t start just now. Please check your connection and try again.' : ''}</p>
        </div>
      </>}
    </>}
  </section>;
}

// ── Before each tool: which decision, which tool, what happens, and Start ──
export function ToolIntro({ tool, topic, period, onStart }: { tool: Tool; topic: Topic; period: 1 | 2; onStart: () => void }) {
  const scenario = scenarios[topic];
  const name = toolName(tool);
  return <section className="sb-page sb-stage sb-intro" aria-labelledby="sb-title">
    <div className="sb-stage-head">
      <ToolMark tool={tool} size="large" />
      <p className="sb-eyebrow">Decision {period} of 2</p>
      <h1 id="sb-title" className="sb-title" tabIndex={-1}>Explore with {name}</h1>
      <p className="sb-lede" data-instruction>Compare {scenario.who}’s two {topic === 'A' ? 'payment' : 'contribution'} options and choose the one you’d recommend.</p>
    </div>
    <div className="sb-preview">
      <p className="sb-preview-title">{scenario.title}</p>
      <p className="sb-decision">{scenario.decision}</p>
    </div>
    <ul className="sb-meta">
      <li><Clock size={18} aria-hidden />Up to {TOOL_MINUTES} minutes</li>
      <li>{tool === 'nudge' ? <><SquaresFour size={18} aria-hidden />Nudge opens on the next screen</> : <><ArrowSquareOut size={18} aria-hidden />ChatGPT opens in a new tab; come back here to choose</>}</li>
      <li><ListChecks size={18} aria-hidden />Then four questions without {name}</li>
    </ul>
    <div className="sb-actions sb-stage-actions">
      <button type="button" className="btn btn-primary btn-large" onClick={onStart}>Start with {name} <ArrowRight size={20} aria-hidden /></button>
    </div>
  </section>;
}

// ── #12: one required forced choice, equal options, nothing preselected, order from the assignment ──
export function Preference({ order, onSubmit }: { order: StudyBRecord['preference_display_order']; onSubmit: (choice: Choice) => void }) {
  const [choice, setChoice] = useState<Choice | null>(null);
  const options: Choice[] = order === 'nudge_first' ? ['nudge', 'chatgpt'] : ['chatgpt', 'nudge'];
  return <section className="sb-page sb-stage" aria-labelledby="sb-title">
    <form className="sb-stage-form" onSubmit={event => { event.preventDefault(); if (choice) onSubmit(choice); }}>
      <p className="sb-eyebrow">Final question</p>
      <fieldset className="sb-choices">
        <legend><h1 id="sb-title" className="sb-title" tabIndex={-1}>For a future financial decision like the ones you just explored, which tool would you prefer to use?</h1></legend>
        <div className="sb-choice-row sb-preference">{options.map(value => <label key={value} className={`sb-choice${choice === value ? ' is-on' : ''}`}>
          <input type="radio" name="preference" value={value} checked={choice === value} onChange={() => setChoice(value)} />
          <span className="sb-choice-label">{value === 'nudge' ? 'Nudge' : 'ChatGPT'}</span>
          {choice === value && <span className="sb-picked" aria-hidden="true"><Check size={14} weight="bold" /> Your choice</span>}
        </label>)}</div>
      </fieldset>
      <div className="sb-actions">
        <button type="submit" className="btn btn-primary btn-large" disabled={!choice}>Submit</button>
      </div>
    </form>
  </section>;
}

// ── End pages: on the deployed site the record is submitted automatically; the file download is the fallback
// (no collector, a refused record, or a submission that hasn't finished). The receipt lets the researcher match it.
const FALLBACK_AFTER = 8000;
function Handoff({ record }: { record: StudyBRecord }) {
  const [receipt, setReceipt] = useState('');
  const [saved, setSaved] = useState('');
  const [status, setStatus] = useState<UploadStatus | null>(null);
  const [slow, setSlow] = useState(false);
  useEffect(() => { checksum(record).then(sum => setReceipt(sum.slice(0, 12))); }, [record]);
  useEffect(() => {
    const check = () => { void uploadStatus(record).then(setStatus); };
    check();
    const timer = window.setTimeout(() => setSlow(true), FALLBACK_AFTER);
    const stop = onUploadChange(check);
    return () => { window.clearTimeout(timer); stop(); };
  }, [record]);
  const name = `nudge-study-b-${record.participant_id}-${record.session_id.slice(0, 8)}.json`;
  const save = async (target: HTMLElement) => { download(target, name, await exportJSON([record]), 'application/json'); setSaved(name); };
  const code = <>
    <p className="sb-code">Study code {record.participant_id} · receipt <span className="num" data-receipt>{receipt}</span>. The researcher uses this to match your {status === 'sent' ? 'answers' : 'file'}.</p>
    <p className="sb-code" data-contact>Questions, or want your answers deleted? Email <Contacts /> with your study code.</p>
  </>;
  if (status === null) return null;

  if (status === 'sent' || (status === 'pending' && !slow)) return <section className="sb-section sb-handoff" aria-labelledby="sb-handoff-title" data-upload={status}>
    <div id="sb-handoff-title" className={`sb-submitted${status === 'sent' ? ' is-done' : ''}`} role="status">
      <span className="sb-donemark" aria-hidden="true">{status === 'sent' ? <Check size={20} weight="bold" /> : <CircleNotch size={20} weight="bold" />}</span>
      {status === 'sent'
        ? <div><p className="sb-submitted-title">Your answers have been submitted.</p><p className="sb-note">You can close this tab.</p></div>
        : <p className="sb-submitted-title">Submitting your answers…</p>}
    </div>
    {status === 'sent' && <>
      {code}
      <div className="sb-launch-actions">
        <button type="button" className="btn btn-quiet btn-small" onClick={event => save(event.currentTarget)}><DownloadSimple size={16} aria-hidden /> Download a copy</button>
        <p className="sb-status" role="status">{saved ? `Saved as ${saved}` : ''}</p>
      </div>
    </>}
  </section>;

  return <section className="sb-section sb-handoff" aria-labelledby="sb-handoff-title" data-upload={status}>
    <h2 id="sb-handoff-title" className="sb-subtitle">Last step: send your study record</h2>
    <p className="sb-note">{status === 'pending' ? 'Your answers couldn’t be submitted yet. This page keeps trying; to be safe, download the file and send it too.' : 'Your answers are saved only in this browser. The research team receives them only when this file reaches them.'}</p>
    <ol className="sb-steps">
      <li className={saved ? 'is-done' : undefined}>
        <span className="sb-step-mark" aria-hidden="true">{saved ? <Check size={14} weight="bold" /> : 1}</span>
        <div className="sb-step-body">
          <p className="sb-step-title">Download your study record</p>
          <div className="sb-launch-actions">
            <button type="button" className="btn btn-primary btn-large" onClick={event => save(event.currentTarget)}><DownloadSimple size={20} aria-hidden /> Download study record</button>
            <p className="sb-status" role="status">{saved ? `Saved as ${saved}` : ''}</p>
          </div>
        </div>
      </li>
      <li>
        <span className="sb-step-mark" aria-hidden="true">2</span>
        <div className="sb-step-body">
          <p className="sb-step-title">Send the file to the researcher who invited you</p>
          <p className="sb-note">For example, attach it to an email reply. If the researcher is running this session on their computer, they will collect it for you.</p>
        </div>
      </li>
    </ol>
    {code}
  </section>;
}

export function Done({ record, onRestart }: { record: StudyBRecord; onRestart?: () => void }) {
  return <Notice title="Thank you for participating.">
    <Handoff record={record} />
    {onRestart && <QaRestart record={record} onRestart={onRestart} />}
  </Notice>;
}

export function Stopped({ record, onRestart }: { record: StudyBRecord; onRestart?: () => void }) {
  return <Notice title="You’ve stopped the study">
    <p className="sb-lede">Thank you for your time. Your answers so far are kept as an incomplete record.</p>
    <Handoff record={record} />
    {onRestart && <QaRestart record={record} onRestart={onRestart} />}
  </Notice>;
}

// QA codes only: start the same sequence again from the welcome page, with a new session.
function QaRestart({ record, onRestart }: { record: StudyBRecord; onRestart: () => void }) {
  return <section className="sb-section sb-qa" aria-labelledby="sb-qa-title">
    <h2 id="sb-qa-title" className="sb-subtitle">QA session</h2>
    <p className="sb-note">Run {record.participant_id} again from the beginning with a new session and the same sequence ({record.sequence}). This session stays in this browser’s records, marked replaced.</p>
    <div><button type="button" className="btn btn-secondary" onClick={onRestart}><ArrowCounterClockwise size={18} aria-hidden /> Restart study</button></div>
  </section>;
}
