import { useEffect } from 'react';
import { parseUsdc } from '../format.ts';
import { early, type Session } from '../zama/client.ts';

/** Starts encrypting an amount once the user pauses typing. */
export function useEarlyEncryption(session: Session, amount: string, using = early) {
  useEffect(() => {
    const units = parseUsdc(amount);
    if (!units) return;
    const t = setTimeout(() => using.prepare(session, units), 700);
    return () => clearTimeout(t);
  }, [session.address, amount, using]);
}
