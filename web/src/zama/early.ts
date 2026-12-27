/**
 * Encrypting takes several seconds, so it starts before the user presses the button.
 *
 * Each result is handed out once. An encrypted value has a public fingerprint, so sending the same
 * one twice would show everyone that two amounts are equal.
 */
export function createEarly<S extends { address: string }, T>(encrypt: (session: S, amount: bigint) => Promise<T>) {
  const ready = new Map<string, Promise<T>>();
  const keyOf = (s: S, amount: bigint) => `${s.address}:${amount}`;

  return {
    /** Starts encrypting. Keeps one zero, for a quick veto, and the latest other amount. */
    prepare(s: S, amount: bigint) {
      const key = keyOf(s, amount);
      if (ready.has(key)) return;
      for (const old of ready.keys()) {
        if (!old.startsWith(`${s.address}:`) || (amount !== 0n && old !== keyOf(s, 0n))) ready.delete(old);
      }
      const result = encrypt(s, amount);
      ready.set(key, result);
      result.catch(() => {
        if (ready.get(key) === result) ready.delete(key);
      });
    },
    /** Uses the prepared result if there is one, or encrypts now. */
    take(s: S, amount: bigint): Promise<T> {
      const key = keyOf(s, amount);
      const result = ready.get(key);
      ready.delete(key);
      return result ? result.catch(() => encrypt(s, amount)) : encrypt(s, amount);
    },
  };
}
