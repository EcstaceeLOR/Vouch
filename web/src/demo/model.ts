// A plain-number copy of the rules in contracts/contracts/VetoVouch.sol, used by the guided demo.
// Amounts are whole cents. Nothing here is encrypted: the demo hides values with `canSee`.

export type Person = string;
export type Viewer = Person | 'everyone';

export type Entry =
  | { id: number; kind: 'limit'; voucher: Person; friend: Person; cents: number }
  | { id: number; kind: 'payment'; route: Person[]; cents: number; ok: boolean }
  | { id: number; kind: 'settlement'; debtor: Person; creditor: Person; cents: number };

export interface Network {
  limits: Readonly<Record<string, number>>;
  debts: Readonly<Record<string, number>>;
  history: readonly Entry[];
}

export const empty: Network = { limits: {}, debts: {}, history: [] };

const key = (a: Person, b: Person) => `${a}>${b}`;

export const limitOf = (n: Network, voucher: Person, friend: Person) => n.limits[key(voucher, friend)] ?? 0;
export const debtOf = (n: Network, debtor: Person, creditor: Person) => n.debts[key(debtor, creditor)] ?? 0;

/** Raising, lowering and vetoing are the same action. A veto is a limit of zero. */
export function setLimit(n: Network, voucher: Person, friend: Person, cents: number): Network {
  return {
    ...n,
    limits: { ...n.limits, [key(voucher, friend)]: cents },
    history: [...n.history, { id: n.history.length, kind: 'limit', voucher, friend, cents }],
  };
}

/** `route` runs from the payer to the payee. The payment moves along all of it or none of it. */
export function pay(n: Network, route: Person[], cents: number): Network {
  const hops = route.slice(1).map((to, i) => [route[i]!, to] as const);
  const ok = hops.every(
    ([from, to]) => debtOf(n, from, to) + cents <= limitOf(n, to, from) + debtOf(n, to, from),
  );
  const debts = { ...n.debts };
  if (ok) {
    for (const [from, to] of hops) {
      const offset = Math.min(cents, debts[key(to, from)] ?? 0);
      debts[key(to, from)] = (debts[key(to, from)] ?? 0) - offset;
      debts[key(from, to)] = (debts[key(from, to)] ?? 0) + cents - offset;
    }
  }
  return {
    ...n,
    debts,
    history: [...n.history, { id: n.history.length, kind: 'payment', route, cents: ok ? cents : 0, ok }],
  };
}

export function settle(n: Network, debtor: Person, creditor: Person, cents: number): Network {
  const applied = Math.min(cents, debtOf(n, debtor, creditor));
  return {
    ...n,
    debts: { ...n.debts, [key(debtor, creditor)]: debtOf(n, debtor, creditor) - applied },
    history: [...n.history, { id: n.history.length, kind: 'settlement', debtor, creditor, cents: applied }],
  };
}

/** Who can decrypt what, matching the permissions the contract grants. */
export const canSee = {
  limit: (viewer: Viewer, voucher: Person) => viewer === voucher,
  debt: (viewer: Viewer, debtor: Person, creditor: Person) => viewer === debtor || viewer === creditor,
  entry: (viewer: Viewer, e: Entry) => {
    if (e.kind === 'limit') return viewer === e.voucher;
    if (e.kind === 'settlement') return viewer === e.debtor || viewer === e.creditor;
    return viewer === e.route[0] || viewer === e.route[e.route.length - 1];
  },
};
