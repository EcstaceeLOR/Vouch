import { ArrowDownLeft, ArrowUpRight, Bell, CalendarDays, Pencil } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import type { Address } from 'viem';
import { parseUsdc, plain, shortAddress, usdc } from '../format.ts';
import { linkTo, shareable } from '../router.ts';
import { AmountInput, Avatar, CopyButton, Cover, Problem, Sheet, Stages, useTask, type Stage } from '../ui/kit.tsx';
import { canCollect, describeDue, happened, isLate, nameDay, opensAt, type LiveAgreement } from '../vouch/asks.ts';
import { recordCash, setLimit, settle, type Person } from '../vouch/contract.ts';
import { concerns } from '../vouch/history.ts';
import { early, earlyForToken } from '../zama/client.ts';
import { AddMoney } from './AddMoney.tsx';
import { DateSheet, RemindSheet } from './AskSheets.tsx';
import { AgreeSheet, CollectSheet, StopAgreementSheet, type Terms } from './CollectSheets.tsx';
import { byDay, EntryRow, Gauge, RowsLoading } from './bits.tsx';
import { matters, standing, useStore } from './store.tsx';
import { useEarlyEncryption } from './useEarlyEncryption.ts';

/** The last two keep what they were opened with. The live numbers are covered for a moment whenever they change. */
type Open = 'limit' | 'stop' | 'settle' | 'cash' | 'name' | 'date' | 'remind' | 'stopAgreement' | { agree: Terms } | { collect: LiveAgreement } | null;

export function PersonPage({ address }: { address: Address }) {
  const { session, people, mine, amount, nameOf, names, access, isHidden, hide, theyAsked, youAsked, theyAgreed, youAgreed } = useStore();
  const [open, setOpen] = useState<Open>(null);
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

  const s = standing(person, amount);
  const between = mine?.filter((e) => concerns(e, session.address, address)) ?? [];
  const vouching = person.youVouch && s.limit !== 0n;
  const close = () => setOpen(null);
  const mineToAsk = youAsked(person);
  const theirs = theyAsked(person);
  const toCollect = theyAgreed(person);
  const allowed = youAgreed(person);
  const ready = Boolean(toCollect && canCollect(toCollect.day));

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
        {!s.known ? <><h2>Between you</h2><p className="figure"><Cover wide /></p>{access === 'open' && <p className="fine" role="status">Updating…</p>}</>
          : s.owesYou! > 0n ? (
            <>
              <h2>{name} owes you</h2>
              <p className="figure in">{usdc(s.owesYou!)}</p>
              {(mineToAsk.day || mineToAsk.remindedAt) && (
                <p>
                  {mineToAsk.day && <span className={isLate(mineToAsk.day) ? 'late' : ''}>{sentence(describeDue(mineToAsk.day))}. </span>}
                  {mineToAsk.remindedAt && `You reminded them ${happened(mineToAsk.remindedAt)}.`}
                </p>
              )}
              {toCollect && <p>{name} agreed that you can collect {usdc(toCollect.most)}{ready ? '.' : ` from ${opensAt(toCollect.day)}.`}</p>}
              <div className="inline">
                {ready && <button type="button" className="primary" onClick={() => setOpen({ collect: toCollect! })}><ArrowDownLeft aria-hidden="true" /> Collect</button>}
                <button type="button" className={ready ? '' : 'primary'} onClick={() => setOpen('remind')}><Bell aria-hidden="true" /> Remind</button>
                <button type="button" disabled={mineToAsk.day === undefined} onClick={() => setOpen('date')}><CalendarDays aria-hidden="true" /> {mineToAsk.day ? 'Change date' : 'Set a date'}</button>
                <button type="button" onClick={() => setOpen('cash')}>They paid me another way</button>
              </div>
            </>
          ) : s.youOwe! > 0n ? (
            <>
              <h2>You owe {name}</h2>
              <p className="figure out">{usdc(s.youOwe!)}</p>
              {(theirs.day || theirs.remindedAt) && (
                <p>
                  {theirs.day && <>{name} asked to be paid by <strong className={isLate(theirs.day) ? 'late' : ''}>{nameDay(theirs.day)}</strong>. </>}
                  {theirs.remindedAt && `${theirs.day ? 'They' : name} reminded you ${happened(theirs.remindedAt)}.`}
                </p>
              )}
              {allowed && <p>You agreed that {name} can collect {usdc(allowed.most)}{canCollect(allowed.day) ? ' now' : ` from ${opensAt(allowed.day)}`}, so keep enough confidential USDC.</p>}
              <div className="inline">
                <button type="button" className="primary" onClick={() => setOpen('settle')}>Settle up</button>
                {allowed ? <button type="button" onClick={() => setOpen('stopAgreement')}>Stop them collecting</button>
                  : allowed === null && theirs.day && <button type="button" onClick={() => setOpen({ agree: { debt: s.youOwe!, day: theirs.day!, payBy: person.theyAsked.payBy } })}>Let them collect it</button>}
              </div>
            </>
          ) : <><h2>Between you</h2><p className="figure">Settled up</p></>}
      </section>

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
      {open === 'settle' && <SettleSheet address={address} name={name} debt={s.youOwe!} onClose={close} />}
      {open === 'cash' && <CashSheet address={address} name={name} debt={s.owesYou!} onClose={close} />}
      {open === 'date' && <DateSheet person={person} name={name} day={mineToAsk.day ?? null} agreed={Boolean(toCollect)} onClose={close} />}
      {open === 'stopAgreement' && <StopAgreementSheet address={address} name={name} onClose={close} />}
      {open !== null && typeof open === 'object' && ('agree' in open ? <AgreeSheet address={address} name={name} terms={open.agree} onClose={close} />
        : <CollectSheet address={address} name={name} agreement={open.collect} onClose={close} />)}
      {open === 'remind' && <RemindSheet person={person} name={name} named={Boolean(names[address])} owed={s.owesYou!} day={mineToAsk.day ?? null} onClose={close} />}
      {open === 'name' && <NameSheet address={address} onClose={close} />}
    </>
  );
}

const sentence = (text: string) => text[0]!.toUpperCase() + text.slice(1);

const WRITE: Stage[] = ['encrypting', 'confirming', 'sending'];
const BAD_AMOUNT = 'Enter an amount above $0, such as 40 or 40.50.';

function LimitSheet({ person, name, limit, onClose }: { person: Person; name: string; limit: bigint | undefined; onClose: () => void }) {
  const { session, notify, refresh } = useStore();
  const vouching = person.youVouch && limit !== 0n;
  const [text, setText] = useState(limit ? plain(limit) : '');
  const { step, busy, problem, setProblem, run } = useTask<Stage>();
  useEarlyEncryption(session, text);

  const save = async (units: bigint) => {
    if (!(await run('encrypting', (on) => setLimit(session, person.address, units, on)))) return;
    refresh();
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
    if (!(await run('encrypting', (on) => setLimit(session, address, 0n, on)))) return;
    refresh();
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

function SettleSheet({ address, name, debt, onClose }: { address: Address; name: string; debt: bigint; onClose: () => void }) {
  const { session, balance, notify, refresh } = useStore();
  const [text, setText] = useState(plain(debt));
  const [adding, setAdding] = useState(false);
  const { step, busy, problem, setProblem, run } = useTask<Stage>();
  const units = parseUsdc(text);
  const short = balance !== undefined && units !== null && balance < units;
  useEarlyEncryption(session, short ? '' : text, earlyForToken);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!units) return setProblem(BAD_AMOUNT);
    if (!(await run('checking', (on) => settle(session, address, units, on)))) return;
    refresh();
    notify(`You settled ${usdc(units < debt ? units : debt)} with ${name}`);
    onClose();
  };
  // Coming back here keeps the amount they typed.
  if (adding && short) return <AddMoney missing={units - balance} onClose={() => setAdding(false)} />;
  return (
    <Sheet title={`Settle up with ${name}`} busy={busy} onClose={onClose}>
      {step ? <Stages all={['checking', ...WRITE]} now={step} /> : (
        <form className="stack" onSubmit={submit}>
          <AmountInput label="Amount to send" value={text} onChange={setText} focus />
          <p>Sent as confidential USDC, so nobody else sees how much. Anything above the {usdc(debt)} you owe comes straight back.</p>
          {balance !== undefined && !short && <p className="fine">You have {usdc(balance)}.</p>}
          <Problem text={problem} />
          {short ? <><p className="problem">You have {usdc(balance)}, which isn’t enough.</p><button type="button" className="primary block" onClick={() => setAdding(true)}>Add test USDC</button></> : <button className="primary block">Send {units ? usdc(units) : ''}</button>}
        </form>
      )}
    </Sheet>
  );
}

function CashSheet({ address, name, debt, onClose }: { address: Address; name: string; debt: bigint; onClose: () => void }) {
  const { session, notify, refresh } = useStore();
  const [text, setText] = useState(plain(debt));
  const { step, busy, problem, setProblem, run } = useTask<Stage>();
  useEarlyEncryption(session, text);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const units = parseUsdc(text);
    if (!units) return setProblem(BAD_AMOUNT);
    if (!(await run('encrypting', (on) => recordCash(session, address, units, on)))) return;
    refresh();
    notify(`${usdc(units < debt ? units : debt)} taken off what ${name} owes you`);
    onClose();
  };
  return (
    <Sheet title={`${name} paid you another way`} busy={busy} onClose={onClose}>
      {step ? <Stages all={WRITE} now={step} /> : (
        <form className="stack" onSubmit={submit}>
          <AmountInput label="How much they paid" value={text} onChange={setText} focus />
          <p>Use this for cash or a bank transfer. It lowers what {name} owes you, and you can’t undo it.</p>
          <Problem text={problem} />
          <button className="primary block">Lower what they owe</button>
        </form>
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
