import { useEffect, useState } from 'react';
import { download } from '../connect/ResearchPanel';
import { assignments } from './allocation';
import { deleteAllRecords, exportCSV, exportJSON, listRecords, recordStatus, restartCode, type StudyBRecord } from './session';
import { onUploadChange, uploadStatus, type UploadStatus } from './submit';

const stamp = () => new Date().toISOString().slice(0, 10);
const status = (r: StudyBRecord) => r.replaced ? 'Replaced' : r.completed ? 'Completed' : r.stopped ? `Stopped at ${r.stage}` : `In progress: ${r.stage}`;

const uploadLabel: Record<UploadStatus, string> = { off: '', pending: ' · not yet submitted', sent: ' · submitted', unavailable: ' · not submitted (no collector)', rejected: ' · refused by the collector' };

// Researcher-only view (/study-b?researcher=1): the records in this browser, and whether each has reached the
// collector. All submitted records are downloaded with scripts/study-b-export.mjs.
export function Researcher() {
  const [records, setRecords] = useState(listRecords);
  const [uploads, setUploads] = useState<Record<string, UploadStatus>>({});
  useEffect(() => {
    const check = () => { void Promise.all(records.map(async r => [r.session_id, await uploadStatus(r)] as const)).then(list => setUploads(Object.fromEntries(list))); };
    check();
    return onUploadChange(check);
  }, [records]);
  const [restart, setRestart] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const files = async (target: HTMLElement, format: 'json' | 'csv') => download(target, `nudge-study-b-all-${stamp()}.${format}`,
    format === 'json' ? await exportJSON(records) : await exportCSV(records), format === 'json' ? 'application/json' : 'text/csv');
  const open = new Set(records.filter(r => !r.replaced).map(r => r.participant_id));

  return <section className="sb-page sb-research" aria-labelledby="sb-title">
    <h1 id="sb-title" className="sb-title" tabIndex={-1}>Study B records on this browser</h1>
    <p className="sb-lede"><strong>Before giving a code,</strong> confirm the participant is 21–30, manages at least one bank account, credit card, regular bill or retirement decision, has used ChatGPT or a similar AI tool, and is on a desktop or laptop.</p>
    <p className="sb-lede">On the deployed site, every record is also submitted to the study collector as it changes; download all submitted records with <code>scripts/study-b-export.mjs</code>. Locally, or if a record isn’t submitted, download it here and keep the file. Scores are calculated offline with <code>scripts/study-b-score.mjs</code>.</p>
    <div className="sb-actions">
      <button type="button" className="btn btn-primary" disabled={!records.length} onClick={event => files(event.currentTarget, 'json')}>Download all (JSON)</button>
      <button type="button" className="btn btn-secondary" disabled={!records.length} onClick={event => files(event.currentTarget, 'csv')}>Download all (CSV)</button>
    </div>
    <div className="sb-table-wrap"><table className="sb-table">
      <caption className="sr-only">Assignments and the records saved in this browser</caption>
      <thead><tr><th scope="col">Code</th><th scope="col">Run</th><th scope="col">Sequence</th><th scope="col">Baseline</th><th scope="col">Preference order</th><th scope="col">Records here</th></tr></thead>
      <tbody>{assignments.map(a => {
        const mine = records.filter(r => r.participant_id === a.code);
        return <tr key={a.code}>
          <th scope="row">{a.code}</th><td>{a.runType}</td><td>{a.sequence}</td><td>{a.baselineOrder}</td><td>{a.preferenceOrder.replace('_', ' ')}</td>
          <td>{mine.length ? mine.map(r => <span key={r.session_id} className="sb-record-status">{status(r)}{uploadLabel[uploads[r.session_id] ?? 'off']} <span className="num">· {r.session_id.slice(0, 8)}</span></span>) : '—'}</td>
        </tr>;
      })}</tbody>
    </table></div>
    {records.some(r => r.entry === 'public') && <div className="sb-table-wrap"><table className="sb-table">
      <caption className="sr-only">Public-link records saved in this browser</caption>
      <thead><tr><th scope="col">Public ID</th><th scope="col">Slot</th><th scope="col">Sequence</th><th scope="col">Attempt</th><th scope="col">Status</th></tr></thead>
      <tbody>{records.filter(r => r.entry === 'public').map(r => <tr key={r.session_id}>
        <th scope="row">{r.participant_id}</th><td>{r.slot}</td><td>{r.sequence}</td><td>{r.attempt}{r.restart_reason ? ` (${r.restart_reason.replace('_', ' ')})` : ''}</td>
        <td>{recordStatus(r)}: {status(r)}{uploadLabel[uploads[r.session_id] ?? 'off']}</td>
      </tr>)}</tbody>
    </table></div>}
    <div className="sb-research-tools">
      <form className="sb-research-row" onSubmit={event => { event.preventDefault(); if (restart) { restartCode(restart); setRecords(listRecords()); setRestart(''); } }}>
        <label htmlFor="sb-restart">Start a new session for</label>
        <select id="sb-restart" value={restart} onChange={event => setRestart(event.target.value)}>
          <option value="">Choose a code</option>
          {[...open].sort().map(code => <option key={code} value={code}>{code}</option>)}
        </select>
        <button type="submit" className="btn btn-secondary btn-small" disabled={!restart}>Restart code</button>
        <span className="sb-note">The current record stays in the export, marked replaced.</span>
      </form>
      <button type="button" className="btn btn-quiet" disabled={!records.length} onClick={() => {
        if (!confirmDelete) { setConfirmDelete(true); return; }
        deleteAllRecords(); setRecords([]); setConfirmDelete(false);
      }}>{confirmDelete ? 'Confirm: delete all Study B records in this browser' : 'Delete all Study B records in this browser'}</button>
    </div>
  </section>;
}
