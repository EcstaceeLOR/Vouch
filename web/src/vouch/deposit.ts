/** The most to add at once. Test money is free, so this only stops typing mistakes. */
export const MAX_DEPOSIT = 1_000_000_000_000n;

const HUNDRED = 100_000_000n;

/**
 * The next round amount above what's missing: 100, 250, 500, 1,000 and so on. Everyone can see how much someone adds, so
 * adding exactly what they owe would give their debt away.
 */
export function suggestDeposit(missing: bigint): bigint {
  for (let base = HUNDRED; base < MAX_DEPOSIT; base *= 10n) {
    for (const round of [base, (base * 5n) / 2n, base * 5n]) if (round > missing) return round;
  }
  return MAX_DEPOSIT;
}
