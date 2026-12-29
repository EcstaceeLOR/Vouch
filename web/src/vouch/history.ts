import type { Address, Hex } from 'viem';
import { usdc } from '../format.ts';

/** One line of history. Everyone in `people` can read its two encrypted values, and nobody else can. */
export interface Entry {
  id: number;
  /**
   * `cash` means the creditor took something off a debt, for example after being paid in cash. `direct` is a payment from
   * one balance to another, which Vouch's contract has no part in.
   */
  kind: 'payment' | 'settlement' | 'cash' | 'direct';
  /** Unix time in seconds. */
  at: number;
  /** A payment: the payer, everyone in between, the payee. Otherwise: the debtor and the creditor, or the two sides of a direct payment. */
  people: Address[];
  /** What moved: zero if it was declined. */
  amount: Hex;
  /** Whether a payment went through. Not used by the other kinds. */
  ok: Hex;
  /** Set on a settlement that the creditor collected, because the debtor had agreed to it. */
  collected?: boolean;
  /** The transaction of a direct payment. */
  hash?: Hex;
}

type NameOf = (a: Address) => string;

export const isBetween = (e: Entry, me: Address) => e.kind === 'payment' && e.people.indexOf(me) > 0 && e.people.at(-1) !== me;

const list = (names: string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);

/** Whether an entry belongs on the page of one other person: it changed what's between you, or you paid each other. */
export function concerns(e: Entry, me: Address, other: Address): boolean {
  const [i, j] = [e.people.indexOf(me), e.people.indexOf(other)];
  if (i < 0 || j < 0) return false;
  return Math.abs(i - j) === 1 || Math.abs(i - j) === e.people.length - 1;
}

/** `ok` says whether a payment went through, or whether a creditor collected or was sent anything. It is undefined until it has been decrypted. Nothing says “paid” before that, so an attempt never looks like a payment. */
export function describe(e: Entry, me: Address, nameOf: NameOf, ok?: boolean): { title: string; detail: string } {
  const [from, to] = [e.people[0]!, e.people.at(-1)!];
  if (e.collected) {
    const [who, whom] = from === me ? [nameOf(to), 'you'] : ['You', nameOf(from)];
    const title = ok === undefined ? `Collection ${from === me ? `by ${who}` : `from ${whom}`}` : `${who} ${ok ? 'collected' : 'tried to collect'} from ${whom}`;
    return { title, detail: from === me ? 'As you agreed' : 'As they agreed' };
  }
  if (e.kind === 'settlement') {
    return { title: from === me ? `You settled with ${nameOf(to)}` : `${nameOf(from)} settled with you`, detail: 'In confidential USDC' };
  }
  if (e.kind === 'cash') {
    return from === me ? { title: `You paid ${nameOf(to)} another way`, detail: `Recorded by ${nameOf(to)}` }
      : { title: `${nameOf(from)} paid you another way`, detail: 'Recorded by you' };
  }
  const middle = e.people.slice(1, -1);
  const detail = e.kind === 'direct' ? (from === me ? 'From your balance' : 'Into your balance') : middle.length ? `Through ${list(middle.map(nameOf))}` : 'Directly';
  if (isBetween(e, me)) {
    const at = e.people.indexOf(me);
    const title = `${nameOf(from)} ${ok ? 'paid' : ok === false ? 'tried to pay' : 'to'} ${nameOf(to)}`;
    return { title, detail: ok ? `Through you: raised what ${nameOf(e.people[at - 1]!)} owes you and what you owe ${nameOf(e.people[at + 1]!)}` : 'Through you' };
  }
  if (from === me) return { title: ok ? `You paid ${nameOf(to)}` : ok === false ? `You tried to pay ${nameOf(to)}` : `Payment to ${nameOf(to)}`, detail };
  return { title: ok ? `${nameOf(from)} paid you` : ok === false ? `${nameOf(from)} tried to pay you` : `Payment from ${nameOf(from)}`, detail };
}

/** The same entry as everyone else sees it. */
export function describePublic(e: Entry, nameOf: NameOf): { title: string; detail: string } {
  const inside = (a: Address) => (nameOf(a) === 'You' ? 'you' : nameOf(a));
  const [from, to] = [nameOf(e.people[0]!), inside(e.people.at(-1)!)];
  if (e.collected) return { title: `Collection by ${to} from ${inside(e.people[0]!)}`, detail: 'By agreement' };
  if (e.kind === 'settlement') return { title: `${from} settled with ${to}`, detail: 'In confidential USDC' };
  if (e.kind === 'cash') return { title: `${from} paid ${to} another way`, detail: `Recorded by ${to}` };
  if (e.kind === 'direct') return { title: `${from} to ${to}`, detail: 'In confidential USDC' };
  const middle = e.people.slice(1, -1);
  return { title: `${from} to ${to}`, detail: middle.length ? `Through ${list(middle.map(inside))}` : 'Directly' };
}

/**
 * What to say when an entry arrives while the app is open. Null when it isn't news to this person, and undefined while
 * it's still being decrypted.
 */
export function news(e: Entry, me: Address, nameOf: NameOf, locked: boolean, amount?: bigint, ok?: boolean): string | null | undefined {
  const [from, to] = [e.people[0]!, e.people.at(-1)!];
  // The person who did it was already told.
  if (me === (e.kind === 'cash' || e.collected ? to : from)) return null;
  if (locked) {
    if (e.collected) return `${nameOf(to)} tried to collect from you. Unlock your numbers to see how much.`;
    if (isBetween(e, me)) return null;
    if (e.kind === 'payment' || e.kind === 'direct') return `${nameOf(from)} sent you a payment. Unlock your numbers to see if it was accepted.`;
    return e.kind === 'cash' ? `${nameOf(to)} lowered what you owe them` : `${nameOf(from)} settled with you. Unlock your numbers to see how much.`;
  }
  if (amount === undefined || (e.kind === 'payment' && ok === undefined)) return undefined;
  if (!amount) return null;
  if (e.collected) return `${nameOf(to)} collected ${usdc(amount)} from you, as you agreed`;
  if (e.kind === 'settlement') return `${nameOf(from)} settled ${usdc(amount)} with you`;
  if (e.kind === 'cash') return `${nameOf(to)} took ${usdc(amount)} off what you owe them`;
  return isBetween(e, me) ? `${nameOf(from)} paid ${nameOf(to)} ${usdc(amount)} through you` : `${nameOf(from)} paid you ${usdc(amount)}`;
}
