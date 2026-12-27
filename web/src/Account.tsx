import { useEffect, useState, type ReactNode } from 'react';
import { Covered } from './Covered.tsx';
import { usdc } from './format.ts';
import type { Wallet } from './wallet/useWallet.ts';
import { encryptAmount, forgetPermissions, revealBalance } from './zama/client.ts';
import { CUSDC, VETOVOUCH } from './zama/config.ts';
import { explain } from './zama/explain.ts';

/** Runs one action at a time and keeps its progress and any problem to show. */
function useAction() {
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const run = async (name: string, work: () => Promise<void>) => {
    setBusy(name);
    setProblem(null);
    try {
      await work();
    } catch (e) {
      setProblem(explain(e));
    } finally {
      setBusy(null);
    }
  };
  return { busy, problem, run };
}

const Problem = ({ text }: { text: string | null }) => (text ? <p className="problem" role="alert">{text}</p> : null);

export function Account({ wallet }: { wallet: Wallet }) {
  return (
    <>
      <section className="intro">
        <h1>Your account</h1>
      </section>
      {!wallet.address ? <Connect wallet={wallet} /> : !wallet.onRightNetwork ? <Network wallet={wallet} /> : <Ready key={wallet.address} wallet={wallet} />}
    </>
  );
}

function Connect({ wallet }: { wallet: Wallet }) {
  const { busy, problem, run } = useAction();
  return (
    <section className="panel">
      <h2>Connect a wallet</h2>
      <p>VetoVouch runs on BSC testnet, where the money isn’t real. Connecting only shares your address.</p>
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

function Ready({ wallet }: { wallet: Wallet }) {
  const session = { provider: wallet.provider!, address: wallet.address! };
  const { busy, problem, run } = useAction();
  const [balance, setBalance] = useState<bigint | null>(null);
  const [seconds, setSeconds] = useState<number | null>(null);

  return (
    <>
      <section className="panel">
        <h2>Confidential USDC</h2>
        <p>Used to settle debts. Your balance is encrypted, so you sign a message to read it. Signing is free.</p>
        <ul className="rows">
          <Row title="Balance" detail="Only you can read this">
            <Covered show={balance !== null} label="Your balance">{balance !== null && usdc(balance)}</Covered>
            {balance === null ? (
              <button disabled={busy !== null} onClick={() => run('reveal', async () => setBalance(await revealBalance(session)))}>
                {busy === 'reveal' ? <Waiting text="Decrypting" /> : 'Reveal'}
              </button>
            ) : (
              <button onClick={() => setBalance(null)}>Hide</button>
            )}
          </Row>
        </ul>
        <Problem text={problem} />
      </section>

      <section className="panel">
        <h2>Setup</h2>
        <ul className="rows">
          <Row title={wallet.walletName ?? 'Wallet'} detail={session.address}>
            <button
              className="quiet"
              disabled={busy !== null}
              onClick={() => run('disconnect', async () => {
                await forgetPermissions(session).catch(() => {});
                wallet.disconnect();
              })}
            >
              Disconnect
            </button>
          </Row>
          <Row
            title="Encryption"
            detail={seconds === null ? 'Encrypts a test number in this browser and has Zama’s service check it. No transaction is sent.' : `Working. Encrypting took ${seconds.toFixed(1)} seconds.`}
          >
            <button
              disabled={busy !== null}
              onClick={() => run('test', async () => {
                const start = performance.now();
                await encryptAmount(session, 1n, CUSDC);
                setSeconds((performance.now() - start) / 1000);
              })}
            >
              {busy === 'test' ? <Waiting text="Encrypting" /> : 'Test encryption'}
            </button>
          </Row>
          <Row title="VetoVouch contract" detail={VETOVOUCH ?? 'Not deployed yet. Vouching and paying will appear here once it is.'}>
            {null}
          </Row>
        </ul>
      </section>
    </>
  );
}

function Row({ title, detail, children }: { title: string; detail: string; children: ReactNode }) {
  return (
    <li>
      <div>
        <strong>{title}</strong>
        <small>{detail}</small>
      </div>
      <div className="wallets">{children}</div>
    </li>
  );
}

/** Encryption can take a while the first time, so say so instead of looking stuck. */
function Waiting({ text }: { text: string }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setSlow(true), 6000);
    return () => clearTimeout(t);
  }, []);
  return <>{slow ? `Still ${text.toLowerCase()}…` : `${text}…`}</>;
}
