import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dayOf, parseUsdc, plain, usdc } from './format.ts';

test('reads dollar amounts exactly', () => {
  assert.equal(parseUsdc('40'), 40_000_000n);
  assert.equal(parseUsdc(' $1,250.5 '), 1_250_500_000n);
  assert.equal(parseUsdc('0.07'), 70_000n);
  assert.equal(usdc(parseUsdc('999999999.99')!), '$999,999,999.99');
});

test('refuses anything that is not a plain amount', () => {
  for (const bad of ['', '-5', '1.234', 'abc', '1e9', '.', '1000000000', '4 0']) assert.equal(parseUsdc(bad), null, bad);
});

test('writes amounts the way people type them', () => {
  assert.equal(plain(40_000_000n), '40');
  assert.equal(plain(40_500_000n), '40.50');
  assert.equal(parseUsdc(plain(1_234_070_000n)), 1_234_070_000n);
});

test('names days by the calendar, not by 24-hour gaps', () => {
  const now = new Date(2026, 11, 28, 0, 30);
  const at = (...d: [number, number, number, number]) => new Date(...d).getTime() / 1000;
  assert.equal(dayOf(at(2026, 11, 28, 0), now), 'Today');
  assert.equal(dayOf(at(2026, 11, 27, 23), now), 'Yesterday');
  assert.equal(dayOf(at(2026, 11, 3, 12), now), 'December 3');
  assert.equal(dayOf(at(2025, 11, 3, 12), now), 'December 3, 2025');
});
