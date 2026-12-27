import { useState } from 'react';
import { Covered } from './Covered.tsx';
import { usdc } from './format.ts';
import { Problem, Progress, Row, useAction, Waiting } from './ui.tsx';
import { getTestMoney } from './vouch/contract.ts';
import type { Wallet } from './wallet/useWallet.ts';
import { encryptAmount, forgetPermissions, revealBalance, type Session } from './zama/client.ts';
import { CUSDC, EXPLORER, VOUCH } from './zama/config.ts';

const TEST_MONEY = 500_000_000n;

export function Account({ session, wallet }: { session: Session; wallet: Wallet }) {
  const { busy, problem, run } = useAction();
  const [balance, setBalance] = useState<bigint | null>(null);
  const [seconds, setSeconds] = useState<number | null>(null);
  const [progress, setProgress] = useState<string | null>(null);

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
          <Row title="Get test money" detail="This step is public. Once the money is confidential, only you can see your balance.">
            <button
              disabled={busy !== null}
              onClick={() => run('money', async () => {
                try {
                  await getTestMoney(session, TEST_MONEY, setProgress);
                  setBalance(null);
                  setProgress(`Added ${usdc(TEST_MONEY)}. Reveal your balance to see it.`);
                } catch (e) {
                  setProgress(null);
                  throw e;
                }
              })}
            >
              {busy === 'money' ? 'Working…' : `Get ${usdc(TEST_MONEY)}`}
            </button>
          </Row>
        </ul>
        <Progress text={progress} />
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
          <Row title="Vouch contract" detail={VOUCH}>
            <a href={`${EXPLORER}/address/${VOUCH}`} target="_blank" rel="noreferrer">View on BscScan</a>
          </Row>
        </ul>
      </section>
    </>
  );
}
