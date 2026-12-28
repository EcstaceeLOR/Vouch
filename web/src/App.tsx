import { lazy, Suspense, useEffect, useMemo, useSyncExternalStore } from 'react';
import { Connect, SwitchNetwork } from './Connect.tsx';
import { Landing } from './landing/Landing.tsx';
import { parseRoute } from './router.ts';
import { Mark } from './ui/kit.tsx';
import { useWallet } from './wallet/useWallet.ts';

// The blockchain and encryption code is large, so it only loads once a wallet is connected.
const Shell = lazy(() => import('./app/Shell.tsx').then((m) => ({ default: m.Shell })));

const subscribe = (cb: () => void) => {
  window.addEventListener('hashchange', cb);
  return () => window.removeEventListener('hashchange', cb);
};

export function App() {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash);
  const route = useMemo(() => parseRoute(hash), [hash]);
  const wallet = useWallet();
  const { provider, address } = wallet;
  useEffect(() => { window.scrollTo(0, 0); }, [hash]);

  if (route.page === 'about') return <Landing wallet={wallet} />;
  if (!provider || !address) {
    if (wallet.restoring) return <Loading />;
    return route.page === 'home' ? <Landing wallet={wallet} /> : <Connect wallet={wallet} route={route} />;
  }
  if (!wallet.onRightNetwork) return <SwitchNetwork wallet={wallet} />;
  return (
    <Suspense fallback={<Loading />}>
      <Shell key={address} wallet={wallet} session={{ provider, address }} route={route} />
    </Suspense>
  );
}

const Loading = () => (
  <main className="alone"><div role="status" className="loading"><Mark /><span className="sr">Loading Vouch</span></div></main>
);
