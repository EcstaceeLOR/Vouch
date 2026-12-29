import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Address } from 'viem';
import { concerns, describe, describePublic, news, type Entry } from './history.ts';

const [me, bola, ada, dayo] = ['0x1', '0x2', '0x3', '0x4'] as const;
const NAMES: Record<string, string> = { [me]: 'You', [bola]: 'Bola', [ada]: 'Ada', [dayo]: 'Dayo' };
const nameOf = (a: Address) => NAMES[a]!;
const entry = (kind: Entry['kind'], ...people: Address[]): Entry => ({ id: 1, kind, at: 0, people, amount: '0xa', ok: '0xb' });
const title = (e: Entry, ok?: boolean) => describe(e, me, nameOf, ok).title;

test('never says paid before the result is known', () => {
  for (const e of [entry('payment', me, bola), entry('payment', bola, me), entry('payment', bola, me, ada)]) {
    assert.doesNotMatch(title(e), /paid/);
    assert.match(title(e, false), /tried to pay/);
    assert.match(title(e, true), /paid/);
  }
});

test('explains both debts to the person in the middle', () => {
  assert.deepEqual(describe(entry('payment', bola, me, ada), me, nameOf, true), {
    title: 'Bola paid Ada', detail: 'Through you: raised what Bola owes you and what you owe Ada',
  });
  // On a longer route, the debts are with the neighbours rather than the two ends.
  assert.equal(describe(entry('payment', bola, dayo, me, ada), me, nameOf, true).detail, 'Through you: raised what Dayo owes you and what you owe Ada');
  assert.equal(describe(entry('payment', bola, me, ada), me, nameOf, false).detail, 'Through you');
});

test('names everyone a payment went through', () => {
  assert.equal(describe(entry('payment', me, bola, dayo, ada), me, nameOf, true).detail, 'Through Bola and Dayo');
  assert.equal(describe(entry('payment', me, ada), me, nameOf, true).detail, 'Directly');
  assert.deepEqual(describePublic(entry('payment', bola, dayo, ada), nameOf), { title: 'Bola to Ada', detail: 'Through Dayo' });
  assert.deepEqual(describePublic(entry('payment', bola, me, ada), nameOf), { title: 'Bola to Ada', detail: 'Through you' });
});

test('tells both sides who settled', () => {
  assert.equal(title(entry('settlement', me, ada)), 'You settled with Ada');
  assert.equal(title(entry('settlement', ada, me)), 'Ada settled with you');
  assert.equal(title(entry('cash', me, ada)), 'You paid Ada another way');
  assert.equal(title(entry('cash', ada, me)), 'Ada paid you another way');
});

test('a payment from a balance says whose, and never says paid until it is certain', () => {
  assert.deepEqual(describe(entry('direct', me, ada), me, nameOf, true), { title: 'You paid Ada', detail: 'From your balance' });
  assert.deepEqual(describe(entry('direct', ada, me), me, nameOf, true), { title: 'Ada paid you', detail: 'Into your balance' });
  for (const e of [entry('direct', me, ada), entry('direct', ada, me)]) assert.doesNotMatch(title(e), /paid/);
  assert.equal(news(entry('direct', ada, me), me, nameOf, false, 50_000_000n), 'Ada paid you $50.00');
  assert.equal(news(entry('direct', ada, me), me, nameOf, false, 0n), null);
  assert.equal(news(entry('direct', me, ada), me, nameOf, false, 50_000_000n), null);
  assert.equal(concerns(entry('direct', ada, me), me, ada), true);
});

test('a page about one person shows what changed between you, and payments to each other', () => {
  const route = entry('payment', me, bola, dayo, ada);
  assert.deepEqual([bola, dayo, ada].map((p) => concerns(route, me, p)), [true, false, true]);
  assert.equal(concerns(entry('payment', bola, dayo, ada), me, bola), false);
  assert.equal(concerns(entry('settlement', bola, me), me, bola), true);
});

test('announces what others did, once it is certain', () => {
  const say = (e: Entry, amount?: bigint, ok?: boolean) => news(e, me, nameOf, false, amount, ok);
  assert.equal(say(entry('payment', bola, me)), undefined);
  assert.equal(say(entry('payment', bola, me), 5_000_000n), undefined);
  assert.equal(say(entry('payment', bola, me), 5_000_000n, true), 'Bola paid you $5.00');
  assert.equal(say(entry('payment', bola, me), 0n, false), null);
  assert.equal(say(entry('payment', bola, me, ada), 5_000_000n, true), 'Bola paid Ada $5.00 through you');
  assert.equal(say(entry('settlement', bola, me), 5_000_000n), 'Bola settled $5.00 with you');
  assert.equal(say(entry('cash', me, ada), 5_000_000n), 'Ada took $5.00 off what you owe them');
  // You already know about these.
  for (const own of [entry('payment', me, bola), entry('settlement', me, bola), entry('cash', bola, me)]) assert.equal(say(own), null);
});

test('while locked, gives no amounts and never claims a payment worked', () => {
  const say = (e: Entry) => news(e, me, nameOf, true);
  assert.match(say(entry('payment', bola, me))!, /Unlock your numbers to see if it was accepted/);
  assert.match(say(entry('settlement', bola, me))!, /Unlock/);
  assert.equal(say(entry('payment', bola, me, ada)), null);
});

test('says who collected, and only once it is certain', () => {
  const mine = { ...entry('settlement', me, ada), collected: true };
  const theirs = { ...entry('settlement', ada, me), collected: true };
  assert.deepEqual([title(mine), title(mine, true), title(mine, false)], ['Collection by Ada', 'Ada collected from you', 'Ada tried to collect from you']);
  assert.deepEqual([title(theirs), title(theirs, true), title(theirs, false)], ['Collection from Ada', 'You collected from Ada', 'You tried to collect from Ada']);
  assert.equal(describePublic(theirs, nameOf).title, 'Collection by you from Ada');
  // Here the debtor is the one who needs to hear about it.
  assert.equal(news(mine, me, nameOf, false, 5_000_000n), 'Ada collected $5.00 from you, as you agreed');
  assert.equal(news(mine, me, nameOf, false, 0n), null);
  assert.match(news(mine, me, nameOf, true)!, /Unlock/);
  assert.equal(news(theirs, me, nameOf, false, 5_000_000n), null);
});
