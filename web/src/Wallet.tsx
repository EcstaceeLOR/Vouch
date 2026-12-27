import { Account } from './Account.tsx';
import { Pay } from './Pay.tsx';
import { People } from './People.tsx';
import { Gate } from './wallet/Gate.tsx';
import type { Wallet } from './wallet/useWallet.ts';

export type WalletPage = 'people' | 'pay' | 'account';
const TITLES: Record<WalletPage, string> = { people: 'Your people', pay: 'Pay', account: 'Your account' };

/** Every page that needs a wallet. Loaded separately, so the demo stays small. */
export function WalletPages({ page, wallet }: { page: WalletPage; wallet: Wallet }) {
  return (
    <>
      <section className="intro">
        <h1>{TITLES[page]}</h1>
      </section>
      <Gate wallet={wallet}>
        {(session) =>
          page === 'people' ? <People session={session} /> : page === 'pay' ? <Pay session={session} /> : <Account session={session} wallet={wallet} />
        }
      </Gate>
    </>
  );
}
