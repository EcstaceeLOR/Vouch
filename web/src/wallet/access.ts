import type { EIP1193Provider } from 'viem';

type Wallet = Pick<EIP1193Provider, 'request' | 'on' | 'removeListener'>;
type Request = (q: { method: string; params?: unknown }) => Promise<unknown>;

const codeOf = (e: unknown) => (e as { code?: unknown } | null)?.code;

/**
 * Asks for access again when a wallet refuses to use an account that it says is connected, then repeats the request.
 *
 * MetaMask does this after a site adds a network, because it forgets to allow the account there. Connecting again
 * doesn't help, as it answers without asking anyone: https://github.com/MetaMask/metamask-extension/issues/47773
 */
export function withAccess(wallet: Wallet): EIP1193Provider {
  const send = (q: Parameters<Request>[0]) => (wallet.request as Request)(q);
  const request: Request = async (q) => {
    try {
      return await send(q);
    } catch (refused) {
      if (codeOf(refused) !== 4100 || !/^(eth_send|eth_sign|personal_sign)/.test(q.method)) throw refused;
      try {
        await send({ method: 'wallet_requestPermissions', params: [{ eth_accounts: {} }] });
      } catch (e) {
        // Some wallets can't be asked again, and then the first answer explains more.
        throw codeOf(e) === 4001 ? e : refused;
      }
      return send(q);
    }
  };
  return {
    request: request as EIP1193Provider['request'],
    on: (event, listener) => wallet.on(event, listener),
    removeListener: (event, listener) => wallet.removeListener(event, listener),
  };
}
