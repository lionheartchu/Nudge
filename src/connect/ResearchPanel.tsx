import { useEffect, useState, type MouseEvent } from 'react';
import { X } from '@phosphor-icons/react';
import { Dialog } from '../components/Dialog';
import { allRecords, deleteStudyData, endSession, exportCSV, exportJSON, exportSummaryCSV, sessionRecord, storageAvailable, study, summarize, type StudyRecord } from './study';
import { onSyncChange, syncStatus } from './sync';

// Researcher-only view, opened with ?researcher=1. “This device” is the local log of this browser only;
// “Central records” fetches every uploaded session from /api/study-export with the export token, which is typed
// here for each use, kept in memory only and sent in the Authorization header (never stored or put in a URL).
export function download(origin: MouseEvent<HTMLButtonElement> | HTMLElement, filename: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = Object.assign(document.createElement('a'), { href: url, download: filename });
  // Inside the open modal: content outside it is inert.
  const element = origin instanceof HTMLElement ? origin : origin.currentTarget;
  (element.closest('dialog') ?? document.body).append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

const stamp = () => new Date().toISOString().slice(0, 10);
const yes = (value: boolean) => (value ? 'Yes' : 'No');
const uploadLabel = { off: 'Not uploaded (local only)', pending: 'Waiting to upload', synced: 'Uploaded', rejected: 'Not accepted by the server (kept on this device)', unavailable: 'No collector on this site (kept on this device)' };

// Central export: all devices' uploaded sessions. Errors are reported in words; the token is never echoed.
function CentralExport() {
  const [token, setToken] = useState('');
  const [scope, setScope] = useState<'study' | 'all'>('study');
  const [note, setNote] = useState('');
  const fetchExport = async (button: HTMLButtonElement, format: 'json' | 'summary-csv' | 'events-csv') => {
    setNote('Downloading…');
    try {
      const response = await fetch(`/api/study-export?format=${format}&scope=${scope}`, { headers: { Authorization: `Bearer ${token.trim()}` }, cache: 'no-store' });
      if (!response.ok) {
        setNote({ 401: 'The export token was not accepted.', 429: 'Too many attempts. Wait 10 minutes.', 503: 'Central collection is not configured on this site.' }[response.status] ?? `Export failed (${response.status}).`);
        return;
      }
      const ext = format === 'json' ? 'json' : format === 'summary-csv' ? 'summary.csv' : 'events.csv';
      download(button, `nudge-central-${scope}-${stamp()}.${ext}`, await response.text(), format === 'json' ? 'application/json' : 'text/csv');
      setNote('Downloaded.');
    } catch { setNote('Could not reach the server.'); }
  };
  const disabled = token.trim().length < 24;
  return <section className="research-central" aria-labelledby="research-central-title">
    <h3 id="research-central-title">Central records (all devices)</h3>
    <div className="research-row">
      <label htmlFor="research-token">Export token</label>
      <input id="research-token" className="research-text research-token" type="password" autoComplete="off" spellCheck={false} value={token} onChange={event => setToken(event.target.value)} />
      <label htmlFor="research-scope" className="sr-only">Sessions</label>
      <select id="research-scope" className="research-text research-scope" value={scope} onChange={event => setScope(event.target.value as 'study' | 'all')}>
        <option value="study">Participants 01–20</option>
        <option value="all">All, including QA 999</option>
      </select>
    </div>
    <div className="research-row">
      <span>Download</span>
      <button type="button" className="btn btn-secondary btn-small" disabled={disabled} onClick={event => fetchExport(event.currentTarget, 'json')}>Central JSON</button>
      <button type="button" className="btn btn-secondary btn-small" disabled={disabled} onClick={event => fetchExport(event.currentTarget, 'events-csv')}>Central Events CSV</button>
      <button type="button" className="btn btn-secondary btn-small" disabled={disabled} onClick={event => fetchExport(event.currentTarget, 'summary-csv')}>Central Summary CSV</button>
    </div>
    <p className="dialog-note" role="status">{note}</p>
  </section>;
}

export function ResearchPanel() {
  const [open, setOpen] = useState(() => study().researcher);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [, refresh] = useState(0);
  useEffect(() => onSyncChange(() => refresh(n => n + 1)), []);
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
    <p className="dialog-note">Researcher view. <strong>This device</strong> shows only what this browser recorded. On the study site, participant sessions (codes 01–20, and 999 for QA) are also uploaded automatically and anonymously; <strong>Central records</strong> downloads them from every device.</p>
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
      <div><dt>Central upload</dt><dd>{(() => { const sync = syncStatus(summary.sessionId); return `${uploadLabel[sync.status]}${sync.status === 'off' ? '' : ` · ${sync.uploaded} of ${sync.total}`}`; })()}</dd></div>
    </dl> : <p>No study session in this tab. Open the prototype with <code>?experiment=linking</code> to start one.</p>}
    <h3 className="research-heading">This device</h3>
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
    <CentralExport />
    <div className="dialog-actions">
      <button type="button" className="btn btn-quiet" onClick={startNew}>{participantId ? `Restart participant ${participantId}` : 'Start a new session'}</button>
      <button type="button" className="btn btn-quiet" disabled={!all.length} onClick={() => {
        if (!confirmDelete) { setConfirmDelete(true); return; }
        deleteStudyData(); setConfirmDelete(false); refresh(n => n + 1);
      }}>{confirmDelete ? 'Confirm: delete all study data' : 'Delete study data on this device'}</button>
    </div>
  </Dialog>;
}
