/** Formats a 6-decimal token amount without losing precision. */
export const usdc = (units: bigint) => {
  const cents = units / 10_000n;
  return `$${(cents / 100n).toLocaleString('en-US')}.${(cents % 100n).toString().padStart(2, '0')}`;
};

/** The same amount as someone would type it: 40 or 40.50. */
export const plain = (units: bigint) => {
  const cents = units / 10_000n;
  return cents % 100n ? `${cents / 100n}.${(cents % 100n).toString().padStart(2, '0')}` : `${cents / 100n}`;
};

/** Reads a dollar amount someone typed. Null means it isn't one. */
export function parseUsdc(text: string): bigint | null {
  const match = /^\$?\s*(\d{1,9})(?:\.(\d{0,2}))?$/.exec(text.trim().replaceAll(',', ''));
  if (!match) return null;
  return BigInt(match[1]!) * 1_000_000n + BigInt((match[2] ?? '').padEnd(2, '0')) * 10_000n;
}

/** The invisible word joiner keeps a short address on one line. */
export const shortAddress = (a: string) => `${a.slice(0, 6)}…\u2060${a.slice(-4)}`;

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** "Today", "Yesterday" or a date, for grouping a list. Takes Unix seconds. */
export function dayOf(at: number, now = new Date()): string {
  const date = new Date(at * 1000);
  const days = Math.round((startOfDay(now) - startOfDay(date)) / 86_400_000);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  return date.toLocaleDateString('en-US', {
    month: 'long', day: 'numeric', ...(date.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }),
  });
}

export const timeOf = (at: number) => new Date(at * 1000).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
