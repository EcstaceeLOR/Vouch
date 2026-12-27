import { useCallback, useEffect, useRef, useState } from 'react';
import type { Address, Hex } from 'viem';
import { Covered } from './Covered.tsx';
import { usdc } from './format.ts';
import { Problem, useAction, Waiting } from './ui.tsx';
import { countPayments, readPayments, type Payment } from './vouch/contract.ts';
import { useNames } from './vouch/names.ts';
import { reveal, type Session } from './zama/client.ts';

const PAGE = 100;
const PUBLIC_SHOWN = 6;
const CHECK_EVERY = 8_000;

const when = (at: number) => new Date(at * 1000).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const through = (hops: number) => (hops === 1 ? 'directly' : `through ${hops - 1} ${hops === 2 ? 'person' : 'people'}`);

export function History({ session }: { session: Session }) {
  const me = session.address;
  const { nameOf } = useNames();
  const { busy, problem, run } = useAction();
  /** Newest first, with no gaps. */
  const [payments, setPayments] = useState<Payment[] | null>(null);
  const [values, setValues] = useState<Record<Hex, bigint | boolean>>({});

  /** How many payments have been read. Null until the first load. */
  const read = useRef<number | null>(null);
  const load = useCallback(async () => {
    const count = await countPayments();
    const found = await readPayments(Math.max(0, count - PAGE), count);
    read.current = count;
    setPayments(found);
  }, []);
  useEffect(() => { run('load', load); }, [run, load]);

  // A seller waits on this page, so new payments appear by themselves.
  useEffect(() => {
    let checking = false;
    const timer = setInterval(async () => {
      if (checking || document.hidden || read.current === null) return;
      checking = true;
      try {
        const count = await countPayments();
        if (count > read.current) {
          const found = await readPayments(read.current, count);
          read.current = count;
          setPayments((all) => [...found, ...(all ?? [])]);
        }
      } catch { /* The next check tries again. */ } finally {
        checking = false;
      }
    }, CHECK_EVERY);
    return () => clearInterval(timer);
  }, []);

  const mine = payments?.filter((p) => p.payer === me || p.payee === me) ?? [];
  const oldest = payments?.at(-1)?.id ?? 0;
  const hidden = mine.filter((p) => values[p.ok] === undefined);

  return (
    <>
      <section className="panel">
        <div className="panel-head">
          <h2>Your payments</h2>
          {hidden.length > 0 && (
            <button
              className="primary"
              disabled={busy !== null}
              onClick={() => run('reveal', async () => {
                const found = await reveal(session, hidden.flatMap((p) => [p.ok, p.amount]), 8);
                setValues((all) => ({ ...all, ...found }));
              })}
            >
              {busy === 'reveal' ? <Waiting text="Decrypting" /> : 'Reveal results'}
            </button>
          )}
        </div>
        <p>Selling something? Wait until the payment says “Accepted” here before you hand it over.</p>
        {mine.length > 0 && (
          <ul className="rows">
            {mine.map((p) => <Mine key={p.id} payment={p} me={me} ok={values[p.ok]} amount={values[p.amount]} nameOf={nameOf} />)}
          </ul>
        )}
        {payments && mine.length === 0 && <p>No payments yet. When you pay someone or get paid, it shows up here.</p>}
        {!payments && (busy === 'load' ? <p role="status">Loading…</p> : <button onClick={() => run('load', load)}>Try again</button>)}
        {oldest > 0 && (
          <button
            disabled={busy !== null}
            onClick={() => run('older', async () => {
              const found = await readPayments(Math.max(0, oldest - PAGE), oldest);
              setPayments((all) => [...(all ?? []), ...found]);
            })}
          >
            {busy === 'older' ? 'Looking…' : 'Look further back'}
          </button>
        )}
        <Problem text={problem} />
      </section>

      {payments && payments.length > 0 && (
        <section className="panel">
          <h2>What everyone can see</h2>
          <p>The latest payments between anyone using Vouch. Who paid whom is public. The amount, and whether it was accepted, is not.</p>
          <ul className="rows">
            {payments.slice(0, PUBLIC_SHOWN).map((p) => (
              <li key={p.id}>
                <div>
                  <strong>{nameOf(p.payer)} to {nameOf(p.payee)}</strong>
                  <small>{when(p.at)}, {through(p.hops)}</small>
                </div>
                <dl className="amounts">
                  <div><dt>Amount</dt><dd><Covered show={false} label="Amount">{null}</Covered></dd></div>
                  <div><dt>Result</dt><dd><Covered show={false} label="Result">{null}</Covered></dd></div>
                </dl>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

/** Only says “paid” once that is certain, so a seller never mistakes an attempt for a payment. */
function title(sent: boolean, other: string, ok: bigint | boolean | undefined): string {
  if (ok === true) return sent ? `You paid ${other}` : `${other} paid you`;
  if (ok === false) return sent ? `You tried to pay ${other}` : `${other} tried to pay you`;
  return sent ? `You sent ${other} a payment` : `${other} sent you a payment`;
}

function Mine({ payment: p, me, ok, amount, nameOf }: {
  payment: Payment;
  me: Address;
  ok: bigint | boolean | undefined;
  amount: bigint | boolean | undefined;
  nameOf: (a: Address) => string;
}) {
  const sent = p.payer === me;
  const known = typeof ok === 'boolean';
  return (
    <li>
      <div>
        <strong>{title(sent, nameOf(sent ? p.payee : p.payer), ok)}</strong>
        <small>{when(p.at)}, {through(p.hops)}</small>
      </div>
      <dl className="amounts">
        {/* A declined payment moves nothing, and the contract doesn't keep the amount that was tried. */}
        {ok !== false && <div><dt>Amount</dt><dd><Covered show={typeof amount === 'bigint'} label="Amount">{typeof amount === 'bigint' && usdc(amount)}</Covered></dd></div>}
        <div><dt>Result</dt><dd><Covered show={known} label="Result">{ok ? 'Accepted' : 'Declined'}</Covered></dd></div>
      </dl>
    </li>
  );
}
