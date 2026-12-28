import { useCallback, useState } from 'react';

/** A small saved list that stays on this device. Used for things that would reveal too much in public. */
function useSaved(key: string, maxLength: number) {
  const load = (): Record<string, string> => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(key) ?? '{}');
      return saved && typeof saved === 'object' ? (saved as Record<string, string>) : {};
    } catch {
      return {};
    }
  };
  const [saved, setSaved] = useState(load);
  const save = useCallback((id: string, text: string) => {
    // Read again first, so two open tabs don't undo each other.
    const all = load();
    const clean = text.trim().slice(0, maxLength);
    if (clean) all[id] = clean;
    else delete all[id];
    try { localStorage.setItem(key, JSON.stringify(all)); } catch { /* private window */ }
    setSaved(all);
  }, [key, maxLength]);
  return [saved, save] as const;
}

/** Nicknames, by address. A public name would say who knows whom. */
export const useNames = () => useSaved('vouch.names', 40);

/** People taken off the list. Anyone can vouch for anyone, so strangers can turn up in it. */
export const useHidden = () => useSaved('vouch.hidden', 1);

/** What each payment was for, by payment id. */
export const useNotes = () => useSaved('vouch.notes', 80);
