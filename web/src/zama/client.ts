import type { ZamaSDK } from '@zama-fhe/sdk';
import { createPublicClient, createWalletClient, custom, http, type Address, type EIP1193Provider, type Hex } from 'viem';
import { bscTestnet } from 'viem/chains';
import { CUSDC, RPC_URL, VOUCH } from './config.ts';
import { createEarly } from './early.ts';

export const publicClient = createPublicClient({
  chain: bscTestnet,
  transport: http(RPC_URL),
  // Combines the many small reads behind a list of people into one request.
  batch: { multicall: true },
  pollingInterval: 1_000,
});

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
        relayers: { [chains.bscTestnet.id]: web() },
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

/** Encrypts an amount so that only `contractAddress` can use it, and only when called by this wallet. */
export async function encryptAmount(s: Session, amount: bigint, contractAddress: Address): Promise<{ handle: Hex; proof: Hex }> {
  const sdk = await getSdk(s.provider, s.address);
  const { encryptedValues, inputProof } = await sdk.encrypt({
    values: [{ value: amount, type: 'euint64' }],
    contractAddress,
    userAddress: s.address,
  });
  return { handle: encryptedValues[0]!, proof: inputProof };
}

/** One signature covers both contracts, so people are asked once rather than for every number. */
async function allowReading(sdk: ZamaSDK) {
  await sdk.permits.grantPermit([CUSDC, VOUCH]);
}

export async function revealBalance(s: Session): Promise<bigint> {
  const sdk = await getSdk(s.provider, s.address);
  await allowReading(sdk);
  return sdk.createToken(CUSDC).balanceOf(s.address);
}

/** Amounts for the Vouch contract, encrypted ahead of time where possible. */
export const early = createEarly((s: Session, amount: bigint) => encryptAmount(s, amount, VOUCH));

/** Zama's service reads at most 2,048 encrypted bits per request, and each amount uses 64. */
const PER_REQUEST = 30;
/** A new result takes a few seconds to reach Zama's service, and looks like one of these until then. */
const NOT_READY = new Set(['NO_CIPHERTEXT', 'NOT_ENTITLED', 'RELAYER_REQUEST_FAILED', 'DECRYPTION_FAILED']);

/** Reads values this wallet is allowed to see. Keys of the result are the handles that were passed in. */
export async function reveal(s: Session, handles: Hex[], attempts = 1): Promise<Record<Hex, bigint | boolean>> {
  const sdk = await getSdk(s.provider, s.address);
  await allowReading(sdk);
  const wanted = [...new Set(handles)];
  const values: Record<Hex, bigint | boolean> = {};
  for (let i = 0; i < wanted.length; i += PER_REQUEST) {
    const part = wanted.slice(i, i + PER_REQUEST).map((encryptedValue) => ({ encryptedValue, contractAddress: VOUCH }));
    for (let left = attempts; ; left--) {
      try {
        Object.assign(values, await sdk.decryption.decryptValues(part));
        break;
      } catch (e) {
        if (left <= 1 || !NOT_READY.has((e as { code?: string }).code ?? '')) throw e;
        await new Promise((r) => setTimeout(r, 4_000));
      }
    }
  }
  return values;
}

/** Forgets saved reading permission on this device. */
export async function forgetPermissions(s: Session) {
  await (await getSdk(s.provider, s.address)).permits.clear();
}
