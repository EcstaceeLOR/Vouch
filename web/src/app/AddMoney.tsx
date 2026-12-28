import { useState, type FormEvent } from 'react';
import { parseUsdc, plain, usdc } from '../format.ts';
import { AmountInput, Problem, Sheet, Spinner, useTask } from '../ui/kit.tsx';
import { getTestMoney } from '../vouch/contract.ts';
import { MAX_DEPOSIT, suggestDeposit } from '../vouch/deposit.ts';
import { useStore } from './store.tsx';

/** Free test USDC, as much as someone wants. The wallet asks two or three times, so the current step stays on screen. */
export function AddMoney({ missing = 0n, onClose }: { missing?: bigint; onClose: () => void }) {
  const { session, refresh, notify } = useStore();
  const [text, setText] = useState(missing ? plain(suggestDeposit(missing)) : '');
  const [progress, setProgress] = useState('');
  const { busy, problem, setProblem, run } = useTask();
  const units = parseUsdc(text);
  const add = async (e: FormEvent) => {
    e.preventDefault();
    if (!units) return setProblem('Enter an amount above $0, such as 40 or 40.50.');
    if (units > MAX_DEPOSIT) return setProblem(`You can add up to ${usdc(MAX_DEPOSIT)} at a time.`);
    setProgress('Getting ready…');
    if (!(await run('add', () => getTestMoney(session, units, setProgress)))) return;
    await refresh();
    notify(`Added ${usdc(units)} of test USDC`);
    onClose();
  };
  return (
    <Sheet title="Add test USDC" busy={busy} onClose={onClose}>
      <form className="stack" onSubmit={add}>
        <AmountInput label="Amount to add" value={text} onChange={setText} disabled={busy} focus />
        {missing > 0n && <p>You need at least {usdc(missing)} more.</p>}
        <p>It’s free and isn’t real money. Anyone can see how much you add, so add more than you owe. What you do with it afterwards is hidden.</p>
        {busy && <p className="finding" role="status"><Spinner /> {progress}</p>}
        <Problem text={problem} />
        <button className="primary block" disabled={busy}>Add {units ? usdc(units) : ''}</button>
      </form>
    </Sheet>
  );
}
