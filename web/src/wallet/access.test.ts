import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { EIP1193Provider } from 'viem';
import { withAccess } from './access.ts';

const no = (code: number) => Object.assign(new Error('no'), { code });

/** A wallet that lists the account but refuses to use it until it is asked for access again. */
function forgetful(answer: () => unknown = () => null) {
  const asked: string[] = [];
  let allowed = false;
  const request = async ({ method }: { method: string }) => {
    asked.push(method);
    if (method === 'wallet_requestPermissions') { const a = answer(); allowed = true; return a; }
    if (!allowed) throw no(4100);
    return '0xdone';
  };
  const wallet = withAccess({ request, on() {}, removeListener() {} } as unknown as EIP1193Provider);
  return { asked, send: (method: string) => (wallet.request as (q: { method: string }) => Promise<unknown>)({ method }) };
}

test('asks for access again, then repeats the request', async () => {
  for (const method of ['eth_sendTransaction', 'eth_signTypedData_v4']) {
    const { asked, send } = forgetful();
    assert.equal(await send(method), '0xdone');
    assert.equal(await send(method), '0xdone');
    assert.deepEqual(asked, [method, 'wallet_requestPermissions', method, method]);
  }
});

test('asks only once, and only for requests that use the account', async () => {
  const { asked, send } = forgetful();
  await assert.rejects(send('wallet_switchEthereumChain'), { code: 4100 });
  assert.deepEqual(asked, ['wallet_switchEthereumChain']);

  const always = withAccess({ request: async ({ method }: { method: string }) => { if (method !== 'wallet_requestPermissions') throw no(4100); } } as unknown as EIP1193Provider);
  await assert.rejects(always.request({ method: 'eth_sendTransaction', params: [{}] } as never), { code: 4100 });
});

test('says so when the person declines, and otherwise keeps the first reason', async () => {
  await assert.rejects(forgetful(() => { throw no(4001); }).send('eth_sendTransaction'), { code: 4001 });
  await assert.rejects(forgetful(() => { throw no(4200); }).send('eth_sendTransaction'), { code: 4100 });
});

test('leaves other refusals alone', async () => {
  let calls = 0;
  const wallet = withAccess({ request: async () => { calls++; throw no(4001); } } as unknown as EIP1193Provider);
  await assert.rejects(wallet.request({ method: 'eth_sendTransaction', params: [{}] } as never), { code: 4001 });
  assert.equal(calls, 1);
});
