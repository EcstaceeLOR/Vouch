import assert from 'node:assert/strict';
import { before, beforeEach, test } from 'node:test';
import { setup, usd } from './setup.ts';

type S = Awaited<ReturnType<typeof setup>>;
type W = S['wallets'][number];
let s: S;
let r: any;
let kenny: W, maryam: W, buyer: W, outsider: W;

const DAY = 86_400;
const today = () => BigInt(Math.floor(Date.now() / 1000 / DAY));
/** Long enough ago to be over in every time zone. */
const PAST = today() - 3n;
const FUTURE = today() + 7n;

const setDate = async (creditor: W, debtor: W, day: bigint) =>
  r.write.setDate([s.addr(debtor), ...(await s.enc(creditor, day, r.address))], { account: creditor.account });
const remind = (creditor: W, debtor: W) => r.write.remind([s.addr(debtor)], { account: creditor.account });
/** What `creditor` asked `debtor` for, as the debtor's app reads it. */
const askOf = async (creditor: W, debtor: W) => (await r.read.between([s.addr(debtor), [s.addr(creditor)]]))[0][0];
const agreementOf = async (debtor: W, creditor: W) => (await r.read.between([s.addr(debtor), [s.addr(creditor)]]))[3][0];
const allowMoving = (debtor: W, until = 2_000_000_000) =>
  (s.token.write as any).setOperator([r.address, until], { account: debtor.account });
const agree = async (debtor: W, creditor: W, most: bigint, payBy?: string) =>
  r.write.agree([s.addr(creditor), payBy ?? (await askOf(creditor, debtor)).payBy, ...(await s.enc(debtor, most, r.address))], { account: debtor.account });
const collect = async (creditor: W, debtor: W, amount: bigint) =>
  r.write.collect([s.addr(debtor), ...(await s.enc(creditor, amount, r.address))], { account: creditor.account });
const mint = (to: W, amount: bigint) => (s.token.write as any).mint([s.addr(to), amount]);
/** The buyer owes Maryam 50 for a bag, has 200, and agreed that Maryam may collect it after `day`. */
const bag = async (day: bigint) => {
  await s.pay(buyer, [maryam, kenny], usd(50));
  await mint(buyer, usd(200));
  await setDate(maryam, buyer, day);
  await allowMoving(buyer);
  await agree(buyer, maryam, usd(50));
};

// Every test starts from the same three people, so none depends on another.
let fresh: () => Promise<void>;
before(async () => {
  s = await setup();
  [, kenny, maryam, buyer, outsider] = s.wallets as any;
  r = await s.viem.deployContract('Repayments', [s.vv.address]);
  await s.vouch(kenny, maryam, usd(500));
  await s.vouch(maryam, buyer, usd(300));
  const snapshot = await s.networkHelpers.takeSnapshot();
  fresh = () => snapshot.restore();
});
beforeEach(() => fresh());

test('both people can read the date, and nobody else can', async () => {
  await setDate(kenny, maryam, FUTURE);
  const { payBy, dateSetAt } = await askOf(kenny, maryam);
  assert.ok(dateSetAt > 0n);
  assert.equal(await s.dec(kenny, payBy, r.address), FUTURE);
  assert.equal(await s.dec(maryam, payBy, r.address), FUTURE);
  await assert.rejects(s.dec(buyer, payBy, r.address));
  await assert.rejects(s.dec(outsider, payBy, r.address));
});

test('a date can be changed and removed, and both look the same from outside', async () => {
  const events = async (day: bigint) => (await s.pub.getTransactionReceipt({ hash: await setDate(kenny, maryam, day) })).logs
    .filter((l) => l.address.toLowerCase() === r.address.toLowerCase()).map((l) => l.topics);
  const changed = await events(FUTURE);
  assert.equal(await s.dec(maryam, (await askOf(kenny, maryam)).payBy, r.address), FUTURE);
  const removed = await events(0n);
  assert.equal(await s.dec(maryam, (await askOf(kenny, maryam)).payBy, r.address), 0n);
  assert.equal(changed.length, 1);
  assert.deepEqual(changed, removed);
});

test('a reminder can be sent once a day', async () => {
  await remind(maryam, buyer);
  const first = (await askOf(maryam, buyer)).remindedAt;
  assert.ok(first > 0n);
  await assert.rejects(remind(maryam, buyer), /TooSoon/);
  await s.networkHelpers.time.increase(DAY);
  await remind(maryam, buyer);
  assert.ok((await askOf(maryam, buyer)).remindedAt >= first + BigInt(DAY));
});

test('only someone who vouched for a person can ask them', async () => {
  await assert.rejects(remind(outsider, buyer), /NeverVouched/);
  await assert.rejects(setDate(outsider, buyer, FUTURE), /NeverVouched/);
  // The buyer owes Maryam, not Kenny, so Kenny has nothing to ask the buyer for.
  await assert.rejects(remind(kenny, buyer), /NeverVouched/);
  await assert.rejects(remind(buyer, maryam), /NeverVouched/, 'the debtor can’t remind the creditor');
});

test('after the date, the creditor can collect what they agreed on', async () => {
  await bag(PAST);
  assert.equal((await agreementOf(buyer, maryam)).active, true);
  const id = await s.vv.read.entryCount();
  await collect(maryam, buyer, usd(50));
  assert.equal(await s.debt(buyer, maryam), 0n);
  assert.equal(await s.balance(maryam), usd(50));
  assert.equal(await s.balance(buyer), usd(150));
  assert.equal(await s.debt(maryam, kenny), usd(50), 'other debts stay');
  assert.deepEqual(await r.read.wereCollected([[id - 1n, id]]), [false, true]);
  const entry = await s.vv.read.getEntry([id]);
  assert.equal(await s.dec(maryam, entry.amount), usd(50));
  assert.equal(await s.dec(maryam, (await agreementOf(buyer, maryam)).most, r.address), 0n);
});

test('before the date, nothing moves', async () => {
  await bag(FUTURE);
  await collect(maryam, buyer, usd(50));
  assert.equal(await s.debt(buyer, maryam), usd(50));
  assert.equal(await s.balance(buyer), usd(200));
});

test('today is still too early', async () => {
  await bag(today());
  await collect(maryam, buyer, usd(50));
  assert.equal(await s.debt(buyer, maryam), usd(50));
});

test('the creditor can put the date off, but never bring it forward', async () => {
  await bag(FUTURE);
  await setDate(maryam, buyer, PAST);
  await collect(maryam, buyer, usd(50));
  assert.equal(await s.debt(buyer, maryam), usd(50), 'the date they agreed to still counts');

  await fresh();
  await bag(PAST);
  await setDate(maryam, buyer, FUTURE);
  await collect(maryam, buyer, usd(50));
  assert.equal(await s.debt(buyer, maryam), usd(50), 'the later date counts');
});

test('nobody agrees to a date they were not shown', async () => {
  await assert.rejects(agree(buyer, maryam, usd(50)), /DateChanged/, 'there is no date yet');
  await setDate(maryam, buyer, FUTURE);
  const shown = (await askOf(maryam, buyer)).payBy;
  await setDate(maryam, buyer, PAST);
  await assert.rejects(agree(buyer, maryam, usd(50), shown), /DateChanged/);
});

test('never more than they agreed to, even in several goes', async () => {
  await s.pay(buyer, [maryam, kenny], usd(80));
  await mint(buyer, usd(200));
  await setDate(maryam, buyer, PAST);
  await allowMoving(buyer);
  await agree(buyer, maryam, usd(50));
  await collect(maryam, buyer, usd(30));
  await collect(maryam, buyer, usd(80));
  assert.equal(await s.debt(buyer, maryam), usd(30));
  await collect(maryam, buyer, usd(30));
  assert.equal(await s.debt(buyer, maryam), usd(30), 'all 50 have been collected');
  assert.equal(await s.balance(buyer), usd(150));
});

test('asking for more than the debt only takes the debt', async () => {
  await bag(PAST);
  await s.settle(buyer, maryam, usd(35));
  await collect(maryam, buyer, usd(50));
  assert.equal(await s.debt(buyer, maryam), 0n);
  assert.equal(await s.balance(buyer), usd(150), 'the extra 35 came straight back');
  assert.equal(await s.balance(maryam), usd(50));
});

test('an agreement can’t be used for a new debt after the old one was paid', async () => {
  await bag(PAST);
  await s.settle(buyer, maryam, usd(50));
  assert.equal((await agreementOf(buyer, maryam)).active, true);
  await s.pay(buyer, [maryam, kenny], usd(20));
  assert.equal((await agreementOf(buyer, maryam)).active, false);
  await assert.rejects(collect(maryam, buyer, usd(20)), /NotAgreed/);
  await agree(buyer, maryam, usd(20));
  await collect(maryam, buyer, usd(20));
  assert.equal(await s.debt(buyer, maryam), 0n);
});

test('being paid back through a payment counts as paying too', async () => {
  await bag(PAST);
  await s.pay(maryam, [buyer], usd(50));
  await s.pay(buyer, [maryam], usd(20));
  await assert.rejects(collect(maryam, buyer, usd(20)), /NotAgreed/);
});

test('buying more leaves the agreement in place, without covering what was added', async () => {
  await bag(PAST);
  await s.pay(buyer, [maryam, kenny], usd(20));
  await collect(maryam, buyer, usd(70));
  assert.equal(await s.debt(buyer, maryam), usd(20));
  await assert.rejects(collect(maryam, buyer, usd(20)), /NotAgreed/);
});

test('without enough money nothing moves, and a smaller amount still can', async () => {
  await bag(PAST);
  await (s.token.write as any).confidentialTransfer(
    [s.addr(outsider), ...(await s.enc(buyer, usd(170), s.token.address))], { account: buyer.account });
  await collect(maryam, buyer, usd(50));
  assert.equal(await s.debt(buyer, maryam), usd(50));
  assert.equal(await s.dec(maryam, (await agreementOf(buyer, maryam)).most, r.address), usd(50), 'a failed try uses nothing up');
  await collect(maryam, buyer, usd(30));
  assert.equal(await s.debt(buyer, maryam), usd(20));
});

test('the debtor can stop it, here or on the token', async () => {
  await bag(PAST);
  await r.write.stop([s.addr(maryam)], { account: buyer.account });
  await assert.rejects(collect(maryam, buyer, usd(50)), /NotAgreed/);
  await agree(buyer, maryam, usd(50));
  await allowMoving(buyer, 0);
  assert.equal((await agreementOf(buyer, maryam)).active, false);
  await assert.rejects(collect(maryam, buyer, usd(50)), /NotAgreed/);
});

test('an agreement is for one person only', async () => {
  await bag(PAST);
  await assert.rejects(collect(kenny, buyer, usd(50)), /NotAgreed/);
  await assert.rejects(collect(outsider, buyer, usd(50)), /NotAgreed/);
  const { most } = await agreementOf(buyer, maryam);
  assert.equal(await s.dec(maryam, most, r.address), usd(50));
  await assert.rejects(s.dec(kenny, most, r.address));
});

test('a stranger cannot cancel an agreement between two other people', async () => {
  await bag(PAST);
  await s.vouch(outsider, buyer, usd(1)); // anyone can vouch for anyone
  await s.vouch(outsider, maryam, usd(1));
  await assert.rejects(s.pay(outsider, [buyer, maryam], 0n), /NotConnected/);
  await assert.rejects(s.pay(outsider, [maryam, buyer], 0n), /NotConnected/);
  assert.equal((await agreementOf(buyer, maryam)).active, true);
});
