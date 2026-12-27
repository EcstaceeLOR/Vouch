import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findRoutes, type Vouch } from './routes.ts';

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
