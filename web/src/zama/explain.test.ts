import assert from 'node:assert/strict';
import { test } from 'node:test';
import { detailsOf, explain } from './explain.ts';

test('recognises a cancelled request, even when it is wrapped', () => {
  assert.match(explain({ code: 4001 }), /cancelled/);
  assert.match(explain(new Error('outer', { cause: { code: 'SIGNING_REJECTED' } })), /cancelled/);
});

test('explains why the contract refused', (t) => {
  t.mock.method(console, 'error', () => {});
  const refused = new Error('outer', { cause: { name: 'ContractFunctionRevertedError', data: { errorName: 'TooManyAttempts' } } });
  assert.match(explain(refused), /payment attempts/);
  assert.match(explain({ code: 'NO_FEE_MONEY' }), /test BNB/);
  assert.match(explain(new Error('outer', { cause: { name: 'HttpRequestError' } })), /internet connection/);
});

test('says what happened when encrypting fails', (t) => {
  t.mock.method(console, 'error', () => {});
  const failed = (cause: Error) => explain(Object.assign(new Error('Failed to encrypt', { cause }), { code: 'ENCRYPTION_FAILED' }));
  assert.match(failed(new Error('bad proof')), /couldn’t be encrypted.*Nothing was sent/);
  assert.match(failed(new TypeError('Failed to fetch')), /internet connection/);
  assert.match(failed(new RangeError('WebAssembly.Memory(): could not allocate memory')), /ran out of memory/);
  assert.match(explain(new TypeError('Failed to fetch')), /internet connection/);
  assert.match(explain(new TypeError('Failed to fetch dynamically imported module: https://x/a.js')), /Reload the page/);
});

test('explains trouble in the wallet, and keeps the details to pass on', (t) => {
  t.mock.method(console, 'error', () => {});
  const text = explain(new Error('outer', { cause: { code: -32603, name: 'InternalRpcError', message: 'Internal JSON-RPC error.\nmore' } }));
  assert.match(text, /wallet couldn’t send/);
  assert.equal(detailsOf(text), 'Error outer < InternalRpcError -32603 Internal JSON-RPC error.');
  assert.match(explain({ code: 4100 }), /access to this account/);
  assert.equal(detailsOf(explain({ code: 4001 })), undefined);
});

test('says the fee money ran out, even when the wallet only reports a failure', (t) => {
  t.mock.method(console, 'error', () => {});
  const wrapped = { code: -32603, name: 'InternalRpcError', message: 'Internal JSON-RPC error. insufficient funds for gas * price + value' };
  assert.match(explain(new Error('outer', { cause: wrapped })), /enough test BNB/);
  assert.match(explain(new Error('The total cost of executing this transaction exceeds the balance of the account.')), /enough test BNB/);
});

test('says that nothing was sent when the network turns a transaction away', (t) => {
  t.mock.method(console, 'error', () => {});
  const refused = (message: string) => explain(new Error('outer', { cause: { code: -32003, name: 'TransactionRejectedRpcError', message } }));
  assert.match(refused('Transaction creation failed.'), /nothing changed.*try again/);
  assert.equal(detailsOf(refused('Transaction creation failed.')), 'Error outer < TransactionRejectedRpcError -32003 Transaction creation failed.');
  assert.match(refused('insufficient funds for gas * price + value'), /enough test BNB/);
});

test('never shows raw technical errors', (t) => {
  t.mock.method(console, 'error', () => {});
  assert.equal(explain(new Error('0xdeadbeef reverted')).includes('0x'), false);
  assert.match(explain(undefined), /Something went wrong/);
});
