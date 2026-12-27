import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createEarly } from './early.ts';

const bola = { address: '0xb' };
const ada = { address: '0xa' };
const counter = () => {
  const made: string[] = [];
  const early = createEarly(async (s: { address: string }, amount: bigint) => {
    made.push(`${s.address}:${amount}`);
    return made.length;
  });
  return { made, early };
};

test('uses what was prepared, but never twice', async () => {
  const { made, early } = counter();
  early.prepare(bola, 40n);
  early.prepare(bola, 40n);
  assert.equal(made.length, 1);
  assert.equal(await early.take(bola, 40n), 1);
  assert.equal(await early.take(bola, 40n), 2);
});

test('never hands over a different amount or another account’s', async () => {
  const { made, early } = counter();
  early.prepare(bola, 40n);
  await early.take(bola, 41n);
  await early.take(ada, 40n);
  assert.deepEqual(made, ['0xb:40', '0xb:41', '0xa:40']);
});

test('keeps a zero ready for a veto while amounts are typed', async () => {
  const { made, early } = counter();
  early.prepare(bola, 0n);
  early.prepare(bola, 4n);
  early.prepare(bola, 40n);
  assert.equal(await early.take(bola, 0n), 1);
  assert.equal(await early.take(bola, 40n), 3);
  assert.equal(made.length, 3);
});

test('tries again if preparing failed', async () => {
  let calls = 0;
  const early = createEarly(async () => {
    if (++calls === 1) throw new Error('offline');
    return calls;
  });
  early.prepare(bola, 5n);
  assert.equal(await early.take(bola, 5n), 2);
});
