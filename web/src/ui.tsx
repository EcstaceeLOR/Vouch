import { useCallback, useEffect, useState, type ReactNode } from 'react';
import type { Step } from './vouch/contract.ts';
import { parseUsdc } from './format.ts';
import { early, type Session } from './zama/client.ts';
import { explain } from './zama/explain.ts';

/** Runs one action at a time and keeps its progress and any problem to show. */
export function useAction() {
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const run = useCallback(async (name: string, work: () => Promise<void>) => {
    setBusy(name);
    setProblem(null);
    try {
      await work();
    } catch (e) {
      setProblem(explain(e));
    } finally {
      setBusy(null);
    }
  }, []);
  return { busy, problem, setProblem, run };
}

/** Starts encrypting an amount once the user pauses typing. */
export function useEarlyEncryption(session: Session, amount: string) {
  useEffect(() => {
    const units = parseUsdc(amount);
    if (!units) return;
    const t = setTimeout(() => early.prepare(session, units), 700);
    return () => clearTimeout(t);
  }, [session.address, amount]);
}

export const Problem = ({ text }: { text: string | null }) => (text ? <p className="problem" role="alert">{text}</p> : null);

export function Row({ title, detail, children }: { title: string; detail: string; children: ReactNode }) {
  return (
    <li>
      <div>
        <strong>{title}</strong>
        <small>{detail}</small>
      </div>
      <div className="wallets">{children}</div>
    </li>
  );
}

/** Encryption can take a while the first time, so say so instead of looking stuck. */
export function Waiting({ text }: { text: string }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setSlow(true), 6000);
    return () => clearTimeout(t);
  }, []);
  return <>{slow ? `Still ${text.toLowerCase()}…` : `${text}…`}</>;
}

const STEPS: Record<Step, string> = {
  encrypting: 'Encrypting the amount on this device. This can take up to a minute.',
  confirming: 'Confirm in your wallet. The amount shows there as scrambled data, because it’s encrypted.',
  sending: 'Waiting for the network to confirm.',
};
export const Progress = ({ step }: { step: Step | null }) => (
  <p className="progress" role="status">{step && STEPS[step]}</p>
);

export function AmountField({ id, value, onChange, disabled }: { id: string; value: string; onChange: (v: string) => void; disabled?: boolean }) {
  return (
    <div className="field">
      <span aria-hidden="true">$</span>
      <input id={id} inputMode="decimal" autoComplete="off" placeholder="0.00" value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}
