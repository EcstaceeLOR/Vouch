import assert from 'node:assert/strict';
import { test } from 'node:test';
import { linkTo, parseRoute, type Route } from './router.ts';

const to = '0x3d2CC19d77d49016c54e28857908799e8B0dBFDc';

test('payment and invite links survive a round trip', () => {
  const routes: Route[] = [
    { page: 'pay', to, amount: 40_500_000n, note: 'Lunch & a coffee #2', name: 'Zoë' },
    { page: 'pay', to, amount: undefined, note: undefined, name: undefined },
    { page: 'vouch', to, name: 'A/B?c=d', by: undefined },
    { page: 'vouch', to, name: 'Maryam', by: 'Zoë & co' },
    { page: 'receipt', hash: `0x${'ab'.repeat(32)}` },
    { page: 'person', address: to },
    { page: 'home' },
    { page: 'about' },
    { page: 'activity' },
  ];
  for (const r of routes) assert.deepEqual(parseRoute(linkTo(r)), r);
});

test('ignores anything in a link that is not valid', () => {
  assert.deepEqual(parseRoute('#/pay/0x123?amount=-5'), { page: 'pay', to: undefined, amount: undefined, note: undefined, name: undefined });
  assert.deepEqual(parseRoute('#/people/javascript:alert(1)'), { page: 'people' });
  assert.deepEqual(parseRoute('#/nowhere'), { page: 'about' });
  assert.deepEqual(parseRoute('#/receipt/0x12'), { page: 'about' });
  assert.deepEqual(parseRoute(''), { page: 'about' });
});

test('shortens long text in a link', () => {
  const r = parseRoute(`#/pay/${to}?for=${'x'.repeat(500)}&name=${'y'.repeat(500)}`);
  assert.ok(r.page === 'pay' && r.note?.length === 80 && r.name?.length === 40);
});
