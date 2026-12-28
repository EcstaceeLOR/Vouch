import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { setup, usd } from './setup.ts';

type S = Awaited<ReturnType<typeof setup>>;
let s: S;
let reminders: any;
let kenny: S['wallets'][number], maryam: typeof kenny, buyer: typeof kenny, outsider: typeof kenny;

const JAN_10 = 20_828n; // 2027-01-10, counted in days from 1970-01-01
const DAY = 86_400;

before(async () => {
  s = await setup();
  [, kenny, maryam, buyer, outsider] = s.wallets as any;
  reminders = await s.viem.deployContract('Reminders', [s.vv.address]);
  await s.vouch(kenny, maryam, usd(100));
  await s.vouch(maryam, buyer, usd(60));
  await s.pay(buyer, [maryam, kenny], usd(50));
});

const setDate = async (creditor: typeof kenny, debtor: typeof kenny, day: bigint) =>
  reminders.write.setDate([s.addr(debtor), ...(await s.enc(creditor, day, reminders.address))], { account: creditor.account });
const remind = (creditor: typeof kenny, debtor: typeof kenny) =>
  reminders.write.remind([s.addr(debtor)], { account: creditor.account });
/** What `creditor` asked `debtor` for, as the debtor's app reads it. */
const askOf = async (creditor: typeof kenny, debtor: typeof kenny) =>
  (await reminders.read.between([s.addr(debtor), [s.addr(creditor)]]))[0][0];

test('both people can read the date, and nobody else can', async () => {
  await setDate(kenny, maryam, JAN_10);
  const { payBy, dateSetAt } = await askOf(kenny, maryam);
  assert.ok(dateSetAt > 0n);
  assert.equal(await s.dec(kenny, payBy, reminders.address), JAN_10);
  assert.equal(await s.dec(maryam, payBy, reminders.address), JAN_10);
  await assert.rejects(s.dec(buyer, payBy, reminders.address));
  await assert.rejects(s.dec(outsider, payBy, reminders.address));
});

test('a date can be changed and removed, and both look the same from outside', async () => {
  const pub = await s.pub.getTransactionReceipt({ hash: await setDate(kenny, maryam, JAN_10 + 7n) });
  assert.equal(await s.dec(maryam, (await askOf(kenny, maryam)).payBy, reminders.address), JAN_10 + 7n);
  const removed = await s.pub.getTransactionReceipt({ hash: await setDate(kenny, maryam, 0n) });
  assert.equal(await s.dec(maryam, (await askOf(kenny, maryam)).payBy, reminders.address), 0n);
  assert.deepEqual(
    pub.logs.filter((l) => l.address === reminders.address).map((l) => l.topics),
    removed.logs.filter((l) => l.address === reminders.address).map((l) => l.topics),
  );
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
  await assert.rejects(setDate(outsider, buyer, JAN_10), /NeverVouched/);
  // The buyer owes Maryam, not Kenny, so Kenny has nothing to ask the buyer for.
  await assert.rejects(remind(kenny, buyer), /NeverVouched/);
  // Being owed is one way: the debtor can't remind the creditor.
  await assert.rejects(remind(buyer, maryam), /NeverVouched/);
});

test('one call reads both directions, and empty where nobody asked', async () => {
  const [toMaryam, byMaryam] = await reminders.read.between([s.addr(maryam), [s.addr(kenny), s.addr(buyer), s.addr(outsider)]]);
  assert.ok(toMaryam[0].dateSetAt > 0n, 'Kenny asked Maryam');
  assert.equal(toMaryam[1].remindedAt, 0n, 'the buyer asked for nothing');
  assert.ok(byMaryam[1].remindedAt > 0n, 'Maryam reminded the buyer');
  assert.equal(byMaryam[0].dateSetAt, 0n);
  assert.deepEqual([toMaryam[2].dateSetAt, byMaryam[2].remindedAt], [0n, 0n]);
});

test('asking changes no debt', async () => {
  assert.equal(await s.debt(maryam, kenny), usd(50));
  assert.equal(await s.debt(buyer, maryam), usd(50));
});
