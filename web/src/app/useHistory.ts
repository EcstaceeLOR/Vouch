import { useCallback, useRef, useState } from 'react';
import type { Address } from 'viem';
import { countHistory, readHistory } from '../vouch/contract.ts';
import type { Entry } from '../vouch/history.ts';

/** How many entries to load at a time. */
const PAGE = 50;

/** Newest first, without repeats. Two updates can overlap and bring the same entry. */
const merge = (a: Entry[], b: Entry[]) => [...new Map([...a, ...b].map((e) => [e.id, e])).values()].sort((x, y) => y.id - x.id);

/** One person's history, or everyone's when `who` is null. Starts with the newest page and can go further back. */
export function useHistory(who: Address | null) {
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [first, setFirst] = useState<number | null>(null);
  /** The position after the newest entry that has been loaded. */
  const next = useRef<number | null>(null);

  const update = useCallback(async () => {
    const start = next.current ?? Math.max(0, (await countHistory(who)) - PAGE);
    const fresh = await readHistory(who, start, start + PAGE);
    next.current = Math.max(next.current ?? 0, start + fresh.length);
    setFirst((old) => Math.min(old ?? start, start));
    // Most updates find nothing new, and keeping the old list then avoids redrawing every screen.
    setEntries((old) => (old && !fresh.length ? old : merge(old ?? [], fresh)));
  }, [who]);

  const loadOlder = useCallback(async () => {
    if (!first) return;
    const start = Math.max(0, first - PAGE);
    const older = await readHistory(who, start, first);
    setEntries((old) => merge(old ?? [], older));
    setFirst(start);
  }, [who, first]);

  return { entries, update, loadOlder, hasOlder: (first ?? 0) > 0 };
}
