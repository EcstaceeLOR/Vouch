import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Address, Hex } from 'viem';
import { shortAddress, usdc } from '../format.ts';
import { countPayments, isZero, readAttempts, readBalance, readPayments, readPeople, type Payment, type Person } from '../vouch/contract.ts';
import { useHidden, useNames, useNotes } from '../vouch/names.ts';
import { allowReading, canRead, forgetPermissions, publicClient, reveal, type Sealed, type Session, type Values } from '../zama/client.ts';
import { CUSDC, VOUCH } from '../zama/config.ts';
import { explain } from '../zama/explain.ts';

/** How many payments to load at a time. */
const PAGE = 100;
const REFRESH_EVERY = 8_000;

export interface Toast {
  id: number;
  text: string;
}

/** Reads everything the screens need, keeps it fresh, and decrypts new values once the user has unlocked them. */
function useStoreState(session: Session) {
  const me = session.address;
  const [people, setPeople] = useState<Person[] | null>(null);
  const [payments, setPayments] = useState<Payment[] | null>(null);
  const [first, setFirst] = useState(0);
  const [balance, setBalance] = useState<Hex | null>(null);
  const [fees, setFees] = useState<bigint | null>(null);
  const [attempts, setAttempts] = useState<{ left: number; max: number } | null>(null);
  const [offline, setOffline] = useState(false);
  const [access, setAccess] = useState<'checking' | 'locked' | 'open'>('checking');
  const [values, setValues] = useState<Values>({});
  const [readProblem, setReadProblem] = useState<string | null>(null);
  const [tries, setTries] = useState(0);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [names, rename] = useNames();
  const [notes, saveNote] = useNotes();
  const [hidden, saveHidden] = useHidden();

  const nameOf = useCallback((a: Address) => (a === me ? 'You' : names[a] ?? shortAddress(a)), [names, me]);

  const notify = useCallback((text: string) => {
    const id = Date.now() + Math.random();
    setToasts((all) => [...all.slice(-2), { id, text }]);
    setTimeout(() => setToasts((all) => all.filter((t) => t.id !== id)), 7_000);
  }, []);

  const loaded = useRef<number | null>(null);
  const refresh = useCallback(async () => {
    try {
      const [folk, count, bnb, left, held] = await Promise.all([
        readPeople(me), countPayments(), publicClient.getBalance({ address: me }), readAttempts(me), readBalance(me),
      ]);
      // Most refreshes find nothing new, and keeping the old list then avoids redrawing every screen.
      setPeople((old) => (JSON.stringify(old) === JSON.stringify(folk) ? old : folk));
      setFees(bnb);
      setAttempts((old) => (old?.left === left.left ? old : left));
      setBalance(held);
      const from = loaded.current ?? Math.max(0, count - PAGE);
      if (loaded.current === null) setFirst(from);
      if (loaded.current === null || count > loaded.current) {
        const fresh = await readPayments(from, count);
        // Another refresh may have added the same ones in the meantime.
        setPayments((old) => [...fresh, ...(old ?? [])].filter((p, i, all) => all.findIndex((x) => x.id === p.id) === i));
        loaded.current = count;
      }
      setOffline(false);
    } catch {
      setOffline(true);
    }
  }, [me]);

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

  const loadOlder = useCallback(async () => {
    const start = Math.max(0, first - PAGE);
    const older = await readPayments(start, first);
    setPayments((old) => [...(old ?? []), ...older]);
    setFirst(start);
  }, [first]);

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

  const mine = useMemo(() => payments?.filter((p) => p.payer === me || p.payee === me) ?? null, [payments, me]);

  const pending = useRef(new Set<Hex>());
  useEffect(() => {
    if (access !== 'open') return;
    const vouch = [
      ...(people ?? []).flatMap((p) => (p.youVouch ? [p.owesYou, p.youOwe, p.yourLimit] : [p.owesYou, p.youOwe])),
      ...(mine ?? []).flatMap((p) => [p.ok, p.amount]),
    ].map((handle): Sealed => ({ handle, contract: VOUCH }));
    const wanted = [...vouch, ...(balance ? [{ handle: balance, contract: CUSDC }] : [])]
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
  }, [access, people, mine, balance, tries]);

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

  // Announce payments that arrive while the app is open, once it's certain that they went through.
  const announced = useRef<Set<number> | null>(null);
  useEffect(() => {
    if (!mine) return;
    if (!announced.current) announced.current = new Set(mine.map((p) => p.id));
    for (const p of mine) {
      if (p.payee !== me || announced.current.has(p.id)) continue;
      if (access === 'locked') {
        announced.current.add(p.id);
        notify(`${nameOf(p.payer)} sent you a payment. Unlock your numbers to see if it was accepted.`);
      } else if (answer(p.ok) !== undefined && amount(p.amount) !== undefined) {
        announced.current.add(p.id);
        if (answer(p.ok)) notify(`${nameOf(p.payer)} paid you ${usdc(amount(p.amount)!)}`);
      }
    }
  }, [mine, access, answer, amount, nameOf, notify, me]);

  // Say so when someone vouches for you while the app is open.
  const vouchers = useRef<Set<Address> | null>(null);
  useEffect(() => {
    const now = people?.filter((p) => p.theyVouch).map((p) => p.address);
    if (!now) return;
    if (vouchers.current) now.filter((a) => !vouchers.current!.has(a)).forEach((a) => notify(`${nameOf(a)} now vouches for you`));
    vouchers.current = new Set([...(vouchers.current ?? []), ...now]);
  }, [people, nameOf, notify]);

  return {
    session, me, people, payments, mine, fees, attempts, offline, access, readProblem, toasts,
    hasOlder: first > 0, loadOlder, balance: amount(balance), amount, answer,
    refresh, unlock, lock, notify, names, nameOf, rename,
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
