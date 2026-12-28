import type { Address, Hex } from 'viem';
import type { Entry } from './history.ts';

/** What one person last asked another for: a day to be paid by, and a reminder. Times are Unix seconds, or 0 for never. */
export interface Ask {
  /** Encrypted. A day counted from January 1, 1970, so it's the same day in every time zone. */
  payBy: Hex;
  dateSetAt: number;
  remindedAt: number;
}

/** The part of an ask that still matters. */
export interface LiveAsk {
  /** Undefined while it's covered, null when there's no date. */
  day: number | null | undefined;
  remindedAt: number | null;
}

const DAY = 86_400_000;
const REMIND_EVERY = 86_400;

/** The day it is where this person is. */
export const today = (now = new Date()) => Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / DAY;
/** A day as a date field holds it, such as 2027-01-10. */
export const toField = (day: number) => new Date(day * DAY).toISOString().slice(0, 10);
export const fromField = (text: string) => (/^\d{4}-\d{2}-\d{2}$/.test(text) && !Number.isNaN(Date.parse(text)) ? Date.parse(text) / DAY : null);

/** “today”, “tomorrow”, “yesterday”, or a date such as January 10. The year is only needed when it's far away. */
export function nameDay(day: number, now = today()): string {
  if (Math.abs(day - now) < 2) return ['yesterday', 'today', 'tomorrow'][day - now + 1]!;
  return new Date(day * DAY).toLocaleDateString('en-US', {
    timeZone: 'UTC', month: 'long', day: 'numeric', ...(Math.abs(day - now) < 183 ? {} : { year: 'numeric' }),
  });
}

/** For a sentence about something that happened: “today”, “yesterday” or “on December 20”. Takes Unix seconds. */
export function happened(at: number, now = today()): string {
  const day = nameDay(today(new Date(at * 1000)), now);
  return /^[a-z]/.test(day) ? day : `on ${day}`;
}

export const isLate = (day: number, now = today()) => day < now;
/** “due January 10”, or “overdue since January 10”. */
export const describeDue = (day: number, now = today()) => `${isLate(day, now) ? 'overdue since' : 'due'} ${nameDay(day, now)}`;

/** Seconds until the same person can be reminded again. The contract allows one a day. */
export const waitToRemind = (remindedAt: number, now = Date.now() / 1000) => Math.max(0, remindedAt + REMIND_EVERY - now);

/** How much more the debtor owed the creditor after an entry than before it. Undefined until it has been decrypted. */
function changeBy(e: Entry, debtor: Address, creditor: Address, amount: (handle: Hex) => bigint | undefined): bigint | undefined {
  const [i, j] = [e.people.indexOf(debtor), e.people.indexOf(creditor)];
  if (i < 0 || j < 0 || Math.abs(i - j) !== 1) return 0n;
  const units = amount(e.amount);
  if (units === undefined) return undefined;
  // A payment adds to what someone owes the next person. Settling and cash take off what the first owes the second.
  return (e.kind === 'payment') === j > i ? units : -units;
}

/**
 * Whether everything was paid at some point after `since`. An ask from before that was about an older debt, so it no
 * longer counts. Only the two people can work this out, because the contract can't read the amounts.
 * Works backwards through `entries`, which are newest first.
 */
export function clearedSince(
  entries: Entry[], debtor: Address, creditor: Address, owed: bigint, since: number, amount: (handle: Hex) => bigint | undefined,
): boolean {
  for (const e of entries) {
    if (owed <= 0n) return true;
    if (e.at <= since) return false;
    const change = changeBy(e, debtor, creditor, amount);
    if (change === undefined) return false;
    owed -= change;
  }
  return owed <= 0n;
}
