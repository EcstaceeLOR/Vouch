import { lazy, Suspense, useSyncExternalStore } from 'react';
import { Demo } from './demo/Demo.tsx';
import { shortAddress } from './format.ts';
import { useWallet } from './wallet/useWallet.ts';

// Only people who open their account need the blockchain code.
const Account = lazy(() => import('./Account.tsx').then((m) => ({ default: m.Account })));

const subscribe = (cb: () => void) => {
  window.addEventListener('hashchange', cb);
  return () => window.removeEventListener('hashchange', cb);
};
const useHash = () => useSyncExternalStore(subscribe, () => window.location.hash);

export function App() {
  const page = useHash() === '#account' ? 'account' : 'demo';
  const wallet = useWallet();

  return (
    <>
      <header className="top">
        <a className="wordmark" href="#demo">
          VetoVouch
        </a>
        <nav aria-label="Main">
          <a href="#demo" aria-current={page === 'demo' ? 'page' : undefined}>
            Demo
          </a>
          <a href="#account" aria-current={page === 'account' ? 'page' : undefined}>
            {wallet.address ? shortAddress(wallet.address) : 'Your account'}
          </a>
        </nav>
      </header>
      <main>
        {page === 'demo' ? (
          <Demo />
        ) : (
          <Suspense fallback={<p role="status">Loading your account…</p>}>
            <Account wallet={wallet} />
          </Suspense>
        )}
      </main>
      <footer>
        <p>
          VetoVouch is a hackathon project on BSC testnet. It has not been audited, so use test tokens only.{' '}
          <a href="https://github.com/EcstaceeLOR/Vouch">Source code</a>
        </p>
      </footer>
    </>
  );
}
