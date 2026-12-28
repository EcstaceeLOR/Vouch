import { Check, Copy, LoaderCircle, X } from 'lucide-react';
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import type { Address } from 'viem';
import { usdc } from '../format.ts';
import type { Step } from '../vouch/contract.ts';
import { detailsOf, explain } from '../zama/explain.ts';

/** Two circles that overlap. The overlap is what stays between two people. */
export const Mark = () => (
  <svg className="mark" viewBox="0 0 34 22" aria-hidden="true">
    <circle cx="11" cy="11" r="11" className="mark-a" />
    <circle cx="23" cy="11" r="11" className="mark-b" />
    <path d="M17 1.78a11 11 0 0 1 0 18.44a11 11 0 0 1 0-18.44z" className="mark-lens" />
  </svg>
);

/** A hidden number, printed over like the inside of a bank envelope. `sealed` means this person can never open it. */
export const Cover = ({ label = 'Hidden', wide, sealed }: { label?: string; wide?: boolean; sealed?: boolean }) => (
  <span className={`cover${wide ? ' wide' : ''}${sealed ? ' sealed' : ''}`}><span className="sr">{label}</span></span>
);

export const Money = ({ units, label }: { units: bigint | undefined; label?: string }) =>
  units === undefined ? <Cover label={label} /> : <>{usdc(units)}</>;

const TINTS = 6;
export function Avatar({ address, name, size = 'm' }: { address: Address; name?: string; size?: 's' | 'm' | 'l' }) {
  const tint = parseInt(address.slice(-4), 16) % TINTS;
  return <span className={`avatar ${size} tint-${tint}`} aria-hidden="true">{name ? [...name][0]!.toUpperCase() : address.slice(2, 4)}</span>;
}

/** Runs one action at a time and keeps its progress and any problem to show. */
export function useTask<S extends string = string>() {
  const [step, setStep] = useState<S | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const run = useCallback(async (start: S, work: (onStep: (s: S) => void) => Promise<void>): Promise<boolean> => {
    setStep(start);
    setProblem(null);
    try {
      await work(setStep);
      return true;
    } catch (e) {
      setProblem(explain(e));
      return false;
    } finally {
      setStep(null);
    }
  }, []);
  return { step, busy: step !== null, problem, setProblem, run };
}

export function Problem({ text }: { text: string | null }) {
  const details = text && detailsOf(text);
  if (!text) return null;
  return <div className="problem" role="alert"><p>{text}</p>{details && <CopyButton text={details} label="Copy details" className="link" />}</div>;
}
export const Spinner = () => <LoaderCircle className="spin" aria-hidden="true" />;

export type Stage = Step | 'allowing' | 'reading';
const STAGES: Record<Stage, [string, string]> = {
  checking: ['Check your balance', 'Your wallet may ask for a free signature.'],
  encrypting: ['Encrypt the amount', 'This happens on your device. The first time can take up to a minute.'],
  allowing: ['Allow it in your wallet', 'You only do this once. Vouch can then move your confidential USDC, but only for what you agree to here.'],
  confirming: ['Confirm in your wallet', 'Your wallet shows scrambled data instead of the amount, because it’s encrypted.'],
  sending: ['Wait for the network', 'Usually a few seconds.'],
  reading: ['Read the result', 'It’s encrypted too, so opening it takes a few seconds.'],
};

/** How long encrypting takes before it helps to say that the app hasn’t frozen. */
const SLOW = 25_000;

/** `what` names the thing being encrypted. */
export function Stages({ all, now, what = 'amount' }: { all: Stage[]; now: Stage; what?: string }) {
  const at = all.indexOf(now);
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    setSlow(false);
    if (now !== 'encrypting') return;
    const t = setTimeout(() => setSlow(true), SLOW);
    return () => clearTimeout(t);
  }, [now]);
  const hint = (s: Stage) => (s === 'confirming' && !all.includes('encrypting') ? 'You only pay the network fee.' : STAGES[s][1].replace('the amount', `the ${what}`));
  return (
    <ol className="stages">
      {all.map((s, i) => (
        <li key={s} className={i < at ? 'done' : i === at ? 'now' : ''} aria-current={i === at ? 'step' : undefined}>
          <span className="dot">{i < at ? <Check aria-hidden="true" /> : i === at ? <Spinner /> : null}</span>
          <div>
            <strong>{STAGES[s][0].replace('the amount', `the ${what}`)}</strong>
            {i === at && <p role="status">{slow ? 'Still working. A slow connection makes this take longer, so keep this page open.' : hint(s)}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}

export function AmountInput({ label, value, onChange, disabled, focus }: {
  label: string; value: string; onChange: (v: string) => void; disabled?: boolean; focus?: boolean;
}) {
  const id = useId();
  return (
    <div className="amount">
      <label htmlFor={id}>{label}</label>
      <div className="amount-field">
        <span aria-hidden="true">$</span>
        <input
          id={id} inputMode="decimal" autoComplete="off" placeholder="0" maxLength={14} autoFocus={focus} value={value} disabled={disabled}
          style={{ width: `${Math.max(value.length, 1) + 0.35}ch` }}
          onChange={(e) => onChange(e.target.value)}
        />
      </div>
    </div>
  );
}

/** A panel over the page: from the bottom on phones, centred on larger screens. */
export function Sheet({ title, busy = false, onClose, children }: { title: string; busy?: boolean; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current!;
    if (!d.open) d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref} className="sheet" aria-labelledby={id}
      onCancel={(e) => { e.preventDefault(); if (!busy) onClose(); }}
      onMouseDown={(e) => { if (e.target === ref.current && !busy) onClose(); }}
    >
      <div className="sheet-body">
        <header>
          <h2 id={id}>{title}</h2>
          <button type="button" className="icon" aria-label="Close" disabled={busy} onClick={onClose}><X aria-hidden="true" /></button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

export function CopyButton({ text, label = 'Copy', className = '' }: { text: string; label?: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1_800);
    } catch { /* the text is on screen to copy by hand */ }
  };
  return (
    <button type="button" className={className} onClick={copy}>
      {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
      <span aria-live="polite">{copied ? 'Copied' : label}</span>
    </button>
  );
}
