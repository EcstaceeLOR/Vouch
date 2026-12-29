import assert from 'node:assert/strict';
import { test } from 'node:test';
import { debtsNeeded, findBridges, findRoutes, pickBridges, type Vouch } from './routes.ts';

const [me, bola, ada, dayo, efe, femi] = ['0x1', '0x2', '0x3', '0x4', '0x5', '0x6'] as const;
const trust = (voucher: Vouch['voucher'], friend: Vouch['friend']): Vouch => ({ voucher, friend });

test('pays through someone who trusts the payer', () => {
  assert.deepEqual(findRoutes(me, ada, [trust(bola, me), trust(ada, bola)]), [{ people: [bola, ada], needsDebt: 0 }]);
});

test('prefers hops backed by a vouch over shorter ones that are not', () => {
  const routes = findRoutes(me, ada, [trust(me, ada), trust(bola, me), trust(ada, bola)]);
  assert.deepEqual(routes.map((r) => r.people), [[bola, ada], [ada]]);
  assert.deepEqual(routes.map((r) => r.needsDebt), [0, 1]);
});

test('counts a two-way vouch as trusted in both directions', () => {
  assert.equal(findRoutes(me, ada, [trust(me, ada), trust(ada, me)])[0]!.needsDebt, 0);
});

test('names the debts a route relies on', () => {
  const vouches = [trust(me, bola), trust(ada, bola), trust(ada, dayo)];
  const routes = findRoutes(me, dayo, vouches);
  assert.deepEqual(routes.map((r) => r.people), [[bola, ada, dayo]]);
  // I vouched for Bola, so Bola has to owe me. Ada vouched for Bola. Ada also vouched for Dayo, so Dayo has to owe Ada.
  assert.deepEqual(debtsNeeded(me, routes[0]!, vouches), [{ debtor: bola, creditor: me }, { debtor: dayo, creditor: ada }]);
  assert.equal(routes[0]!.needsDebt, 2);
});

test('uses at most four hops', () => {
  const four = [trust(bola, me), trust(dayo, bola), trust(efe, dayo), trust(ada, efe)];
  assert.equal(findRoutes(me, ada, four)[0]!.people.length, 4);
  const five = [trust(bola, me), trust(dayo, bola), trust(efe, dayo), trust(femi, efe), trust(ada, femi)];
  assert.deepEqual(findRoutes(me, ada, five), []);
});

test('never repeats a person or passes back through the payer', () => {
  const people = [me, bola, ada, dayo, efe];
  const everyone = people.flatMap((a) => people.filter((b) => b !== a).map((b) => trust(a, b)));
  const routes = findRoutes(me, ada, everyone);
  assert.equal(routes.length, 1 + 3 + 6 + 6);
  for (const { people: r } of routes) assert.ok(new Set(r).size === r.length && !r.includes(me) && r.at(-1) === ada);
});

test('finds nothing for strangers or for yourself', () => {
  assert.deepEqual(findRoutes(me, ada, [trust(bola, me)]), []);
  assert.deepEqual(findRoutes(me, me, [trust(bola, me)]), []);
});

test('a bridge is one missing vouch, and it opens the route it promises', () => {
  // Bola vouches for me, and Ada vouches for Dayo. Nothing joins the two sides.
  const vouches = [trust(bola, me), trust(ada, dayo)];
  assert.deepEqual(findRoutes(me, ada, vouches), []);
  const bridges = findBridges(me, ada, vouches);
  assert.deepEqual(bridges.map((b) => [b.voucher, b.friend]), [[ada, me], [dayo, me], [ada, bola], [dayo, bola]]);
  for (const b of bridges) {
    const [route] = findRoutes(me, ada, [...vouches, trust(b.voucher, b.friend)]);
    assert.deepEqual(route, { people: b.people, needsDebt: 0 });
  }
});

test('bridges keep to four hops', () => {
  const chain = [trust(bola, me), trust(dayo, bola), trust(ada, efe), trust(efe, femi)];
  const bridges = findBridges(me, ada, chain);
  assert.ok(bridges.length > 0 && bridges.every((b) => b.people.length <= 4));
  assert.ok(!bridges.some((b) => b.voucher === femi && b.friend === dayo));
});

test('a bridge never passes back through the payer or repeats anyone', () => {
  const people = [me, bola, dayo, efe, femi];
  const everyone = people.flatMap((a) => people.filter((b) => b !== a).map((b) => trust(a, b)));
  for (const { people: r } of findBridges(me, ada, everyone)) assert.ok(new Set(r).size === r.length && !r.includes(me) && r.at(-1) === ada);
  assert.deepEqual(findBridges(me, me, everyone), []);
});

test('two people with no vouches at all still have one bridge: the payee vouching for the payer', () => {
  assert.deepEqual(findBridges(me, ada, []), [{ voucher: ada, friend: me, people: [ada] }]);
});

test('suggests only people the payer knows, friends first and the payee vouching for them last', () => {
  const bridges = findBridges(me, ada, [trust(bola, me), trust(ada, dayo), trust(ada, efe)]);
  const picked = (...known: string[]) => pickBridges(bridges, me, ada, (a) => known.includes(a)).map((b) => [b.voucher, b.friend]);
  assert.deepEqual(picked(), [[ada, me]]);
  assert.deepEqual(picked(bola), [[ada, bola], [ada, me]]);
  assert.deepEqual(picked(bola, dayo), [[dayo, me], [dayo, bola], [ada, me]]);
});
