import type { Address, Hex } from 'viem';
import type { Entry } from './history.ts';

/** What one person last asked another for: a day to be paid by, and a reminder. Times are Unix seconds, or 0 for never. */
export interface Ask {
  /** Encrypted. A day counted from January 1, 1970, so it's the same day in every time zone. */
  payBy: Hex;
  dateSetAt: number;
  remindedAt: number;
}

/** What a debtor agreed one creditor may collect after a date. */
export interface Agreement {
  /** Encrypted: the most that may still be collected. */
  most: Hex;
  /** Encrypted: the date as it was when they agreed. */
  payBy: Hex;
  /** Unix seconds, or 0 if there's no agreement. */
  agreedAt: number;
  /** False once it has ended, for example because that debt was paid and there's a new one. */
  active: boolean;
}

/** An agreement that still holds, with its numbers opened. */
export interface LiveAgreement {
  /** The day it waits for: the later of the date they agreed to and the date asked for now. */
  day: number;
  /** How much of today's debt may be collected. */
  most: bigint;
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

/** The message someone can send to a person who owes them. After the deadline it says that it has passed. */
export function reminderFor(owed: string, day: number | null, name = '', now = today()): string {
  const late = day !== null && isLate(day, now);
  const by = day === null || late ? '' : day === now ? ' by the end of today' : ` by ${nameDay(day, now)}`;
  return `Hi${name && ` ${name}`}, you owe me ${owed} on Vouch${late ? `, and it was due ${nameDay(day, now)}` : ''}. Could you pay me back${by}? You can settle up here:`;
}

/** When a day has ended everywhere on Earth, in Unix seconds. The contract waits until then before anything is collected. */
export const dayIsOver = (day: number) => (day + 1) * 86_400 + 43_200;
export const canCollect = (day: number, now = Date.now() / 1000) => now >= dayIsOver(day);
/** That moment on this person's clock, such as “January 11 at 1:00 PM”. */
export const opensAt = (day: number) => {
  const at = new Date(dayIsOver(day) * 1000);
  return `${nameDay(today(at))} at ${at.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
};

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
