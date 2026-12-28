import { ArrowRight, Check } from 'lucide-react';
import { useEffect } from 'react';
import { ConnectButton } from '../Connect.tsx';
import { Cover, Mark } from '../ui/kit.tsx';
import type { Wallet } from '../wallet/useWallet.ts';
import { EXPLORER, VOUCH } from '../zama/config.ts';
import { Chain, StepArt } from './Chain.tsx';

const SOURCE = 'https://github.com/EcstaceeLOR/Vouch';

/** Who can read what: you or the person involved, the other side, people a payment passes through, and everyone else. */
const VIEWS: [string, boolean, boolean, boolean, boolean][] = [
  ['The limit you set for a friend', true, false, false, false],
  ['What a friend owes you', true, true, false, false],
  ['How much you paid someone', true, true, true, false],
  ['That a payment was declined', true, true, true, false],
  ['Who vouches for whom', true, true, true, true],
  ['Who paid whom, and when', true, true, true, true],
];
const EYES = ['You', 'Them', 'People between', 'Everyone else'];

const QUESTIONS: [string, string][] = [
  ['What if someone never pays me back?', 'You can lose up to the limit you set for them, and never more. Vouch records what’s owed, but it can’t make anyone pay, so only vouch for people you know.'],
  ['What happens when I stop vouching for someone?', 'They can’t run up any new debt with you. What they already owe stays. Everyone else sees only that you changed something, not whether you raised the limit, lowered it or ended it.'],
  ['Do people in the middle need to do anything?', 'No. A payment passes through them by itself, as long as it fits the limits they already set.'],
  ['How do we settle up?', 'Send confidential USDC from the app, so nobody else sees the amount. Or pay in cash, and the person you owe takes it off your debt.'],
  ['Who can break the encryption?', 'Zama’s network holds the key, split between several operators. No single one can read your numbers, but enough of them working together could.'],
  ['Is this real money?', 'Not yet. Vouch runs on BSC testnet, where the money is free and worth nothing. The contract hasn’t been audited.'],
];

export function Landing({ wallet }: { wallet: Wallet }) {
  useEffect(() => { document.title = 'Vouch: pay through people who trust you'; }, []);
  const start = (className: string) => wallet.address
    ? <a className={className} href="#/">Open Vouch</a>
    : <ConnectButton wallet={wallet} className={className} />;
  return (
    <div className="landing">
      <section className="hero">
        <header>
          <a className="brand" href="#/about"><Mark /> Vouch</a>
          {start('button line')}
        </header>
        <div className="hero-words">
          <h1>Pay through people who trust you</h1>
          <div>
            <p>Set how much you’d let a friend owe you. They can use that trust to pay people they’ve never met. The amounts stay encrypted.</p>
            {start('button sky big')}
          </div>
        </div>
        <Chain />
      </section>

      <main>
        <section className="how">
          <h2>How it works</h2>
          <ol>
            <li>
              <StepArt step={1} />
              <h3>Vouch for a friend</h3>
              <p>Choose the most you’d let them owe you. Your device encrypts the number, and not even your friend can read it.</p>
            </li>
            <li>
              <StepArt step={2} />
              <h3>Pay anyone within reach</h3>
              <p>A friend of a friend, up to four people away. Vouch finds the way, and the payment goes through only if it fits every limit.</p>
            </li>
            <li>
              <StepArt step={3} />
              <h3>Settle with who you know</h3>
              <p>You never owe the stranger. You owe your friend, and pay them back in confidential USDC or in cash.</p>
            </li>
          </ol>
        </section>

        <section className="views">
          <div>
            <h2>Who can see what</h2>
            <p>A credit limit says how much you trust someone. Vouch checks those limits without ever opening them.</p>
          </div>
          <div className="scroll" tabIndex={0} role="region" aria-label="Who can see what">
            <table>
              <thead><tr><td />{EYES.map((e) => <th key={e} scope="col">{e}</th>)}</tr></thead>
              <tbody>
                {VIEWS.map(([what, ...sees]) => (
                  <tr key={what}><th scope="row">{what}</th>{sees.map((yes, i) => <td key={i}>{yes ? <Check role="img" aria-label="Can see" /> : <Cover sealed />}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="questions">
          <h2>Questions</h2>
          <div>{QUESTIONS.map(([q, a]) => <details key={q}><summary>{q}<ArrowRight aria-hidden="true" /></summary><p>{a}</p></details>)}</div>
        </section>
      </main>

      <footer>
        <div><h2>Who would you vouch for?</h2>{start('button sky big')}</div>
        <nav aria-label="More">
          <span className="brand"><Mark /> Vouch</span>
          <a href={SOURCE} target="_blank" rel="noreferrer">Source code</a>
          <a href={`${EXPLORER}/address/${VOUCH}`} target="_blank" rel="noreferrer">Contract</a>
          <span>Encrypted with Zama, running on BNB Chain testnet</span>
        </nav>
      </footer>
    </div>
  );
}
