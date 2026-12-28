import { ArrowRight, ExternalLink, LogOut } from 'lucide-react';
import { useEffect, useState } from 'react';
import { shortAddress, usdc } from './format.ts';
import type { Route } from './router.ts';
import { Avatar, Mark, Problem, Sheet, useTask } from './ui/kit.tsx';
import type { Wallet } from './wallet/useWallet.ts';

const onPhone = () => /android|iphone|ipad/i.test(navigator.userAgent);

/** MetaMask's documented link for opening a site inside its phone app. */
const inMetaMask = () => `https://link.metamask.io/dapp/${window.location.href.replace(/^https?:\/\//, '')}`;

export function WalletChoices({ wallet }: { wallet: Wallet }) {
  const { step, busy, problem, run } = useTask();
  if (!wallet.options.length) {
    return onPhone() ? (
      <div className="stack">
        <p>Phone browsers can’t reach your wallet, so open Vouch inside your wallet’s own browser.</p>
        <a className="button primary block" href={inMetaMask()}>Open in MetaMask</a>
      </div>
    ) : (
      <div className="stack">
        <p>This browser doesn’t have a wallet yet. Install one that supports BNB Chain, then reload this page.</p>
        <a className="button primary block" href="https://metamask.io/download" target="_blank" rel="noreferrer">
          Get MetaMask <ExternalLink aria-hidden="true" />
        </a>
      </div>
    );
  }
  return (
    <div className="stack">
      <ul className="choices">
        {wallet.options.map((o) => (
          <li key={o.id}>
            <button type="button" disabled={busy} onClick={() => run(o.id, () => wallet.connect(o))}>
              {o.icon?.startsWith('data:image/') ? <img src={o.icon} alt="" /> : <span className="avatar s tint-0" aria-hidden="true">{o.name[0]}</span>}
              <strong>{o.name}</strong>
              <span>{step === o.id ? 'Check your wallet…' : <ArrowRight aria-hidden="true" />}</span>
            </button>
          </li>
        ))}
      </ul>
      <Problem text={problem} />
      <p className="fine">Connecting shares your address and nothing else.</p>
    </div>
  );
}

/** Connects a wallet, or disconnects the one that's connected. Either way, the page stays the same. */
export function WalletButton({ wallet, className }: { wallet: Wallet; className: string }) {
  const [open, setOpen] = useState(false);
  const { busy, run } = useTask();
  useEffect(() => setOpen(false), [wallet.address]);
  if (wallet.address) {
    return (
      <button type="button" className={className} disabled={busy} onClick={() => run('leave', wallet.disconnect)}>
        <LogOut aria-hidden="true" /> <span className="word">Disconnect wallet</span>
      </button>
    );
  }
  return (
    <>
      <button type="button" className={className} disabled={wallet.restoring} onClick={() => setOpen(true)}>Connect wallet</button>
      {open && <Sheet title="Connect a wallet" onClose={() => setOpen(false)}><WalletChoices wallet={wallet} /></Sheet>}
    </>
  );
}

/** Someone followed a link before connecting, so show what it's about first. */
export function Connect({ wallet, route }: { wallet: Wallet; route: Route }) {
  const who = (route.page === 'pay' || route.page === 'vouch') && route.to ? route : null;
  return (
    <main className="alone">
      <a className="brand" href="#/"><Mark /> Vouch</a>
      <section className="card pad">
        {who?.to ? (
          <div className="asking">
            <Avatar address={who.to} name={who.name} size="l" />
            <h1>{who.name ?? shortAddress(who.to)} {who.page === 'pay' ? 'is asking you to pay' : 'is asking you to vouch for them'}</h1>
            {who.page === 'pay' && who.amount && <p className="figure">{usdc(who.amount)}</p>}
            {who.page === 'pay' && who.note && <p>For {who.note}</p>}
            {who.name && <p className="fine">They chose this name themselves. Their address is {shortAddress(who.to)}.</p>}
          </div>
        ) : (
          <div className="asking"><h1>Connect your wallet to dive in</h1></div>
        )}
        <WalletChoices wallet={wallet} />
      </section>
      <a className="fine" href="#/">What is Vouch?</a>
    </main>
  );
}

export function SwitchNetwork({ wallet }: { wallet: Wallet }) {
  const { busy, problem, run } = useTask();
  return (
    <main className="alone">
      <a className="brand" href="#/"><Mark /> Vouch</a>
      <section className="card pad stack">
        <h1>Switch to BSC testnet</h1>
        <p>{wallet.walletName ?? 'Your wallet'} is connected, but it’s on another network.</p>
        <button type="button" className="primary block" disabled={busy} onClick={() => run('switch', wallet.switchNetwork)}>
          {busy ? 'Check your wallet…' : 'Switch network'}
        </button>
        <button type="button" className="quiet block" disabled={busy} onClick={wallet.disconnect}>Use another wallet</button>
        <Problem text={problem} />
      </section>
    </main>
  );
}
