import { createWalletClient, custom, encodeAbiParameters, parseAbi, parseEventLogs, type Address, type Hex, type TransactionReceipt } from 'viem';
import { bscTestnet } from 'viem/chains';
import { early, earlyForRepayments, earlyForToken, eventClient, publicClient, reveal, type Session } from '../zama/client.ts';
import { CUSDC, REPAYMENTS, USDC, VOUCH } from '../zama/config.ts';
import { networkTrouble, retry } from '../zama/retry.ts';
import { cusdcAbi, repaymentsAbi, usdcAbi, vouchAbi } from './abi.ts';
import type { Agreement, Ask } from './asks.ts';
import type { Entry } from './history.ts';
import { debtsNeeded, findBridges, findRoutes, type Bridge, type Route, type Vouch } from './routes.ts';
import { directPayments, isPerson, type TransferLog } from './transfers.ts';

const contract = { address: VOUCH, abi: vouchAbi } as const;
const repayments = { address: REPAYMENTS, abi: repaymentsAbi } as const;

const places = { token: CUSDC, contracts: [VOUCH, REPAYMENTS] };

/** Anyone can vouch for anyone, so a stranger could fill up a list. Only this many are followed when finding a route. */
const MAX_FOLLOWED = 40;

export type Step = 'checking' | 'encrypting' | 'confirming' | 'sending';

/** Encrypted numbers are handles: nothing here is readable until the user asks to reveal it. */
export interface Person {
  address: Address;
  youVouch: boolean;
  theyVouch: boolean;
  yourLimit: Hex;
  owesYou: Hex;
  youOwe: Hex;
  /** What each of you last asked the other for. */
  theyAsked: Ask;
  youAsked: Ask;
  /** What each of you agreed the other may collect. */
  theyAgreed: Agreement;
  youAgreed: Agreement;
}

const vouchedFor = (a: Address) => publicClient.readContract({ ...contract, functionName: 'vouchedFor', args: [a] });
const vouchedBy = (a: Address) => publicClient.readContract({ ...contract, functionName: 'vouchedBy', args: [a] });
const debt = (debtor: Address, creditor: Address) =>
  publicClient.readContract({ ...contract, functionName: 'debtOf', args: [debtor, creditor] });

const plainAsk = (a: { payBy: Hex; dateSetAt: bigint; remindedAt: bigint }): Ask =>
  ({ payBy: a.payBy, dateSetAt: Number(a.dateSetAt), remindedAt: Number(a.remindedAt) });

const plainAgreement = (a: { most: Hex; payBy: Hex; agreedAt: bigint; active: boolean }): Agreement =>
  ({ most: a.most, payBy: a.payBy, agreedAt: Number(a.agreedAt), active: a.active });

export async function readPeople(me: Address): Promise<Person[]> {
  const [mine, theirs] = await Promise.all([vouchedFor(me), vouchedBy(me)]);
  const all = [...new Set([...mine, ...theirs])];
  const between = publicClient.readContract({ ...repayments, functionName: 'between', args: [me, all] });
  return Promise.all(
    all.map(async (address, i) => {
      const [yourLimit, owesYou, youOwe] = await Promise.all([
        publicClient.readContract({ ...contract, functionName: 'limitOf', args: [me, address] }),
        debt(address, me),
        debt(me, address),
      ]);
      const [theyAsked, youAsked, theyAgreed, youAgreed] = await between;
      return {
        address, youVouch: mine.includes(address), theyVouch: theirs.includes(address), yourLimit, owesYou, youOwe,
        theyAsked: plainAsk(theyAsked[i]!), youAsked: plainAsk(youAsked[i]!),
        theyAgreed: plainAgreement(theyAgreed[i]!), youAgreed: plainAgreement(youAgreed[i]!),
      };
    }),
  );
}

/** The encrypted balance of confidential USDC. */
export const readBalance = (me: Address) =>
  publicClient.readContract({ address: CUSDC, abi: cusdcAbi, functionName: 'confidentialBalanceOf', args: [me] });

/** A value nobody has ever set. There is nothing to decrypt, and it counts as zero. */
export const isZero = (handle: Hex) => /^0x0*$/.test(handle);

/** In the same order as in the contract. */
const KINDS = ['payment', 'settlement', 'cash'] as const;

/** How many entries involve this person, or everyone when `who` is null. */
export const countHistory = async (who: Address | null) =>
  Number(await (who ? publicClient.readContract({ ...contract, functionName: 'historyLength', args: [who] })
    : publicClient.readContract({ ...contract, functionName: 'entryCount' })));

/** Entries at positions from `start` up to but not including `end`, in one person's history or everyone's. Stops at the last one. */
export async function readHistory(who: Address | null, start: number, end: number): Promise<Entry[]> {
  const range = [BigInt(start), BigInt(end)] as const;
  const [ids, found] = who ? await publicClient.readContract({ ...contract, functionName: 'historyOf', args: [who, ...range] })
    : [null, await publicClient.readContract({ ...contract, functionName: 'getEntries', args: range })];
  const entries = found.map((e, i): Entry => ({
    id: Number(ids?.[i] ?? start + i), kind: KINDS[e.kind]!, at: Number(e.at), people: [...e.people], amount: e.amount, ok: e.ok,
  }));
  // Vouch records these as settled by the debtor. Only the repayments contract knows that the creditor did it.
  const settled = entries.filter((e) => e.kind === 'settlement');
  if (settled.length) {
    const collected = await publicClient.readContract({ ...repayments, functionName: 'wereCollected', args: [settled.map((e) => BigInt(e.id))] });
    settled.forEach((e, i) => { if (collected[i]) e.collected = true; });
  }
  return entries;
}

export async function readAttempts(me: Address): Promise<{ left: number; max: number }> {
  const [left, max] = await Promise.all([
    publicClient.readContract({ ...contract, functionName: 'attemptsLeft', args: [me] }),
    publicClient.readContract({ ...contract, functionName: 'maxAttempts' }),
  ]);
  return { left: Number(left), max };
}

/** Looking outwards from both ends covers four hops with only two rounds of questions. Without a route, says what would open one. */
export async function readRoutes(from: Address, to: Address): Promise<{ routes: Route[]; bridges: Bridge[] }> {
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
  // Nobody can owe someone they never paid, so the contract refuses those routes. Asking first keeps them off the screen.
  const mayOwe = new Map<string, Promise<boolean>>();
  const possible = ({ debtor, creditor }: { debtor: Address; creditor: Address }) => {
    const key = `${debtor} ${creditor}`;
    if (!mayOwe.has(key)) mayOwe.set(key, publicClient.readContract({ ...contract, functionName: 'mayOwe', args: [debtor, creditor] }));
    return mayOwe.get(key)!;
  };
  const all = findRoutes(from, to, vouches);
  const works = await Promise.all(all.map(async (r) => (await Promise.all(debtsNeeded(from, r, vouches).map(possible))).every(Boolean)));
  const routes = all.filter((_, i) => works[i]);
  return { routes, bridges: routes.length ? [] : findBridges(from, to, vouches) };
}

/** Checks a transaction before the wallet opens. Nothing is sent, so it's safe to ask again when the network stumbles. */
const simulate = ((request: Parameters<typeof publicClient.simulateContract>[0]) =>
  retry(() => publicClient.simulateContract(request), 3, 1_500, networkTrouble)) as unknown as typeof publicClient.simulateContract;

type Write = Parameters<ReturnType<typeof walletFor>['writeContract']>[0];
const walletFor = (s: Session) => createWalletClient({ account: s.address, chain: bscTestnet, transport: custom(s.provider) });

const blockAbi = parseAbi(['function getBlockNumber() view returns (uint256)']);

/**
 * The network's servers can answer from a few seconds ago, and then screens would show how things were before the
 * transaction. This waits until two answers in a row include it, but never for long.
 */
async function untilReadable(block: bigint) {
  const read = { address: bscTestnet.contracts.multicall3.address, abi: blockAbi, functionName: 'getBlockNumber' } as const;
  for (let tries = 0, good = 0; tries < 15; tries++) {
    const seen = await publicClient.readContract(read).catch(() => 0n);
    good = seen >= block ? good + 1 : 0;
    if (good === 2) return;
    await new Promise((done) => setTimeout(done, 300));
  }
}

async function submit(s: Session, request: Write, onStep: (step: Step) => void): Promise<TransactionReceipt> {
  onStep('confirming');
  const hash = await walletFor(s).writeContract(request);
  onStep('sending');
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  if (receipt.status !== 'success') throw Object.assign(new Error('Transaction reverted'), { code: 'TRANSACTION_REVERTED' });
  await untilReadable(receipt.blockNumber);
  return receipt;
}

/** Checked first, so nobody waits for encryption only to find they can't pay the fee. */
async function requireFeeMoney(me: Address) {
  if ((await publicClient.getBalance({ address: me })) === 0n) throw Object.assign(new Error('No BNB for fees'), { code: 'NO_FEE_MONEY' });
}

/** Without enough money the token quietly sends nothing, so the transaction would work but pay no one. */
async function requireBalance(s: Session, amount: bigint) {
  const held = await readBalance(s.address);
  const balance = isZero(held) ? 0n : (await reveal(s, [{ handle: held, contract: CUSDC }], 6))[held];
  if ((balance as bigint) < amount) throw Object.assign(new Error('Balance too low'), { code: 'NOT_ENOUGH_USDC' });
}

/** Sets a hidden limit. Zero is a veto, and looks the same as any other change to everyone else. */
export async function setLimit(s: Session, friend: Address, limit: bigint, onStep: (step: Step) => void) {
  onStep('encrypting');
  await requireFeeMoney(s.address);
  const { handle, proof } = await early.take(s, limit);
  const { request } = await simulate({
    ...contract, account: s.address, functionName: 'vouch', args: [friend, handle, proof],
  });
  await submit(s, request as Write, onStep);
  if (limit === 0n) early.prepare(s, 0n);
}

export interface SentPayment {
  id: number;
  hash: Hex;
  /** Encrypted yes or no. Only the people on the route can read it. */
  ok: Hex;
}

/** The transaction succeeds even when the payment is declined, so nobody watching can tell the difference. */
export async function pay(s: Session, route: Address[], amount: bigint, onStep: (step: Step) => void): Promise<SentPayment> {
  onStep('encrypting');
  await requireFeeMoney(s.address);
  const { handle, proof } = await early.take(s, amount);
  const { request } = await simulate({
    ...contract, account: s.address, functionName: 'pay', args: [route, handle, proof],
  });
  const receipt = await submit(s, request as Write, onStep);
  const [sent] = parseEventLogs({ abi: vouchAbi, eventName: 'PaymentSent', logs: receipt.logs });
  if (!sent) throw new Error('The payment event is missing from the receipt');
  const { ok } = await publicClient.readContract({
    ...contract, functionName: 'getEntry', args: [sent.args.id], blockNumber: receipt.blockNumber,
  });
  return { id: Number(sent.args.id), hash: receipt.transactionHash, ok };
}

/** Pays a creditor in confidential USDC. The contract sends back anything above the debt. */
export async function settle(s: Session, creditor: Address, amount: bigint, onStep: (step: Step) => void) {
  onStep('checking');
  await requireFeeMoney(s.address);
  await requireBalance(s, amount);
  onStep('encrypting');
  const { handle, proof } = await earlyForToken.take(s, amount);
  const { request } = await simulate({
    address: CUSDC, abi: cusdcAbi, account: s.address, functionName: 'confidentialTransferAndCall',
    args: [VOUCH, handle, proof, encodeAbiParameters([{ type: 'address' }], [creditor])],
  });
  await submit(s, request as Write, onStep);
}

/** Pays someone straight away from this wallet's confidential USDC. It needs no connection between the two, and leaves no debt. */
export async function payNow(s: Session, to: Address, amount: bigint, onStep: (step: Step) => void): Promise<Entry> {
  onStep('checking');
  if (!isPerson(to, places)) throw Object.assign(new Error('Not a person'), { code: 'NOT_A_PERSON' });
  await requireFeeMoney(s.address);
  await requireBalance(s, amount);
  onStep('encrypting');
  const { handle, proof } = await earlyForToken.take(s, amount);
  const { request } = await simulate({
    address: CUSDC, abi: cusdcAbi, account: s.address, functionName: 'confidentialTransfer', args: [to, handle, proof],
  });
  const [sent] = directPaymentsIn(await submit(s, request as Write, onStep), s.address, Math.floor(Date.now() / 1000));
  if (!sent) throw new Error('The transfer event is missing from the receipt');
  return sent;
}

const directPaymentsIn = (receipt: TransactionReceipt, me: Address, at: number) =>
  directPayments(parseEventLogs({ abi: cusdcAbi, eventName: 'ConfidentialTransfer', logs: receipt.logs }) as TransferLog[], me, places, () => at);

/** One payment by its transaction, which stays available long after the servers stop finding it. Null if it isn't this person's. */
export async function readReceipt(hash: Hex, me: Address): Promise<Entry | null> {
  const receipt = await retry(() => publicClient.getTransactionReceipt({ hash }), 4, 1_500);
  const block = await publicClient.getBlock({ blockNumber: receipt.blockNumber });
  return directPaymentsIn(receipt, me, Number(block.timestamp))[0] ?? null;
}

export const lastBlock = () => eventClient.getBlockNumber({ cacheTime: 0 });

/** Payments to or from this person that didn't go through Vouch, between two blocks. */
export async function readTransfers(me: Address, fromBlock: bigint, toBlock: bigint): Promise<Entry[]> {
  const search = (args: { from: Address } | { to: Address }) =>
    eventClient.getContractEvents({ address: CUSDC, abi: cusdcAbi, eventName: 'ConfidentialTransfer', args, fromBlock, toBlock });
  const logs = (await Promise.all([search({ to: me }), search({ from: me })])).flat();
  // These servers include the time. If one didn't, the payment would only be dated by when it was found.
  const at = (l: TransferLog & { blockTimestamp?: unknown }) => (l.blockTimestamp == null ? Math.floor(Date.now() / 1000) : Number(l.blockTimestamp));
  return directPayments(logs as unknown as TransferLog[], me, places, at);
}

/** Writes down what someone owes you, for example after they paid in cash. */
export async function recordCash(s: Session, debtor: Address, amount: bigint, onStep: (step: Step) => void) {
  onStep('encrypting');
  await requireFeeMoney(s.address);
  const { handle, proof } = await early.take(s, amount);
  const { request } = await simulate({
    ...contract, account: s.address, functionName: 'forgive', args: [debtor, handle, proof],
  });
  await submit(s, request as Write, onStep);
}

/** Says which day you'd like to be paid by. Only the two of you can read it. Zero removes the date. */
export async function setDate(s: Session, debtor: Address, day: number, onStep: (step: Step) => void): Promise<Hex> {
  onStep('encrypting');
  await requireFeeMoney(s.address);
  const { handle, proof } = await earlyForRepayments.take(s, BigInt(day));
  const { request } = await simulate({
    ...repayments, account: s.address, functionName: 'setDate', args: [debtor, handle, proof],
  });
  await submit(s, request as Write, onStep);
  return handle;
}

/** Leaves a reminder that shows up in the other person's app. */
export async function remind(s: Session, debtor: Address, onStep: (step: Step) => void) {
  onStep('confirming');
  await requireFeeMoney(s.address);
  const { request } = await simulate({ ...repayments, account: s.address, functionName: 'remind', args: [debtor] });
  await submit(s, request as Write, onStep);
}

/** How long the token lets the repayments contract move money. Always the same, because it's public and would give away the date. */
const PERMISSION = 3 * 365 * 86_400;

/**
 * Lets a creditor collect up to `most` after the date they asked for. The token needs to allow it once first, which is
 * one permission for everyone: without an agreement the contract can't use it.
 */
export async function agree(s: Session, creditor: Address, payBy: Hex, most: bigint, onStep: (step: Step | 'allowing') => void): Promise<Hex> {
  onStep('encrypting');
  await requireFeeMoney(s.address);
  const token = { address: CUSDC, abi: cusdcAbi } as const;
  const { handle, proof } = await earlyForRepayments.take(s, most);
  if (!(await publicClient.readContract({ ...token, functionName: 'isOperator', args: [s.address, REPAYMENTS] }))) {
    onStep('allowing');
    const { request } = await simulate({
      ...token, account: s.address, functionName: 'setOperator', args: [REPAYMENTS, Math.floor(Date.now() / 1000) + PERMISSION],
    });
    await submit(s, request as Write, () => {});
  }
  const { request } = await simulate({
    ...repayments, account: s.address, functionName: 'agree', args: [creditor, payBy, handle, proof],
  });
  await submit(s, request as Write, onStep);
  return handle;
}

/** Ends an agreement at once. */
export async function stopAgreement(s: Session, creditor: Address, onStep: (step: Step) => void) {
  onStep('confirming');
  await requireFeeMoney(s.address);
  const { request } = await simulate({ ...repayments, account: s.address, functionName: 'stop', args: [creditor] });
  await submit(s, request as Write, onStep);
}

/** Collects what a debtor agreed to. Returns how much arrived: zero if they don't have enough, undefined if it couldn't be read yet. */
export async function collect(s: Session, debtor: Address, amount: bigint, onStep: (step: Step | 'reading') => void): Promise<bigint | undefined> {
  onStep('encrypting');
  await requireFeeMoney(s.address);
  const { handle, proof } = await earlyForRepayments.take(s, amount);
  const { request } = await simulate({
    ...repayments, account: s.address, functionName: 'collect', args: [debtor, handle, proof],
  });
  const receipt = await submit(s, request as Write, onStep);
  const [done] = parseEventLogs({ abi: repaymentsAbi, eventName: 'Collected', logs: receipt.logs });
  if (!done) throw new Error('The collection event is missing from the receipt');
  onStep('reading');
  const entry = await publicClient.readContract({
    ...contract, functionName: 'getEntry', args: [done.args.entryId], blockNumber: receipt.blockNumber,
  });
  // It worked either way, so not being able to read the amount yet isn't a problem to report.
  return reveal(s, [{ handle: entry.amount, contract: VOUCH }], 8).then((v) => v[entry.amount] as bigint, () => undefined);
}

/** Mints test USDC and makes it confidential. Picks up where it left off if a step was cancelled. */
export async function getTestMoney(s: Session, amount: bigint, onProgress: (text: string) => void) {
  await requireFeeMoney(s.address);
  const [balance, allowance] = await Promise.all([
    publicClient.readContract({ address: USDC, abi: usdcAbi, functionName: 'balanceOf', args: [s.address] }),
    publicClient.readContract({ address: USDC, abi: usdcAbi, functionName: 'allowance', args: [s.address, CUSDC] }),
  ]);
  const usdc = { address: USDC, abi: usdcAbi, account: s.address } as const;
  const steps: [string, () => Promise<{ request: unknown }>][] = [];
  if (balance < amount) steps.push(['Get test USDC', () => publicClient.simulateContract({ ...usdc, functionName: 'mint', args: [s.address, amount] })]);
  if (allowance < amount) steps.push(['Allow it to be converted', () => publicClient.simulateContract({ ...usdc, functionName: 'approve', args: [CUSDC, amount] })]);
  steps.push(['Make it confidential', () => publicClient.simulateContract({ address: CUSDC, abi: cusdcAbi, account: s.address, functionName: 'wrap', args: [s.address, amount] })]);

  for (const [i, [name, prepare]] of steps.entries()) {
    const say = (step: Step) => onProgress(`Step ${i + 1} of ${steps.length}: ${name}. ${step === 'sending' ? 'Waiting for the network…' : 'Confirm in your wallet.'}`);
    // The next network node to answer may not have seen the previous step yet.
    const { request } = await retry(prepare, 4, 1_500);
    await submit(s, request as Write, say);
  }
}
