import { useEffect, useState } from 'react';
import { DownloadSimple } from '@phosphor-icons/react';
import { LearnProvider } from '../components/Tip';
import { demo } from '../model';
import { Header } from '../views/Header';
import { FlowCard } from './parts';
import { download } from './ResearchPanel';
import { exportJSON, sessionRecord, study } from './study';
import { onSyncChange, syncStatus } from './sync';
import '../styles/connect.css';
import '../styles/link.css';

// Study links that don't start the journey (see study.ts). Nothing here records.
// - A participant link without a usable participant code: nothing starts, so no unlabeled data is collected.
// - The participant's end page (`finish=1`): only that participant's own study file, never the researcher panel.
//   Opening it also retries any pending upload; once everything is saved centrally, the file is optional.
export function StudyNotice() {
  const { linkProblem, participant, session } = study();
  const [, refresh] = useState(0);
  useEffect(() => onSyncChange(() => refresh(n => n + 1)), []);
  const record = session ? sessionRecord() : null;
  const file = record && record.events.length ? record : null;
  const saved = file && syncStatus(file.session.sessionId).status === 'synced';
  const content = linkProblem
    ? { title: 'This study link can’t be used', body: linkProblem === 'missing'
        ? 'It’s missing a participant code. Please ask the researcher for your personal study link.'
        : 'Its participant code isn’t valid. Codes are short numbers, like 01 or P01. Please ask the researcher for your personal study link.' }
    : saved
      ? { title: 'Thank you for taking part', body: `Your responses are already saved for the research team under your study code, ${participant ?? 'internal'}. You don’t need to download or send anything.` }
    : file
      ? { title: 'Thank you for taking part', body: `Please download your study file and send it to the researcher. It holds what you chose and clicked in this prototype under your study code, ${participant ?? 'internal'}. It has no names, passwords, bank details or search terms.` }
      : { title: 'No study file found', body: `This browser has no study data for code ${participant ?? 'this session'}. Open this page in the same browser you used for the study.` };

  return <LearnProvider value={{ bill: 'predicted', payment: demo.statement, completed: false }}>
    <div className="app">
      <Header onReset={() => {}} showReset={false} />
      <main className="main">
        <div className="link-page connect--warm" data-study-prereveal={linkProblem ? true : undefined}>
          <FlowCard wide actions={file && <button type="button" className={saved ? 'btn btn-secondary btn-large' : 'btn btn-primary btn-large'}
            onClick={event => download(event, `nudge-study-${participant ?? file.session.sessionId.slice(0, 8)}-${new Date().toISOString().slice(0, 10)}.json`, exportJSON([file]), 'application/json')}>
            <DownloadSimple size={20} aria-hidden /> {saved ? 'Download a copy' : 'Download study file'}
          </button>}>
            <h1 className="link-title" tabIndex={-1}>{content.title}</h1>
            <p className="link-lede">{content.body}</p>
          </FlowCard>
        </div>
      </main>
    </div>
  </LearnProvider>;
}
