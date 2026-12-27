import { Account } from './Account.tsx';
import { History } from './History.tsx';
import { Pay } from './Pay.tsx';
import { People } from './People.tsx';
import { Gate } from './wallet/Gate.tsx';
import type { Wallet } from './wallet/useWallet.ts';

export type WalletPage = 'people' | 'pay' | 'history' | 'account';
const TITLES: Record<WalletPage, string> = { people: 'Your people', pay: 'Pay', history: 'Payment history', account: 'Your account' };

/** Every page that needs a wallet. Loaded separately, so the demo stays small. */
export function WalletPages({ page, wallet }: { page: WalletPage; wallet: Wallet }) {
  return (
    <>
      <section className="intro">
        <h1>{TITLES[page]}</h1>
      </section>
      <Gate wallet={wallet}>
        {(session) => {
          switch (page) {
            case 'people': return <People session={session} />;
            case 'pay': return <Pay session={session} />;
            case 'history': return <History session={session} />;
            case 'account': return <Account session={session} wallet={wallet} />;
          }
        }}
      </Gate>
    </>
  );
}
