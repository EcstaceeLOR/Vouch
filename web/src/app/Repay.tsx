import { ArrowDownLeft, CalendarDays, Check } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { usdc } from '../format.ts';
import { linkTo } from '../router.ts';
import { Avatar } from '../ui/kit.tsx';
import { canCollect, describeDue, happened, isLate, nameDay, opensAt, type LiveAgreement } from '../vouch/asks.ts';
import type { Person } from '../vouch/contract.ts';
import { earlyForRepayments } from '../zama/client.ts';
import { DateSheet, RemindSheet } from './AskSheets.tsx';
import { AgreeSheet, CollectSheet, StopAgreementSheet, type Terms } from './CollectSheets.tsx';
import { CashSheet, SettleSheet } from './SettleSheets.tsx';
import { standing, useStore, type Store } from './store.tsx';

/** The last two keep what they were opened with. The live numbers are covered for a moment whenever they change. */
export type Repay = 'settle' | 'cash' | 'date' | 'remind' | 'stopAgreement' | { agree: Terms } | { collect: LiveAgreement } | null;

/** The debt between you and one person, and how far paying it back has come. */
function debtWith(person: Person, { amount, youAsked, theyAsked, theyAgreed, youAgreed }: Store) {
  const s = standing(person, amount);
  /** Undefined while it's covered, null when nobody owes anything. */
  const side = !s.known ? undefined : s.owesYou! > 0n ? 'owed' as const : s.youOwe! > 0n ? 'owing' as const : null;
  const owed = side === 'owed';
  const { day, remindedAt } = owed ? youAsked(person) : theyAsked(person);
  const agreement = owed ? theyAgreed(person) : youAgreed(person);
  return { s, side, units: (owed ? s.owesYou : s.youOwe) ?? 0n, day, remindedAt, agreement, ready: Boolean(agreement && canCollect(agreement.day)) };
}
export type Debt = ReturnType<typeof debtWith>;

export const useDebt = (person: Person): Debt => debtWith(person, useStore());

const termsOf = (person: Person, debt: Debt): Terms => ({ debt: debt.units, day: debt.day!, payBy: person.theyAsked.payBy });

/** Every sheet about paying a debt back. The home page and the page about a person both open them. */
export function RepaySheets({ person, open, onClose }: { person: Person; open: Repay; onClose: () => void }) {
  const { nameOf, names } = useStore();
  const debt = useDebt(person);
  const { address } = person;
  const name = nameOf(address);
  if (open === null) return null;
  if (typeof open === 'object') {
    return 'agree' in open ? <AgreeSheet address={address} name={name} terms={open.agree} onClose={onClose} />
      : <CollectSheet address={address} name={name} agreement={open.collect} onClose={onClose} />;
  }
  switch (open) {
    case 'settle': return <SettleSheet address={address} name={name} debt={debt.units} onClose={onClose} />;
    case 'cash': return <CashSheet address={address} name={name} debt={debt.units} onClose={onClose} />;
    case 'date': return <DateSheet person={person} name={name} day={debt.day ?? null} agreed={Boolean(debt.agreement)} onClose={onClose} />;
    case 'remind': return <RemindSheet person={person} name={name} named={Boolean(names[address])} owed={debt.units} day={debt.day ?? null} onClose={onClose} />;
    case 'stopAgreement': return <StopAgreementSheet address={address} name={name} onClose={onClose} />;
  }
}

/** The three steps from a debt to being paid back, with whatever can be done next. */
export function RepayPlan({ person, name, debt, onOpen }: { person: Person; name: string; debt: Debt; onOpen: (sheet: Repay) => void }) {
  const { session } = useStore();
  const { day, agreement, ready } = debt;
  const waiting = day === undefined || agreement === undefined;
  const owed = debt.side === 'owed';
  // Encrypting takes a while, so the amount they're most likely to use is ready before they press anything.
  const likely = owed ? (ready ? agreement!.most : 0n) : day && agreement === null ? debt.units : 0n;
  useEffect(() => { if (likely) earlyForRepayments.prepare(session, likely); }, [session.address, likely]);
  const deadline = day ? <>Deadline: <span className={isLate(day) ? 'late' : ''}>{nameDay(day)}</span></> : null;
  return (
    <section className="setup plan">
      <h2>{owed ? 'Getting paid back' : 'Paying it back'}</h2>
      {waiting ? <p className="fine" role="status">Updating…</p> : owed ? (
        <ol>
          <Step done={Boolean(day)} title={deadline ?? 'Set a deadline'}>
            {!day && <p>Choose the day you’d like {name} to pay you by. Only the two of you can read it.</p>}
            <button type="button" className={day ? '' : 'primary'} onClick={() => onOpen('date')}><CalendarDays aria-hidden="true" /> {day ? 'Change deadline' : 'Set a deadline'}</button>
          </Step>
          <Step done={Boolean(agreement)} title={agreement ? `${name} agreed to repay automatically` : `${name} agrees to repay automatically`}>
            {!agreement && <p>{day ? `${name} can agree to this in their app now. You’ll see it here when they do.` : 'Once there’s a deadline, they can agree to it.'}</p>}
          </Step>
          <Step title={ready ? `Collect ${usdc(agreement!.most)}` : agreement ? `Collect ${usdc(agreement.most)} from ${opensAt(agreement.day)}` : 'Collect the money'}>
            <p>{ready ? `The deadline has passed, and ${name} doesn’t have to do anything.` : agreement ? 'That’s when the deadline is over in every time zone.' : `After the deadline, one tap moves it to you. ${name} doesn’t have to do anything.`}</p>
            {ready && <button type="button" className="primary" onClick={() => onOpen({ collect: agreement! })}><ArrowDownLeft aria-hidden="true" /> Collect</button>}
          </Step>
        </ol>
      ) : (
        <ol>
          <Step done={Boolean(day)} title={deadline ?? `${name} sets a deadline`}>
            {!day && <p>They haven’t set one yet. You can settle up at any time.</p>}
          </Step>
          <Step done={Boolean(agreement)} title={agreement ? 'You agreed to repay automatically' : 'Agree to repay automatically'}>
            {agreement ? <button type="button" onClick={() => onOpen('stopAgreement')}>Stop automatic repayment</button> : (
              <>
                <p>{day ? `Agree once, and ${name} can collect it after the deadline. You won’t have to remember.` : 'You can choose this once there’s a deadline, so you don’t have to remember.'}</p>
                {Boolean(day) && <button type="button" className="primary" onClick={() => onOpen({ agree: termsOf(person, debt) })}>Repay automatically</button>}
              </>
            )}
          </Step>
          <Step title={agreement ? `${name} collects up to ${usdc(agreement.most)}` : `${name} collects the money`}>
            {agreement ? <p>{ready ? 'They can do this now' : `They can do this from ${opensAt(agreement.day)}`}, so keep enough confidential USDC in your wallet.</p>
              : <p>It comes out of your confidential USDC, and never more than you agreed to.</p>}
          </Step>
        </ol>
      )}
    </section>
  );
}

function Step({ done = false, title, children }: { done?: boolean; title: ReactNode; children?: ReactNode }) {
  return (
    <li className={done ? 'done' : ''}>
      <span className="dot">{done && <Check aria-hidden="true" />}</span>
      <div><strong>{title}{done && <span className="sr"> (done)</span>}</strong>{children}</div>
    </li>
  );
}

/** Every debt on the home page, each with the one or two things to do about it. */
export function Debts() {
  const store = useStore();
  const [open, setOpen] = useState<{ person: Person; sheet: Repay } | null>(null);
  const debts = (store.people ?? []).map((person) => ({ person, debt: debtWith(person, store) }));
  // What can be collected or is due soonest comes first.
  const when = ({ debt }: (typeof debts)[number]) => (debt.ready ? -1 : debt.day || Infinity);
  const on = (side: 'owed' | 'owing') => debts.filter(({ debt }) => debt.side === side).sort((a, b) => when(a) - when(b) || 0);
  const live = open && (store.people?.find((p) => p.address === open.person.address) ?? open.person);
  return (
    <>
      <DebtList title="You need to pay" list={on('owing')} onOpen={(person, sheet) => setOpen({ person, sheet })} />
      <DebtList title="You’re waiting for" list={on('owed')} onOpen={(person, sheet) => setOpen({ person, sheet })} />
      {live && <RepaySheets person={live} open={open.sheet} onClose={() => setOpen(null)} />}
    </>
  );
}

function DebtList({ title, list, onOpen }: { title: string; list: { person: Person; debt: Debt }[]; onOpen: (person: Person, sheet: Repay) => void }) {
  const { nameOf, names } = useStore();
  if (!list.length) return null;
  return (
    <section className="asked">
      <h2>{title}</h2>
      <ul className="rows">
        {list.map(({ person, debt }) => {
          const { address } = person;
          const { day, agreement, ready, remindedAt, units } = debt;
          const owed = debt.side === 'owed';
          const go = (sheet: Repay) => () => onOpen(person, sheet);
          return (
            <li key={address} className="row">
              <Avatar address={address} name={names[address]} />
              <a className="row-main" href={linkTo({ page: 'person', address })}>
                <strong>{owed ? `${usdc(units)} from ${nameOf(address)}` : `${usdc(units)} to ${nameOf(address)}`}</strong>
                <small>
                  {day === undefined || agreement === undefined ? 'Updating…'
                    : ready ? (owed ? 'Automatic repayment is ready to collect' : 'They can collect it now')
                    : agreement ? `Automatic repayment from ${opensAt(agreement.day)}`
                    : day ? <span className={isLate(day) ? 'late' : ''}>{sentence(describeDue(day))}</span>
                    : 'No deadline yet'}
                  {remindedAt && ` · ${owed ? 'You reminded them' : 'They reminded you'} ${happened(remindedAt)}`}
                </small>
              </a>
              <span className="row-do">
                {owed ? (
                  ready ? <button type="button" className="primary" onClick={go({ collect: agreement! })}>Collect</button>
                    : day === null ? <button type="button" className="primary" onClick={go('date')}>Set a deadline</button>
                    : day !== undefined && !agreement && <button type="button" onClick={go('remind')}>Remind</button>
                ) : (
                  <>
                    {day && agreement === null && <button type="button" onClick={go({ agree: termsOf(person, debt) })}>Repay automatically</button>}
                    <button type="button" className="primary" onClick={go('settle')}>Settle up</button>
                  </>
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

const sentence = (text: string) => text[0]!.toUpperCase() + text.slice(1);
