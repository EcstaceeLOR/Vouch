import type { Address, Hex } from 'viem';
import type { Entry } from './history.ts';

/** Where the money lives, and the addresses that aren't people. */
export interface Places {
  token: Address;
  contracts: Address[];
}

/** A confidential USDC transfer, as the token announces it. The amount is a handle that only the two sides can open. */
export interface TransferLog {
  address: Address;
  args: { from: Address; to: Address; amount: Hex };
  blockNumber: bigint;
  logIndex: number;
  transactionHash: Hex;
}

const same = (a: Address, b: Address) => a.toLowerCase() === b.toLowerCase();
/** Settling and collecting go through the contracts, and already show up in Vouch's own history. Added money comes from address zero. */
export const isPerson = (a: Address, { token, contracts }: Places) => !/^0x0*$/.test(a) && ![token, ...contracts].some((c) => same(a, c));

const PER_BLOCK = 1_000;
/** Whether a payment came after a block. Going by the network rather than this device's clock, an old payment can't pass for a new one. */
export const isAfter = (e: Entry, block: bigint | undefined) => block !== undefined && Math.floor(e.id / PER_BLOCK) > Number(block);

/** Turns transfers between this person and someone else into history. Other tokens can announce anything, so they're left out. */
export function directPayments(logs: TransferLog[], me: Address, places: Places, at: (log: TransferLog) => number): Entry[] {
  return logs
    .filter((l) => same(l.address, places.token))
    .filter(({ args: { from, to } }) => from !== to && (from === me || to === me) && isPerson(from, places) && isPerson(to, places))
    .map((l) => ({
      // Far above the numbers Vouch gives its own entries, so the two never mix.
      id: Number(l.blockNumber) * PER_BLOCK + l.logIndex,
      kind: 'direct', at: at(l), people: [l.args.from, l.args.to], amount: l.args.amount, ok: '0x', hash: l.transactionHash,
    }));
}

/** Newest first, each one once. The same transfer can be found by looking, by paying and from a receipt. */
export const mergeEntries = (...lists: Entry[][]): Entry[] =>
  [...new Map(lists.flat().map((e) => [e.id, e])).values()].sort((a, b) => b.at - a.at || b.id - a.id);

const HEX = /^0x[0-9a-fA-F]+$/;
/** What was saved on this device, leaving out anything that doesn't look right. */
export function savedPayments(text: string | null): Entry[] {
  try {
    const list: unknown = JSON.parse(text ?? '[]');
    return Array.isArray(list) ? list.filter((e: Entry) => e?.kind === 'direct' && Number.isSafeInteger(e.id) && Number.isFinite(e.at)
      && Array.isArray(e.people) && e.people.length === 2 && [...e.people, e.amount, e.hash].every((x) => HEX.test(String(x)))) : [];
  } catch {
    return [];
  }
}
