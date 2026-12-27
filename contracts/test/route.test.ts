import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { setup, usd } from './setup.ts';

describe('route checks', () => {
  it('rejects empty, too long, repeated, self and unconnected routes', async () => {
    const t = await setup();
    const [a, b, c, d, e, f] = t.wallets;
    await t.vouch(b, a, usd(10));
    await t.vouch(c, b, usd(10));
    await assert.rejects(t.pay(a, [], 1n), /InvalidRoute/);
    await assert.rejects(t.pay(a, [b, c, d, e, f], 1n), /InvalidRoute/);
    await assert.rejects(t.pay(a, [b, c, b], 1n), /InvalidRoute/);
    await assert.rejects(t.pay(a, [b, a], 1n), /InvalidRoute/);
    await assert.rejects(t.pay(a, [b, d], 1n), /NotConnected/);
  });

  it('lists connections once even after many updates', async () => {
    const t = await setup();
    const [a, b] = t.wallets;
    await t.vouch(a, b, usd(10));
    await t.vouch(a, b, 0n);
    await t.vouch(a, b, usd(30));
    assert.equal((await t.vv.read.vouchedFor([t.addr(a)])).length, 1);
    assert.equal((await t.vv.read.vouchedBy([t.addr(b)])).length, 1);
  });
});
