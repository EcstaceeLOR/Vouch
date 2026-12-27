import assert from 'node:assert/strict';
import { test } from 'node:test';
import { explain } from './explain.ts';

test('recognises a cancelled request, even when it is wrapped', () => {
  assert.match(explain({ code: 4001 }), /cancelled/);
  assert.match(explain(new Error('outer', { cause: { code: 'SIGNING_REJECTED' } })), /cancelled/);
});

test('explains why the contract refused', () => {
  const refused = new Error('outer', { cause: { name: 'ContractFunctionRevertedError', data: { errorName: 'TooManyAttempts' } } });
  assert.match(explain(refused), /payment attempts/);
  assert.match(explain({ code: 'NO_FEE_MONEY' }), /test BNB/);
  assert.match(explain(new Error('outer', { cause: { name: 'HttpRequestError' } })), /internet connection/);
});

test('never shows raw technical errors', (t) => {
  t.mock.method(console, 'error', () => {});
  assert.equal(explain(new Error('0xdeadbeef reverted')).includes('0x'), false);
  assert.match(explain(undefined), /Something went wrong/);
});
