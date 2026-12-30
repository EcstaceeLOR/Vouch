import { useState, type FormEvent } from 'react';
import type { Address } from 'viem';
import { parseUsdc, plain, usdc } from '../format.ts';
import { AmountInput, Problem, Sheet, Stages, useTask, type Stage } from '../ui/kit.tsx';
import { recordCash, settle } from '../vouch/contract.ts';
import { earlyForToken } from '../zama/client.ts';
import { AddMoney } from './AddMoney.tsx';
import { useStore } from './store.tsx';
import { useEarlyEncryption } from './useEarlyEncryption.ts';

const WRITE: Stage[] = ['encrypting', 'confirming', 'sending'];
const BAD_AMOUNT = 'Enter an amount above $0, such as 40 or 40.50.';

export function SettleSheet({ address, name, debt, onClose }: { address: Address; name: string; debt: bigint; onClose: () => void }) {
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
    if (!(await run('checking', async (on) => { await settle(session, address, units, on); await refresh(); }))) return;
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

/** Money that changed hands outside Vouch. Only the person who was owed can record it. */
export function CashSheet({ address, name, debt, onClose }: { address: Address; name: string; debt: bigint; onClose: () => void }) {
  const { session, notify, refresh } = useStore();
  const [text, setText] = useState(plain(debt));
  const { step, busy, problem, setProblem, run } = useTask<Stage>();
  useEarlyEncryption(session, text);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const units = parseUsdc(text);
    if (!units) return setProblem(BAD_AMOUNT);
    if (!(await run('encrypting', async (on) => { await recordCash(session, address, units, on); await refresh(); }))) return;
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
