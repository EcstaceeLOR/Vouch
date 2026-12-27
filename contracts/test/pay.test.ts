import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { setup, usd } from './setup.ts';

describe('paying through trust', () => {
  it('lets someone with no money pay a stranger through a mutual contact', async () => {
    const t = await setup();
    const [ada, bola, chidi] = t.wallets;
    await t.vouch(bola, chidi, usd(100)); // Bola trusts Chidi
    await t.vouch(ada, bola, usd(100)); // Ada trusts Bola
    const { payment } = await t.pay(chidi, [bola, ada], usd(40));
    assert.equal(await t.decBool(ada, payment.ok), true);
    assert.equal(await t.dec(ada, payment.amount), usd(40));
    assert.equal(await t.debt(chidi, bola), usd(40));
    assert.equal(await t.debt(bola, ada), usd(40));
  });

  it('moves nothing anywhere if any single hop is over its limit', async () => {
    const t = await setup();
    const [ada, bola, chidi, dayo] = t.wallets;
    await t.vouch(bola, chidi, usd(100));
    await t.vouch(dayo, bola, usd(10)); // the weak hop
    await t.vouch(ada, dayo, usd(100));
    const { payment } = await t.pay(chidi, [bola, dayo, ada], usd(40));
    assert.equal(await t.decBool(chidi, payment.ok), false);
    assert.equal(await t.dec(ada, payment.amount), 0n);
    assert.equal(await t.debt(chidi, bola), 0n);
    assert.equal(await t.debt(bola, dayo), 0n);
    assert.equal(await t.debt(dayo, ada), 0n);
  });

  it('accepts exactly the limit, then declines one more unit', async () => {
    const t = await setup();
    const [ada, bola] = t.wallets;
    await t.vouch(ada, bola, usd(50));
    assert.equal(await t.decBool(bola, (await t.pay(bola, [ada], usd(50))).payment.ok), true);
    assert.equal(await t.decBool(bola, (await t.pay(bola, [ada], 1n)).payment.ok), false);
    assert.equal(await t.debt(bola, ada), usd(50));
  });

  it('cancels opposite debts instead of stacking them', async () => {
    const t = await setup();
    const [ada, bola] = t.wallets;
    await t.vouch(ada, bola, usd(50));
    await t.vouch(bola, ada, usd(50));
    await t.pay(bola, [ada], usd(30));
    await t.pay(ada, [bola], usd(45));
    assert.equal(await t.debt(bola, ada), 0n);
    assert.equal(await t.debt(ada, bola), usd(15));
  });

  it('works at the maximum route length', async () => {
    const t = await setup();
    const [a, b, c, d, e] = t.wallets;
    await t.vouch(b, a, usd(20));
    await t.vouch(c, b, usd(20));
    await t.vouch(d, c, usd(20));
    await t.vouch(e, d, usd(20));
    const { payment, hash } = await t.pay(a, [b, c, d, e], usd(20));
    assert.equal(await t.decBool(e, payment.ok), true);
    assert.equal(await t.debt(d, e), usd(20));
    const r = await t.pub.getTransactionReceipt({ hash });
    console.log('    4-hop payment gas:', r.gasUsed.toString());
  });

  it('cannot be tricked by huge amounts that would wrap around', async () => {
    const t = await setup();
    const [ada, bola] = t.wallets;
    await t.vouch(ada, bola, 2n ** 64n - 1n);
    await t.pay(bola, [ada], usd(5));
    const { payment } = await t.pay(bola, [ada], 2n ** 64n - 1n);
    assert.equal(await t.decBool(bola, payment.ok), false);
    assert.equal(await t.debt(bola, ada), usd(5));
  });
});
