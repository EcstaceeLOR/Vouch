import { ArrowUpRight, Bell, Pencil } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import type { Address } from 'viem';
import { parseUsdc, plain, shortAddress, usdc } from '../format.ts';
import { linkTo, shareable } from '../router.ts';
import { AmountInput, Avatar, CopyButton, Cover, Problem, Sheet, Stages, useTask, type Stage } from '../ui/kit.tsx';
import { happened } from '../vouch/asks.ts';
import { setLimit, type Person } from '../vouch/contract.ts';
import { concerns } from '../vouch/history.ts';
import { early } from '../zama/client.ts';
import { byDay, EntryRow, Gauge, RowsLoading } from './bits.tsx';
import { RepayPlan, RepaySheets, useDebt, type Repay } from './Repay.tsx';
import { matters, useStore } from './store.tsx';
import { useEarlyEncryption } from './useEarlyEncryption.ts';

export function PersonPage({ address }: { address: Address }) {
  const { session, people, nameOf, names } = useStore();
  const person = people?.find((p) => p.address === address);
  const name = nameOf(address);
  // Zero is worth having ready, because it's what stops new credit.
  useEffect(() => { if (person?.youVouch) early.prepare(session, 0n); }, [person?.youVouch]);

  if (people === null) return <RowsLoading />;
  if (!person) {
    return (
      <div className="empty big">
        <Avatar address={address} name={names[address]} size="l" />
        <h1>{name}</h1>
        <p>You and {name} aren’t connected yet.</p>
        <a className="button primary" href={linkTo({ page: 'vouch', to: address })}>Vouch for them</a>
      </div>
    );
  }

  return <Known person={person} name={name} />;
}

function Known({ person, name }: { person: Person; name: string }) {
  const { session, timeline, amount, names, access, isHidden, hide } = useStore();
  const [open, setOpen] = useState<'limit' | 'stop' | 'name' | null>(null);
  const [repay, setRepay] = useState<Repay>(null);
  const { address } = person;
  const debt = useDebt(person);
  const { s } = debt;
  const between = timeline?.filter((e) => concerns(e, session.address, address)) ?? [];
  const vouching = person.youVouch && s.limit !== 0n;
  const close = () => setOpen(null);

  return (
    <>
      <header className="who">
        <Avatar address={address} name={names[address]} size="l" />
        <div>
          <h1>{name}</h1>
          <div className="inline">
            <CopyButton text={address} label={shortAddress(address)} className="link" />
            <button type="button" className="link" onClick={() => setOpen('name')}><Pencil aria-hidden="true" /> {names[address] ? 'Rename' : 'Add a name'}</button>
          </div>
        </div>
        <a className="button primary" href={linkTo({ page: 'pay', to: address })}><ArrowUpRight aria-hidden="true" /> Pay</a>
      </header>

      <section className="standing">
        {debt.side === undefined ? (
          <>
            <h2>Between you</h2>
            <p className="figure"><Cover wide /></p>
            {access === 'open' ? <p className="fine" role="status">Updating…</p> : access === 'locked' && <p>Unlock your numbers above to see this, set a deadline or settle up.</p>}
          </>
        ) : debt.side === null ? <><h2>Between you</h2><p className="figure">Settled up</p></> : (
          <>
            <h2>{debt.side === 'owed' ? `${name} owes you` : `You owe ${name}`}</h2>
            <p className={debt.side === 'owed' ? 'figure in' : 'figure out'}>{usdc(debt.units)}</p>
            {debt.remindedAt && <p>{debt.side === 'owed' ? 'You reminded them' : `${name} reminded you`} {happened(debt.remindedAt)}.</p>}
            <div className="inline">
              {debt.side === 'owing' ? <button type="button" className="primary" onClick={() => setRepay('settle')}>Settle up</button> : (
                <><button type="button" onClick={() => setRepay('remind')}><Bell aria-hidden="true" /> Remind</button><button type="button" onClick={() => setRepay('cash')}>They paid me another way</button></>
              )}
            </div>
          </>
        )}
      </section>

      {debt.side && <RepayPlan person={person} name={name} debt={debt} onOpen={setRepay} />}

      <div className="columns even">
        <section className="card pad">
          <h2>Your limit for {name}</h2>
          {vouching ? (
            <>
              <p className="figure small">{s.limit === undefined ? <Cover wide /> : usdc(s.limit)}</p>
              {s.limit !== undefined && s.known && (
                <><Gauge used={s.owesYou!} limit={s.limit} /><p className="fine">{usdc(s.limit > s.owesYou! ? s.limit - s.owesYou! : 0n)} left. Only you can see this limit.</p></>
              )}
              <div className="inline">
                <button type="button" onClick={() => setOpen('limit')}>Change limit</button>
                <button type="button" onClick={() => setOpen('stop')}>Stop vouching</button>
              </div>
            </>
          ) : (
            <>
              <p>You’re not vouching for {name}, so they can’t owe you anything new.</p>
              <button type="button" onClick={() => setOpen('limit')}>Vouch for {name}</button>
            </>
          )}
        </section>
        <section className="card pad">
          <h2>Their limit for you</h2>
          {person.theyVouch ? (
            <><p className="figure small"><Cover wide sealed label="Hidden from you" /></p><p className="fine">{name} has set a limit for you. Only they can see it, and you can’t tell if it changes.</p></>
          ) : (
            <><p>{name} hasn’t vouched for you, so payments can’t go through them on credit.</p>
              <CopyButton text={shareable({ page: 'vouch', to: session.address, name: names[session.address] })} label="Copy a link asking them" /></>
          )}
        </section>
      </div>

      {between.length > 0 && (
        <section>
          <header className="head"><h2>What happened between you</h2></header>
          {byDay(between).map(([day, list]) => <div key={day}><h3 className="day">{day}</h3><ul className="rows">{list.map((e) => <EntryRow key={e.id} entry={e} />)}</ul></div>)}
        </section>
      )}

      {s.known && !matters(person, amount) && (
        <p className="fine">
          {isHidden(person) ? <>{name} is hidden from your list. <button type="button" className="link" onClick={() => hide(address, false)}>Show them again</button></>
            : <>Don’t know them? <button type="button" className="link" onClick={() => hide(address, true)}>Hide them from your list</button></>}
        </p>
      )}

      {open === 'limit' && <LimitSheet person={person} name={name} limit={s.limit} onClose={close} />}
      {open === 'stop' && <StopSheet address={address} name={name} debt={s.owesYou} onClose={close} />}
      <RepaySheets person={person} open={repay} onClose={() => setRepay(null)} />
      {open === 'name' && <NameSheet address={address} onClose={close} />}
    </>
  );
}

const WRITE: Stage[] = ['encrypting', 'confirming', 'sending'];
const BAD_AMOUNT = 'Enter an amount above $0, such as 40 or 40.50.';

function LimitSheet({ person, name, limit, onClose }: { person: Person; name: string; limit: bigint | undefined; onClose: () => void }) {
  const { session, notify, refresh } = useStore();
  const vouching = person.youVouch && limit !== 0n;
  const [text, setText] = useState(limit ? plain(limit) : '');
  const { step, busy, problem, setProblem, run } = useTask<Stage>();
  useEarlyEncryption(session, text);

  const save = async (units: bigint) => {
    if (!(await run('encrypting', async (on) => { await setLimit(session, person.address, units, on); await refresh(); }))) return;
    notify(`Your limit for ${name} is now ${usdc(units)}`);
    onClose();
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const units = parseUsdc(text);
    units ? save(units) : setProblem(BAD_AMOUNT);
  };
  return (
    <Sheet title={vouching ? 'Change limit' : `Vouch for ${name}`} busy={busy} onClose={onClose}>
      {step ? <Stages all={WRITE} now={step} /> : (
        <form className="stack" onSubmit={submit}>
          <AmountInput label={`The most ${name} can owe you`} value={text} onChange={setText} focus />
          <p>This is also the most you could lose if they never pay you back. Everyone can see that you made a change, but not what it was.</p>
          <Problem text={problem} />
          <button className="primary block">Save limit</button>
        </form>
      )}
    </Sheet>
  );
}

function StopSheet({ address, name, debt, onClose }: { address: Address; name: string; debt: bigint | undefined; onClose: () => void }) {
  const { session, notify, refresh } = useStore();
  const { step, busy, problem, run } = useTask<Stage>();
  const stop = async () => {
    if (!(await run('encrypting', async (on) => { await setLimit(session, address, 0n, on); await refresh(); }))) return;
    notify(`You stopped vouching for ${name}`);
    onClose();
  };
  return (
    <Sheet title={`Stop vouching for ${name}?`} busy={busy} onClose={onClose}>
      {step ? <Stages all={WRITE} now={step} /> : (
        <div className="stack">
          <p>They can’t owe you anything new. {debt ? `The ${usdc(debt)} they already owe you stays.` : 'Anything they already owe you stays.'}</p>
          <p>Everyone can see that you changed something, but not that you stopped. {name} isn’t told either. You can vouch for them again at any time.</p>
          <Problem text={problem} />
          <button type="button" className="primary block" onClick={stop}>Stop vouching</button>
        </div>
      )}
    </Sheet>
  );
}

function NameSheet({ address, onClose }: { address: Address; onClose: () => void }) {
  const { names, rename } = useStore();
  const [text, setText] = useState(names[address] ?? '');
  return (
    <Sheet title="Name this person" onClose={onClose}>
      <form className="stack" onSubmit={(e) => { e.preventDefault(); rename(address, text); onClose(); }}>
        <label className="field"><span>Name</span><input autoFocus maxLength={40} value={text} onChange={(e) => setText(e.target.value)} /></label>
        <p className="fine">Saved on this device only.</p>
        <button className="primary block">Save name</button>
      </form>
    </Sheet>
  );
}
