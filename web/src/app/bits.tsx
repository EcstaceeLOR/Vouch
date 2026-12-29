import { ChevronRight } from 'lucide-react';
import { dayOf, timeOf, usdc } from '../format.ts';
import { linkTo } from '../router.ts';
import { Avatar, Cover } from '../ui/kit.tsx';
import { describeDue, isLate } from '../vouch/asks.ts';
import type { Person } from '../vouch/contract.ts';
import { describe, describePublic, isBetween, type Entry } from '../vouch/history.ts';
import { standing, useStore } from './store.tsx';

/** How much of a limit has been used. */
export function Gauge({ used, limit }: { used: bigint; limit: bigint }) {
  const share = limit === 0n ? (used > 0n ? 100 : 0) : Math.min(100, Number((used * 1000n) / limit) / 10);
  return <span className="gauge" aria-hidden="true"><span style={{ width: `${share}%` }} /></span>;
}

export function PersonRow({ person }: { person: Person }) {
  const { amount, nameOf, names, theyAsked, youAsked } = useStore();
  const s = standing(person, amount);
  const day = theyAsked(person).day || youAsked(person).day;
  const due = day ? <> · <span className={isLate(day) ? 'late' : ''}>{describeDue(day)}</span></> : null;
  const vouching = person.youVouch && s.limit !== 0n;
  const link = vouching && person.theyVouch ? 'You vouch for each other' : vouching ? 'You vouch for them' : person.theyVouch ? 'Vouches for you' : 'No longer vouching';
  return (
    <li>
      <a className="row" href={linkTo({ page: 'person', address: person.address })}>
        <Avatar address={person.address} name={names[person.address]} />
        <span className="row-main">
          <strong>{nameOf(person.address)}</strong>
          {s.known && s.owesYou! > 0n && s.limit ? <><Gauge used={s.owesYou!} limit={s.limit} /><small>of your {usdc(s.limit)} limit{due}</small></> : <small>{link}{due}</small>}
        </span>
        <span className="row-end">
          {!s.known ? <Cover /> : s.owesYou! > 0n ? <><strong className="in">{usdc(s.owesYou!)}</strong><small>owes you</small></>
            : s.youOwe! > 0n ? <><strong className="out">{usdc(s.youOwe!)}</strong><small>you owe</small></>
            : <small>Settled up</small>}
        </span>
        <ChevronRight className="go" aria-hidden="true" />
      </a>
    </li>
  );
}

const Pair = ({ entry: e }: { entry: Entry }) => {
  const { names } = useStore();
  const [from, to] = [e.people[0]!, e.people.at(-1)!];
  return <span className="pair"><Avatar address={from} name={names[from]} size="s" /><Avatar address={to} name={names[to]} size="s" /></span>;
};

/** One line of this person's own history. */
export function EntryRow({ entry: e }: { entry: Entry }) {
  const { me, nameOf, names, amount, answer, noteOf } = useStore();
  const units = amount(e.amount);
  const ok = answer(e.ok);
  const worked = e.collected || e.kind === 'direct' ? (units === undefined ? undefined : units > 0n) : ok;
  const { title, detail } = describe(e, me, nameOf, worked);
  const passed = isBetween(e, me);
  const other = e.people[0] === me ? e.people.at(-1)! : e.people[0]!;
  const declined = e.kind === 'payment' && ok === false;
  const covered = units === undefined || (e.kind === 'payment' && ok === undefined);
  return (
    <li className="row">
      {passed ? <Pair entry={e} /> : <Avatar address={other} name={names[other]} />}
      <span className="row-main">
        <strong>{title}</strong>
        <small>{[noteOf(e.id), timeOf(e.at), detail].filter(Boolean).join(' · ')}</small>
      </span>
      <span className="row-end">
        {declined ? <span className="tag">Declined</span> : covered ? <Cover /> : units === 0n ? <span className="tag">Nothing moved</span>
          : <strong className={!passed && other === e.people[0] ? 'in' : ''}>{passed ? '' : other === e.people[0] ? '+' : '−'}{usdc(units)}</strong>}
      </span>
    </li>
  );
}

/** The same line as everyone else sees it. */
export function PublicRow({ entry: e }: { entry: Entry }) {
  const { nameOf } = useStore();
  const { title, detail } = describePublic(e, nameOf);
  return (
    <li className="row">
      <Pair entry={e} />
      <span className="row-main"><strong>{title}</strong><small>{timeOf(e.at)} · {detail}</small></span>
      <span className="row-end"><Cover sealed /></span>
    </li>
  );
}

/** Groups history under the day they happened. */
export function byDay<T extends { at: number }>(list: T[]): [string, T[]][] {
  const days = new Map<string, T[]>();
  for (const p of list) {
    const day = dayOf(p.at);
    days.set(day, [...(days.get(day) ?? []), p]);
  }
  return [...days];
}

export const RowsLoading = ({ rows = 3 }: { rows?: number }) => (
  <ul className="rows" aria-busy="true">
    <li className="sr" role="status">Loading</li>
    {Array.from({ length: rows }, (_, i) => <li key={i} className="row ghost" aria-hidden="true"><span className="avatar m" /><span className="row-main"><i /><i /></span></li>)}
  </ul>
);
