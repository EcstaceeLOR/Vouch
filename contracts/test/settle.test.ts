import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { setup, usd } from './setup.ts';

describe('settling', () => {
  async function withDebt() {
    const t = await setup();
    const [ada, bola] = t.wallets;
    await t.vouch(ada, bola, usd(100));
    await t.pay(bola, [ada], usd(60));
    await t.token.write.mint([t.addr(bola), usd(500)]);
    return { ...t, ada, bola };
  }

  it('pays the creditor and reduces the debt', async () => {
    const t = await withDebt();
    await t.settle(t.bola, t.ada, usd(25));
    assert.equal(await t.debt(t.bola, t.ada), usd(35));
    assert.equal(await t.balance(t.ada), usd(25));
    assert.equal(await t.balance(t.bola), usd(475));
  });

  it('returns anything above the debt', async () => {
    const t = await withDebt();
    await t.settle(t.bola, t.ada, usd(200));
    assert.equal(await t.debt(t.bola, t.ada), 0n);
    assert.equal(await t.balance(t.ada), usd(60));
    assert.equal(await t.balance(t.bola), usd(440));
  });

  it('does not clear debt when the sender lacks the funds', async () => {
    const t = await withDebt();
    await t.settle(t.bola, t.ada, usd(9999));
    assert.equal(await t.debt(t.bola, t.ada), usd(60));
    assert.equal(await t.balance(t.bola), usd(500));
  });

  it('frees up credit once settled', async () => {
    const t = await withDebt();
    assert.equal(await t.decBool(t.bola, (await t.pay(t.bola, [t.ada], usd(90))).payment.ok), false);
    await t.settle(t.bola, t.ada, usd(60));
    assert.equal(await t.decBool(t.bola, (await t.pay(t.bola, [t.ada], usd(90))).payment.ok), true);
  });

  it('lets only the creditor write debt down', async () => {
    const t = await withDebt();
    await t.vv.write.forgive([t.addr(t.bola), ...(await t.enc(t.ada, usd(10)))], { account: t.ada.account });
    assert.equal(await t.debt(t.bola, t.ada), usd(50));
    await t.vv.write.forgive([t.addr(t.ada), ...(await t.enc(t.bola, usd(10)))], { account: t.bola.account });
    assert.equal(await t.debt(t.bola, t.ada), usd(50));
  });

  it('ignores settlement calls that do not come from the token', async () => {
    const t = await withDebt();
    await assert.rejects(
      t.vv.write.onConfidentialTransferReceived([t.addr(t.bola), t.addr(t.bola), `0x${'00'.repeat(32)}`, '0x']),
      /OnlyToken/,
    );
  });
});
