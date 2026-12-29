import { useEffect, useState, type ReactNode } from 'react';
import type { Entry } from '../vouch/history.ts';
import { byDay, EntryRow, PublicRow, RowsLoading } from './bits.tsx';
import { REFRESH_EVERY, useStore } from './store.tsx';
import { useHistory } from './useHistory.ts';

export function Activity() {
  const { timeline, hasOlder, loadOlder } = useStore();
  const [view, setView] = useState<'mine' | 'public'>('mine');
  return (
    <>
      <header className="title">
        <h1>Activity</h1>
        <div className="switch" role="group" aria-label="Whose view">
          <button type="button" aria-pressed={view === 'mine'} onClick={() => setView('mine')}>Your view</button>
          <button type="button" aria-pressed={view === 'public'} onClick={() => setView('public')}>Public view</button>
        </div>
      </header>
      {view === 'public' ? <PublicHistory /> : (
        <>
          <p className="lead">Selling something? Wait until the payment shows an amount here before you hand it over.</p>
          <History entries={timeline} row={(e) => <EntryRow key={e.id} entry={e} />} hasOlder={hasOlder} loadOlder={loadOlder}>
            Payments you send, receive or pass along show up here, and so does settling up.
          </History>
        </>
      )}
    </>
  );
}

/** Only loaded while someone is looking at it. */
function PublicHistory() {
  const { entries, update, loadOlder, hasOlder } = useHistory(null);
  useEffect(() => {
    // If the network can't be reached, the banner at the top already says so.
    const refresh = () => { if (!document.hidden) update().catch(() => {}); };
    refresh();
    const timer = setInterval(refresh, REFRESH_EVERY);
    return () => clearInterval(timer);
  }, [update]);
  return (
    <>
      <p className="lead">Anyone can see who paid whom, who it went through, who settled up, and when. Who vouches for whom is public too. Amounts and results stay covered, even for declined payments. A payment from someone’s balance is an ordinary transfer, so it’s on the block explorer instead, with its amount covered too.</p>
      <History entries={entries} row={(e) => <PublicRow key={e.id} entry={e} />} hasOlder={hasOlder} loadOlder={loadOlder}>
        Nobody has paid through Vouch yet.
      </History>
    </>
  );
}

function History({ entries, row, hasOlder, loadOlder, children }: {
  entries: Entry[] | null; row: (e: Entry) => ReactNode; hasOlder: boolean; loadOlder: () => Promise<void>; children: ReactNode;
}) {
  const [loading, setLoading] = useState(false);
  const older = async () => {
    setLoading(true);
    await loadOlder().catch(() => {});
    setLoading(false);
  };
  if (!entries) return <RowsLoading rows={5} />;
  if (!entries.length) return <div className="empty big"><h2>Nothing here yet</h2><p>{children}</p></div>;
  return (
    <>
      {byDay(entries).map(([day, some]) => <section key={day}><h2 className="day">{day}</h2><ul className="rows">{some.map(row)}</ul></section>)}
      {hasOlder && <button type="button" className="block" disabled={loading} onClick={older}>{loading ? 'Loading…' : 'Show older'}</button>}
    </>
  );
}
