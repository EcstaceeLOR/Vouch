import { createWalletClient, custom, parseEventLogs, type Address, type Hex, type TransactionReceipt } from 'viem';
import { bscTestnet } from 'viem/chains';
import { early, publicClient, type Session } from '../zama/client.ts';
import { VOUCH } from '../zama/config.ts';
import { vouchAbi } from './abi.ts';
import { findRoutes, type Route, type Vouch } from './routes.ts';

const contract = { address: VOUCH, abi: vouchAbi } as const;

/** Anyone can vouch for anyone, so a stranger could fill up a list. Only this many are followed when finding a route. */
const MAX_FOLLOWED = 40;

export type Step = 'encrypting' | 'confirming' | 'sending';

/** Encrypted numbers are handles: nothing here is readable until the user asks to reveal it. */
export interface Person {
  address: Address;
  youVouch: boolean;
  theyVouch: boolean;
  yourLimit: Hex;
  owesYou: Hex;
  youOwe: Hex;
}

const vouchedFor = (a: Address) => publicClient.readContract({ ...contract, functionName: 'vouchedFor', args: [a] });
const vouchedBy = (a: Address) => publicClient.readContract({ ...contract, functionName: 'vouchedBy', args: [a] });
const debt = (debtor: Address, creditor: Address) =>
  publicClient.readContract({ ...contract, functionName: 'debtOf', args: [debtor, creditor] });

export async function readPeople(me: Address): Promise<Person[]> {
  const [mine, theirs] = await Promise.all([vouchedFor(me), vouchedBy(me)]);
  return Promise.all(
    [...new Set([...mine, ...theirs])].map(async (address) => {
      const [yourLimit, owesYou, youOwe] = await Promise.all([
        publicClient.readContract({ ...contract, functionName: 'limitOf', args: [me, address] }),
        debt(address, me),
        debt(me, address),
      ]);
      return { address, youVouch: mine.includes(address), theyVouch: theirs.includes(address), yourLimit, owesYou, youOwe };
    }),
  );
}

export async function readAttempts(me: Address): Promise<{ left: number; max: number }> {
  const [left, max] = await Promise.all([
    publicClient.readContract({ ...contract, functionName: 'attemptsLeft', args: [me] }),
    publicClient.readContract({ ...contract, functionName: 'maxAttempts' }),
  ]);
  return { left: Number(left), max };
}

/** Looking outwards from both ends covers four hops with only two rounds of questions. */
export async function readRoutes(from: Address, to: Address): Promise<Route[]> {
  const vouches: Vouch[] = [];
  const asked = new Set<Address>();
  const ask = async (people: Address[]) => {
    const fresh = [...new Set(people)].filter((p) => !asked.has(p));
    fresh.forEach((p) => asked.add(p));
    const lists = await Promise.all(
      fresh.map(async (p) => {
        const [out, by] = await Promise.all([vouchedFor(p), vouchedBy(p)]);
        const friends = out.slice(0, MAX_FOLLOWED);
        const vouchers = by.slice(0, MAX_FOLLOWED);
        vouches.push(...friends.map((friend) => ({ voucher: p, friend })), ...vouchers.map((voucher) => ({ voucher, friend: p })));
        return [...vouchers, ...friends].slice(0, MAX_FOLLOWED);
      }),
    );
    return lists.flat();
  };
  await ask(await ask([from, to]));
  return findRoutes(from, to, vouches);
}

type Write = Parameters<ReturnType<typeof walletFor>['writeContract']>[0];
const walletFor = (s: Session) => createWalletClient({ account: s.address, chain: bscTestnet, transport: custom(s.provider) });

async function submit(s: Session, request: Write, onStep: (step: Step) => void): Promise<TransactionReceipt> {
  onStep('confirming');
  const hash = await walletFor(s).writeContract(request);
  onStep('sending');
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  if (receipt.status !== 'success') throw Object.assign(new Error('Transaction reverted'), { code: 'TRANSACTION_REVERTED' });
  return receipt;
}

/** Checked first, so nobody waits for encryption only to find they can't pay the fee. */
async function requireFeeMoney(me: Address) {
  if ((await publicClient.getBalance({ address: me })) === 0n) throw Object.assign(new Error('No BNB for fees'), { code: 'NO_FEE_MONEY' });
}

/** Sets a hidden limit. Zero is a veto, and looks the same as any other change to everyone else. */
export async function setLimit(s: Session, friend: Address, limit: bigint, onStep: (step: Step) => void) {
  onStep('encrypting');
  await requireFeeMoney(s.address);
  const { handle, proof } = await early.take(s, limit);
  const { request } = await publicClient.simulateContract({
    ...contract, account: s.address, functionName: 'vouch', args: [friend, handle, proof],
  });
  await submit(s, request as Write, onStep);
  if (limit === 0n) early.prepare(s, 0n);
}

export interface SentPayment {
  hash: Hex;
  /** Encrypted yes or no. Only the payer and the payee can read it. */
  ok: Hex;
}

/** The transaction succeeds even when the payment is declined, so nobody watching can tell the difference. */
export async function pay(s: Session, route: Address[], amount: bigint, onStep: (step: Step) => void): Promise<SentPayment> {
  onStep('encrypting');
  await requireFeeMoney(s.address);
  const { handle, proof } = await early.take(s, amount);
  const { request } = await publicClient.simulateContract({
    ...contract, account: s.address, functionName: 'pay', args: [route, handle, proof],
  });
  const receipt = await submit(s, request as Write, onStep);
  const [sent] = parseEventLogs({ abi: vouchAbi, eventName: 'PaymentSent', logs: receipt.logs });
  if (!sent) throw new Error('The payment event is missing from the receipt');
  const { ok } = await publicClient.readContract({
    ...contract, functionName: 'getPayment', args: [sent.args.id], blockNumber: receipt.blockNumber,
  });
  return { hash: receipt.transactionHash, ok };
}
