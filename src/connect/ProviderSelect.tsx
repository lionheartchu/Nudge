import { useRef, useState } from 'react';
import { ArrowRight, MagnifyingGlass } from '@phosphor-icons/react';
import { categoryLabels, findInstitutions, institutionsById } from './fixtures';
import { categoryIcons, FlowCard } from './parts';

// Focused institution picker: search, a few popular choices, one institution per connection.
export function ProviderSelect({ selected, onSelect, onBack, onNotNow, onContinue }: {
  selected: string | null; onSelect: (id: string) => void; onBack: () => void; onNotNow: () => void; onContinue: () => void;
}) {
  const [query, setQuery] = useState('');
  const search = useRef<HTMLInputElement>(null);
  const results = findInstitutions(query);
  const searching = query.trim() !== '';
  const chosen = selected ? institutionsById([selected])[0] : undefined; // the radio and Continue show the choice
  const clearSearch = () => { setQuery(''); search.current?.focus(); };

  return <FlowCard step="providers" onBack={onBack} actions={<>
    <button type="button" className="btn btn-quiet" onClick={onNotNow}>Not now</button>
    <button type="button" className="btn btn-primary btn-large" disabled={!chosen} onClick={onContinue}>Continue <ArrowRight size={20} aria-hidden /></button>
  </>}>
    <h1 className="link-title">Choose your bank</h1>
    <p className="link-lede">Banks, credit cards and brokerages. Start with one; you can add more later.</p>
    <div className="search-input">
      <MagnifyingGlass size={22} aria-hidden />
      <label htmlFor="provider-search" className="sr-only">Search institutions</label>
      <input ref={search} id="provider-search" type="search" value={query} placeholder="Search by name" autoComplete="off" spellCheck={false}
        onChange={event => setQuery(event.target.value)} />
    </div>
    <p className="link-caption" id="provider-caption" aria-live="polite">
      {!searching ? 'Popular' : results.length ? `${results.length} ${results.length === 1 ? 'result' : 'results'}` : 'No results'}
    </p>
    {results.length ? <div className="provider-list" role="radiogroup" aria-labelledby="provider-caption">
      {results.map(institution => {
        const Icon = categoryIcons[institution.categories[0]];
        const on = institution.id === selected;
        return <label key={institution.id} className={on ? 'provider is-selected' : 'provider'}>
          <Icon className="link-icon" aria-hidden />
          <span className="provider-text"><strong id={`provider-${institution.id}`}>{institution.name}</strong><span id={`provider-${institution.id}-kind`}>{institution.categories.map(c => categoryLabels[c]).join(' · ')}</span></span>
          <input type="radio" name="institution" checked={on} aria-labelledby={`provider-${institution.id}`} aria-describedby={`provider-${institution.id}-kind`} onChange={() => onSelect(institution.id)} />
        </label>;
      })}
    </div> : <div className="link-empty" role="status">
      <p><strong>No matches for “{query.trim()}”.</strong></p>
      <p className="fine">Check the spelling or try another name.</p>
      <button type="button" className="btn btn-quiet btn-small" onClick={clearSearch}>Clear search</button>
    </div>}
  </FlowCard>;
}
