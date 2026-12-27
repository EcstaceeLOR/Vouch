import { useEffect, type ReactNode } from 'react';
import { Problem, useAction } from '../ui.tsx';
import { early, type Session } from '../zama/client.ts';
import type { Wallet } from './useWallet.ts';

/** Shows its content only once a wallet is connected on the right network. */
export function Gate({ wallet, children }: { wallet: Wallet; children: (session: Session) => ReactNode }) {
  const { provider, address, onRightNetwork } = wallet;
  if (!provider || !address) return <Connect wallet={wallet} />;
  if (!onRightNetwork) return <Network wallet={wallet} />;
  return <Ready key={address} session={{ provider, address }}>{children}</Ready>;
}

function Ready({ session, children }: { session: Session; children: (session: Session) => ReactNode }) {
  // The first encryption also downloads large files. Zero is worth having ready, because it's a veto.
  useEffect(() => early.prepare(session, 0n), [session.address]);
  return <>{children(session)}</>;
}

function Connect({ wallet }: { wallet: Wallet }) {
  const { busy, problem, run } = useAction();
  return (
    <section className="panel">
      <h2>Connect a wallet</h2>
      <p>Vouch runs on BSC testnet, where the money isn’t real. Connecting only shares your address.</p>
      {wallet.options.length ? (
        <div className="wallets">
          {wallet.options.map((o) => (
            <button key={o.id} disabled={busy !== null} onClick={() => run(o.id, () => wallet.connect(o))}>
              {o.icon?.startsWith('data:image/') && <img src={o.icon} alt="" />}
              {busy === o.id ? 'Check your wallet…' : o.name}
            </button>
          ))}
        </div>
      ) : (
        <p>
          No wallet found in this browser. Install one that supports BNB Chain, such as MetaMask, then reload this page.
          You can still <a href="#demo">try the demo</a>.
        </p>
      )}
      <Problem text={problem} />
    </section>
  );
}

function Network({ wallet }: { wallet: Wallet }) {
  const { busy, problem, run } = useAction();
  return (
    <section className="panel">
      <h2>Switch to BSC testnet</h2>
      <p>{wallet.walletName ?? 'Your wallet'} is connected, but it’s on another network.</p>
      <button className="primary" disabled={busy !== null} onClick={() => run('switch', wallet.switchNetwork)}>
        {busy ? 'Check your wallet…' : 'Switch network'}
      </button>
      <Problem text={problem} />
    </section>
  );
}
