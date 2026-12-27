import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { getAddress, isAddress, type Address, type Hex } from 'viem';
import { Covered } from './Covered.tsx';
import { parseUsdc, shortAddress, usdc } from './format.ts';
import { AmountField, AmountForm, Problem, Progress, useAction, useEarlyEncryption, Waiting } from './ui.tsx';
import { readPeople, recordCash, setLimit, settle, type Person, type Step } from './vouch/contract.ts';
import { useNames } from './vouch/names.ts';
import { earlyForToken, reveal, type Session } from './zama/client.ts';

export function People({ session }: { session: Session }) {
  const { names, nameOf, rename } = useNames();
  const { busy, problem, setProblem, run } = useAction();
  const [people, setPeople] = useState<Person[] | null>(null);
  const [values, setValues] = useState<Record<Hex, bigint | boolean> | null>(null);
  const [step, setStep] = useState<Step | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const load = useCallback(async () => setPeople(await readPeople(session.address)), [session.address]);
  useEffect(() => { run('load', load); }, [run, load]);

  /** Returns whether it worked, so the form knows if it can be cleared. */
  const change = async (person: Address, message: string, work: () => Promise<void>) => {
    let worked = false;
    setDone(null);
    await run(person, async () => {
      try {
        await work();
        worked = true;
        setDone(message);
        // The numbers on screen are out of date now, so cover everything again.
        setValues(null);
        await load();
      } finally {
        setStep(null);
      }
    });
    return worked;
  };

  const show = (handle: Hex, label: string, zero?: string) => {
    const value = values?.[handle];
    const known = typeof value === 'bigint';
    return <Covered show={known} label={label}>{known && (value === 0n && zero ? zero : usdc(value))}</Covered>;
  };

  const mine = people?.filter((p) => p.youVouch) ?? [];
  const theirs = people?.filter((p) => p.theyVouch) ?? [];

  return (
    <>
      <NewVouch
        disabled={busy !== null}
        onInvalid={setProblem}
        session={session}
        onSubmit={async (friend, name, limit) => {
          if (name.trim()) rename(friend, name);
          return change(friend, `You now vouch for ${name.trim() || nameOf(friend)}. Only you can see the limit.`, () => setLimit(session, friend, limit, setStep));
        }}
      />
      <div className="feedback">
        <Progress step={step} />
        <Problem text={problem} />
        {done && <p className="done" role="status">{done}</p>}
      </div>

      <section className="panel">
        <div className="panel-head">
          <h2>People you vouch for</h2>
          {people && people.length > 0 && (
            values ? (
              <button onClick={() => setValues(null)}>Hide amounts</button>
            ) : (
              <button
                disabled={busy !== null}
                onClick={() => run('reveal', async () => setValues(await reveal(session, people.flatMap((p) => [p.yourLimit, p.owesYou, p.youOwe]), 5)))}
              >
                {busy === 'reveal' ? <Waiting text="Decrypting" /> : 'Reveal amounts'}
              </button>
            )
          )}
        </div>
        {mine.length ? (
          <>
            <ul className="rows">
              {mine.map((p) => (
                <VouchRow
                  key={p.address}
                  session={session}
                  name={nameOf(p.address)}
                  address={p.address}
                  limit={show(p.yourLimit, 'Your limit', 'Vetoed')}
                  owes={show(p.owesYou, 'What they owe you')}
                  vetoed={values?.[p.yourLimit] === 0n}
                  disabled={busy !== null}
                  onInvalid={setProblem}
                  onLimit={(limit) => change(p.address, limit === 0n
                    ? `${nameOf(p.address)} can’t get new credit from you. To everyone else, this looks like any other limit change.`
                    : `Your limit for ${nameOf(p.address)} is updated.`, () => setLimit(session, p.address, limit, setStep))}
                  onCash={(amount) => change(p.address, `Cash recorded. ${nameOf(p.address)} owes you less now.`, () => recordCash(session, p.address, amount, setStep))}
                />
              ))}
            </ul>
            <p>A veto stops new credit at once. It doesn’t erase what someone already owes you.</p>
          </>
        ) : (
          <p>{people ? 'Nobody yet. Vouch for someone above to let them pay through you.' : busy === 'load' ? 'Loading…' : 'Your list didn’t load.'}</p>
        )}
        {!people && busy !== 'load' && <button onClick={() => run('load', load)}>Try again</button>}
      </section>

      {people && (
        <section className="panel">
          <h2>People who vouch for you</h2>
          {theirs.length ? (
            <ul className="rows">
              {theirs.map((p) => {
                const debt = values?.[p.youOwe];
                return (
                  <OweRow
                    key={p.address}
                    session={session}
                    name={nameOf(p.address)}
                    named={p.address in names}
                    address={p.address}
                    owe={show(p.youOwe, 'What you owe')}
                    debt={typeof debt === 'bigint' ? debt : null}
                    disabled={busy !== null}
                    onInvalid={setProblem}
                    onSettle={(amount) => change(p.address, `Paid ${nameOf(p.address)}. If you sent more than you owed, the rest came back to you.`, () => settle(session, p.address, amount, setStep))}
                  />
                );
              })}
            </ul>
          ) : (
            <p>Nobody yet. Send your address to someone who trusts you, so they can vouch for you: <span className="address">{session.address}</span></p>
          )}
        </section>
      )}
    </>
  );
}

function NewVouch({ session, disabled, onSubmit, onInvalid }: {
  session: Session;
  disabled: boolean;
  onSubmit: (friend: Address, name: string, limit: bigint) => Promise<boolean>;
  onInvalid: (text: string | null) => void;
}) {
  const [address, setAddress] = useState('');
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  useEarlyEncryption(session, amount);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const limit = parseUsdc(amount);
    if (!isAddress(address.trim())) return onInvalid('Enter a full wallet address. It starts with 0x and has 42 characters.');
    const friend = getAddress(address.trim());
    if (friend === session.address) return onInvalid('That’s your own address. Enter someone else’s.');
    if (!limit) return onInvalid('Enter a limit above $0, such as 50 or 50.25.');
    if (await onSubmit(friend, name, limit)) {
      setAddress('');
      setName('');
      setAmount('');
    }
  };

  return (
    <form className="panel" onSubmit={submit}>
      <h2>Vouch for someone</h2>
      <p>Set the most you’re willing to be owed. If they don’t repay, you could lose up to this amount.</p>
      <div className="fields">
        <div className="wide">
          <label htmlFor="friend">Wallet address</label>
          <input id="friend" autoComplete="off" spellCheck={false} placeholder="0x…" value={address} disabled={disabled} onChange={(e) => setAddress(e.target.value)} />
        </div>
        <div>
          <label htmlFor="nickname">Nickname (optional)</label>
          <input id="nickname" autoComplete="off" maxLength={40} value={name} disabled={disabled} aria-describedby="nickname-note" onChange={(e) => setName(e.target.value)} />
          <small id="nickname-note">Saved only on this device</small>
        </div>
        <div>
          <label htmlFor="limit">Limit</label>
          <AmountField id="limit" value={amount} disabled={disabled} onChange={setAmount} />
          <small>Encrypted, so only you can see it</small>
        </div>
      </div>
      <button className="primary" disabled={disabled}>Vouch</button>
    </form>
  );
}

function VouchRow({ session, name, address, limit, owes, vetoed, disabled, onLimit, onCash, onInvalid }: {
  session: Session;
  name: string;
  address: Address;
  limit: ReactNode;
  owes: ReactNode;
  vetoed: boolean;
  disabled: boolean;
  onLimit: (limit: bigint) => Promise<boolean>;
  onCash: (amount: bigint) => Promise<boolean>;
  onInvalid: (text: string | null) => void;
}) {
  const [open, setOpen] = useState<'limit' | 'cash' | null>(null);
  const form = { session, disabled, onInvalid, onClose: () => setOpen(null) };

  return (
    <li>
      <div>
        <strong>{name}</strong>
        {name !== shortAddress(address) && <small>{shortAddress(address)}</small>}
      </div>
      <dl className="amounts">
        <div><dt>Your limit</dt><dd>{limit}</dd></div>
        <div><dt>Owes you</dt><dd>{owes}</dd></div>
      </dl>
      {open === 'limit' && <AmountForm {...form} id={`limit-${address}`} label={`New limit for ${name}`} action="Save" onSubmit={onLimit} />}
      {open === 'cash' && <AmountForm {...form} id={`cash-${address}`} label={`Cash ${name} paid you`} action="Record" onSubmit={onCash} />}
      {!open && (
        <div className="wallets">
          <button disabled={disabled} aria-label={`Change limit for ${name}`} onClick={() => setOpen('limit')}>Change limit</button>
          <button disabled={disabled} aria-label={`Record cash from ${name}`} onClick={() => setOpen('cash')}>Record cash</button>
          <button disabled={disabled || vetoed} aria-label={`Veto ${name}`} onClick={() => onLimit(0n)}>Veto</button>
        </div>
      )}
    </li>
  );
}

function OweRow({ session, name, named, address, owe, debt, disabled, onSettle, onInvalid }: {
  session: Session;
  name: string;
  named: boolean;
  address: Address;
  owe: ReactNode;
  /** Null until revealed. */
  debt: bigint | null;
  disabled: boolean;
  onSettle: (amount: bigint) => Promise<boolean>;
  onInvalid: (text: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <li>
      <div>
        <strong>{name}</strong>
        <small>{named && `${shortAddress(address)}. `}Their limit for you is hidden, even from you.</small>
      </div>
      <dl className="amounts">
        <div><dt>You owe</dt><dd>{owe}</dd></div>
      </dl>
      {open ? (
        <AmountForm
          id={`settle-${address}`}
          label={`Pay ${name} in confidential USDC`}
          action="Settle"
          session={session}
          using={earlyForToken}
          initial={debt ? usdc(debt).replace(/[$,]/g, '') : ''}
          disabled={disabled}
          onSubmit={onSettle}
          onInvalid={onInvalid}
          onClose={() => setOpen(false)}
        />
      ) : (
        <button disabled={disabled || debt === 0n} aria-label={`Settle with ${name}`} onClick={() => setOpen(true)}>Settle</button>
      )}
    </li>
  );
}
