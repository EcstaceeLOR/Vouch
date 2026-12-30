import { useState, type FormEvent } from 'react';
import type { Address, Hex } from 'viem';
import { parseUsdc, plain, usdc } from '../format.ts';
import { AmountInput, Problem, Sheet, Stages, useTask, type Stage } from '../ui/kit.tsx';
import { canCollect, nameDay, opensAt, type LiveAgreement } from '../vouch/asks.ts';
import { agree, collect, stopAgreement } from '../vouch/contract.ts';
import { earlyForRepayments } from '../zama/client.ts';
import { useStore } from './store.tsx';
import { useEarlyEncryption } from './useEarlyEncryption.ts';

const BAD_AMOUNT = 'Enter an amount above $0, such as 40 or 40.50.';

/** What a debtor is shown before agreeing. `payBy` is the encrypted date behind `day`. */
export interface Terms {
  debt: bigint;
  day: number;
  payBy: Hex;
}

/** The debtor agrees in advance that the creditor may collect the debt after the date. */
export function AgreeSheet({ address, name, terms: { debt, day, payBy }, onClose }: { address: Address; name: string; terms: Terms; onClose: () => void }) {
  const { session, notify, saved } = useStore();
  const [text, setText] = useState(plain(debt));
  const { step, busy, problem, setProblem, run } = useTask<Stage>();
  useEarlyEncryption(session, text, earlyForRepayments);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const units = parseUsdc(text);
    if (!units) return setProblem(BAD_AMOUNT);
    if (units > debt) return setProblem(`You owe ${usdc(debt)}, so enter that or less.`);
    if (!(await run('encrypting', async (on) => saved(await agree(session, address, payBy, units, on), units)))) return;
    notify(`${name} can collect up to ${usdc(units)} from you after ${nameDay(day)}`);
    onClose();
  };
  return (
    <Sheet title={`Repay ${name} automatically`} busy={busy} onClose={onClose}>
      {step ? <Stages all={['encrypting', 'allowing', 'confirming', 'sending']} now={step} /> : (
        <form className="stack" onSubmit={submit}>
          <AmountInput label={`The most ${name} can collect`} value={text} onChange={setText} focus />
          <p>{canCollect(day) ? `The deadline has passed, so ${name} can collect this right away.` : `${name} can collect this from ${opensAt(day)}, when ${nameDay(day)} is over in every time zone.`} It comes out of your confidential USDC, and you won’t be asked again.</p>
          <p>It covers what you owe now, not anything you buy later. You can stop it at any time before they collect.</p>
          <p className="fine">If you don’t have enough, nothing is taken, but {name} will know. Everyone can see that you agreed to this, but not the amount or the deadline.</p>
          <Problem text={problem} />
          <button className="primary block">Agree</button>
        </form>
      )}
    </Sheet>
  );
}

export function StopAgreementSheet({ address, name, onClose }: { address: Address; name: string; onClose: () => void }) {
  const { session, notify, refresh } = useStore();
  const { step, busy, problem, run } = useTask<Stage>();
  const stop = async () => {
    if (!(await run('confirming', async (on) => { await stopAgreement(session, address, on); await refresh(); }))) return;
    notify(`${name} can no longer collect from you`);
    onClose();
  };
  return (
    <Sheet title="Stop automatic repayment?" busy={busy} onClose={onClose}>
      {step ? <Stages all={['confirming', 'sending']} now={step} /> : (
        <div className="stack">
          <p>You’ll still owe the money, and you can settle up yourself. {name} can see that you stopped this, and so can everyone else.</p>
          <Problem text={problem} />
          <button type="button" className="primary block" onClick={stop}>Stop automatic repayment</button>
        </div>
      )}
    </Sheet>
  );
}

/** The creditor collects what the debtor agreed to. */
export function CollectSheet({ address, name, agreement, onClose }: { address: Address; name: string; agreement: LiveAgreement; onClose: () => void }) {
  const { session, notify, refresh } = useStore();
  const { most } = agreement;
  const [text, setText] = useState(plain(most));
  const { step, busy, problem, setProblem, run } = useTask<Stage>();
  useEarlyEncryption(session, text, earlyForRepayments);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const units = parseUsdc(text);
    if (!units) return setProblem(BAD_AMOUNT);
    if (units > most) return setProblem(`You can collect up to ${usdc(most)}.`);
    let got: bigint | undefined;
    if (!(await run('encrypting', async (on) => { got = await collect(session, address, units, on); await refresh(); }))) return;
    if (got === 0n) return setProblem(`Nothing was collected, because ${name} doesn’t have ${usdc(units)} in confidential USDC. Try a smaller amount, or ask them to add money.`);
    notify(got === undefined ? `Collected from ${name}. The amount will show here in a moment.` : `You collected ${usdc(got)} from ${name}`);
    onClose();
  };
  return (
    <Sheet title={`Collect from ${name}`} busy={busy} onClose={onClose}>
      {step ? <Stages all={['encrypting', 'confirming', 'sending', 'reading']} now={step} /> : (
        <form className="stack" onSubmit={submit}>
          <AmountInput label="Amount to collect" value={text} onChange={setText} focus />
          <p>{name} agreed to this. It moves from their confidential USDC to yours, and comes off what they owe you.</p>
          <p className="fine">If they don’t have this much, nothing moves and you can try a smaller amount.</p>
          <Problem text={problem} />
          <button className="primary block">Collect</button>
        </form>
      )}
    </Sheet>
  );
}
