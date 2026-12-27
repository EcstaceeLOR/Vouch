import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseUsdc, usdc } from './format.ts';

test('reads dollar amounts exactly', () => {
  assert.equal(parseUsdc('40'), 40_000_000n);
  assert.equal(parseUsdc(' $1,250.5 '), 1_250_500_000n);
  assert.equal(parseUsdc('0.07'), 70_000n);
  assert.equal(usdc(parseUsdc('999999999.99')!), '$999,999,999.99');
});

test('refuses anything that is not a plain amount', () => {
  for (const bad of ['', '-5', '1.234', 'abc', '1e9', '.', '1000000000', '4 0']) assert.equal(parseUsdc(bad), null, bad);
});
