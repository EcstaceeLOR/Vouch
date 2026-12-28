import { Check, X } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { getAddress, isAddress, type Address } from 'viem';
import { parseUsdc, plain, shortAddress, usdc } from '../format.ts';
import { linkTo, type Route as Page } from '../router.ts';
import { AmountInput, Avatar, Problem, Spinner, Stages, useTask, type Stage } from '../ui/kit.tsx';
import { pay, readRoutes, type SentPayment } from '../vouch/contract.ts';
import type { Route } from '../vouch/routes.ts';
import { reveal } from '../zama/client.ts';
import { EXPLORER, VOUCH } from '../zama/config.ts';
import { explain } from '../zama/explain.ts';
import { ShareSheet } from './share.tsx';
import { standing, useStore } from './store.tsx';
import { useEarlyEncryption } from './useEarlyEncryption.ts';

const MAX_SHOWN = 5;
const key = (r: Route) => r.people.join();

interface Sent extends SentPayment {
  amount: bigint;
  route: Route;
  /** Undefined until the payer decrypts it. */
  accepted?: boolean;
}

export function Pay({ link }: { link: Extract<Page, { page: 'pay' }> }) {
  const { session, me, people, amount, names, nameOf, rename, attempts, saveNote, refresh, unlock } = useStore();
  const [to, setTo] = useState<Address | null>(link.to ?? null);
  const [text, setText] = useState(link.amount ? plain(link.amount) : '');
  const [note, setNote] = useState(link.note ?? '');
  const [routes, setRoutes] = useState<Route[] | null>(null);
  const [routeProblem, setRouteProblem] = useState<string | null>(null);
  const [look, setLook] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [declined, setDeclined] = useState<string[]>([]);
  const [sent, setSent] = useState<Sent | null>(null);
  const [sharing, setSharing] = useState(false);
  const { step, problem, setProblem, run } = useTask<Stage>();
  useEarlyEncryption(session, sent ? '' : text);

  useEffect(() => {
    if (!to || to === me) return;
    let current = true;
    setRoutes(null);
    setRouteProblem(null);
    setPicked(null);
    setDeclined([]);
    readRoutes(me, to).then(
      (found) => { if (current) setRoutes(found.slice(0, MAX_SHOWN)); },
      (e) => { if (current) setRouteProblem(explain(e)); },
    );
    // Someone may pick another person before the answer arrives.
    return () => { current = false; };
  }, [to, me, look]);

  const open = routes?.filter((r) => !declined.includes(key(r))) ?? [];
  const route = open.find((r) => key(r) === picked) ?? open[0];
  const units = parseUsdc(text);
  const label = (a: Address) => (names[a] || a === me ? nameOf(a) : a === link.to && link.name ? link.name : shortAddress(a));

  // What paying means: no money moves, only what this person and the next one owe each other.
  const next = people?.find((p) => p.address === route?.people[0]);
  const credit = (next && standing(next, amount).owesYou) ?? 0n;
  const meaning = () => {
    const friend = label(route!.people[0]!);
    if (!units) return `You’ll owe ${friend}, and settle up with them later.`;
    if (credit >= units) return `It comes off what ${friend} owes you.`;
    if (credit > 0n) return `${usdc(credit)} comes off what ${friend} owes you. You’ll owe them the other ${usdc(units - credit)}, and settle up later.`;
    return `You’ll owe ${friend} ${usdc(units)}, and settle up with them later.`;
  };

  const read = async (s: Sent, onStep: (x: Stage) => void) => {
    onStep('reading');
    await unlock();
    const accepted = Boolean((await reveal(session, [{ handle: s.ok, contract: VOUCH }], 10))[s.ok]);
    setSent({ ...s, accepted });
    if (accepted) saveNote(s.id, note);
    else setDeclined((all) => [...all, key(s.route)]);
  };
  const submit = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!units) return setProblem('Enter an amount above $0, such as 40 or 40.50.');
    if (!route) return;
    setSent(null);
    await run('encrypting', async (onStep) => {
      const s = { ...(await pay(session, route.people, units, onStep)), amount: units, route };
      setSent(s);
      await read(s, onStep);
    });
    refresh();
  };

  if (step) {
    const using = sent?.route ?? route;
    return (
      <section className="flow">
        <h1>Paying {label(to!)} {units ? usdc(units) : ''}</h1>
        {using && <Way route={using} label={label} moving />}
        <Stages all={['encrypting', 'confirming', 'sending', 'reading']} now={step} />
      </section>
    );
  }
  if (sent) {
    const payee = label(sent.route.people.at(-1)!);
    const first = sent.route.people[0]!;
    const again = () => { setSent(null); setProblem(null); };
    return (
      <section className="flow result" aria-live="polite">
        {sent.accepted === undefined ? (
          <>
            <h1>Sent, but not read yet</h1>
            <p>The payment reached the network, but we couldn’t read whether it was accepted. Don’t send it again until you know.</p>
            <Problem text={problem} />
            <button type="button" className="primary block" onClick={() => run('reading', (on) => read(sent, on))}>Read the result</button>
          </>
        ) : sent.accepted ? (
          <>
            <span className="seal yes"><Check aria-hidden="true" /></span>
            <h1>You paid {payee}</h1>
            <p className="figure">{usdc(sent.amount)}</p>
            <Way route={sent.route} label={label} />
            <p>{first === to ? `This is now between you and ${payee}.` : `You’ll settle this with ${label(first)}, not with ${payee}.`}</p>
            <div className="stack tight">
              <a className="button primary block" href="#/home">Done</a>
              <a className="button block" href={linkTo({ page: 'person', address: first })}>See what’s between you and {label(first)}</a>
            </div>
          </>
        ) : (
          <>
            <span className="seal no"><X aria-hidden="true" /></span>
            <h1>That didn’t go through</h1>
            <p>There isn’t enough room on this route for {usdc(sent.amount)}. Nothing moved. To anyone outside this route, it looks the same as a payment that worked.</p>
            <Problem text={problem} />
            <div className="stack tight">
              {route ? <button type="button" className="primary block" onClick={() => submit()}>Try {wayName(route, label)}</button>
                : <button type="button" className="primary block" onClick={() => { setDeclined([]); again(); setText(''); }}>Try a smaller amount</button>}
              {route && <button type="button" className="block" onClick={() => { setDeclined([]); again(); setText(''); }}>Change the amount</button>}
            </div>
          </>
        )}
        <a className="fine" href={`${EXPLORER}/tx/${sent.hash}`} target="_blank" rel="noreferrer">What the public sees</a>
      </section>
    );
  }

  if (!to) {
    return (
      <section className="flow">
        <div className="stack tight">
          <h1>Who are you paying?</h1>
          <p>You pay with your friends’ trust, not with money in your wallet. You’ll owe the friend who vouches for you, and settle up with them later.</p>
        </div>
        <Picker onPick={setTo} />
      </section>
    );
  }
  const known = people?.some((p) => p.address === to);
  return (
    <section className="flow">
      <form className="stack" onSubmit={submit}>
        <div className="asking">
          <Avatar address={to} name={names[to] ?? (to === link.to ? link.name : undefined)} size="l" />
          <h1>Pay {label(to)}</h1>
          {link.to === to && link.name && !names[to] ? (
            <p>They chose the name “{link.name}” themselves. Check with them that their address ends in {to.slice(-4)}. <button type="button" className="link" onClick={() => rename(to, link.name!)}>Save this name</button></p>
          ) : <p className="whole">{to}</p>}
          {!link.to && <button type="button" className="link" onClick={() => setTo(null)}>Pay someone else</button>}
        </div>
        {to === me ? <p className="problem">This is your own payment link. Send it to the person who’s paying you.</p> : (
          <>
            <AmountInput label="Amount" value={text} onChange={setText} focus={!link.amount} />
            <label className="field"><span>What it’s for <small>Only you see this</small></span><input maxLength={80} autoComplete="off" value={note} onChange={(e) => setNote(e.target.value)} /></label>
            {routeProblem ? <><Problem text={routeProblem} /><button type="button" className="block" onClick={() => setLook((n) => n + 1)}>Look again</button></>
              : !routes ? <p className="finding" role="status"><Spinner /> Finding a way to {label(to)}…</p>
              : !route ? (
                <div className="notice">
                  <strong>No way to reach {label(to)} yet</strong>
                  <p>{known ? 'Nobody between you has vouched yet.' : 'Nobody you know is connected to them, up to four people away.'} Ask them, or a friend you share, to vouch for you.</p>
                  <button type="button" className="block" onClick={() => setSharing(true)}>Ask for a vouch</button>
                </div>
              ) : (
                <div className="route">
                  <Way route={route} label={label} />
                  <p className="meaning"><strong>No money leaves your wallet now.</strong> {meaning()}</p>
                  {route.needsDebt > 0 && <p className="fine">Someone on this route hasn’t vouched for the person before them, so it only works if they already owe them.</p>}
                  {open.length > 1 && (choosing ? (
                    <fieldset>
                      <legend>Other ways to reach {label(to)}</legend>
                      {open.map((r) => (
                        <label key={key(r)}><input type="radio" name="route" checked={r === route} onChange={() => { setPicked(key(r)); setChoosing(false); }} /> {wayName(r, label)}</label>
                      ))}
                    </fieldset>
                  ) : <button type="button" className="link" onClick={() => setChoosing(true)}>Change route</button>)}
                </div>
              )}
            <Problem text={problem} />
            {attempts?.left === 0 ? <p className="problem">You’ve used all {attempts.max} payment attempts for now. You get more within a day.</p>
              : attempts && attempts.left <= 5 ? <p className="fine">{attempts.left} of {attempts.max} payment attempts left today.</p> : null}
            {routes?.length !== 0 && <button className="primary block" disabled={!route || attempts?.left === 0}>Pay {units ? usdc(units) : ''}</button>}
          </>
        )}
      </form>
      {sharing && <ShareSheet onClose={() => setSharing(false)} />}
    </section>
  );
}

const wayName = (r: Route, label: (a: Address) => string) =>
  r.people.length === 1 ? 'paying directly' : `going through ${r.people.slice(0, -1).map(label).join(', then ')}`;

/** The people a payment passes through, overlapping where they know each other. */
function Way({ route, label, moving }: { route: Route; label: (a: Address) => string; moving?: boolean }) {
  const { me } = useStore();
  const everyone = [me, ...route.people];
  return (
    <ol className={moving ? 'way moving' : 'way'} aria-label={`You, ${wayName(route, label)}`}>
      {everyone.map((a) => (
        <li key={a}><Avatar address={a} name={a === me ? 'You' : label(a).startsWith('0x') ? undefined : label(a)} /><span>{a === me ? 'You' : label(a)}</span></li>
      ))}
    </ol>
  );
}

function Picker({ onPick }: { onPick: (a: Address) => void }) {
  const { me, people, nameOf, names, isHidden } = useStore();
  const [text, setText] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const typed = text.trim();
  const shown = useMemo(() => {
    const q = typed.toLowerCase();
    return (people ?? []).filter((p) => (q ? nameOf(p.address).toLowerCase().includes(q) || p.address.toLowerCase().includes(q) : !isHidden(p)));
  }, [people, typed, nameOf, isHidden]);
  const next = (e: FormEvent) => {
    e.preventDefault();
    if (!isAddress(typed)) return shown.length === 1 && typed ? onPick(shown[0]!.address) : setProblem('Pick someone below, or paste a full wallet address. It starts with 0x and has 42 characters.');
    if (getAddress(typed) === me) return setProblem('That’s your own address.');
    onPick(getAddress(typed));
  };
  return (
    <form className="stack" onSubmit={next}>
      <label className="field"><span>Name or wallet address</span><input autoFocus spellCheck={false} autoComplete="off" value={text} onChange={(e) => { setText(e.target.value); setProblem(null); }} /></label>
      <Problem text={problem} />
      {shown.length > 0 && (
        <ul className="rows">
          {shown.slice(0, 8).map((p) => (
            <li key={p.address}><button type="button" className="row" onClick={() => onPick(p.address)}><Avatar address={p.address} name={names[p.address]} /><span className="row-main"><strong>{nameOf(p.address)}</strong>{names[p.address] && <small>{shortAddress(p.address)}</small>}</span></button></li>
          ))}
        </ul>
      )}
      {(isAddress(typed) || !shown.length) && <button className="primary block">Continue</button>}
    </form>
  );
}
