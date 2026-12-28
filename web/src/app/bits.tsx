import { ChevronRight } from 'lucide-react';
import type { Address } from 'viem';
import { dayOf, timeOf, usdc } from '../format.ts';
import { linkTo } from '../router.ts';
import { Avatar, Cover, Money } from '../ui/kit.tsx';
import type { Payment, Person } from '../vouch/contract.ts';
import { standing, useStore } from './store.tsx';

/** How much of a limit has been used. */
export function Gauge({ used, limit }: { used: bigint; limit: bigint }) {
  const share = limit === 0n ? (used > 0n ? 100 : 0) : Math.min(100, Number((used * 1000n) / limit) / 10);
  return <span className="gauge" aria-hidden="true"><span style={{ width: `${share}%` }} /></span>;
}

export function PersonRow({ person }: { person: Person }) {
  const { amount, nameOf, names } = useStore();
  const s = standing(person, amount);
  const vouching = person.youVouch && s.limit !== 0n;
  const link = vouching && person.theyVouch ? 'You vouch for each other' : vouching ? 'You vouch for them' : person.theyVouch ? 'Vouches for you' : 'No longer vouching';
  return (
    <li>
      <a className="row" href={linkTo({ page: 'person', address: person.address })}>
        <Avatar address={person.address} name={names[person.address]} />
        <span className="row-main">
          <strong>{nameOf(person.address)}</strong>
          {s.known && s.owesYou! > 0n && s.limit ? <><Gauge used={s.owesYou!} limit={s.limit} /><small>of your {usdc(s.limit)} limit</small></> : <small>{link}</small>}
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

export function PaymentRow({ payment: p }: { payment: Payment }) {
  const { me, nameOf, names, amount, answer, noteOf } = useStore();
  const sent = p.payer === me;
  const other: Address = sent ? p.payee : p.payer;
  const ok = answer(p.ok);
  // Only says “paid” once that is certain, so a seller never mistakes an attempt for a payment.
  const title = ok ? (sent ? `You paid ${nameOf(other)}` : `${nameOf(other)} paid you`)
    : ok === false ? (sent ? `You tried to pay ${nameOf(other)}` : `${nameOf(other)} tried to pay you`)
    : sent ? `Payment to ${nameOf(other)}` : `Payment from ${nameOf(other)}`;
  return (
    <li className="row">
      <Avatar address={other} name={names[other]} />
      <span className="row-main">
        <strong>{title}</strong>
        <small>{[noteOf(p.id), timeOf(p.at), through(p.hops)].filter(Boolean).join(' · ')}</small>
      </span>
      <span className="row-end">
        {ok === undefined ? <Cover /> : ok ? (
          <strong className={sent ? '' : 'in'}>{sent ? '−' : '+'}<Money units={amount(p.amount)} /></strong>
        ) : <span className="tag">Declined</span>}
      </span>
    </li>
  );
}

export const through = (hops: number) => (hops === 1 ? 'Directly' : hops === 2 ? 'Through 1 person' : `Through ${hops - 1} people`);

/** Groups payments under the day they happened. */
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
