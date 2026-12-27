export const dollars = (cents: number) =>
  (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' });

/** Formats a 6-decimal token amount without losing precision. */
export const usdc = (units: bigint) => {
  const cents = units / 10_000n;
  return `$${(cents / 100n).toLocaleString('en-US')}.${(cents % 100n).toString().padStart(2, '0')}`;
};

export const shortAddress = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;
