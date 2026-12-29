import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Address, Hex } from 'viem';
import { shortAddress } from '../format.ts';
import { clearedSince, nameDay, type Agreement, type Ask, type LiveAgreement, type LiveAsk } from '../vouch/asks.ts';
import { isZero, readAttempts, readBalance, readPeople, type Person } from '../vouch/contract.ts';
import { news } from '../vouch/history.ts';
import { useHidden, useNames, useNotes } from '../vouch/names.ts';
import { allowReading, canRead, forgetPermissions, publicClient, reveal, type Sealed, type Session, type Values } from '../zama/client.ts';
import { CUSDC, REPAYMENTS, VOUCH } from '../zama/config.ts';
import { explain } from '../zama/explain.ts';
import { mergeEntries } from '../vouch/transfers.ts';
import { useHistory } from './useHistory.ts';
import { useTransfers } from './useTransfers.ts';

export const REFRESH_EVERY = 8_000;

export interface Toast {
  id: number;
  text: string;
}

/** Reads everything the screens need, keeps it fresh, and decrypts new values once the user has unlocked them. */
function useStoreState(session: Session) {
  const me = session.address;
  const [people, setPeople] = useState<Person[] | null>(null);
  const { entries: mine, update, loadOlder, hasOlder } = useHistory(me);
  const { direct, keep, update: findTransfers } = useTransfers(me);
  const [balance, setBalance] = useState<Hex | null>(null);
  const [fees, setFees] = useState<bigint | null>(null);
  const [attempts, setAttempts] = useState<{ left: number; max: number } | null>(null);
  const [offline, setOffline] = useState(false);
  const [access, setAccess] = useState<'checking' | 'locked' | 'open'>('checking');
  const [values, setValues] = useState<Values>({});
  const [readProblem, setReadProblem] = useState<string | null>(null);
  const [tries, setTries] = useState(0);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [, setMinute] = useState(0);
  const [names, rename] = useNames();
  const [notes, saveNote] = useNotes(me);
  const [hidden, saveHidden] = useHidden(me);

  const nameOf = useCallback((a: Address) => (a === me ? 'You' : names[a] ?? shortAddress(a)), [names, me]);

  const notify = useCallback((text: string) => {
    const id = Date.now() + Math.random();
    setToasts((all) => [...all.slice(-2), { id, text }]);
    setTimeout(() => setToasts((all) => all.filter((t) => t.id !== id)), 7_000);
  }, []);

  const started = useRef(0);
  const shown = useRef(0);
  const refresh = useCallback(async () => {
    const turn = ++started.current;
    // Dates pass while nothing else changes, so the screens are redrawn once a minute anyway.
    setMinute(Math.floor(Date.now() / 60_000));
    // One free server does this search, and nothing else on the screen should wait for it or fail with it.
    findTransfers().catch(() => {});
    try {
      const [folk, bnb, left, held] = await Promise.all([
        readPeople(me), publicClient.getBalance({ address: me }), readAttempts(me), readBalance(me), update(),
      ]);
      // A slow refresh can finish after a newer one, and must not put old numbers back on the screen.
      if (turn < shown.current) return folk;
      shown.current = turn;
      // Most refreshes find nothing new, and keeping the old list then avoids redrawing every screen.
      setPeople((old) => (JSON.stringify(old) === JSON.stringify(folk) ? old : folk));
      setFees(bnb);
      setAttempts((old) => (old?.left === left.left ? old : left));
      setBalance(held);
      setOffline(false);
      return folk;
    } catch {
      setOffline(true);
      return null;
    }
  }, [me, update, findTransfers]);

  useEffect(() => {
    refresh();
    const tick = () => { if (!document.hidden) refresh(); };
    const timer = setInterval(tick, REFRESH_EVERY);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [refresh]);

  // This also downloads the encryption library, so it is ready by the time it's needed.
  useEffect(() => {
    canRead(session).then((yes) => setAccess(yes ? 'open' : 'locked'), () => setAccess('locked'));
  }, [me]);

  const unlock = useCallback(async () => {
    await allowReading(session);
    setAccess('open');
  }, [me]);

  const lock = useCallback(async () => {
    await forgetPermissions(session);
    setValues({});
    setAccess('locked');
  }, [me]);

  /** Shows what someone just saved right away. They chose the number, so there's no need to wait for it to be decrypted. */
  const saved = useCallback(async (handle: Hex, value: bigint) => {
    setValues((old) => ({ ...old, [handle]: value }));
    // The server that answers can be a block behind the one that took the transaction.
    for (let i = 0; i < 6; i++) {
      if (JSON.stringify(await refresh())?.includes(handle)) return;
      await new Promise((r) => setTimeout(r, 700));
    }
  }, [refresh]);

  const pending = useRef(new Set<Hex>());
  useEffect(() => {
    if (access !== 'open') return;
    const vouch = [
      ...(people ?? []).flatMap((p) => (p.youVouch ? [p.owesYou, p.youOwe, p.yourLimit] : [p.owesYou, p.youOwe])),
      ...(mine ?? []).flatMap((e) => [e.ok, e.amount]),
    ].map((handle): Sealed => ({ handle, contract: VOUCH }));
    const terms = (people ?? []).flatMap((p) => [p.theyAsked.payBy, p.youAsked.payBy, ...[p.theyAgreed, p.youAgreed].flatMap((a) => (a.active ? [a.most, a.payBy] : []))])
      .map((handle): Sealed => ({ handle, contract: REPAYMENTS }));
    const money = [...(balance ? [balance] : []), ...direct.map((e) => e.amount)].map((handle): Sealed => ({ handle, contract: CUSDC }));
    const wanted = [...vouch, ...terms, ...money]
      .filter(({ handle }) => !isZero(handle) && !(handle in values) && !pending.current.has(handle));
    if (!wanted.length) return;
    wanted.forEach((w) => pending.current.add(w.handle));
    reveal(session, wanted, 6)
      .then((found) => {
        setValues((old) => ({ ...old, ...found }));
        setReadProblem(null);
      })
      .catch((e) => {
        setReadProblem(explain(e));
        setTimeout(() => setTries((n) => n + 1), 10_000);
      })
      .finally(() => wanted.forEach((w) => pending.current.delete(w.handle)));
  }, [access, people, mine, direct, balance, tries]);

  /** Undefined until it has been decrypted. */
  const amount = useCallback((handle: Hex | null | undefined): bigint | undefined => {
    if (!handle) return undefined;
    if (isZero(handle)) return 0n;
    const v = values[handle];
    return typeof v === 'bigint' ? v : undefined;
  }, [values]);
  const answer = useCallback((handle: Hex): boolean | undefined => {
    const v = values[handle];
    return v === undefined ? undefined : Boolean(v);
  }, [values]);

  /** Everything that happened, newest first. Payments older than what has been loaded so far wait until it is. */
  const timeline = useMemo(() => mine && mergeEntries(mine, direct.filter((e) => !hasOlder || e.at >= (mine.at(-1)?.at ?? 0))), [mine, direct, hasOlder]);

  // Announce what arrives while the app is open. Anything up to the newest entry at the start is old, however far back it is.
  const seen = useRef<{ upTo: number; ids: Set<number> } | null>(null);
  useEffect(() => {
    if (!mine) return;
    seen.current ??= { upTo: mine[0]?.id ?? -1, ids: new Set() };
    const { upTo, ids } = seen.current;
    for (const e of mine) {
      if (e.id <= upTo || ids.has(e.id)) continue;
      const text = news(e, me, nameOf, access === 'locked', amount(e.amount), answer(e.ok));
      if (text === undefined) continue;
      ids.add(e.id);
      if (text) notify(text);
    }
  }, [mine, access, answer, amount, nameOf, notify, me]);

  // The same for payments straight into your balance. One found later, when the app is opened again, is just listed.
  const opened = useRef({ at: Date.now() / 1000 - 30, told: new Set<number>() });
  useEffect(() => {
    for (const e of direct) {
      if (e.at < opened.current.at || opened.current.told.has(e.id)) continue;
      const text = news(e, me, nameOf, access === 'locked', amount(e.amount));
      if (text === undefined) continue;
      opened.current.told.add(e.id);
      if (text) notify(text);
    }
  }, [direct, access, amount, nameOf, notify, me]);

  // Say so when someone vouches for you while the app is open.
  const vouchers = useRef<Set<Address> | null>(null);
  useEffect(() => {
    const now = people?.filter((p) => p.theyVouch).map((p) => p.address);
    if (!now) return;
    if (vouchers.current) now.filter((a) => !vouchers.current!.has(a)).forEach((a) => notify(`${nameOf(a)} now vouches for you`));
    vouchers.current = new Set([...(vouchers.current ?? []), ...now]);
  }, [people, nameOf, notify]);

  /** Only what still matters: once a debt has been paid, whatever was asked about it no longer counts. */
  const live = useCallback((ask: Ask, debtor: Address, creditor: Address, owed: bigint | undefined): LiveAsk => {
    const counts = (at: number) => at > 0 && owed !== undefined && owed > 0n && !clearedSince(mine ?? [], debtor, creditor, owed, at, amount);
    const day = counts(ask.dateSetAt) ? amount(ask.payBy) : 0n;
    return { day: day === undefined ? undefined : Number(day) || null, remindedAt: counts(ask.remindedAt) ? ask.remindedAt : null };
  }, [mine, amount]);
  const theyAsked = useCallback((p: Person) => live(p.theyAsked, me, p.address, amount(p.youOwe)), [live, amount, me]);
  const youAsked = useCallback((p: Person) => live(p.youAsked, p.address, me, amount(p.owesYou)), [live, amount, me]);

  /** What a creditor may still collect. Null when there's no agreement that holds, and undefined while it's covered. */
  const agreed = useCallback((a: Agreement, ask: Ask, owed: bigint | undefined): LiveAgreement | null | undefined => {
    if (!a.agreedAt || !a.active || owed === 0n) return null;
    const [most, then, now] = [amount(a.most), amount(a.payBy), amount(ask.payBy)];
    if (owed === undefined || most === undefined || then === undefined || now === undefined) return undefined;
    // The contract waits for both dates, so the creditor can put it off but not bring it forward.
    return most ? { day: Number(then > now ? then : now), most: most < owed ? most : owed } : null;
  }, [amount]);
  const theyAgreed = useCallback((p: Person) => agreed(p.theyAgreed, p.youAsked, amount(p.owesYou)), [agreed, amount]);
  const youAgreed = useCallback((p: Person) => agreed(p.youAgreed, p.theyAsked, amount(p.youOwe)), [agreed, amount]);

  // Say so when someone agrees that you can collect.
  const agreements = useRef<Map<Address, number> | null>(null);
  useEffect(() => {
    if (!people) return;
    const before = agreements.current;
    if (before) people.filter((p) => p.theyAgreed.agreedAt > (before.get(p.address) ?? 0)).forEach((p) => notify(`${nameOf(p.address)} agreed that you can collect what they owe you`));
    agreements.current = new Map(people.map((p) => [p.address, Math.max(p.theyAgreed.agreedAt, before?.get(p.address) ?? 0)]));
  }, [people, nameOf, notify]);

  // Say so when someone you owe asks to be paid while the app is open. Without a debt it isn't worth a message.
  const asked = useRef<Map<Address, { date: number; reminder: number }> | null>(null);
  useEffect(() => {
    if (!people) return;
    const first = !asked.current;
    asked.current ??= new Map();
    for (const p of people) {
      const told = asked.current.get(p.address) ?? { date: 0, reminder: 0 };
      const { dateSetAt: date, remindedAt: reminder } = p.theyAsked;
      if (first) asked.current.set(p.address, { date, reminder });
      else if ((date > told.date || reminder > told.reminder) && standing(p, amount).known) {
        const now = theyAsked(p);
        if (now.day === undefined) continue; // Still being decrypted.
        if (date > told.date && now.day) notify(`${nameOf(p.address)} asked to be paid by ${nameDay(now.day)}`);
        if (reminder > told.reminder && now.remindedAt) notify(`${nameOf(p.address)} reminded you to settle up`);
        asked.current.set(p.address, { date, reminder });
      }
    }
  }, [people, amount, theyAsked, nameOf, notify]);

  return {
    theyAsked, youAsked, theyAgreed, youAgreed,
    session, me, people, mine, direct, timeline, keep, fees, attempts, offline, access, readProblem, toasts,
    hasOlder, loadOlder, balance: amount(balance), amount, answer,
    refresh, saved, unlock, lock, notify, names, nameOf, rename,
    noteOf: (id: number): string | undefined => notes[`${VOUCH}:${id}`],
    saveNote: (id: number, text: string) => saveNote(`${VOUCH}:${id}`, text),
    /** Someone hidden comes back by themselves once there's money between you or you vouch for them. */
    isHidden: (person: Person) => `${me}:${person.address}` in hidden && !matters(person, amount),
    hide: (person: Address, yes: boolean) => saveHidden(`${me}:${person}`, yes ? '1' : ''),
  };
}

export type Store = ReturnType<typeof useStoreState>;
const Context = createContext<Store | null>(null);

export function StoreProvider({ session, children }: { session: Session; children: ReactNode }) {
  return <Context value={useStoreState(session)}>{children}</Context>;
}

export function useStore(): Store {
  const store = useContext(Context);
  if (!store) throw new Error('useStore needs a StoreProvider');
  return store;
}

/** Where things stand between you and one person. At most one side owes: a payment pays off the other side's debt first. */
export function standing(person: Person, amount: Store['amount']) {
  const owesYou = amount(person.owesYou);
  const youOwe = amount(person.youOwe);
  const known = owesYou !== undefined && youOwe !== undefined;
  return { owesYou, youOwe, known, limit: person.youVouch ? amount(person.yourLimit) : 0n };
}

/** Whether you vouch for someone, or there's money between you. Amounts that aren't unlocked yet don't count. */
export function matters(person: Person, amount: Store['amount']) {
  const { owesYou = 0n, youOwe = 0n, limit } = standing(person, amount);
  return owesYou > 0n || youOwe > 0n || limit !== 0n;
}
