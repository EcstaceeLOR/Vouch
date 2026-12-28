import { Search } from 'lucide-react';
import { useState } from 'react';
import { linkTo } from '../router.ts';
import { PersonRow, RowsLoading } from './bits.tsx';
import { ShareSheet } from './share.tsx';
import { useStore } from './store.tsx';

export function People() {
  const { people, nameOf, isHidden } = useStore();
  const [sharing, setSharing] = useState(false);
  const [query, setQuery] = useState('');
  const [all, setAll] = useState(false);
  const wanted = query.trim().toLowerCase();
  const hidden = people?.filter(isHidden).length ?? 0;
  // Searching looks through hidden people too.
  const shown = people?.filter((p) => (all || wanted || !isHidden(p)) && (!wanted || nameOf(p.address).toLowerCase().includes(wanted) || p.address.toLowerCase().includes(wanted)));

  return (
    <>
      <header className="title">
        <h1>People</h1>
        <div className="inline">
          <button type="button" onClick={() => setSharing(true)}>Ask for a vouch</button>
          <a className="button primary" href={linkTo({ page: 'vouch' })}>Vouch for someone</a>
        </div>
      </header>
      {people && people.length > 6 && (
        <label className="search">
          <Search aria-hidden="true" />
          <input type="search" aria-label="Search people" placeholder="Name or address" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
      )}
      {!shown ? <RowsLoading rows={5} /> : shown.length ? <ul className="rows">{shown.map((p) => <PersonRow key={p.address} person={p} />)}</ul> : wanted ? (
        <p className="empty">Nobody matches “{query.trim()}”.</p>
      ) : (
        <div className="empty big">
          <h2>Nobody here yet</h2>
          <p>Vouch works through people who know each other. Vouch for a friend, or ask one to vouch for you.</p>
        </div>
      )}
      {hidden > 0 && !wanted && <button type="button" className="link aside" onClick={() => setAll(!all)}>{all ? 'Leave out hidden people' : `Show hidden people (${hidden})`}</button>}
      {sharing && <ShareSheet onClose={() => setSharing(false)} />}
    </>
  );
}
