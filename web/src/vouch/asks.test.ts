import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Address, Hex } from 'viem';
import { canCollect, clearedSince, dayIsOver, describeDue, fromField, happened, nameDay, reminderFor, today, toField, waitToRemind } from './asks.ts';
import type { Entry } from './history.ts';

const [buyer, maryam, kenny] = ['0xb1', '0xb2', '0xb3'] as [Address, Address, Address];
/** In these tests a handle is simply the amount. */
const amount = (h: Hex) => (h === '0x' ? undefined : BigInt(h));
const entry = (at: number, kind: Entry['kind'], units: number | null, ...people: Address[]): Entry =>
  ({ id: at, at, kind, people, amount: units === null ? '0x' : `0x${units.toString(16)}`, ok: '0x1' });

test('days are the same calendar day in every time zone', () => {
  assert.equal(fromField('2027-01-10'), 20_828);
  assert.equal(toField(20_828), '2027-01-10');
  assert.equal(today(new Date(2027, 0, 10, 0, 5)), 20_828);
  assert.equal(today(new Date(2027, 0, 10, 23, 55)), 20_828);
  assert.equal(fromField(''), null);
  assert.equal(fromField('2027-13-40'), null);
});

test('nothing can be collected until the day has ended everywhere', () => {
  const day = fromField('2027-01-10')!;
  // The last place where a day ends is 12 hours behind UTC.
  assert.equal(dayIsOver(day), Date.parse('2027-01-11T12:00:00Z') / 1000);
  assert.equal(canCollect(day, dayIsOver(day) - 1), false);
  assert.equal(canCollect(day, dayIsOver(day)), true);
});

test('says when a debt is due', () => {
  const now = fromField('2026-12-28')!;
  assert.equal(describeDue(now, now), 'due today');
  assert.equal(describeDue(now + 1, now), 'due tomorrow');
  assert.equal(describeDue(now + 3, now), 'due December 31');
  assert.equal(describeDue(now - 1, now), 'overdue since yesterday');
  assert.equal(describeDue(now - 8, now), 'overdue since December 20');
  assert.equal(nameDay(fromField('2027-01-10')!, now), 'January 10');
  assert.equal(nameDay(fromField('2027-12-10')!, now), 'December 10, 2027');
  assert.equal(happened(new Date(2026, 11, 28, 9).getTime() / 1000, now), 'today');
  assert.equal(happened(new Date(2026, 11, 20, 9).getTime() / 1000, now), 'on December 20');
});

test('a reminder doesn’t ask to be paid by a day that has passed', () => {
  const now = fromField('2026-12-28')!;
  assert.equal(reminderFor('$30.00', now + 3, 'Maryam', now), 'Hi Maryam, you owe me $30.00 on Vouch. Could you pay me back by December 31? You can settle up here:');
  assert.equal(reminderFor('$30.00', now, '', now), 'Hi, you owe me $30.00 on Vouch. Could you pay me back by the end of today? You can settle up here:');
  assert.equal(reminderFor('$30.00', now - 2, 'Maryam', now), 'Hi Maryam, you owe me $30.00 on Vouch, and it was due December 26. Could you pay me back? You can settle up here:');
  assert.equal(reminderFor('$30.00', null, 'Maryam', now), 'Hi Maryam, you owe me $30.00 on Vouch. Could you pay me back? You can settle up here:');
});

test('the same person can be reminded again after a day', () => {
  assert.equal(waitToRemind(1_000, 1_000), 86_400);
  assert.equal(waitToRemind(1_000, 1_000 + 86_400), 0);
});

test('an ask counts until the debt it was about has been paid', () => {
  // The buyer pays Kenny 50 through Maryam at 100, and Maryam asks for it at 200.
  const bag = entry(100, 'payment', 50, buyer, maryam, kenny);
  assert.equal(clearedSince([bag], buyer, maryam, 50n, 200, amount), false);
  const part = entry(300, 'settlement', 20, buyer, maryam);
  assert.equal(clearedSince([part, bag], buyer, maryam, 30n, 200, amount), false, 'part of it is still owed');
  const rest = entry(400, 'cash', 30, buyer, maryam);
  assert.equal(clearedSince([rest, part, bag], buyer, maryam, 0n, 200, amount), true, 'all paid');
  const shoes = entry(500, 'payment', 15, buyer, maryam, kenny);
  assert.equal(clearedSince([shoes, rest, part, bag], buyer, maryam, 15n, 200, amount), true, 'a new debt is not covered by the old ask');
  assert.equal(clearedSince([shoes, rest, part, bag], buyer, maryam, 15n, 600, amount), false, 'a new ask covers it');
});

test('buying more before paying keeps the ask', () => {
  const list = [entry(300, 'payment', 10, buyer, maryam, kenny), entry(100, 'payment', 50, buyer, maryam, kenny)];
  assert.equal(clearedSince(list, buyer, maryam, 60n, 200, amount), false);
});

test('a debt can also be cleared by a payment the other way', () => {
  const back = entry(300, 'payment', 70, maryam, buyer);
  const again = entry(400, 'payment', 45, buyer, maryam);
  assert.equal(clearedSince([again, back, entry(100, 'payment', 50, buyer, maryam)], buyer, maryam, 25n, 200, amount), true);
});

test('other people’s part of a payment changes nothing, and covered amounts are not guessed', () => {
  assert.equal(clearedSince([entry(300, 'payment', 90, buyer, kenny, maryam)], buyer, maryam, 50n, 200, amount), false);
  assert.equal(clearedSince([entry(300, 'payment', null, buyer, maryam)], buyer, maryam, 50n, 200, amount), false);
});
