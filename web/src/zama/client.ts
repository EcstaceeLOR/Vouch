import type { ZamaSDK } from '@zama-fhe/sdk';
import { createPublicClient, createWalletClient, custom, http, type Address, type EIP1193Provider, type Hex } from 'viem';
import { bscTestnet } from 'viem/chains';
import { CUSDC, RPC_URL, VETOVOUCH } from './config.ts';

export const publicClient = createPublicClient({ chain: bscTestnet, transport: http(RPC_URL) });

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
  await sdk.permits.grantPermit(VETOVOUCH ? [CUSDC, VETOVOUCH] : [CUSDC]);
}

export async function revealBalance(s: Session): Promise<bigint> {
  const sdk = await getSdk(s.provider, s.address);
  await allowReading(sdk);
  return sdk.createToken(CUSDC).balanceOf(s.address);
}

/** Forgets saved reading permission on this device. */
export async function forgetPermissions(s: Session) {
  await (await getSdk(s.provider, s.address)).permits.clear();
}
