import { lazy, Suspense, useSyncExternalStore } from 'react';
import { Demo } from './demo/Demo.tsx';
import { shortAddress } from './format.ts';
import { useWallet } from './wallet/useWallet.ts';

// The demo doesn't need the blockchain code, so it only loads with these pages.
const WalletPages = lazy(() => import('./Wallet.tsx').then((m) => ({ default: m.WalletPages })));

const PAGES = ['demo', 'people', 'pay', 'history', 'account'] as const;

const subscribe = (cb: () => void) => {
  window.addEventListener('hashchange', cb);
  return () => window.removeEventListener('hashchange', cb);
};
const useHash = () => useSyncExternalStore(subscribe, () => window.location.hash);

export function App() {
  const hash = useHash().slice(1);
  const page = PAGES.find((p) => p === hash) ?? 'demo';
  const wallet = useWallet();

  return (
    <>
      <header className="top">
        <a className="wordmark" href="#demo">
          Vouch
        </a>
        <nav aria-label="Main">
          {PAGES.map((p) => (
            <a key={p} href={`#${p}`} aria-current={page === p ? 'page' : undefined}>
              {p === 'account' ? (wallet.address ? shortAddress(wallet.address) : 'Account') : p[0]!.toUpperCase() + p.slice(1)}
            </a>
          ))}
        </nav>
      </header>
      <main>
        {page === 'demo' ? (
          <Demo />
        ) : (
          <Suspense fallback={<p role="status">Loading…</p>}>
            <WalletPages page={page} wallet={wallet} />
          </Suspense>
        )}
      </main>
      <footer>
        <p>
          Vouch is a hackathon project on BSC testnet. It has not been audited, so use test tokens only.{' '}
          <a href="https://github.com/EcstaceeLOR/Vouch">Source code</a>
        </p>
      </footer>
    </>
  );
}
