import assert from 'node:assert/strict';
import { test } from 'node:test';
import { canSee, debtOf, empty, limitOf, pay, setLimit, settle, type Network } from './model.ts';

const trust = () => setLimit(setLimit(empty, 'Bola', 'Chidi', 100_00), 'Ada', 'Bola', 100_00);
const last = (n: Network) => n.history[n.history.length - 1]!;

test('a payment moves along the whole route', () => {
  const n = pay(trust(), ['Chidi', 'Bola', 'Ada'], 40_00);
  assert.equal(debtOf(n, 'Chidi', 'Bola'), 40_00);
  assert.equal(debtOf(n, 'Bola', 'Ada'), 40_00);
});

test('one weak hop stops the whole payment', () => {
  const n = pay(setLimit(trust(), 'Ada', 'Bola', 10_00), ['Chidi', 'Bola', 'Ada'], 40_00);
  assert.equal(debtOf(n, 'Chidi', 'Bola'), 0);
  assert.deepEqual(last(n), { id: 3, kind: 'payment', route: ['Chidi', 'Bola', 'Ada'], cents: 0, ok: false });
});

test('a veto stops new credit and keeps old debt', () => {
  let n = pay(trust(), ['Chidi', 'Bola', 'Ada'], 40_00);
  n = pay(setLimit(n, 'Bola', 'Chidi', 0), ['Chidi', 'Bola', 'Ada'], 1);
  assert.equal(limitOf(n, 'Bola', 'Chidi'), 0);
  assert.equal(debtOf(n, 'Chidi', 'Bola'), 40_00);
});

test('opposite debts cancel out', () => {
  let n = setLimit(setLimit(empty, 'Ada', 'Bola', 50_00), 'Bola', 'Ada', 50_00);
  n = pay(pay(n, ['Bola', 'Ada'], 30_00), ['Ada', 'Bola'], 45_00);
  assert.equal(debtOf(n, 'Bola', 'Ada'), 0);
  assert.equal(debtOf(n, 'Ada', 'Bola'), 15_00);
});

test('settling never takes more than the debt', () => {
  const n = settle(pay(trust(), ['Chidi', 'Bola', 'Ada'], 40_00), 'Chidi', 'Bola', 500_00);
  assert.equal(debtOf(n, 'Chidi', 'Bola'), 0);
  assert.equal(debtOf(n, 'Bola', 'Ada'), 40_00);
});

test('people see only what the contract lets them decrypt', () => {
  const n = pay(trust(), ['Chidi', 'Bola', 'Ada'], 40_00);
  const sees = (who: string) => canSee.entry(who, last(n));
  assert.deepEqual(['Chidi', 'Bola', 'Ada', 'everyone'].map(sees), [true, false, true, false]);
  assert.equal(canSee.limit('Chidi', 'Bola'), false);
  assert.equal(canSee.debt('Ada', 'Chidi', 'Bola'), false);
});
