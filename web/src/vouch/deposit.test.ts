import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MAX_DEPOSIT, suggestDeposit } from './deposit.ts';

const usd = (n: number) => BigInt(Math.round(n * 1_000_000));

test('suggests a round amount above what is missing, so the debt is not given away', () => {
  assert.equal(suggestDeposit(usd(0.5)), usd(100));
  assert.equal(suggestDeposit(usd(50)), usd(100));
  assert.equal(suggestDeposit(usd(100)), usd(250), 'the exact debt is never suggested');
  assert.equal(suggestDeposit(usd(430)), usd(500));
  assert.equal(suggestDeposit(usd(6_000)), usd(10_000));
});

test('never suggests more than can be added at once', () => {
  assert.equal(suggestDeposit(MAX_DEPOSIT * 3n), MAX_DEPOSIT);
});
