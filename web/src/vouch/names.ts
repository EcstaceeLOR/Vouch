import { useCallback, useState } from 'react';
import type { Address } from 'viem';
import { shortAddress } from '../format.ts';

const KEY = 'vouch.names';
type Names = Record<Address, string>;

const load = (): Names => {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return saved && typeof saved === 'object' ? (saved as Names) : {};
  } catch {
    return {};
  }
};

/** Nicknames never leave this device, because a public name would say who knows whom. */
export function useNames() {
  const [names, setNames] = useState(load);
  const rename = useCallback((address: Address, name: string) => {
    // Read again first, so two open tabs don't undo each other.
    const all = load();
    const clean = name.trim().slice(0, 40);
    if (clean) all[address] = clean;
    else delete all[address];
    try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* private window */ }
    setNames(all);
  }, []);
  const nameOf = useCallback((address: Address) => names[address] ?? shortAddress(address), [names]);
  return { names, nameOf, rename };
}
