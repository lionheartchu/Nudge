import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { ArrowRight, ArrowSquareOut, ArrowsLeftRight, CaretRight, ChatsCircle, Check, Clock, Copy, X } from '@phosphor-icons/react';
import { Term } from '../components/Tip';
import { Dialog } from '../components/Dialog';
import { demo, money, signed } from '../model';
import type { Tool, Topic } from './allocation';
import { cardOutcome, contribution, definition, matchCap, optionAmount, sam, scenarios, type Scenario } from './scenarios';
import { Rich } from './Quiz';

// Maximum exposure per tool, the same for Nudge and ChatGPT (amended 2026-11-25 from 6 to 4 minutes). Finishing
// early is always allowed and there is no minimum; at 0 the timer reads “Time’s up” and the participant chooses.
export const TOOL_MINUTES = 4;
export const toolName = (tool: Tool) => (tool === 'nudge' ? 'Nudge' : 'ChatGPT');

// The tool's mark, the same size and lavender circle for both: Nudge's own fold, a generic chat icon for ChatGPT.
export function ToolMark({ tool, size = 'small' }: { tool: Tool; size?: 'small' | 'large' }) {
  const icon = size === 'large' ? 22 : 15;
  return <span className={`sb-toolmark sb-toolmark-${size}`} aria-hidden="true">
    {tool === 'nudge' ? <img src="/assets/nudge-fold.svg" alt="" width={icon} height={icon} /> : <ChatsCircle size={icon} weight="bold" />}
  </span>;
}

// Up to six minutes per tool, counted from Start. A refresh keeps the same start; time up is a prompt, not a lock,
// and Finish never waits for it.
function Timer({ startedAt }: { startedAt: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(timer); }, []);
  const left = Math.max(0, TOOL_MINUTES * 60 - Math.floor((now - startedAt) / 1000));
  return <p className={`sb-timer${left === 0 ? ' is-up' : ''}`} title={`Up to ${TOOL_MINUTES} minutes`}>
    <Clock size={16} aria-hidden />
    <span aria-hidden={left > 0}>{left > 0 ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')} left` : 'Time’s up'}</span>
    <span className="sr-only" aria-live="polite">{left === 0 ? 'Time is up. Choose an option and finish this topic.' : ''}</span>
  </p>;
}

// The situation, the same for both tools and as plain text (no definitions, so ChatGPT participants don't get
// Nudge's): who it is and the facts that matter, as figures. The trade-offs are left to the tools.
function Situation({ scenario }: { scenario: Scenario }) {
  return <section className="sb-situation" aria-labelledby="sb-situation-title">
    <h2 id="sb-situation-title" className="sb-label">{scenario.who}’s situation</h2>
    <p className="sb-situation-story">{scenario.context}</p>
    <dl className={`sb-figures sb-figures-${scenario.facts.length}`}>{scenario.facts.map(fact => <div key={fact.label}>
      <dt>{fact.label}</dt>
      <dd><span className="num">{fact.value}</span>{fact.note && <span className="sb-figure-note">{fact.note}</span>}</dd>
    </div>)}</dl>
  </section>;
}

// ── Nudge: the Compare cards, with fixed amounts and a recommendation in place of a payment ──
function NudgeTerm({ topic, name, amount, children }: { topic: Topic; name: string; amount: number; children: ReactNode }) {
  return <Term name={name} entry={definition(topic, name, amount)}>{children}</Term>;
}

interface Outcome { label: string; term: string; value: string; tone?: 'bad'; caption: ReactNode }
function explanation(topic: Topic, id: 1 | 2): { outcomes: [Outcome, Outcome]; tradeoff: ReactNode } {
  const amount = optionAmount(topic, id);
  const t = (name: string, text: string) => <NudgeTerm topic={topic} name={name} amount={amount}>{text}</NudgeTerm>;
  if (topic === 'A') {
    const o = cardOutcome(amount);
    const outcomes: [Outcome, Outcome] = [
      { label: 'Left in checking after the phone bill', term: 'cashBeforePayday', value: signed(o.projected), tone: o.projected < 0 ? 'bad' : undefined, caption: `${money(demo.checking)} − ${money(amount)} − ${money(demo.phoneBill)}` },
      { label: 'Card statement left unpaid', term: 'unpaid', value: money(o.remaining), caption: o.remaining > 0 ? 'Carries over to next month' : 'Statement cleared' },
    ];
    return { outcomes, tradeoff: o.remaining === 0
      ? <>Paying in full clears the {t('statement', 'statement')}, which usually avoids {t('interest', 'interest')} if the card has a {t('grace', 'grace period')}. But checking drops to {money(o.afterPayment)}, and the {money(demo.phoneBill)} phone bill would leave it at {signed(o.projected)} before payday, which can mean a declined payment or an {t('overdraft', 'overdraft')} fee.</>
      : <>Paying {money(amount)} keeps {money(o.afterPayment)} in {t('checking', 'checking')}, so {money(o.projected)} is left after the phone bill as a {t('buffer', 'cash buffer')}. But {money(o.remaining)} of the statement stays unpaid and may accrue {t('interest', 'interest')}, depending on the card’s terms and grace period.</> };
  }
  const c = contribution(amount);
  const outcomes: [Outcome, Outcome] = [
    { label: 'Employer match', term: 'match', value: money(c.match), caption: c.match > 0 ? <>Fully {t('vesting', 'vested')} in this example</> : 'No contribution, no match' },
    { label: 'Total added to the 401(k)', term: 'retirementSavings', value: money(c.retirement), caption: c.retirement > 0 ? `${money(c.amount)} from Sam + ${money(c.match)} match` : 'Nothing new this month' },
  ];
  return { outcomes, tradeoff: c.amount === 0
    ? <>Sam keeps all {money(sam.grossMonthly)} of {t('gross', 'gross pay')} available this month, {money(matchCap)} more than with the other option. But Sam passes up the {money(matchCap)} {t('match', 'employer match')}, so nothing new goes toward retirement this month.</>
    : <>Sam’s {money(c.amount)} {t('contribution', 'contribution')} brings a {money(c.match)} {t('match', 'employer match')}, so {money(c.retirement)} goes into the {t('401k', '401(k)')}. But that {money(c.amount)} of gross pay isn’t available for this month’s spending, because 401(k) money is meant for retirement.</> };
}

function Explanation({ scenario, id, onClose }: { scenario: Scenario; id: 1 | 2; onClose: () => void }) {
  const option = scenario.options[id - 1];
  const { outcomes, tradeoff } = explanation(scenario.topic, id);
  const amount = optionAmount(scenario.topic, id);
  return <Dialog className="dialog explain-dialog" labelledBy="sb-explain-title" onClose={onClose}>
    <div className="dialog-heading">
      <h2 id="sb-explain-title">Option {id}: {option.title}</h2>
      <button type="button" className="icon-button" aria-label="Close explanation" onClick={onClose}><X size={22} aria-hidden /></button>
    </div>
    <dl className="outcomes">{outcomes.map(o => <div key={o.label}>
      <dt><NudgeTerm topic={scenario.topic} name={o.term} amount={amount}>{o.label}</NudgeTerm></dt>
      <dd className={o.tone === 'bad' ? 'num bad' : 'num'}>{o.value}</dd>
      <span className="fine">{o.caption}</span>
    </div>)}</dl>
    <section className="explain-tradeoff" aria-labelledby="sb-tradeoff-title">
      <h3 id="sb-tradeoff-title">The trade-off</h3>
      <p>{tradeoff}</p>
    </section>
  </Dialog>;
}

function NudgeCompare({ scenario, chosen, onChoose }: { scenario: Scenario; chosen: 1 | 2 | null; onChoose: (id: 1 | 2) => void }) {
  const [explaining, setExplaining] = useState<1 | 2 | null>(null);
  const verb = scenario.topic === 'A' ? 'Pay' : 'Contribute';
  return <section className="sb-compare" aria-labelledby="sb-compare-title">
    <div className="sb-section-head">
      <h2 id="sb-compare-title" className="sb-subtitle">Compare the two options</h2>
      <p className="sb-note">Select the one you’d recommend. <span className="tm tm-sample">Dotted terms</span> and “Explain option” open short explanations.</p>
    </div>
    <div className="options" role="radiogroup" aria-label="Options to recommend">
      {scenario.options.map(option => {
        const amount = optionAmount(scenario.topic, option.id);
        // A click anywhere on the card chooses it (the radio stays the control for keyboards and screen readers);
        // terms and "Explain" keep their own actions.
        const pick = (event: MouseEvent<HTMLElement>) => { if (!(event.target as HTMLElement).closest('button, a, input, label')) onChoose(option.id); };
        return <article key={option.id} className={`option${chosen === option.id ? ' selected' : ''}`} data-option={option.id} aria-labelledby={`sb-option-${option.id}`} onClick={pick}>
          <label className="option-choice">
            <span id={`sb-option-${option.id}`} className="option-name">Option {option.id}</span>
            {chosen === option.id && <span className="sb-picked" aria-hidden="true"><Check size={14} weight="bold" /><span>Your choice</span></span>}
            <input type="radio" name="recommendation" checked={chosen === option.id} aria-label={`Recommend option ${option.id}: ${option.title}`} onChange={() => onChoose(option.id)} />
          </label>
          <p className="option-pay"><span className="option-pay-verb">{verb}</span><span className="num">{option.amount}</span></p>
          <dl className="rows">{option.rows.map(row => <div key={row.label}>
            <dt><NudgeTerm topic={scenario.topic} name={row.term} amount={amount}>{row.label}</NudgeTerm></dt>
            <dd className={row.tone === 'bad' ? 'num bad' : 'num'}>{row.value}</dd>
          </div>)}</dl>
          <p className="option-implication">{option.note ?? ''}</p>
          <div className="option-actions">
            <button type="button" className="option-inspect" aria-haspopup="dialog" onClick={() => setExplaining(option.id)}>Explain option {option.id} <CaretRight size={14} weight="bold" aria-hidden /></button>
          </div>
        </article>;
      })}
    </div>
    <p className="learn sb-difference"><ArrowsLeftRight size={18} aria-hidden /><span>The difference</span> <Rich text={scenario.difference} /></p>
    {explaining && <Explanation scenario={scenario} id={explaining} onClose={() => setExplaining(null)} />}
  </section>;
}

// ── ChatGPT: the same facts, the exact starter prompt, and a neutral recommendation card ──
function Step({ n, done, title, children }: { n: number; done?: boolean; title: string; children?: ReactNode }) {
  return <li className={done ? 'is-done' : undefined}>
    <span className="sb-step-mark" aria-hidden="true">{done ? <Check size={14} weight="bold" /> : n}</span>
    <div className="sb-step-body"><p className="sb-step-title">{title}{done && <span className="sr-only"> (done)</span>}</p>{children}</div>
  </li>;
}

function ChatGPTSteps({ scenario, chosen, onChoose }: { scenario: Scenario; chosen: 1 | 2 | null; onChoose: (id: 1 | 2) => void }) {
  const prompt = useRef<HTMLParagraphElement>(null);
  const [copied, setCopied] = useState(false);
  const [opened, setOpened] = useState(false);
  const [full, setFull] = useState(false);
  const [status, setStatus] = useState('');
  const copy = async () => {
    try { await navigator.clipboard.writeText(scenario.prompt); setCopied(true); setStatus('Prompt copied.'); }
    catch {
      const range = document.createRange();
      range.selectNodeContents(prompt.current!);
      window.getSelection()?.removeAllRanges();
      window.getSelection()?.addRange(range);
      setStatus('Prompt selected. Press Ctrl+C or ⌘C to copy it.');
    }
  };
  return <section className="sb-compare" aria-labelledby="sb-steps-title">
    <div className="sb-section-head">
      <h2 id="sb-steps-title" className="sb-subtitle">Use ChatGPT for this decision</h2>
    </div>
    <ol className="sb-steps">
      <Step n={1} done={copied} title="Copy the prompt">
        <div id="sb-prompt" className="sb-prompt"><p ref={prompt} className={full ? undefined : 'is-preview'} data-prompt>{scenario.prompt}</p></div>
        <div className="sb-launch-actions">
          <button type="button" className="btn btn-secondary" onClick={copy}><Copy size={18} aria-hidden /> Copy prompt</button>
          <button type="button" className="btn btn-quiet" aria-expanded={full} aria-controls="sb-prompt" onClick={() => setFull(open => !open)}>{full ? 'Show less' : 'View full prompt'}</button>
          <p className="sb-status" role="status">{status}</p>
        </div>
      </Step>
      <Step n={2} done={opened} title="Open ChatGPT in a new tab and paste the prompt into a new chat">
        <div className="sb-launch-actions">
          <a className="btn btn-primary" href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer" onClick={() => { setOpened(true); if (!copied) void copy(); }}>Open ChatGPT <ArrowSquareOut size={18} aria-hidden /><span className="sr-only"> (opens in a new tab)</span></a>
        </div>
      </Step>
      <Step n={3} title="Explore both options in ChatGPT">
        <p className="sb-note">Ask any follow-up questions you like, for up to {TOOL_MINUTES} minutes.</p>
      </Step>
      <Step n={4} done={chosen !== null} title={`Come back to this tab and choose the option you’d recommend to ${scenario.who}`}>
        <RecommendCard scenario={scenario} chosen={chosen} onChoose={onChoose} />
      </Step>
    </ol>
  </section>;
}

function RecommendCard({ scenario, chosen, onChoose }: { scenario: Scenario; chosen: 1 | 2 | null; onChoose: (id: 1 | 2) => void }) {
  return <fieldset className="sb-choices">
    <legend className="sr-only">Which option would you recommend?</legend>
    <div className="sb-choice-row">{scenario.options.map(option => <label key={option.id} className={`sb-choice${chosen === option.id ? ' is-on' : ''}`}>
      <input type="radio" name="recommendation" checked={chosen === option.id} onChange={() => onChoose(option.id)} />
      <span className="sb-choice-name">Option {option.id}</span><span className="sb-choice-label">{option.title}</span>
      {chosen === option.id && <span className="sb-picked" aria-hidden="true"><Check size={14} weight="bold" /><span>Your choice</span></span>}
    </label>)}</div>
  </fieldset>;
}

// One tool period. The recommendation is part of the task but isn't stored (protocol §7); Finish is the only
// thing saved, and for ChatGPT it is self-reported completion.
export function ToolTask({ tool, topic, startedAt, onFinish }: { tool: Tool; topic: Topic; startedAt: number; onFinish: () => void }) {
  const scenario = scenarios[topic];
  const [chosen, setChosen] = useState<1 | 2 | null>(null);
  const [confirming, setConfirming] = useState(false);
  return <section className={`sb-page sb-task sb-task-${tool}`} aria-labelledby="sb-title" data-tool={tool} data-topic={topic}>
    <div className="sb-task-head">
      <div className="sb-task-title">
        <h1 id="sb-title" className="sb-title" tabIndex={-1}>{scenario.title}</h1>
        <p className="sb-decision">{scenario.decision}</p>
      </div>
      <div className="sb-task-meta">
        <p className="sb-tool"><ToolMark tool={tool} />{toolName(tool)}</p>
        <Timer startedAt={startedAt} />
      </div>
    </div>
    <Situation scenario={scenario} />
    {tool === 'nudge'
      ? <NudgeCompare scenario={scenario} chosen={chosen} onChoose={setChosen} />
      : <ChatGPTSteps scenario={scenario} chosen={chosen} onChoose={setChosen} />}
    <div className="actionbar sb-actionbar">
      <p aria-live="polite">{chosen ? <>Your choice: <strong>Option {chosen} · {scenario.options[chosen - 1].title}</strong></> : `Choose the option you’d recommend to ${scenario.who}.`}</p>
      <button type="button" className="btn btn-primary btn-large" disabled={!chosen} onClick={() => setConfirming(true)}>Finish topic <ArrowRight size={18} aria-hidden /></button>
    </div>
    {confirming && <Dialog className="dialog sb-confirm" labelledBy="sb-confirm-title" onClose={() => setConfirming(false)}>
      <h2 id="sb-confirm-title">Finish this topic?</h2>
      <p>Next come four questions without {toolName(tool)}. You can’t return to this task afterwards.</p>
      <div className="dialog-actions">
        <button type="button" className="btn btn-quiet" onClick={() => setConfirming(false)}>Keep exploring</button>
        <button type="button" className="btn btn-primary" onClick={onFinish}>Finish topic</button>
      </div>
    </Dialog>}
  </section>;
}
