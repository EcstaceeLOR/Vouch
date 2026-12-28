import { Plus } from 'lucide-react';
import { useState } from 'react';
import { usdc } from '../format.ts';
import { Problem, Spinner, useTask } from '../ui/kit.tsx';
import { getTestMoney } from '../vouch/contract.ts';
import { useStore } from './store.tsx';

const AMOUNT = 500_000_000n;

/** Free test USDC. The wallet asks two or three times, so the current step stays on screen. */
export function AddMoney({ className = 'primary block' }: { className?: string }) {
  const { session, refresh, notify } = useStore();
  const [progress, setProgress] = useState('');
  const { busy, problem, run } = useTask();
  const add = async () => {
    setProgress('Getting ready…');
    if (!(await run('add', () => getTestMoney(session, AMOUNT, setProgress)))) return;
    await refresh();
    notify(`Added ${usdc(AMOUNT)} of test USDC`);
  };
  return (
    <div className="stack tight">
      <button type="button" className={className} disabled={busy} onClick={add}>
        {busy ? <Spinner /> : <Plus aria-hidden="true" />} Add {usdc(AMOUNT)} test USDC
      </button>
      {busy && <p className="fine" role="status">{progress}</p>}
      <Problem text={problem} />
    </div>
  );
}
