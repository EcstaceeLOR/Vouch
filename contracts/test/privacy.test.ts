import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { setup, usd } from './setup.ts';

describe('who can see what', () => {
  it('shows a limit to the voucher only, not even to the friend', async () => {
    const t = await setup();
    const [ada, bola, eve] = t.wallets;
    await t.vouch(ada, bola, usd(75));
    const h = await t.vv.read.limitOf([t.addr(ada), t.addr(bola)]);
    assert.equal(await t.dec(ada, h), usd(75));
    await assert.rejects(t.dec(bola, h), /not authorized/i);
    await assert.rejects(t.dec(eve, h), /not authorized/i);
  });

  it('hides debts and results from outsiders and from the middle of the route', async () => {
    const t = await setup();
    const [ada, bola, chidi, eve] = t.wallets;
    await t.vouch(bola, chidi, usd(100));
    await t.vouch(ada, bola, usd(100));
    const { payment } = await t.pay(chidi, [bola, ada], usd(40));
    await assert.rejects(t.dec(eve, payment.amount), /not authorized/i);
    await assert.rejects(t.decBool(bola, payment.ok), /not authorized/i);
    await assert.rejects(t.debt(bola, ada, chidi), /not authorized/i);
    await assert.rejects(t.debt(chidi, bola, ada), /not authorized/i);
  });

  it('does not reveal a declined payment through the transaction status or events', async () => {
    const t = await setup();
    const [ada, bola] = t.wallets;
    await t.vouch(ada, bola, usd(10));
    const good = await t.pay(bola, [ada], usd(1));
    const bad = await t.pay(bola, [ada], usd(1000));
    const a = await t.pub.getTransactionReceipt({ hash: good.hash });
    const b = await t.pub.getTransactionReceipt({ hash: bad.hash });
    assert.equal(a.status, b.status);
    assert.deepEqual(a.logs.map((l) => l.topics[0]), b.logs.map((l) => l.topics[0]));
  });

  it('limits how often a payer can probe hidden limits', async () => {
    const t = await setup(2);
    const [ada, bola] = t.wallets;
    await t.vouch(ada, bola, usd(10));
    await t.pay(bola, [ada], usd(100));
    await t.pay(bola, [ada], usd(100));
    assert.equal(await t.vv.read.attemptsLeft([t.addr(bola)]), 0n);
    await assert.rejects(t.pay(bola, [ada], usd(5)), /TooManyAttempts/);
    await t.networkHelpers.time.increase(24 * 60 * 60 + 1);
    assert.equal(await t.decBool(bola, (await t.pay(bola, [ada], usd(5))).payment.ok), true);
  });
});
