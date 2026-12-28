import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { setup, usd } from './setup.ts';

const [PAYMENT, SETTLEMENT, CASH] = [0, 1, 2];

describe('history', () => {
  async function withChain() {
    const t = await setup();
    const [ada, bola, chidi, eve] = t.wallets;
    await t.vouch(bola, chidi, usd(100));
    await t.vouch(ada, bola, usd(100));
    return { ...t, ada, bola, chidi, eve };
  }

  it('tells the person in the middle where a debt came from', async () => {
    const t = await withChain();
    await t.pay(t.chidi, [t.bola, t.ada], usd(40));
    for (const person of [t.chidi, t.bola, t.ada]) {
      const [entry, ...rest] = await t.history(person);
      assert.equal(rest.length, 0);
      assert.equal(entry.kind, PAYMENT);
      assert.deepEqual(entry.people.map((a) => a.toLowerCase()), [t.chidi, t.bola, t.ada].map((w) => t.addr(w).toLowerCase()));
      assert.equal(await t.dec(person, entry.amount), usd(40));
      assert.equal(await t.decBool(person, entry.ok), true);
    }
    assert.equal((await t.history(t.eve)).length, 0);
  });

  it('records a declined payment as nothing moved', async () => {
    const t = await withChain();
    await t.pay(t.chidi, [t.bola, t.ada], usd(400));
    const [entry] = await t.history(t.bola);
    assert.equal(await t.dec(t.bola, entry.amount), 0n);
    assert.equal(await t.decBool(t.bola, entry.ok), false);
  });

  it('records what a settlement really paid, for the two people only', async () => {
    const t = await withChain();
    await t.pay(t.chidi, [t.bola, t.ada], usd(40));
    await t.token.write.mint([t.addr(t.bola), usd(500)]);
    await t.settle(t.bola, t.ada, usd(60)); // 20 more than the debt, which comes back

    const entry = (await t.history(t.ada)).at(-1)!;
    assert.equal(entry.kind, SETTLEMENT);
    assert.deepEqual(entry.people.map((a) => a.toLowerCase()), [t.bola, t.ada].map((w) => t.addr(w).toLowerCase()));
    assert.equal(await t.dec(t.ada, entry.amount), usd(40));
    assert.equal(await t.dec(t.bola, entry.amount), usd(40));
    await assert.rejects(t.dec(t.chidi, entry.amount), /not authorized/i);
    assert.equal((await t.history(t.chidi)).length, 1);
  });

  it('records nothing moved when a settlement had no money behind it', async () => {
    const t = await withChain();
    await t.pay(t.chidi, [t.bola, t.ada], usd(40));
    await t.token.write.mint([t.addr(t.bola), usd(5)]);
    await t.settle(t.bola, t.ada, usd(40));
    assert.equal(await t.dec(t.ada, (await t.history(t.ada)).at(-1)!.amount), 0n);
  });

  it('records a debt written down after a cash payment', async () => {
    const t = await withChain();
    await t.pay(t.chidi, [t.bola], usd(40));
    await t.vv.write.forgive([t.addr(t.chidi), ...(await t.enc(t.bola, usd(100)))], { account: t.bola.account });
    const entry = (await t.history(t.chidi)).at(-1)!;
    assert.equal(entry.kind, CASH);
    assert.equal(await t.dec(t.chidi, entry.amount), usd(40)); // never more than the debt
    await assert.rejects(t.dec(t.ada, entry.amount), /not authorized/i);
  });

  it('adds up to the debt it explains', async () => {
    const t = await withChain();
    await t.pay(t.chidi, [t.bola, t.ada], usd(40));
    await t.pay(t.chidi, [t.bola], usd(7));
    await t.pay(t.chidi, [t.bola, t.ada], usd(900)); // declined
    await t.vv.write.forgive([t.addr(t.chidi), ...(await t.enc(t.bola, usd(12)))], { account: t.bola.account });
    let sum = 0n;
    for (const e of await t.history(t.chidi)) sum += (e.kind === PAYMENT ? 1n : -1n) * (await t.dec(t.chidi, e.amount));
    assert.equal(sum, usd(35));
    assert.equal(await t.debt(t.chidi, t.bola), sum);
  });

  it('can be read a page at a time', async () => {
    const t = await withChain();
    for (let i = 1; i <= 5; i++) await t.pay(t.chidi, i % 2 ? [t.bola, t.ada] : [t.bola], usd(i));
    const ada = t.addr(t.ada);
    assert.equal(await t.vv.read.entryCount(), 5n);
    assert.equal(await t.vv.read.historyLength([ada]), 3n);
    assert.deepEqual((await t.vv.read.historyOf([ada, 0n, 2n]))[0], [0n, 2n]);
    assert.deepEqual((await t.vv.read.historyOf([ada, 2n, 50n]))[0], [4n]);
    assert.deepEqual((await t.vv.read.historyOf([ada, 3n, 50n]))[0], []);
    assert.deepEqual((await t.vv.read.historyOf([ada, 9n, 2n]))[0], []);
    assert.equal((await t.vv.read.getEntries([1n, 4n])).length, 3);
    assert.equal((await t.vv.read.getEntries([4n, 99n])).length, 1);
    assert.equal((await t.vv.read.getEntries([5n, 99n])).length, 0);
  });
});
