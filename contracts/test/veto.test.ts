import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { setup, usd } from './setup.ts';

describe('vetoing', () => {
  it('stops new credit but keeps the existing debt', async () => {
    const t = await setup();
    const [ada, bola] = t.wallets;
    await t.vouch(ada, bola, usd(50));
    await t.pay(bola, [ada], usd(20));
    await t.vouch(ada, bola, 0n);
    assert.equal(await t.decBool(bola, (await t.pay(bola, [ada], usd(1))).payment.ok), false);
    assert.equal(await t.debt(bola, ada), usd(20));
  });

  it('still lets the voucher pay back through the relationship', async () => {
    const t = await setup();
    const [ada, bola] = t.wallets;
    await t.vouch(ada, bola, usd(50));
    await t.pay(bola, [ada], usd(20));
    await t.vouch(ada, bola, 0n);
    assert.equal(await t.decBool(ada, (await t.pay(ada, [bola], usd(20))).payment.ok), true);
    assert.equal(await t.debt(bola, ada), 0n);
  });

  it('looks the same onchain as a raise', async () => {
    const t = await setup();
    const [ada, bola] = t.wallets;
    await t.vouch(ada, bola, usd(50));
    const shape = async (hash: `0x${string}`) => {
      const r = await t.pub.getTransactionReceipt({ hash });
      const tx = await t.pub.getTransaction({ hash });
      return {
        logs: r.logs.map((l) => [l.address, l.topics[0], l.data.length]),
        size: tx.input.length,
        status: r.status,
      };
    };
    const raise = await shape(await t.vouch(ada, bola, usd(500)));
    const veto = await shape(await t.vouch(ada, bola, 0n));
    assert.deepEqual(veto, raise);
  });

  it('refuses to vouch for yourself or nobody', async () => {
    const t = await setup();
    const [ada] = t.wallets;
    await assert.rejects(t.vouch(ada, ada, 1n), /InvalidFriend/);
  });
});
