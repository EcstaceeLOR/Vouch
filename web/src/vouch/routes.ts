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

/** The debts a route relies on, for hops where the next person never vouched for the one before. */
export function debtsNeeded(from: Address, { people }: Route, vouches: Vouch[]): { debtor: Address; creditor: Address }[] {
  const trusted = new Set(vouches.map((v) => `${v.voucher} ${v.friend}`));
  return people
    .map((person, i) => ({ debtor: person, creditor: people[i - 1] ?? from }))
    .filter(({ debtor, creditor }) => !trusted.has(`${debtor} ${creditor}`));
}

/** One vouch that doesn't exist yet and would connect two people. */
export interface Bridge {
  voucher: Address;
  friend: Address;
  /** The route it would open, in the same form as `Route.people`. */
  people: Address[];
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

/** Everyone reachable from `start` by following vouches one way, with the shortest path to each. */
function reach(start: Address, follow: (v: Vouch) => [Address, Address], vouches: Vouch[], maxSteps: number) {
  const next = new Map<Address, Address[]>();
  for (const v of vouches) {
    const [at, onwards] = follow(v);
    next.set(at, [...(next.get(at) ?? []), onwards]);
  }
  const paths = new Map<Address, Address[]>([[start, []]]);
  let edge = [start];
  for (let step = 0; step < maxSteps; step++) {
    const further: Address[] = [];
    for (const at of edge) {
      for (const person of next.get(at) ?? []) {
        if (paths.has(person)) continue;
        paths.set(person, [...paths.get(at)!, person]);
        further.push(person);
      }
    }
    edge = further;
  }
  return paths;
}

/** Finds each single vouch that would let `from` pay `to`, shortest route first. Only makes sense when there's no route yet. */
export function findBridges(from: Address, to: Address, vouches: Vouch[], maxHops = MAX_HOPS): Bridge[] {
  if (from === to) return [];
  const ahead = reach(from, (v) => [v.friend, v.voucher], vouches, maxHops - 1);
  const behind = reach(to, (v) => [v.voucher, v.friend], vouches, maxHops - 1);
  const found: Bridge[] = [];
  for (const [friend, before] of ahead) {
    for (const [voucher, after] of behind) {
      // The path back from the payee is listed from the payee outwards, so it's turned round.
      const people = [...before, ...(voucher === to ? [to] : [voucher, ...after.slice(0, -1).reverse(), to])];
      if (people.length > maxHops || people.includes(from) || new Set(people).size < people.length) continue;
      found.push({ voucher, friend, people });
    }
  }
  return found.sort((a, b) => a.people.length - b.people.length);
}

/**
 * The few bridges this payer can do something about: they know who would have to vouch, or it's the payee in front of
 * them, and they know who for. Someone they know comes before asking the payee, and being vouched for directly by the
 * payee comes last, because that asks the most of a stranger.
 */
export function pickBridges(bridges: Bridge[], from: Address, to: Address, knows: (a: Address) => boolean, most = 3): Bridge[] {
  const usable = bridges.filter((b) => (b.voucher === to || knows(b.voucher)) && (b.friend === from || knows(b.friend)));
  const direct = usable.filter((b) => b.voucher === to && b.friend === from);
  const others = usable.filter((b) => !direct.includes(b)).sort((a, b) => Number(a.voucher === to) - Number(b.voucher === to));
  return [...others.slice(0, most - direct.length), ...direct];
}
