import { ArrowRight, Check } from 'lucide-react';
import { useEffect } from 'react';
import { WalletButton } from '../Connect.tsx';
import { shortAddress } from '../format.ts';
import { CopyButton, Cover, Mark } from '../ui/kit.tsx';
import type { Wallet } from '../wallet/useWallet.ts';
import { EXPLORER, VOUCH } from '../zama/config.ts';
import { Chain, StepArt } from './Chain.tsx';

const SOURCE = 'https://github.com/EcstaceeLOR/Vouch';

/** Who can read what: you or the person involved, the other side, people a payment passes through, and everyone else. */
const VIEWS: [string, boolean, boolean, boolean, boolean][] = [
  ['The limit you set for a friend', true, false, false, false],
  ['What a friend owes you', true, true, false, false],
  ['How much you paid through friends', true, true, true, false],
  ['How much you paid from your balance', true, true, false, false],
  ['That a payment was declined', true, true, true, false],
  ['Who vouches for whom', true, true, true, true],
  ['Who paid whom, through whom, and when', true, true, true, true],
];
const EYES = ['You', 'Them', 'People between', 'Everyone else'];

const QUESTIONS: [string, string][] = [
  ['Do I need money to pay someone?', 'Not if someone vouches for you. When you pay later, nothing leaves your wallet. You owe the friend who vouches for you, and that friend owes the next person along. Each of you settles up later with someone you know.'],
  ['What if someone never pays me back?', 'The most you can lose is the limit you set for them. Vouch keeps the record, but it can’t make anyone pay, so only vouch for people you know. You can choose a date to be paid by, send reminders, and stop vouching so they can’t owe you more. They can also agree in advance to let you collect after that date. If their payment passed through you, you still owe the next person.'],
  ['What happens when I stop vouching for someone?', 'You can do it on their page at any time. They can’t run up any new debt with you, and what they already owe stays. Everyone else sees only that you changed something, not whether you raised the limit, lowered it or ended it.'],
  ['What if nobody I know knows the seller?', 'Vouch shows which single vouch would connect you, with a code to ask for it on the spot. Markets also have someone everyone knows, such as a union leader, a cooperative or a big shop. If the sellers vouch for the cooperative and it vouches for its members, any member can buy from any of those sellers, within the limits. The cooperative takes the risk: if a member doesn’t pay, it still owes the seller. Or you can pay now from your own balance, and nobody has to vouch.'],
  ['Do people in the middle need to do anything?', 'No. A payment passes through them by itself, as long as it fits the limits they already set.'],
  ['How do we settle up?', 'Send confidential USDC from the app, so nobody else sees the amount. Or pay in cash, and the person you owe takes it off your debt.'],
  ['Who can break the encryption?', 'Zama’s network holds the key, split between several operators. No single one can read your numbers, but enough of them working together could.'],
  ['Is this real money?', 'Not yet. Vouch runs on BSC testnet, where the money is free and worth nothing. The contract hasn’t been audited.'],
];

export function Landing({ wallet }: { wallet: Wallet }) {
  useEffect(() => { document.title = 'Vouch: pay through people who trust you'; }, []);
  const { address } = wallet;
  const dive = (className: string) => <a className={`button big ${className}`} href="#/home">Dive in</a>;
  return (
    <div className="landing">
      <section className="hero">
        <header>
          <a className="brand" href="#/"><Mark /> Vouch</a>
          <div>
            {address && <CopyButton text={address} label={shortAddress(address)} className="line" />}
            <WalletButton wallet={wallet} className="line" />
          </div>
        </header>
        <div className="hero-words">
          <h1>Pay through people who trust you</h1>
          <div>
            <p>Set how much you’d let a friend owe you. They can use that trust to pay people they’ve never met. The amounts stay encrypted.</p>
            <div className="inline"><WalletButton wallet={wallet} className={address ? 'line big' : 'sky big'} />{dive(address ? 'sky' : 'line')}</div>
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
        <div><h2>Who would you vouch for?</h2>{dive('sky')}</div>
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
