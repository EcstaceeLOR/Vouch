import assert from 'node:assert/strict';
import { it } from 'node:test';
import { setup, usd } from './setup.ts';

// Read from Zama's HCULimit contract on BSC testnet. A payment above either one would always fail.
const MAX_PER_TRANSACTION = 20_000_000;
const MAX_IN_SEQUENCE = 5_000_000;

it('keeps the longest route within the encryption compute limits', async () => {
  const t = await setup();
  const [payer, ...others] = t.wallets;
  const chain = others.slice(0, 4);
  for (const [i, person] of chain.entries()) await t.vouch(person!, i ? chain[i - 1]! : payer!, usd(100));

  const costs = [];
  for (let hops = 1; hops <= chain.length; hops++) {
    const { hash } = await t.pay(payer!, chain.slice(0, hops), usd(1));
    const { globalHCU, maxHCUDepth } = await t.fhevm.computeTransactionHCU(hash);
    const { gasUsed } = await t.pub.getTransactionReceipt({ hash });
    costs.push({ hops, total: globalHCU, inSequence: maxHCUDepth, gas: Number(gasUsed) });
  }
  console.log(JSON.stringify(costs));

  const worst = costs.at(-1)!;
  assert.ok(worst.total < MAX_PER_TRANSACTION, `total ${worst.total}`);
  assert.ok(worst.inSequence < MAX_IN_SEQUENCE, `in sequence ${worst.inSequence}`);
});
