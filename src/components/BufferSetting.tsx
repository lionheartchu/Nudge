import { useId, useRef, useState, type FormEvent } from 'react';
import { checkBuffer, money, type Scenario } from '../model';
import { T } from './Tip';

// The cash buffer to keep until payday: an example $200 until the user changes it. Optional, inline, validated on
// Save (not on every keystroke), with the error beside the field.
export function BufferSetting({ scenario, set, onSave, locked = false, label = 'Cash buffer until payday' }: {
  scenario: Scenario; set: boolean; onSave: (goal: number) => void; locked?: boolean; label?: string;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(scenario.goal));
  const [error, setError] = useState<string | null>(null);
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const change = useRef<HTMLButtonElement>(null);
  const open = () => { setDraft(String(scenario.goal)); setError(null); setEditing(true); requestAnimationFrame(() => input.current?.select()); };
  const close = () => { setEditing(false); setError(null); requestAnimationFrame(() => change.current?.focus({ preventScroll: true })); };
  const save = (event: FormEvent) => {
    event.preventDefault();
    const checked = checkBuffer(draft, scenario);
    if (!checked.ok) { setError(checked.message); input.current?.focus(); return; }
    onSave(checked.amount);
    close();
  };
  if (editing) return <form className="buffer-setting is-editing" onSubmit={save} noValidate>
    <label htmlFor={id}>{label}</label>
    <span className="buffer-field"><span aria-hidden>$</span>
      <input ref={input} id={id} type="text" inputMode="numeric" autoComplete="off" value={draft} aria-invalid={!!error} aria-describedby={error ? `${id}-error` : undefined}
        onChange={event => { setDraft(event.target.value); if (error) setError(null); }} /></span>
    <span className="buffer-actions">
      <button type="submit" className="btn btn-secondary btn-small">Save</button>
      <button type="button" className="btn btn-quiet btn-small" onClick={close}>Cancel</button>
    </span>
    {error && <p id={`${id}-error`} className="field-error" role="alert">{error}</p>}
  </form>;
  return <div className="buffer-setting">
    <p><span className="buffer-label"><T id="buffer">{label}</T></span><strong className="num">{money(scenario.goal)}</strong><span className={`src ${set ? 'src-confirmed' : 'src-predicted'}`}>{set ? 'Set by you' : 'Example'}</span></p>
    {!locked && <button ref={change} type="button" className="btn btn-quiet btn-small" onClick={open} aria-label={`Change ${label.toLowerCase()}`}>Change</button>}
  </div>;
}
