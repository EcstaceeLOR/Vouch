import { ArrowDownLeft, ArrowUpRight, Check, Handshake } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { usdc } from '../format.ts';
import { linkTo } from '../router.ts';
import { Avatar, CopyButton, Money } from '../ui/kit.tsx';
import { canCollect, happened, isLate, nameDay } from '../vouch/asks.ts';
import { byDay, EntryRow, PersonRow, RowsLoading } from './bits.tsx';
import { ShareSheet } from './share.tsx';
import { standing, useStore } from './store.tsx';

const FAUCETS = [
  ['GHOST', 'https://ghostchain.io/faucet/bnb-testnet/'],
  ['Chainstack', 'https://faucet.chainstack.com/bnb-testnet-faucet'],
  ['QuickNode', 'https://faucet.quicknode.com/binance-smart-chain/bnb-testnet'],
] as const;

export function Home() {
  const { people, mine, amount, fees, isHidden } = useStore();
  const all = people?.map((p) => standing(p, amount)) ?? null;
  const known = all?.every((s) => s.known) ?? false;
  const owed = known ? all!.reduce((sum, s) => sum + s.owesYou!, 0n) : undefined;
  const owe = known ? all!.reduce((sum, s) => sum + s.youOwe!, 0n) : undefined;
  // Without someone vouching for you, there's no way to pay anyone yet.
  const setUp = people !== null && fees !== null && (fees === 0n || !people.some((p) => p.theyVouch));
  // People with something to settle come first.
  const sorted = (people ?? []).filter((p) => !isHidden(p)).sort((a, b) => Number(weight(standing(b, amount)) - weight(standing(a, amount))));

  return (
    <>
      <section className="book">
        <h1 className="sr">Home</h1>
        <dl>
          <div><dt>You’re owed</dt><dd><Money units={owed} /></dd></div>
          <div><dt>You owe</dt><dd><Money units={owe} /></dd></div>
        </dl>
        <div className="book-actions">
          <a className="button sky" href={linkTo({ page: 'pay' })}><ArrowUpRight aria-hidden="true" /> Pay</a>
          <a className="button line" href={linkTo({ page: 'request' })}><ArrowDownLeft aria-hidden="true" /> Request</a>
          <a className="button line" href={linkTo({ page: 'vouch' })}><Handshake aria-hidden="true" /> Vouch</a>
        </div>
      </section>

      {setUp && <Setup />}
      <Ready />
      <Asked />

      <div className="columns">
        <section>
          <header className="head"><h2>People</h2>{people && people.length > 0 && <a href={linkTo({ page: 'people' })}>See all</a>}</header>
          {people === null ? <RowsLoading /> : sorted.length ? <ul className="rows">{sorted.slice(0, 5).map((p) => <PersonRow key={p.address} person={p} />)}</ul>
            : <p className="empty">People you vouch for, and people who vouch for you, show up here.</p>}
        </section>
        <section>
          <header className="head"><h2>Activity</h2>{mine && mine.length > 0 && <a href={linkTo({ page: 'activity' })}>See all</a>}</header>
          {mine === null ? <RowsLoading /> : mine.length ? byDay(mine.slice(0, 5)).map(([day, list]) => (
            <div key={day}><h3 className="day">{day}</h3><ul className="rows">{list.map((e) => <EntryRow key={e.id} entry={e} />)}</ul></div>
          )) : <p className="empty">Payments and settling up show here.</p>}
        </section>
      </div>
    </>
  );
}

const weight = (s: ReturnType<typeof standing>) => (s.owesYou ?? 0n) + (s.youOwe ?? 0n);

/** Debts that people agreed you can collect, now that the date has passed. */
function Ready() {
  const { people, nameOf, names, theyAgreed } = useStore();
  const ready = (people ?? []).map((p) => ({ address: p.address, agreement: theyAgreed(p) })).filter((p) => p.agreement && canCollect(p.agreement.day));
  if (!ready.length) return null;
  return (
    <section className="asked">
      <h2>Ready to collect</h2>
      <ul className="rows">
        {ready.map(({ address, agreement }) => (
          <li key={address} className="row">
            <Avatar address={address} name={names[address]} />
            <span className="row-main"><strong>{usdc(agreement!.most)} from {nameOf(address)}</strong><small>They agreed you can collect it</small></span>
            <a className="button primary" href={linkTo({ page: 'person', address })}>Collect</a>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** What other people are waiting for you to pay. The most urgent comes first. */
function Asked() {
  const { people, amount, nameOf, names, theyAsked, youAgreed } = useStore();
  const waiting = (people ?? []).map((p) => ({ ...p, ...theyAsked(p) })).filter((p) => p.day || p.remindedAt)
    .sort((a, b) => (a.day || Infinity) - (b.day || Infinity));
  if (!waiting.length) return null;
  return (
    <section className="asked">
      <h2>Waiting for you to pay</h2>
      <ul className="rows">
        {waiting.map((p) => (
          <li key={p.address} className="row">
            <Avatar address={p.address} name={names[p.address]} />
            <span className="row-main">
              <strong>{p.day ? <>{nameOf(p.address)} asked to be paid by <span className={isLate(p.day) ? 'late' : ''}>{nameDay(p.day)}</span></> : `${nameOf(p.address)} would like to be paid`}</strong>
              <small>You owe {usdc(amount(p.youOwe)!)}{p.remindedAt && ` · Reminded you ${happened(p.remindedAt)}`}{youAgreed(p) && ' · You agreed they can collect it'}</small>
            </span>
            <a className="button primary" href={linkTo({ page: 'person', address: p.address })}>Settle up</a>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Setup() {
  const { me, people, fees } = useStore();
  const [sharing, setSharing] = useState(false);
  const vouchedFor = people!.some((p) => p.theyVouch);
  return (
    <section className="setup">
      <h2>Get started</h2>
      <ol>
        <Task done={fees! > 0n} title="Get a little test BNB">
          <p>Every action has a small network fee. On this test network the BNB is free, so copy your address and paste it into one of these faucets.</p>
          <div className="inline">
            <CopyButton text={me} label="Copy your address" />
            {FAUCETS.map(([name, url]) => <a key={name} className="button" href={url} target="_blank" rel="noreferrer">{name}</a>)}
          </div>
        </Task>
        <Task done={vouchedFor} title="Ask a friend to vouch for you">
          <p>You can pay anyone your friends can reach, up to the limits they set.</p>
          <div className="inline"><button type="button" className="primary" onClick={() => setSharing(true)}>Share your link</button></div>
        </Task>
        <Task done={people!.some((p) => p.youVouch)} title="Vouch for someone you trust">
          <p>Choose the most you’d let them owe you. The number is encrypted, and they can’t see it.</p>
          <div className="inline"><a className="button" href={linkTo({ page: 'vouch' })}>Vouch for someone</a></div>
        </Task>
      </ol>
      {sharing && <ShareSheet onClose={() => setSharing(false)} />}
    </section>
  );
}

function Task({ done, title, children }: { done: boolean; title: string; children: ReactNode }) {
  return (
    <li className={done ? 'done' : ''}>
      <span className="dot">{done && <Check aria-hidden="true" />}</span>
      <div><strong>{title}{done && <span className="sr"> (done)</span>}</strong>{!done && children}</div>
    </li>
  );
}
