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

  it('hides a payment from outsiders, and each debt from everyone but its two people', async () => {
    const t = await setup();
    const [ada, bola, chidi, eve] = t.wallets;
    await t.vouch(bola, chidi, usd(100));
    await t.vouch(ada, bola, usd(100));
    const { payment } = await t.pay(chidi, [bola, ada], usd(40));
    await assert.rejects(t.dec(eve, payment.amount), /not authorized/i);
    await assert.rejects(t.decBool(eve, payment.ok), /not authorized/i);
    await assert.rejects(t.debt(bola, ada, chidi), /not authorized/i);
    await assert.rejects(t.debt(chidi, bola, ada), /not authorized/i);
  });

  it('keeps every hop separate on a first payment through the longest route', async () => {
    const t = await setup();
    const people = t.wallets.slice(0, 5);
    for (let i = 0; i < 4; i++) await t.vouch(people[i + 1], people[i], usd(100));
    await t.pay(people[0], people.slice(1), usd(40));

    const handles = [];
    for (let i = 0; i < 4; i++) {
      handles.push(await t.vv.read.debtOf([t.addr(people[i]), t.addr(people[i + 1])]));
      handles.push(await t.vv.read.debtOf([t.addr(people[i + 1]), t.addr(people[i])]));
    }
    assert.equal(new Set(handles).size, handles.length, 'two debts share a handle');

    for (let hop = 0; hop < 4; hop++) {
      for (const [i, person] of people.entries()) {
        const allowed = i === hop || i === hop + 1;
        const read = t.debt(people[hop], people[hop + 1], person);
        if (allowed) assert.equal(await read, usd(40));
        else await assert.rejects(read, /not authorized/i);
      }
    }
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

  it('keeps strangers from asking about limits between other people', async () => {
    const t = await setup();
    const [ada, bola, stranger] = t.wallets;
    await t.vouch(ada, bola, usd(50));
    await t.pay(bola, [ada], usd(20));
    await t.vouch(stranger, bola, usd(50)); // anyone can vouch for anyone
    await assert.rejects(t.pay(stranger, [bola, ada], 0n), /NotConnected/);
    await assert.rejects(t.pay(stranger, [bola], 0n), /NotConnected/);
  });

  it('answers a payment of nothing the same way before and after a veto', async () => {
    const t = await setup();
    const [ada, bola, chidi] = t.wallets;
    await t.vouch(ada, bola, usd(50));
    await t.vouch(bola, chidi, usd(5));
    await t.pay(bola, [ada], usd(20));
    const nothing = async () => {
      const { payment } = await t.pay(chidi, [bola, ada], 0n);
      return [await t.decBool(chidi, payment.ok), await t.dec(chidi, payment.amount)];
    };
    assert.deepEqual(await nothing(), [true, 0n]);
    await t.vouch(ada, bola, 0n);
    assert.deepEqual(await nothing(), [true, 0n]);
    assert.equal(await t.debt(bola, ada), usd(20));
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
