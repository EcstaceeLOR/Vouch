import { House, LockKeyhole, ReceiptText, Users, Wallet as WalletIcon, WifiOff } from 'lucide-react';
import { useEffect } from 'react';
import { shortAddress } from '../format.ts';
import { linkTo, type Route } from '../router.ts';
import { Avatar, Mark, Problem, useTask } from '../ui/kit.tsx';
import type { Wallet } from '../wallet/useWallet.ts';
import type { Session } from '../zama/client.ts';
import { Activity } from './Activity.tsx';
import { Home } from './Home.tsx';
import { Pay } from './Pay.tsx';
import { People } from './People.tsx';
import { PersonPage } from './PersonPage.tsx';
import { Receipt } from './Receipt.tsx';
import { Request } from './Request.tsx';
import { StoreProvider, useStore } from './store.tsx';
import { VouchFor } from './VouchFor.tsx';
import { WalletPage } from './WalletPage.tsx';

const NAV = [
  { page: 'home', label: 'Home', Icon: House, holds: ['home', 'pay', 'request'] },
  { page: 'people', label: 'People', Icon: Users, holds: ['people', 'person', 'vouch'] },
  { page: 'activity', label: 'Activity', Icon: ReceiptText, holds: ['activity', 'receipt'] },
  { page: 'wallet', label: 'Wallet', Icon: WalletIcon, holds: ['wallet'] },
] as const;

export function Shell({ wallet, session, route }: { wallet: Wallet; session: Session; route: Route }) {
  return (
    <StoreProvider session={session}>
      <Frame wallet={wallet} route={route} />
    </StoreProvider>
  );
}

function Frame({ wallet, route }: { wallet: Wallet; route: Route }) {
  const { me, names, toasts, offline, access } = useStore();
  useEffect(() => { document.title = `${NAV.find((n) => (n.holds as readonly string[]).includes(route.page))?.label ?? 'Home'} · Vouch`; }, [route.page]);
  return (
    <div className="shell">
      <aside className="spine">
        <a className="brand" href="#/"><Mark /> Vouch</a>
        <nav aria-label="Main">
          {NAV.map(({ page, label, Icon, holds }) => (
            <a key={page} href={linkTo({ page })} aria-current={(holds as readonly string[]).includes(route.page) ? 'page' : undefined}>
              <Icon aria-hidden="true" /> <span>{label}</span>
            </a>
          ))}
        </nav>
        <div className="spine-foot">
          <a className="me" href="#/wallet">
            <Avatar address={me} name={names[me]} size="s" />
            <span><strong>{names[me] ?? 'Your wallet'}</strong><small>{shortAddress(me)}</small></span>
          </a>
          <p>Testnet. The money here isn’t real.</p>
        </div>
      </aside>
      <main className={access === 'locked' ? 'page' : 'page reading'}>
        {offline && <p className="banner" role="status"><WifiOff aria-hidden="true" /> Can’t reach the network. Trying again…</p>}
        <Unlock page={route.page} />
        <Screen wallet={wallet} route={route} />
      </main>
      <div className="toasts" role="status">{toasts.map((t) => <p key={t.id}>{t.text}</p>)}</div>
    </div>
  );
}

function Screen({ wallet, route }: { wallet: Wallet; route: Route }) {
  switch (route.page) {
    case 'people': return <People />;
    case 'person': return <PersonPage key={route.address} address={route.address} />;
    case 'pay': return <Pay key={`${route.to}:${route.amount}`} link={route} />;
    case 'request': return <Request />;
    case 'vouch': return <VouchFor key={route.to} link={route} />;
    case 'activity': return <Activity />;
    case 'receipt': return <Receipt key={route.hash} hash={route.hash} />;
    case 'wallet': return <WalletPage wallet={wallet} />;
    default: return <Home />;
  }
}

/** One free signature lets this device read everything the user is allowed to see. */
function Unlock({ page }: { page: Route['page'] }) {
  const { access, unlock, readProblem, people, mine } = useStore();
  const { busy, problem, run } = useTask();
  if (access !== 'locked') return readProblem ? <p className="banner" role="status">{readProblem}</p> : null;
  // Paying asks for the signature itself, when there's a result to read. New users have nothing to unlock until they request a payment.
  if (page === 'pay' || page === 'vouch') return null;
  if (page !== 'request' && page !== 'receipt' && !people?.length && !mine?.length) return null;
  return (
    <section className="unlock">
      <LockKeyhole aria-hidden="true" />
      <div>
        <strong>Your numbers are locked</strong>
        <p>Sign once to see what’s owed, set deadlines and settle up on this device. It’s free and moves no money.</p>
        <Problem text={problem} />
      </div>
      <button type="button" className="sky" disabled={busy} onClick={() => run('unlock', unlock)}>{busy ? 'Check your wallet…' : 'Unlock'}</button>
    </section>
  );
}
