import { useState, type MouseEvent } from 'react';
import { X } from '@phosphor-icons/react';
import { Dialog } from '../components/Dialog';
import { allRecords, deleteStudyData, endSession, exportCSV, exportJSON, exportSummaryCSV, sessionRecord, storageAvailable, study, summarize, type StudyRecord } from './study';

// Researcher-only export, opened with ?researcher=1. Downloads stay on this device; nothing is sent.
export function download(event: MouseEvent<HTMLButtonElement>, filename: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = Object.assign(document.createElement('a'), { href: url, download: filename });
  // Inside the open modal: content outside it is inert.
  (event.currentTarget.closest('dialog') ?? document.body).append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

const stamp = () => new Date().toISOString().slice(0, 10);
const yes = (value: boolean) => (value ? 'Yes' : 'No');

export function ResearchPanel() {
  const [open, setOpen] = useState(() => study().researcher);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [, refresh] = useState(0);
  if (!open) return null;

  const current = sessionRecord();
  const summary = current ? summarize(current) : null;
  const all = allRecords();
  const files = (records: StudyRecord[], name: string) => <>
    <button type="button" className="btn btn-secondary btn-small" disabled={!records.length} onClick={event => download(event, `${name}.json`, exportJSON(records), 'application/json')}>JSON</button>
    <button type="button" className="btn btn-secondary btn-small" disabled={!records.length} onClick={event => download(event, `${name}-events.csv`, exportCSV(records), 'text/csv')}>Events CSV</button>
    <button type="button" className="btn btn-secondary btn-small" disabled={!records.length} onClick={event => download(event, `${name}-summary.csv`, exportSummaryCSV(records), 'text/csv')}>Summary CSV</button>
  </>;
  const choice = (started: boolean, picked: string | null, skipped: boolean, order: string | null) =>
    !started ? 'Not shown' : `${picked ?? (skipped ? 'Skipped' : 'No choice yet')}${order ? ` · order ${order}` : ''}`;
  const view19 = summary && choice(summary.viewStudyStarted, summary.viewChoice && (summary.viewChoice === 'unified' ? 'Combined' : 'Separate'), summary.viewStudySkipped, summary.viewOrder);
  const support10 = summary && choice(summary.supportStudyStarted, summary.supportChoice && (summary.supportChoice === 'understand' ? 'Understand & decide' : 'Automate for me'), summary.supportStudySkipped, summary.supportOrder);
  // Researcher restart: closes this session (its data stays) and reopens the same link, which then starts fresh.
  // A participant's session reopens that participant's link; otherwise an internal session starts.
  const participantId = current?.session.participantId;
  const startNew = () => {
    const session = current?.session;
    endSession();
    const params = new URLSearchParams(location.search);
    params.delete('researcher');
    params.delete('finish');
    if (participantId) {
      params.set('p', participantId);
      if (session?.assignment === 'url') params.set('variant', session.variant);
      location.assign(`/link-test?${params}`); // the app is served from the site root
    } else {
      params.set('experiment', 'linking');
      location.assign(`${location.pathname}?${params}`);
    }
  };

  return <Dialog className="dialog research-dialog" labelledBy="research-title" onClose={() => setOpen(false)}>
    <div className="dialog-heading"><h2 id="research-title">Study data</h2><button type="button" className="icon-button" aria-label="Close study data" onClick={() => setOpen(false)}><X size={22} aria-hidden /></button></div>
    <p className="dialog-note">Researcher view. Study data stays in this browser until you download or copy it; nothing is sent automatically. Share it only with the participant’s agreement.</p>
    {!storageAvailable() && <p className="research-warning" role="alert">This browser blocked local storage, so events may be missing.</p>}
    {summary ? <dl className="research-summary">
      <div><dt>Session</dt><dd className="num">{summary.sessionId.slice(0, 8)}</dd></div>
      <div><dt>Participant</dt><dd>{summary.participantId ?? 'None (internal session)'}{summary.closedReason ? ` · replaced (${summary.closedReason.replace('_', ' ')})` : ''}</dd></div>
      <div><dt>Variant</dt><dd>{summary.variant} · {summary.assignment === 'url' ? 'set by link' : 'random'}</dd></div>
      <div><dt>#19 view choice</dt><dd>{view19}</dd></div>
      <div><dt>#10 support choice</dt><dd>{support10}</dd></div>
      <div><dt>Continued past intro</dt><dd>{yes(summary.continuedFromIntro)}</dd></div>
      <div><dt>Institution selected</dt><dd>{yes(summary.providerSelected)}</dd></div>
      <div><dt>Viewed consent</dt><dd>{yes(summary.viewedConsent)}</dd></div>
      <div><dt>Continued to authorization</dt><dd>{yes(summary.continuedToAuthorization)}{summary.repeatClicks ? ` · ${summary.repeatClicks} repeat` : ''}</dd></div>
      <div><dt>Handoff dialog</dt><dd>{summary.handoffShown ? `${summary.handoffContinued ? 'Continued' : 'Not continued'}${summary.handoffCancelled ? ` · ${summary.handoffCancelled} cancelled` : ''}` : 'Not shown'}</dd></div>
      <div><dt>Reveal shown</dt><dd>{yes(summary.revealShown)}</dd></div>
      <div><dt>Declined connecting</dt><dd>{yes(summary.declinedConnection)}</dd></div>
      <div><dt>Demo setup completed</dt><dd>{yes(summary.demoSetupCompleted)}</dd></div>
      <div><dt>Events</dt><dd className="num">{summary.eventCount}</dd></div>
    </dl> : <p>No study session in this tab. Open the prototype with <code>?experiment=linking</code> to start one.</p>}
    <div className="research-row"><span>This session</span>{files(current ? [current] : [], `nudge-linking-${summary?.sessionId.slice(0, 8) ?? 'session'}-${stamp()}`)}</div>
    <div className="research-row"><span>All sessions on this device ({all.length})</span>{files(all, `nudge-linking-all-${stamp()}`)}</div>
    {current && <details className="disclosure">
      <summary>Events in this session</summary>
      <div className="research-table"><table>
        <thead><tr><th scope="col">Time (UTC)</th><th scope="col">Event</th><th scope="col">Step</th><th scope="col">Details</th></tr></thead>
        <tbody>{current.events.map((event, index) => <tr key={index}>
          <td className="num">{event.timestamp.slice(11, 19)}</td><td>{event.event}</td><td>{event.step ?? ''}</td><td>{event.metadata ? JSON.stringify(event.metadata) : ''}</td>
        </tr>)}</tbody>
      </table></div>
    </details>}
    {current && <details className="disclosure">
      <summary>Copy this session as text</summary>
      <label className="sr-only" htmlFor="research-json">Session JSON</label>
      <textarea id="research-json" className="research-text" readOnly rows={8} value={exportJSON([current])} onFocus={event => event.currentTarget.select()} />
    </details>}
    <div className="dialog-actions">
      <button type="button" className="btn btn-quiet" onClick={startNew}>{participantId ? `Restart participant ${participantId}` : 'Start a new session'}</button>
      <button type="button" className="btn btn-quiet" disabled={!all.length} onClick={() => {
        if (!confirmDelete) { setConfirmDelete(true); return; }
        deleteStudyData(); setConfirmDelete(false); refresh(n => n + 1);
      }}>{confirmDelete ? 'Confirm: delete all study data' : 'Delete study data on this device'}</button>
    </div>
  </Dialog>;
}
