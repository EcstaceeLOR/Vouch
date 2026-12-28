import { useState } from 'react';
import { timeOf } from '../format.ts';
import { Avatar, Cover } from '../ui/kit.tsx';
import { byDay, PaymentRow, RowsLoading, through } from './bits.tsx';
import { useStore } from './store.tsx';

export function Activity() {
  const { mine, payments, hasOlder, loadOlder, nameOf, names } = useStore();
  const [view, setView] = useState<'mine' | 'public'>('mine');
  const [loading, setLoading] = useState(false);
  const list = view === 'mine' ? mine : payments;
  const older = async () => {
    setLoading(true);
    await loadOlder().catch(() => {});
    setLoading(false);
  };

  return (
    <>
      <header className="title">
        <h1>Activity</h1>
        <div className="switch" role="group" aria-label="Whose view">
          <button type="button" aria-pressed={view === 'mine'} onClick={() => setView('mine')}>Your view</button>
          <button type="button" aria-pressed={view === 'public'} onClick={() => setView('public')}>Public view</button>
        </div>
      </header>
      <p className="lead">
        {view === 'mine' ? 'Selling something? Wait until the payment shows an amount here before you hand it over.'
          : 'Anyone can see who paid whom, who it went through, and when. Who vouches for whom is public too. Amounts and results stay covered, even for declined payments.'}
      </p>
      {!list ? <RowsLoading rows={5} /> : !list.length ? (
        <div className="empty big"><h2>No payments yet</h2><p>{view === 'mine' ? 'Payments you send and receive show up here by themselves.' : 'Nobody has paid through Vouch yet.'}</p></div>
      ) : byDay(list).map(([day, some]) => (
        <section key={day}>
          <h2 className="day">{day}</h2>
          <ul className="rows">
            {some.map((p) => view === 'mine' ? <PaymentRow key={p.id} payment={p} /> : (
              <li key={p.id} className="row">
                <span className="pair"><Avatar address={p.payer} name={names[p.payer]} size="s" /><Avatar address={p.payee} name={names[p.payee]} size="s" /></span>
                <span className="row-main"><strong>{nameOf(p.payer)} to {nameOf(p.payee)}</strong><small>{timeOf(p.at)} · {through(p.hops)}</small></span>
                <span className="row-end"><Cover sealed /></span>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {hasOlder && <button type="button" className="block" disabled={loading} onClick={older}>{loading ? 'Loading…' : 'Show older payments'}</button>}
    </>
  );
}
