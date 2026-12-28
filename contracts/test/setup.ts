import { network } from 'hardhat';
import { encodeAbiParameters, type Address } from 'viem';

export const usd = (n: number) => BigInt(Math.round(n * 1_000_000));

export async function setup(maxAttempts = 20) {
  const { fhevm, viem, networkHelpers } = await network.create();
  const wallets = await viem.getWalletClients();
  const token = await viem.deployContract('TestToken');
  const vv = await viem.deployContract('Vouch', [token.address, maxAttempts]);
  const pub = await viem.getPublicClient();
  type W = (typeof wallets)[number];
  const addr = (w: W): Address => w.account.address;

  const enc = async (w: W, value: bigint, contractAddress: Address = vv.address) => {
    const r = await fhevm.helpers.encryptUint64({ value, contractAddress, userAddress: addr(w) });
    return [r.externalEuint64, r.inputProof] as const;
  };
  // Decryption requests are stamped with the real time, but the local chain's clock only moves when
  // a block is mined. Move it ahead so a request is never rejected as coming from the future.
  const catchUp = async () => {
    const ahead = Math.floor(Date.now() / 1000) + 60;
    if ((await networkHelpers.time.latest()) < ahead) await networkHelpers.time.increaseTo(ahead);
  };
  const dec = async (w: W, handle: any, contractAddress: Address = vv.address): Promise<bigint> => {
    await catchUp();
    return fhevm.helpers.decryptUint64({ euint64: handle, contractAddress, userAddress: addr(w) } as any) as any;
  };
  const decBool = async (w: W, handle: any): Promise<boolean> => {
    await catchUp();
    return fhevm.helpers.decryptBool({ ebool: handle, contractAddress: vv.address, userAddress: addr(w) } as any) as any;
  };

  const vouch = async (voucher: W, friend: W, amount: bigint) =>
    vv.write.vouch([addr(friend), ...(await enc(voucher, amount))], { account: voucher.account });

  const pay = async (payer: W, route: W[], amount: bigint) => {
    const hash = await vv.write.pay([route.map(addr), ...(await enc(payer, amount))], { account: payer.account });
    const id = (await vv.read.entryCount()) - 1n;
    return { id, hash, payment: await vv.read.getEntry([id]) };
  };

  /** One person's whole history, oldest first. */
  const history = async (person: W) => (await vv.read.historyOf([addr(person), 0n, 1_000n]))[1];

  const debt = async (debtor: W, creditor: W, viewer: W = debtor) =>
    dec(viewer, await vv.read.debtOf([addr(debtor), addr(creditor)]));

  const settle = async (debtor: W, creditor: W, amount: bigint) => {
    const [h, p] = await enc(debtor, amount, token.address);
    const data = encodeAbiParameters([{ type: 'address' }], [addr(creditor)]);
    return (token.write as any).confidentialTransferAndCall([vv.address, h, p, data], { account: debtor.account });
  };
  const balance = async (w: W) => dec(w, await token.read.confidentialBalanceOf([addr(w)]), token.address);

  return { fhevm, viem, networkHelpers, wallets, token, vv, pub, addr, enc, dec, decBool, vouch, pay, history, debt, settle, balance };
}
