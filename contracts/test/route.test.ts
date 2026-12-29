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

  it('goes against a vouch only once there may be a debt to pay back', async () => {
    const t = await setup();
    const [ada, bola] = t.wallets;
    await t.vouch(ada, bola, usd(50));
    await assert.rejects(t.pay(ada, [bola], usd(5)), /NotConnected/);
    await t.pay(bola, [ada], usd(20));
    assert.equal(await t.decBool(ada, (await t.pay(ada, [bola], usd(5))).payment.ok), true);
    assert.equal(await t.debt(bola, ada), usd(15));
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
