import { useCallback, useEffect, useState } from 'react';
import { getAddress, numberToHex, type Address, type EIP1193Provider } from 'viem';
import { bscTestnet } from 'viem/chains';
import { withAccess } from './access.ts';

export interface WalletOption {
  id: string;
  name: string;
  icon?: string;
  provider: EIP1193Provider;
}

const REMEMBER = 'vouch.wallet';
const recall = () => { try { return localStorage.getItem(REMEMBER); } catch { return null; } };
const remember = (id: string | null) => {
  try { id ? localStorage.setItem(REMEMBER, id) : localStorage.removeItem(REMEMBER); } catch { /* private window */ }
};

/** Browser wallets announce themselves with EIP-6963. Older ones only set window.ethereum. */
function useWalletOptions() {
  const [options, setOptions] = useState<WalletOption[]>([]);
  useEffect(() => {
    const add = (o: WalletOption) => setOptions((all) => (all.some((x) => x.id === o.id) ? all : [...all, o]));
    const onAnnounce = (e: Event) => {
      const { info, provider } = (e as CustomEvent).detail ?? {};
      if (info?.rdns && provider) add({ id: info.rdns, name: info.name, icon: info.icon, provider: withAccess(provider) });
    };
    window.addEventListener('eip6963:announceProvider', onAnnounce);
    window.dispatchEvent(new Event('eip6963:requestProvider'));
    const timer = setTimeout(() => {
      const legacy = (window as { ethereum?: EIP1193Provider }).ethereum;
      if (legacy) setOptions((all) => (all.length ? all : [{ id: 'injected', name: 'Browser wallet', provider: withAccess(legacy) }]));
    }, 300);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('eip6963:announceProvider', onAnnounce);
    };
  }, []);
  return options;
}

export function useWallet() {
  const options = useWalletOptions();
  const [active, setActive] = useState<WalletOption | null>(null);
  const [address, setAddress] = useState<Address | null>(null);
  const [chainId, setChainId] = useState<number | null>(null);
  // True while looking for the wallet used last time, so returning users don't see the welcome page flash.
  const [restoring, setRestoring] = useState(() => recall() !== null);

  // A locked wallet shares no accounts. It stays attached, so unlocking it brings the person straight back.
  const attach = useCallback(async (option: WalletOption, ask: boolean) => {
    const accounts = await option.provider.request({ method: ask ? 'eth_requestAccounts' : 'eth_accounts' });
    const chain = await option.provider.request({ method: 'eth_chainId' });
    setActive(option);
    setAddress(accounts[0] ? getAddress(accounts[0]) : null);
    setChainId(Number(chain));
    remember(option.id);
  }, []);

  // Reconnect quietly to the wallet used last time. This never opens a wallet prompt.
  useEffect(() => {
    const last = !active && options.find((o) => o.id === recall());
    if (last) attach(last, false).catch(() => {}).finally(() => setRestoring(false));
  }, [options, active, attach]);

  useEffect(() => {
    const t = setTimeout(() => setRestoring(false), 1_500);
    return () => clearTimeout(t);
  }, []);

  const forget = useCallback(() => {
    remember(null);
    setActive(null);
    setAddress(null);
    setChainId(null);
  }, []);

  /**
   * Locks this person's numbers first, because someone leaving a shared computer expects that. Then it ends the connection
   * in the wallet too, so connecting again asks which account to use. Not every wallet can do this.
   */
  const disconnect = useCallback(async () => {
    if (active && address) {
      const session = { provider: active.provider, address };
      await import('../zama/client.ts').then((m) => m.forgetPermissions(session)).catch(() => {});
    }
    active?.provider.request({ method: 'wallet_revokePermissions', params: [{ eth_accounts: {} }] }).catch(() => {});
    forget();
  }, [active, address, forget]);

  /** A wallet doesn't tell a site about an account until that account is connected to it, so this asks which one to use. */
  const switchAccount = useCallback(async () => {
    if (!active) return;
    await active.provider.request({ method: 'wallet_requestPermissions', params: [{ eth_accounts: {} }] });
    await attach(active, false);
  }, [active, attach]);

  useEffect(() => {
    if (!active) return;
    const { provider } = active;
    const onAccounts = (a: Address[]) => setAddress(a[0] ? getAddress(a[0]) : null);
    const onChain = (id: string) => setChainId(Number(id));
    provider.on('accountsChanged', onAccounts);
    provider.on('chainChanged', onChain);
    return () => {
      provider.removeListener('accountsChanged', onAccounts);
      provider.removeListener('chainChanged', onChain);
    };
  }, [active]);

  const switchNetwork = useCallback(async () => {
    if (!active) return;
    const chainId = numberToHex(bscTestnet.id);
    try {
      await active.provider.request({ method: 'wallet_switchEthereumChain', params: [{ chainId }] });
    } catch (e) {
      const code = (e as { code?: number; data?: { originalError?: { code?: number } } }) ?? {};
      if (code.code !== 4902 && code.data?.originalError?.code !== 4902) throw e;
      await active.provider.request({
        method: 'wallet_addEthereumChain',
        params: [{
          chainId,
          chainName: 'BNB Smart Chain Testnet',
          nativeCurrency: bscTestnet.nativeCurrency,
          rpcUrls: [bscTestnet.rpcUrls.default.http[0]],
          blockExplorerUrls: ['https://testnet.bscscan.com'],
        }],
      });
    }
  }, [active]);

  return {
    options,
    provider: active?.provider ?? null,
    walletName: active?.name ?? null,
    address,
    restoring,
    onRightNetwork: chainId === bscTestnet.id,
    connect: (o: WalletOption) => attach(o, true),
    disconnect,
    switchAccount,
    switchNetwork,
  };
}

export type Wallet = ReturnType<typeof useWallet>;
