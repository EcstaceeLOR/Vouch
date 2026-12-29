import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Address } from 'viem';
import { directPayments, isAfter, mergeEntries, savedPayments, type TransferLog } from './transfers.ts';

const [me, kenny, dayo] = ['0x1111111111111111111111111111111111111111', '0x2222222222222222222222222222222222222222', '0x3333333333333333333333333333333333333333'] as const;
const [token, vouch, repayments, nobody] = [`0x${'c'.repeat(40)}`, `0x${'d'.repeat(40)}`, `0x${'e'.repeat(40)}`, `0x${'0'.repeat(40)}`] as const;
let index = 0;
const log = (from: Address, to: Address, address: Address = token): TransferLog =>
  ({ address, args: { from, to, amount: '0xabc1' }, blockNumber: 151_269_760n, logIndex: index++, transactionHash: '0xfeed' });
const read = (...logs: TransferLog[]) => directPayments(logs, me, { token, contracts: [vouch, repayments] }, () => 100);

test('keeps payments between this person and someone else, both ways', () => {
  assert.deepEqual(read(log(me, kenny), log(kenny, me), log(kenny, dayo)).map((e) => e.people), [[me, kenny], [kenny, me]]);
});

test('leaves out what Vouch already records, and money someone added', () => {
  assert.deepEqual(read(log(me, vouch), log(vouch, me), log(repayments, me), log(nobody, me), log(me, nobody), log(me, me)), []);
});

test('ignores a fake token that announces a payment', () => {
  assert.deepEqual(read(log(kenny, me, dayo)), []);
});

test('ids stay exact and never clash with Vouch’s own', () => {
  const [a, b] = read(log(me, kenny), log(me, kenny));
  assert.ok(a!.id !== b!.id && Number.isSafeInteger(a!.id) && a!.id > 1_000_000_000);
});

test('an earlier payment never counts for a later request', () => {
  const [e] = read(log(kenny, me));
  assert.deepEqual([151_269_759n, 151_269_760n, 151_269_761n, undefined].map((b) => isAfter(e!, b)), [true, false, false, false]);
});

test('the same payment found twice is listed once, newest first', () => {
  const [a] = read(log(me, kenny));
  const later = { ...a!, id: a!.id + 1, at: 200 };
  assert.deepEqual(mergeEntries([a!], [later, { ...a! }]), [later, a]);
});

test('saved payments survive a round trip, and damaged ones are dropped', () => {
  const list = read(log(me, kenny));
  assert.deepEqual(savedPayments(JSON.stringify([...list, { ...list[0], people: ['<b>', me] }, { ...list[0], id: 'x' }, null])), list);
  assert.deepEqual([null, '', '{', '{}'].map(savedPayments), [[], [], [], []]);
});
