import { Check, ReceiptText, X } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { getAddress, isAddress, type Address } from 'viem';
import { parseUsdc, plain, shortAddress, usdc } from '../format.ts';
import { linkTo, type Route as Page } from '../router.ts';
import { AmountInput, Avatar, Problem, Sheet, Spinner, Stages, useTask, type Stage } from '../ui/kit.tsx';
import { pay, payNow, readRoutes, type SentPayment } from '../vouch/contract.ts';
import type { Entry } from '../vouch/history.ts';
import { pickBridges, type Bridge, type Route } from '../vouch/routes.ts';
import { early, earlyForToken, reveal } from '../zama/client.ts';
import { CUSDC, EXPLORER, VOUCH } from '../zama/config.ts';
import { explain } from '../zama/explain.ts';
import { AddMoney } from './AddMoney.tsx';
import { Bridges } from './Bridges.tsx';
import { ShareLink } from './share.tsx';
import { REFRESH_EVERY, standing, useStore } from './store.tsx';
import { useEarlyEncryption } from './useEarlyEncryption.ts';

const MAX_SHOWN = 5;
const key = (r: Route) => r.people.join();

interface Sent extends SentPayment {
  amount: bigint;
  route: Route;
  /** Undefined until the payer decrypts it. */
  accepted?: boolean;
}

/** A payment made from this wallet's balance. */
interface PaidNow {
  entry: Entry;
  /** What arrived. Undefined until the payer decrypts it. */
  arrived?: bigint;
}

export function Pay({ link }: { link: Extract<Page, { page: 'pay' }> }) {
  const { session, me, people, amount, balance, names, nameOf, rename, attempts, saveNote, refresh, unlock, notify, keep, isHidden } = useStore();
  const [to, setTo] = useState<Address | null>(link.to ?? null);
  const [text, setText] = useState(link.amount ? plain(link.amount) : '');
  const [note, setNote] = useState(link.note ?? '');
  const [routes, setRoutes] = useState<Route[] | null>(null);
  const [bridges, setBridges] = useState<Bridge[]>([]);
  /** Paying straight from the balance rather than on friends' trust. Only the user changes this, so a button never changes its meaning under a finger. */
  const [now, setNow] = useState(false);
  const [routeProblem, setRouteProblem] = useState<string | null>(null);
  const [look, setLook] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [declined, setDeclined] = useState<string[]>([]);
  const [sent, setSent] = useState<Sent | null>(null);
  const [paid, setPaid] = useState<PaidNow | null>(null);
  const [sheet, setSheet] = useState<'money' | 'receipt' | null>(null);
  const { step, problem, setProblem, run } = useTask<Stage>();
  const units = parseUsdc(text);
  const short = now && units !== null && balance !== undefined && balance < units;
  useEarlyEncryption(session, sent || paid || short ? '' : text, now ? earlyForToken : early);

  useEffect(() => {
    if (!to || to === me) return;
    let current = true;
    setRoutes(null);
    setRouteProblem(null);
    setPicked(null);
    setDeclined([]);
    readRoutes(me, to).then(
      (found) => { if (!current) return; setRoutes(found.routes.slice(0, MAX_SHOWN)); setBridges(found.bridges); },
      (e) => { if (current) setRouteProblem(explain(e)); },
    );
    // Someone may pick another person before the answer arrives.
    return () => { current = false; };
  }, [to, me, look]);

  // Someone may be vouching right now, at the same counter, so this keeps looking.
  const stuck = routes?.length === 0;
  useEffect(() => {
    if (!stuck || !to) return;
    let current = true;
    const timer = setInterval(() => {
      if (document.hidden) return;
      readRoutes(me, to).then((found) => {
        if (!current) return;
        setBridges(found.bridges);
        if (!found.routes.length) return;
        setRoutes(found.routes.slice(0, MAX_SHOWN));
        notify('You’re connected now, so you can pay later');
      }, () => {});
    }, REFRESH_EVERY);
    return () => { current = false; clearInterval(timer); };
  }, [stuck, to, me, notify]);

  const open = routes?.filter((r) => !declined.includes(key(r))) ?? [];
  const route = open.find((r) => key(r) === picked) ?? open[0];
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
  const readNow = async (entry: Entry, onStep: (x: Stage) => void) => {
    onStep('reading');
    await unlock();
    const arrived = (await reveal(session, [{ handle: entry.amount, contract: CUSDC }], 10))[entry.amount] as bigint;
    setPaid({ entry, arrived });
    if (arrived) saveNote(entry.id, note);
  };
  const submitNow = async () => {
    await run('checking', async (onStep) => {
      const entry = await payNow(session, to!, units!, onStep);
      setPaid({ entry });
      keep([entry]);
      await readNow(entry, onStep);
    });
    refresh();
  };
  const submit = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!units) return setProblem('Enter an amount above $0, such as 40 or 40.50.');
    if (now) return submitNow();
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
        {now ? <p className="lead">Straight from your balance</p> : using && <Way route={using} label={label} moving />}
        <Stages all={[...(now ? ['checking' as const] : []), 'encrypting', 'confirming', 'sending', 'reading']} now={step} />
      </section>
    );
  }
  if (paid) {
    const { entry, arrived } = paid;
    const payee = label(to!);
    return (
      <section className="flow result" aria-live="polite">
        {arrived === undefined ? (
          <>
            <h1>Sent, but not read yet</h1>
            <p>The payment reached the network, but we couldn’t read how much arrived. Don’t send it again until you know.</p>
            <Problem text={problem} />
            <button type="button" className="primary block" onClick={() => run('reading', (on) => readNow(entry, on))}>Read the result</button>
          </>
        ) : arrived > 0n ? (
          <>
            <span className="seal yes"><Check aria-hidden="true" /></span>
            <h1>You paid {payee}</h1>
            <p className="figure">{usdc(arrived)}</p>
            <p>It went straight from your balance, so you don’t owe anyone. Only you and {payee} can see how much.</p>
            <div className="stack tight">
              <a className="button primary block" href="#/home">Done</a>
              <button type="button" className="block" onClick={() => setSheet('receipt')}><ReceiptText aria-hidden="true" /> Show a receipt</button>
            </div>
          </>
        ) : (
          <>
            <span className="seal no"><X aria-hidden="true" /></span>
            <h1>That didn’t go through</h1>
            <p>Your balance was too low when it arrived, so nothing moved.</p>
            <button type="button" className="primary block" onClick={() => setPaid(null)}>Try again</button>
          </>
        )}
        <a className="fine" href={`${EXPLORER}/tx/${entry.hash}`} target="_blank" rel="noreferrer">What the public sees</a>
        {sheet === 'receipt' && (
          <Sheet title={`A receipt for ${payee}`} onClose={() => setSheet(null)}>
            <p>{payee} sees this payment by itself while Vouch is open. If it was closed, let them scan or open this.</p>
            <ShareLink route={{ page: 'receipt', hash: entry.hash! }} message="I paid you on Vouch. Here’s the receipt." label={`Code for a receipt that only you and ${payee} can read`} />
          </Sheet>
        )}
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
              <button type="button" className="block" onClick={() => { setDeclined([]); again(); setNow(true); }}>Pay now from your balance</button>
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
          <p>Pay later on your friends’ trust, or pay now from your balance. Either way, only the people involved can see how much.</p>
        </div>
        <Picker onPick={setTo} />
      </section>
    );
  }
  const knows = (a: Address) => Boolean(names[a]) || (people ?? []).some((p) => p.address === a && !isHidden(p));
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
            <div className="switch wide" role="group" aria-label="When to pay">
              <button type="button" aria-pressed={!now} onClick={() => setNow(false)}>Pay later</button>
              <button type="button" aria-pressed={now} onClick={() => setNow(true)}>Pay now</button>
            </div>
            {now ? (
              <div className="route">
                <p className="meaning"><strong>{units ? usdc(units) : 'The money'} leaves your balance now.</strong> It goes straight to {label(to)}, so you won’t owe anyone. Only the two of you can see how much.</p>
                {balance !== undefined && <p className="fine">You have {usdc(balance)}{short ? ', which isn’t enough' : ''}.</p>}
              </div>
            ) : routeProblem ? <><Problem text={routeProblem} /><button type="button" className="block" onClick={() => setLook((n) => n + 1)}>Look again</button></>
              : !routes ? <p className="finding" role="status"><Spinner /> Finding a way to {label(to)}…</p>
              : stuck ? <Bridges bridges={pickBridges(bridges, me, to, knows)} to={to} label={label} onPayNow={() => setNow(true)} />
              : route && (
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
            {now ? (short ? <button type="button" className="primary block" onClick={() => setSheet('money')}>Add test USDC</button> : <button className="primary block">Pay {units ? usdc(units) : ''} now</button>) : (
              <>
                {attempts?.left === 0 ? <p className="problem">You’ve used all {attempts.max} payment attempts for now. You get more within a day.</p>
                  : attempts && attempts.left <= 5 ? <p className="fine">{attempts.left} of {attempts.max} payment attempts left today.</p> : null}
                {!stuck && <button className="primary block" disabled={!route || attempts?.left === 0}>Pay {units ? usdc(units) : ''}</button>}
              </>
            )}
          </>
        )}
      </form>
      {sheet === 'money' && short && <AddMoney missing={units - balance} onClose={() => setSheet(null)} />}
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
