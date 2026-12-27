import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { getAddress, isAddress, type Address } from 'viem';
import { parseUsdc, usdc } from './format.ts';
import { AmountField, Problem, Progress, useAction, useEarlyEncryption, Waiting } from './ui.tsx';
import { pay, readAttempts, readRoutes, type SentPayment, type Step } from './vouch/contract.ts';
import { useNames } from './vouch/names.ts';
import type { Route } from './vouch/routes.ts';
import { reveal, type Session } from './zama/client.ts';
import { EXPLORER } from './zama/config.ts';

const MAX_SHOWN = 5;

interface Sent extends SentPayment {
  amount: bigint;
  route: Route;
  /** Null until the payer decrypts it. */
  accepted: boolean | null;
}

const key = (r: Route) => r.people.join();

export function Pay({ session }: { session: Session }) {
  const { names, nameOf } = useNames();
  const { busy, problem, setProblem, run } = useAction();
  const [payee, setPayee] = useState('');
  const [amount, setAmount] = useState('');
  const [routes, setRoutes] = useState<Route[] | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const [declined, setDeclined] = useState<string[]>([]);
  const [attempts, setAttempts] = useState<{ left: number; max: number } | null>(null);
  const [step, setStep] = useState<Step | null>(null);
  const [sent, setSent] = useState<Sent | null>(null);

  useEarlyEncryption(session, amount);

  const to = useMemo<Address | null>(() => {
    const text = payee.trim();
    if (isAddress(text)) return getAddress(text);
    const match = Object.entries(names).filter(([, name]) => name.toLowerCase() === text.toLowerCase());
    // Two people with the same nickname is a guess about where money goes, so don't make it.
    return match.length === 1 ? getAddress(match[0]![0]) : null;
  }, [payee, names]);

  const refreshAttempts = () => readAttempts(session.address).then(setAttempts, () => {});
  useEffect(() => { refreshAttempts(); }, [session.address]);

  // Someone may change the payee before a search finishes. Only the latest one counts.
  const latest = useRef<Address | null>(null);
  const search = (target: Address) =>
    run('search', async () => {
      const found = await readRoutes(session.address, target);
      if (latest.current !== target) return;
      setRoutes(found);
      setChosen(found[0] ? key(found[0]) : null);
    });

  useEffect(() => {
    setRoutes(null);
    setChosen(null);
    setDeclined([]);
    setSent(null);
    latest.current = to;
    if (to && to !== session.address) search(to);
  }, [to, session.address]);

  const options = routes?.filter((r) => !declined.includes(key(r))).slice(0, MAX_SHOWN) ?? [];
  const route = options.find((r) => key(r) === chosen) ?? null;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const units = parseUsdc(amount);
    if (!to) return setProblem('Enter a full wallet address, or the nickname of someone you’ve saved.');
    if (to === session.address) return setProblem('That’s your own address. Enter someone else’s.');
    if (!units) return setProblem('Enter an amount above $0, such as 40 or 40.50.');
    if (!route) return setProblem('Choose a route first.');
    setSent(null);
    run('pay', async () => {
      try {
        const result = await pay(session, route.people, units, setStep);
        setSent({ ...result, amount: units, route, accepted: null });
      } finally {
        setStep(null);
        refreshAttempts();
      }
    });
  };

  const checkResult = (payment: Sent) =>
    run('reveal', async () => {
      const accepted = (await reveal(session, [payment.ok], 8))[payment.ok] === true;
      setSent({ ...payment, accepted });
      if (accepted) return;
      const failed = [...declined, key(payment.route)];
      setDeclined(failed);
      const other = routes?.find((r) => !failed.includes(key(r)));
      setChosen(other ? key(other) : null);
    });

  return (
    <>
      <form className="panel" onSubmit={submit}>
        <h2>Pay someone</h2>
        <p>The payment travels through people who trust each other. Nobody sends cash now: you owe the first person on the route.</p>
        <div className="fields">
          <div className="wide">
            <label htmlFor="payee">Wallet address or nickname</label>
            <input id="payee" list="people" autoComplete="off" spellCheck={false} placeholder="0x…" value={payee} disabled={busy === 'pay'} onChange={(e) => setPayee(e.target.value)} />
            <datalist id="people">{Object.values(names).map((n) => <option key={n} value={n} />)}</datalist>
          </div>
          <div>
            <label htmlFor="amount">Amount</label>
            <AmountField id="amount" value={amount} disabled={busy === 'pay'} onChange={setAmount} />
          </div>
        </div>

        {to && busy === 'search' && <p role="status">Looking for a chain of trust…</p>}
        {to && !routes && busy === null && to !== session.address && <button type="button" onClick={() => search(to)}>Look for a route again</button>}
        {to && routes && options.length > 0 && (
          <fieldset className="routes">
            <legend>Route</legend>
            {options.map((r) => (
              <label key={key(r)}>
                <input type="radio" name="route" checked={key(r) === chosen} disabled={busy === 'pay'} onChange={() => setChosen(key(r))} />
                <span>
                  <strong>{['You', ...r.people.map(nameOf)].join(' → ')}</strong>
                  <small>{describe(r, nameOf)}</small>
                </span>
              </label>
            ))}
          </fieldset>
        )}
        {to && routes && options.length === 0 && (
          <p role="status">
            {routes.length
              ? 'Every route was declined. Try a smaller amount, or ask someone to vouch for you.'
              : `No chain of trust reaches ${nameOf(to)} yet. Ask someone who knows you both to vouch for you.`}
            {routes.length > 0 && <> <button type="button" className="quiet" onClick={() => { setDeclined([]); setChosen(key(routes[0]!)); }}>Show the routes again</button></>}
          </p>
        )}

        <div className="panel-head">
          <button className="primary" disabled={busy !== null || !route || attempts?.left === 0}>
            {busy === 'pay' ? 'Paying…' : 'Pay'}
          </button>
          {attempts && <small>{attempts.left} of {attempts.max} payment attempts left today</small>}
        </div>
      </form>

      <div className="feedback">
        <Progress step={step} />
        <Problem text={problem} />
      </div>

      {sent && (
        <section className="panel" aria-live="polite">
          <h2>{sent.accepted === null ? 'Payment sent' : sent.accepted ? 'Accepted' : 'Declined'}</h2>
          <p>{outcome(sent, nameOf)}</p>
          <div className="wallets">
            {sent.accepted === null && (
              <button className="primary" disabled={busy !== null} onClick={() => checkResult(sent)}>
                {busy === 'reveal' ? <Waiting text="Decrypting" /> : 'See the result'}
              </button>
            )}
            <a href={`${EXPLORER}/tx/${sent.hash}`} target="_blank" rel="noreferrer">What the public sees</a>
          </div>
        </section>
      )}
    </>
  );
}

function describe(r: Route, nameOf: (a: Address) => string): string {
  if (r.needsDebt) return 'Someone on this route hasn’t vouched for the person before them, so it only works if they already owe them.';
  if (r.people.length === 1) return `${nameOf(r.people[0]!)} vouches for you directly.`;
  return 'Each person vouches for the one before them.';
}

function outcome({ amount, route, accepted }: Sent, nameOf: (a: Address) => string): string {
  const payee = nameOf(route.people.at(-1)!);
  const first = nameOf(route.people[0]!);
  if (accepted === null) return `Only you and ${payee} can find out if it was accepted. To everyone else, accepted and declined look the same.`;
  if (accepted) return `${usdc(amount)} reached ${payee}. It’s now between you and ${first}, who you’ll settle with.`;
  return 'Nothing moved, and nobody can see which limit stopped it. Try another route or a smaller amount.';
}
