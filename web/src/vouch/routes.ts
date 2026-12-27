import type { Address } from 'viem';

export const MAX_HOPS = 4;

/** `voucher` has set a limit for `friend`. Public, although the limit itself is not. */
export interface Vouch {
  voucher: Address;
  friend: Address;
}

export interface Route {
  /** Everyone after the payer, ending with the payee. This is what the contract expects. */
  people: Address[];
  /** Hops where the next person never vouched for the one before, so it only works if they already owe them. */
  needsDebt: number;
}

/** Finds every way to reach `to`, most likely to succeed first. */
export function findRoutes(from: Address, to: Address, vouches: Vouch[], maxHops = MAX_HOPS): Route[] {
  const next = new Map<Address, Map<Address, boolean>>();
  const link = (a: Address, b: Address, trusted: boolean) => {
    const hops = next.get(a) ?? next.set(a, new Map()).get(a)!;
    hops.set(b, trusted || (hops.get(b) ?? false));
  };
  for (const { voucher, friend } of vouches) {
    link(friend, voucher, true);
    link(voucher, friend, false);
  }

  const found: Route[] = [];
  const walk = (at: Address, people: Address[], needsDebt: number) => {
    for (const [person, trusted] of next.get(at) ?? []) {
      if (person === from || people.includes(person)) continue;
      const route = { people: [...people, person], needsDebt: needsDebt + (trusted ? 0 : 1) };
      if (person === to) found.push(route);
      else if (route.people.length < maxHops) walk(person, route.people, route.needsDebt);
    }
  };
  if (from !== to) walk(from, [], 0);
  return found.sort((a, b) => a.needsDebt - b.needsDebt || a.people.length - b.people.length);
}
