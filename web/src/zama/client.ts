import type { ZamaSDK } from '@zama-fhe/sdk';
import { createPublicClient, createWalletClient, custom, fallback, http, type Address, type EIP1193Provider, type Hex } from 'viem';
import { bscTestnet } from 'viem/chains';
import { BACKUP_RPC_URL, CUSDC, REPAYMENTS, RPC_URL, VOUCH } from './config.ts';
import { createEarly } from './early.ts';
import { connectionTrouble, retry } from './retry.ts';

export const publicClient = createPublicClient({
  chain: bscTestnet,
  transport: fallback([http(RPC_URL), http(BACKUP_RPC_URL)]),
  // Combines the many small reads behind a list of people into one request.
  batch: { multicall: true },
  pollingInterval: 1_000,
});

/** The main server refuses to search for events, so only the backup is asked. */
export const eventClient = createPublicClient({ chain: bscTestnet, transport: http(BACKUP_RPC_URL) });

let current: { provider: EIP1193Provider; address: Address; sdk: Promise<ZamaSDK> } | null = null;

/** The encryption library is large, so it is only downloaded the first time it is needed. */
function getSdk(provider: EIP1193Provider, address: Address): Promise<ZamaSDK> {
  if (current?.provider === provider && current.address === address) return current.sdk;
  current?.sdk.then((old) => old.dispose()).catch(() => {});

  const sdk = (async () => {
    const [{ ZamaSDK }, { createConfig }, { web }, chains] = await Promise.all([
      import('@zama-fhe/sdk'),
      import('@zama-fhe/sdk/viem'),
      import('@zama-fhe/sdk/web'),
      import('@zama-fhe/sdk/chains'),
    ]);
    const walletClient = createWalletClient({ account: address, chain: bscTestnet, transport: custom(provider) });
    return new ZamaSDK(
      createConfig({
        chains: [chains.bscTestnet],
        publicClient,
        walletClient,
        // The encryption worker is a few megabytes, and the default of 10 seconds is too short on a slow connection.
        relayers: { [chains.bscTestnet.id]: web({ offloadTimeouts: { spawn: 90_000 } }) },
      }),
    );
  })();
  current = { provider, address, sdk };
  // Let the next attempt start fresh if the download or setup failed.
  sdk.catch(() => {
    if (current?.sdk === sdk) current = null;
  });
  return sdk;
}

export interface Session {
  provider: EIP1193Provider;
  address: Address;
}

/**
 * Encrypts an amount so that only `contractAddress` can use it, and only when called by this wallet.
 *
 * This takes about 50 requests to several services. The library gets past a short drop by itself but gives up on a
 * longer one, so this tries again. Files and keys it already has are not downloaded twice.
 */
export const encryptAmount = (s: Session, amount: bigint, contractAddress: Address) =>
  retry(() => encryptOnce(s, amount, contractAddress), 5, 3_000, connectionTrouble);

async function encryptOnce(s: Session, amount: bigint, contractAddress: Address): Promise<{ handle: Hex; proof: Hex }> {
  const sdk = await getSdk(s.provider, s.address);
  const { encryptedValues, inputProof } = await sdk.encrypt({
    values: [{ value: amount, type: 'euint64' }],
    contractAddress,
    userAddress: s.address,
  });
  return { handle: encryptedValues[0]!, proof: inputProof };
}

/** One signature covers every contract, so people are asked once rather than for every number. */
const READABLE = [CUSDC, VOUCH, REPAYMENTS];
export async function allowReading(s: Session) {
  await (await getSdk(s.provider, s.address)).permits.grantPermit(READABLE);
}

/** Whether that signature is already saved on this device. Never opens the wallet. */
export const canRead = async (s: Session) => (await getSdk(s.provider, s.address)).permits.hasPermit(READABLE);

/** Amounts for the Vouch contract, encrypted ahead of time where possible. */
export const early = createEarly((s: Session, amount: bigint) => encryptAmount(s, amount, VOUCH));
/** The same for the token, because an encrypted amount only works in the contract it was made for. */
export const earlyForToken = createEarly((s: Session, amount: bigint) => encryptAmount(s, amount, CUSDC));
/** And for the repayments contract, which takes amounts, and dates as numbers of days. */
export const earlyForRepayments = createEarly((s: Session, value: bigint) => encryptAmount(s, value, REPAYMENTS));

/** Zama's service reads at most 2,048 encrypted bits per request, and each amount uses 64. */
const PER_REQUEST = 30;
/** A new result takes a few seconds to reach Zama's service, and looks like one of these until then. */
const NOT_READY = new Set(['NO_CIPHERTEXT', 'NOT_ENTITLED', 'RELAYER_REQUEST_FAILED', 'DECRYPTION_FAILED']);

const notReady = (e: unknown) => NOT_READY.has((e as { code?: string }).code ?? '');

/** An encrypted value, and the contract that holds it. */
export interface Sealed {
  handle: Hex;
  contract: Address;
}
export type Values = Record<Hex, bigint | boolean>;

/** Reads values this wallet is allowed to see, keyed by handle. */
export async function reveal(s: Session, sealed: Sealed[], attempts = 1): Promise<Values> {
  const sdk = await getSdk(s.provider, s.address);
  await allowReading(s);
  const wanted = [...new Map(sealed.map((x) => [x.handle, x])).values()];
  const values: Values = {};
  for (let i = 0; i < wanted.length; i += PER_REQUEST) {
    const part = wanted.slice(i, i + PER_REQUEST).map(({ handle, contract }) => ({ encryptedValue: handle, contractAddress: contract }));
    Object.assign(values, await retry(() => sdk.decryption.decryptValues(part), attempts, 4_000, notReady));
  }
  return values;
}

/** Forgets saved reading permission on this device. */
export async function forgetPermissions(s: Session) {
  await (await getSdk(s.provider, s.address)).permits.clear();
}
