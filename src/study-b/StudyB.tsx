import { useEffect, useRef, useState } from 'react';
import { LearnProvider } from '../components/Tip';
import { Dialog } from '../components/Dialog';
import { demo } from '../model';
import { assignmentFor, codeLinkRetired, periods, publicAssignment, type Assignment } from './allocation';
import { formFor, forms, type Letter } from './questions';
import { answersKey, canStartOver, discardQaCode, onOtherTab, openSession, publicAllocation, restartQa, saveRecord, savePublicAllocation, startOver, storageWorks, timedStep, toolStart, type StudyBRecord } from './session';
import { allocate, queueUpload, startUploads } from './submit';
import { scenarios } from './scenarios';
import { QuizScreen } from './Quiz';
import { ToolTask } from './Task';
import { Done, Notice, Preference, PublicWelcome, Shell, Stopped, ToolIntro, Welcome, type BeginResult } from './Screens';
import { Researcher } from './Researcher';
import '../styles/connect.css';
import '../styles/study-b.css';

// Study B: Experiments 2 and 3 in one session (protocol v2.1).
//   /  (or /study-b)        the public link: eligibility, consent, then an anonymous ID and a balanced slot
//   /study-b?p=P01 … P05   pilot participants     /study-b?p=QA1 … QA4   QA, one per sequence (also on phones)
//   /study-b?researcher=1  this browser's records and exports
//   /study-b?p=QA1&fresh=1  QA only: every load (and refresh) deletes that code's session and starts clean
//   Main codes (M01–M20) are retired here: their rows are the public link's first 20 slots.
// Welcome → baseline A and B (order counterbalanced) → tool 1 → post-test 1 → tool 2 → post-test 2 → preference.
// Runs once per page load, before the study renders. Ignored for pilot and main codes.
{
  const params = new URLSearchParams(location.search);
  const fresh = params.get('fresh') === '1' ? assignmentFor(params.get('p')) : null;
  if (fresh?.runType === 'qa' && storageWorks()) discardQaCode(fresh.code);
  // On the deployed site, records are submitted automatically (and any unsent ones from earlier visits).
  startUploads();
}

export default function StudyB() {
  const params = new URLSearchParams(location.search);
  // Definitions open through the shared LearnProvider; Topic A's phone bill is a given fact, never a prediction.
  return <LearnProvider value={{ bill: 'confirmed', payment: demo.statement }}>
    {params.get('researcher') === '1' ? <Shell><Researcher /></Shell> : <Entry code={params.get('p')} />}
  </LearnProvider>;
}

function Entry({ code }: { code: string | null }) {
  if (!storageWorks()) return <Shell><Notice title="This browser can’t save your answers">
    <p className="sb-lede">Please open the study link in a regular browser window, not a private one, so your answers aren’t lost.</p>
  </Notice></Shell>;
  if (code === null) return <PublicEntry />;
  const assignment = assignmentFor(code);
  if (!assignment) return <Shell><Notice title="This study link can’t be used">
    <p className="sb-lede">Its participant code isn’t recognised. Please use the study link you were given.</p>
  </Notice></Shell>;
  if (codeLinkRetired(assignment)) return <Shell><Notice title="This link is no longer used">
    <p className="sb-lede">The study now has one link for everyone. <a href="/">Open the study</a></p>
  </Notice></Shell>;
  return <Participant assignment={assignment} />;
}

// The public link: this browser's allocation if it has one (same ID and assignment on every visit, including after
// the study ends), otherwise the welcome page; the server allocates on "Begin the study".
const handheld = () => typeof matchMedia === 'function' && !matchMedia('(any-pointer: fine)').matches;
function PublicEntry() {
  const [allocation, setAllocation] = useState(publicAllocation);
  const [full, setFull] = useState(false);
  useEffect(() => onOtherTab(() => setAllocation(publicAllocation())), []);
  if (allocation) return <Participant assignment={publicAssignment(allocation)} />;
  if (full) return <Shell><Notice title="This study is full">
    <p className="sb-lede">Thank you for your interest. We’ve reached the number of participants we need, so the study isn’t taking new people right now.</p>
  </Notice></Shell>;
  const begin = async (): Promise<BeginResult> => {
    const result = await allocate();
    if (result === 'full') { setFull(true); return 'full'; }
    if (result === 'failed') return 'failed';
    const kept = savePublicAllocation(result);
    // Consent and eligibility were given on this page, so the first attempt starts at the first questions.
    openSession(publicAssignment(kept), { stage: 'baseline_1', eligible: true });
    queueUpload();
    setAllocation(kept);
    return 'ok';
  };
  return <Shell><PublicWelcome desktop={!handheld()} onBegin={begin} /></Shell>;
}

const partOf: Partial<Record<StudyBRecord['stage'], number>> = {
  baseline_1: 0, baseline_2: 0, tool1_intro: 1, tool1: 1, post1: 2, tool2_intro: 3, tool2: 3, post2: 4, preference: 5,
};

function Participant({ assignment }: { assignment: Assignment }) {
  const [record, setRecord] = useState(() => openSession(assignment));
  const [stopping, setStopping] = useState(false);
  const [restarting, setRestarting] = useState(false);
  const [startingOver, setStartingOver] = useState(false);
  const [trouble, setTrouble] = useState(false);
  const [retry, setRetry] = useState(0); // "Retry current task" reloads the current step; saved answers and the timer stay
  const main = useRef<HTMLDivElement>(null);
  // QA codes (QA1–QA4) can start over from the welcome page: a new session, the same assignment. Participants can't.
  const qa = assignment.runType === 'qa';
  const restart = () => {
    const next = restartQa(assignment);
    setRestarting(false);
    setStopping(false);
    if (next) { setRecord(next); queueUpload(); }
  };
  // Every change is saved at once, timed (pilot and QA), and queued for submission.
  const update = (patch: Partial<StudyBRecord>) => {
    const next = timedStep(record, patch);
    saveRecord(next);
    setRecord(next);
    queueUpload();
  };
  // Two tabs on the same link stay in step: the other tab's newer progress is never overwritten by a stale copy.
  useEffect(() => onOtherTab(() => setRecord(openSession(assignment))), [assignment]);
  // Before a tool: start over (a new attempt, same allocation). After a tool period starts: retry or resume.
  const overNow = () => { const next = startOver(assignment); setStartingOver(false); if (next) { setRecord(next); queueUpload(); } };
  const exposed = !record.stopped && ['tool1', 'post1', 'tool2_intro', 'tool2', 'post2', 'preference'].includes(record.stage);
  // Each step starts at the top with its heading focused.
  useEffect(() => {
    window.scrollTo(0, 0);
    main.current?.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true });
  }, [record.stage, record.stopped, record.session_id, retry]);

  const [first, second] = periods(record.sequence);
  const baseline = record.baseline_topic_order === 'AB' ? (['A', 'B'] as const) : (['B', 'A'] as const);
  const answer = (form: ReturnType<typeof formFor>) => (index: number, letter: Letter) => {
    const key = answersKey(form);
    update({ [key]: record[key].map((value, i) => (i === index ? letter : value)) });
  };
  const quiz = (form: ReturnType<typeof formFor>, phase: 'pre' | 'post', tool: 'nudge' | 'chatgpt' | null, next: StudyBRecord['stage'], stageStart = true) =>
    <QuizScreen key={`${form}-${retry}`} form={forms[form]} answers={record[answersKey(form)]} onAnswer={answer(form)} onSubmit={() => update({ stage: next })}
      title={scenarios[forms[form].topic].name} set={phase === 'pre' ? `Set ${stageStart ? 1 : 2} of 2` : 'After exploring'}
      instruction={phase === 'pre' ? 'Answer on your own, using only the information shown: no AI, search or notes.' : 'Answer on your own, without the tool or other help.'}
      firstOfStage={stageStart}
      note={tool === 'chatgpt' ? 'Please close the ChatGPT tab now and don’t use it while you answer.' : undefined} />;

  let screen;
  if (record.stopped) screen = <Stopped record={record} onRestart={qa ? restart : undefined} />;
  else switch (record.stage) {
    case 'welcome':
      // The researcher screens eligibility before giving a code, so starting the study records it as eligible.
      screen = <Welcome code={record.participant_id} onBegin={() => update({ eligible: true, stage: 'baseline_1' })} />;
      break;
    case 'baseline_1': screen = quiz(formFor(baseline[0], 'pre'), 'pre', null, 'baseline_2'); break;
    case 'baseline_2': screen = quiz(formFor(baseline[1], 'pre'), 'pre', null, 'tool1_intro', false); break;
    case 'tool1_intro':
      screen = <ToolIntro tool={first.tool} topic={first.topic} period={1} onStart={() => { toolStart(record.session_id, 'tool1', true); update({ stage: 'tool1' }); }} />;
      break;
    case 'tool1':
      screen = <ToolTask key={`tool1-${retry}`} tool={first.tool} topic={first.topic} startedAt={toolStart(record.session_id, 'tool1', true)!} onFinish={() => update({ tool1_completed: true, stage: 'post1' })} />;
      break;
    case 'post1': screen = quiz(formFor(first.topic, 'post'), 'post', first.tool, 'tool2_intro'); break;
    case 'tool2_intro':
      screen = <ToolIntro tool={second.tool} topic={second.topic} period={2} onStart={() => { toolStart(record.session_id, 'tool2', true); update({ stage: 'tool2' }); }} />;
      break;
    case 'tool2':
      screen = <ToolTask key={`tool2-${retry}`} tool={second.tool} topic={second.topic} startedAt={toolStart(record.session_id, 'tool2', true)!} onFinish={() => update({ tool2_completed: true, stage: 'post2' })} />;
      break;
    case 'post2': screen = quiz(formFor(second.topic, 'post'), 'post', second.tool, 'preference'); break;
    case 'preference': screen = <Preference key={retry} order={record.preference_display_order} onSubmit={choice => update({ final_choice: choice, stage: 'done', completed: true })} />; break;
    case 'done': screen = <Done record={record} onRestart={qa ? restart : undefined} />; break;
  }
  const active = !record.stopped && partOf[record.stage] !== undefined;

  return <Shell part={active ? partOf[record.stage] : undefined} onStop={active ? () => setStopping(true) : undefined}
    onRestart={active && qa ? () => setRestarting(true) : undefined}
    onStartOver={canStartOver(record) ? () => setStartingOver(true) : undefined}
    onTrouble={exposed ? () => setTrouble(true) : undefined}>
    <div ref={main} data-stage={record.stopped ? 'stopped' : record.stage} data-sequence={record.sequence}>{screen}</div>
    {stopping && <Dialog className="dialog sb-confirm" labelledBy="sb-stop-title" onClose={() => setStopping(false)}>
      <h2 id="sb-stop-title">Stop the study?</h2>
      <p>Your answers so far are kept as an incomplete record. You can’t continue afterwards.</p>
      <div className="dialog-actions">
        <button type="button" className="btn btn-quiet" onClick={() => setStopping(false)}>Keep going</button>
        <button type="button" className="btn btn-primary" onClick={() => { setStopping(false); update({ stopped: true }); }}>Stop the study</button>
      </div>
    </Dialog>}
    {startingOver && <Dialog className="dialog sb-confirm" labelledBy="sb-over-title" onClose={() => setStartingOver(false)}>
      <h2 id="sb-over-title">Start over?</h2>
      <p>You’ll go back to the first set of questions and answer them again. Your answers so far are kept for the research team, marked as replaced.</p>
      <div className="dialog-actions">
        <button type="button" className="btn btn-quiet" onClick={() => setStartingOver(false)}>Keep going</button>
        <button type="button" className="btn btn-primary" onClick={overNow}>Start over</button>
      </div>
    </Dialog>}
    {trouble && <Dialog className="dialog sb-confirm" labelledBy="sb-trouble-title" onClose={() => setTrouble(false)}>
      <h2 id="sb-trouble-title">Having trouble?</h2>
      <p>{record.stage === 'tool1' || record.stage === 'tool2'
        ? 'Your progress is saved. Retry reloads this task where you left off; the timer keeps running.'
        : 'Your answers so far are saved. Retry reloads this page where you left off.'}</p>
      <div className="dialog-actions">
        <button type="button" className="btn btn-quiet" onClick={() => setTrouble(false)}>Resume</button>
        <button type="button" className="btn btn-primary" onClick={() => {
          setTrouble(false); setRetry(n => n + 1);
          // The dialog returns focus to its opener as it closes; then move it to the reloaded step's heading.
          window.setTimeout(() => main.current?.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true }), 0);
        }}>Retry current task</button>
      </div>
    </Dialog>}
    {restarting && <Dialog className="dialog sb-confirm" labelledBy="sb-restart-title" onClose={() => setRestarting(false)}>
      <h2 id="sb-restart-title">Restart this QA session?</h2>
      <p>{record.participant_id} starts again from the welcome page with a new session and the same sequence ({record.sequence}). This session stays in this browser’s records, marked replaced.</p>
      <div className="dialog-actions">
        <button type="button" className="btn btn-quiet" onClick={() => setRestarting(false)}>Keep going</button>
        <button type="button" className="btn btn-primary" onClick={restart}>Restart study</button>
      </div>
    </Dialog>}
  </Shell>;
}

