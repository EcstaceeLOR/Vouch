import { ExternalLink } from 'lucide-react';
import { shortAddress } from '../format.ts';
import { go } from '../router.ts';
import { CopyButton, Money, Problem, useTask } from '../ui/kit.tsx';
import { Qr } from '../ui/Qr.tsx';
import type { Wallet } from '../wallet/useWallet.ts';
import { EXPLORER, VOUCH } from '../zama/config.ts';
import { AddMoney } from './AddMoney.tsx';
import { YourName } from './share.tsx';
import { useStore } from './store.tsx';

export function WalletPage({ wallet }: { wallet: Wallet }) {
  const { me, balance, fees, access, lock, unlock } = useStore();
  const { busy, problem, run } = useTask();
  // Someone leaving a shared computer expects their numbers to be locked too.
  const leave = async () => {
    await run('leave', lock);
    wallet.disconnect();
    go({ page: 'home' });
  };
  return (
    <>
      <header className="title"><h1>Wallet</h1></header>
      <div className="columns even">
        <section className="card pad">
          <h2>Confidential USDC</h2>
          <p className="figure"><Money units={balance} /></p>
          <p>Use it to settle what you owe. Your balance is encrypted, so only you can see it.</p>
          <AddMoney className="" />
          <p className="fine">Anyone can see that you added test USDC and how much. What you do with it afterwards is hidden.</p>
        </section>
        <section className="card pad address">
          <h2>Your address</h2>
          <Qr text={me} label="Code for your wallet address" />
          <CopyButton text={me} label={shortAddress(me)} />
        </section>
      </div>
      <section className="settings">
        <YourName hint="Shown on links you share" />
        <div className="setting">
          <div><strong>Network fees</strong><p>{fees === null ? 'Checking…' : fees === 0n ? 'You have no test BNB, so you can’t send anything yet.' : `${(Number(fees) / 1e18).toFixed(4)} test BNB`}</p></div>
          <a className="button" href="https://ghostchain.io/faucet/bnb-testnet/" target="_blank" rel="noreferrer">Get more <ExternalLink aria-hidden="true" /></a>
        </div>
        <div className="setting">
          <div>
            <strong>Reading your numbers</strong>
            <p>{access === 'open' ? 'This device can read your numbers. Lock them if you share it.' : access === 'checking' ? 'Checking…' : 'Locked. Sign once to read them here.'}</p>
            <Problem text={problem} />
          </div>
          <button type="button" disabled={busy || access === 'checking'} onClick={() => run('lock', access === 'open' ? lock : unlock)}>{access === 'open' ? 'Lock' : 'Unlock'}</button>
        </div>
        <div className="setting">
          <div><strong>{wallet.walletName ?? 'Wallet'}</strong><p>Names and notes you saved stay on this device.</p></div>
          <button type="button" disabled={busy} onClick={leave}>Disconnect</button>
        </div>
      </section>
      <p className="fine links">
        <a href="#/about">How Vouch works</a>
        <a href={`${EXPLORER}/address/${VOUCH}`} target="_blank" rel="noreferrer">Contract on BscScan</a>
        <a href="https://github.com/EcstaceeLOR/Vouch" target="_blank" rel="noreferrer">Source code</a>
      </p>
    </>
  );
}
