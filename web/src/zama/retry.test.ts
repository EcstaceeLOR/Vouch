import assert from 'node:assert/strict';
import { test } from 'node:test';
import { connectionTrouble, networkTrouble, retry } from './retry.ts';

const failing = (times: number, error: unknown) => {
  const work = async () => {
    work.calls++;
    if (work.calls <= times) throw error;
    return 'done';
  };
  work.calls = 0;
  return work;
};
const dropped = Object.assign(new Error('Encryption failed'), { code: 'ENCRYPTION_FAILED' });

test('gets through a few dropped requests', async () => {
  const work = failing(3, dropped);
  assert.equal(await retry(work, 5, 0, connectionTrouble), 'done');
  assert.equal(work.calls, 4);
});

test('gives up in the end, with the real reason', async () => {
  const work = failing(99, dropped);
  await assert.rejects(retry(work, 5, 0, connectionTrouble), dropped);
  assert.equal(work.calls, 5);
});

test('does not repeat something the user has to change', async () => {
  for (const code of ['SIGNING_REJECTED', 'WALLET_ACCOUNT_CHANGED', 'CHAIN_MISMATCH', 4001]) {
    const work = failing(99, Object.assign(new Error('no'), { code }));
    await assert.rejects(retry(work, 5, 0, connectionTrouble));
    assert.equal(work.calls, 1, String(code));
  }
});

test('tries again when a part of the app fails to download', () => {
  assert.equal(connectionTrouble(new TypeError('Failed to fetch dynamically imported module')), true);
  assert.equal(connectionTrouble(undefined), false);
});

test('checks a transaction again after network trouble, but accepts a refusal', async () => {
  const wrapped = (name: string) => Object.assign(new Error('Contract call failed'), { name: 'ContractFunctionExecutionError', cause: Object.assign(new Error(name), { name }) });
  const stumbles = failing(2, wrapped('UnknownRpcError'));
  assert.equal(await retry(stumbles, 3, 1, networkTrouble), 'done');
  for (const reason of ['ContractFunctionRevertedError', 'InsufficientFundsError']) {
    const refused = failing(1, wrapped(reason));
    await assert.rejects(retry(refused, 3, 1, networkTrouble));
    assert.equal(refused.calls, 1);
  }
});
