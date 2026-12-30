import { Share2 } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { usdc } from '../format.ts';
import { shareable } from '../router.ts';
import { CopyButton, Problem, Sheet, Stages, useTask, type Stage } from '../ui/kit.tsx';
import { fromField, isLate, nameDay, reminderFor, today, toField, waitToRemind } from '../vouch/asks.ts';
import { remind, setDate, type Person } from '../vouch/contract.ts';
import { earlyForRepayments } from '../zama/client.ts';
import { useStore } from './store.tsx';

const PICKS = [['In a week', 7], ['In 2 weeks', 14], ['In a month', 30]] as const;
/** Two years is enough for a loan between friends, and stops a mistyped year. */
const FURTHEST = 730;

/** Chooses the day someone should pay by. */
export function DateSheet({ person, name, day, agreed, onClose }: { person: Person; name: string; day: number | null; agreed: boolean; onClose: () => void }) {
  const { session, notify, saved } = useStore();
  const now = today();
  const [text, setText] = useState(toField(day !== null && day >= now ? day : now + PICKS[1][1]));
  const { step, busy, problem, setProblem, run } = useTask<Stage>();
  const chosen = fromField(text);
  const fine = chosen !== null && chosen >= now && chosen <= now + FURTHEST;

  // Encrypting takes a while, so it starts before the button is pressed.
  useEffect(() => {
    if (!fine) return;
    const t = setTimeout(() => earlyForRepayments.prepare(session, BigInt(chosen)), 700);
    return () => clearTimeout(t);
  }, [session.address, chosen, fine]);

  const save = async (to: number) => {
    if (!(await run('encrypting', async (on) => saved(await setDate(session, person.address, to, on), BigInt(to))))) return;
    notify(to ? `You asked ${name} to pay by ${nameDay(to)}` : `${name} no longer has a deadline`);
    onClose();
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    fine ? save(chosen) : setProblem('Choose a day from today on, up to two years ahead.');
  };
  return (
    <Sheet title={`When should ${name} pay you?`} busy={busy} onClose={onClose}>
      {step ? <Stages all={['encrypting', 'confirming', 'sending']} now={step} what="deadline" /> : (
        <form className="stack" onSubmit={submit}>
          <div className="picks" role="group" aria-label="Quick choices">
            {PICKS.map(([label, days]) => (
              <button key={label} type="button" aria-pressed={chosen === now + days} onClick={() => setText(toField(now + days))}>{label}</button>
            ))}
          </div>
          <label className="field"><span>Pay by</span><input type="date" required min={toField(now)} max={toField(now + FURTHEST)} value={text} onChange={(e) => setText(e.target.value)} /></label>
          {agreed ? <p>{name} agreed that you can collect after the old deadline. A later one gives them more time. An earlier one doesn’t let you collect sooner.</p>
            : <p>{name} sees this in their app, and can agree to repay you automatically. Nothing is taken unless they agree.</p>}
          <p className="fine">Only you and {name} can read the deadline. Everyone can see that you set one.</p>
          <Problem text={problem} />
          <button className="primary block">Save deadline</button>
          {day !== null && <button type="button" className="quiet block" onClick={() => save(0)}>Remove the deadline</button>}
        </form>
      )}
    </Sheet>
  );
}

/** Leaves a reminder in the other person's app, and offers a message to send them outside it. */
export function RemindSheet({ person, name, named, owed, day, onClose }: {
  person: Person; name: string; named: boolean; owed: bigint; day: number | null; onClose: () => void;
}) {
  const { session, notify, refresh } = useStore();
  const { step, busy, problem, run } = useTask<Stage>();
  const wait = waitToRemind(person.youAsked.remindedAt);
  const message = reminderFor(usdc(owed), day, named ? name : '');
  const url = shareable({ page: 'person', address: session.address });

  const send = async () => {
    if (!(await run('confirming', async (on) => { await remind(session, person.address, on); await refresh(); }))) return;
    notify(`You reminded ${name}`);
    onClose();
  };
  return (
    <Sheet title={`Remind ${name}`} busy={busy} onClose={onClose}>
      {step ? <Stages all={['confirming', 'sending']} now={step} /> : (
        <div className="stack">
          <p>The next time they open Vouch, they’ll see {day !== null && isLate(day) ? `that ${usdc(owed)} was due ${nameDay(day)}` : `that you’d like to be paid ${usdc(owed)}${day === null ? '' : ` by ${nameDay(day)}`}`}.</p>
          <Problem text={problem} />
          {wait > 0 ? <p className="notice">You already reminded them in the last day. You can send another in {wait > 5_400 ? `${Math.round(wait / 3_600)} hours` : 'about an hour'}.</p>
            : <button type="button" className="primary block" onClick={send}>Send reminder</button>}
          <p className="fine">Everyone can see that you sent a reminder, but not the amount or the deadline.</p>
          <hr />
          <p>Vouch can’t reach them while it’s closed, so you can message them yourself too. Nobody else sees that.</p>
          <blockquote>{message}</blockquote>
          <div className="inline">
            <CopyButton text={`${message} ${url}`} label="Copy message" />
            {'share' in navigator && <button type="button" onClick={() => navigator.share({ text: message, url }).catch(() => {})}><Share2 aria-hidden="true" /> Send</button>}
          </div>
        </div>
      )}
    </Sheet>
  );
}
