import { useCallback, useRef, useState } from 'react';
import type { Address } from 'viem';
import { lastBlock, readTransfers } from '../vouch/contract.ts';
import type { Entry } from '../vouch/history.ts';
import { mergeEntries, savedPayments } from '../vouch/transfers.ts';

/** About 75 minutes. The free servers don't search further back than this. */
const FURTHEST = 9_900n;
/** Looks again at the last few seconds, because one server can be behind another. */
const OVERLAP = 30n;
const MOST_SAVED = 300;

/**
 * Payments made straight from one balance to another. Vouch's contract knows nothing about these and the servers soon
 * forget them, so each one is saved on this device. A receipt link brings back one that was missed.
 */
export function useTransfers(me: Address) {
  const key = `vouch.direct.${me}`;
  const load = () => { try { return savedPayments(localStorage.getItem(key)); } catch { return []; } };
  const [direct, setDirect] = useState<Entry[]>(load);
  const next = useRef(0n);
  const busy = useRef(false);

  const keep = useCallback((found: Entry[]) => {
    // Read again first, so two open tabs don't undo each other.
    const before = load();
    const all = mergeEntries(before, found).slice(0, MOST_SAVED);
    if (all.length !== before.length) try { localStorage.setItem(key, JSON.stringify(all)); } catch { /* private window */ }
    setDirect((old) => (old.length === all.length && old[0]?.id === all[0]?.id ? old : mergeEntries(old, all)));
  }, [key]);

  const update = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      const head = await lastBlock();
      const from = next.current > head - FURTHEST ? next.current : head - FURTHEST;
      keep(await readTransfers(me, from, head));
      next.current = head - OVERLAP;
    } finally {
      busy.current = false;
    }
  }, [me, keep]);

  return { direct, keep, update };
}
