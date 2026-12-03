import { useRef, useState, type ReactNode } from 'react';
import { ArrowRight } from '@phosphor-icons/react';
import { FlowCard } from './parts';
import type { Metadata } from './study';
import '../styles/choices.css';

// `preview` is decorative and hidden from assistive tech unless `accessiblePreview` says it marks up its own
// hidden and readable parts (for example, a term with a real tooltip).
export interface ChoiceOption<T extends string> { id: T; title: string; body: string; preview: ReactNode; accessiblePreview?: boolean }

// A preference step before account connection (#19, #10): title, one context sentence, two equal cards, Continue.
// The whole card selects (a native radio inside it, so arrow keys work). The caller passes the options in their
// counterbalanced left/right order. Nothing is recorded until Continue or Skip; `changes` counts how often the
// selection moved before that.
const SETTLE_MS = 500; // a double-click on the previous step's action must not land here

// Shown once per study session, after Get started and before #19: what the next two screens are. The small
// decorative loop (two cards, lavender and apricot, settling around the Nudge fold) is CSS only, never gates
// Continue, and stays still under reduced motion.
export function ChoicePreface({ onContinue }: { onContinue: () => void }) {
  return <FlowCard wide actions={<button type="button" className="btn btn-primary btn-large" onClick={onContinue}>Continue <ArrowRight size={20} aria-hidden /></button>}>
    <span className="preface-art" aria-hidden="true">
      <svg className="preface-path" viewBox="0 0 240 64" preserveAspectRatio="none"><path d="M8 44 C64 4 92 60 120 32 S184 12 232 40" /></svg>
      <span className="preface-card preface-card-one"><i /><i /><i /></span>
      <img className="preface-mark" src="/assets/nudge-fold.svg" alt="" width="30" height="30" />
      <span className="preface-card preface-card-two"><i /><i /><b /></span>
    </span>
    <h1 className="link-title">Before we begin…</h1>
    <p className="link-lede">Two quick choices about how you’d use Nudge. Pick what feels most useful, or skip if you’re unsure.</p>
  </FlowCard>;
}

// `textFirst` puts each card's title and description above its preview (#10); #19 keeps the preview on top.
export function ChoiceScreen<T extends string>({ name, title, context, options, textFirst = false, onDone }: {
  name: string; title: string; context: string; options: [ChoiceOption<T>, ChoiceOption<T>]; textFirst?: boolean;
  onDone: (choice: T | null, metadata: Metadata) => void;
}) {
  const [chosen, setChosen] = useState<T | null>(null);
  const shownAt = useRef(performance.now());
  const changes = useRef(0);
  const done = useRef(false);
  const finish = (choice: T | null) => {
    if (done.current || performance.now() - shownAt.current < SETTLE_MS) return;
    done.current = true;
    const metadata: Metadata = { changes: changes.current, ms: Math.round(performance.now() - shownAt.current) };
    if (choice) metadata.position = options[0].id === choice ? 'left' : 'right';
    onDone(choice, metadata);
  };

  return <FlowCard wide actions={<>
    <button type="button" className="btn btn-quiet choice-skip" onClick={() => finish(null)}>Skip</button>
    <button type="button" className="btn btn-primary btn-large" disabled={!chosen} onClick={() => finish(chosen)}>Continue <ArrowRight size={20} aria-hidden /></button>
  </>}>
    <h1 className="link-title" id={`${name}-title`}>{title}</h1>
    <p className="link-lede">{context}</p>
    <div className={textFirst ? 'choice-options choice-options-text-first' : 'choice-options'} role="radiogroup" aria-labelledby={`${name}-title`}>
      {options.map(option => {
        const preview = <span className="choice-preview" aria-hidden={option.accessiblePreview ? undefined : true}>{option.preview}</span>;
        return <label key={option.id} className={chosen === option.id ? 'choice-option is-selected' : 'choice-option'}>
          {!textFirst && preview}
          <span className="choice-text">
            <strong id={`${name}-${option.id}`}>{option.title}</strong>
            <span id={`${name}-${option.id}-body`}>{option.body}</span>
          </span>
          <input type="radio" name={name} value={option.id} checked={chosen === option.id}
            aria-labelledby={`${name}-${option.id}`} aria-describedby={`${name}-${option.id}-body`}
            onChange={() => {
              // A double-click on the previous step's Continue must not pick a card here either.
              if (performance.now() - shownAt.current < SETTLE_MS) return;
              if (chosen !== null) changes.current++;
              setChosen(option.id);
            }} />
          {textFirst && preview}
        </label>;
      })}
    </div>
  </FlowCard>;
}
