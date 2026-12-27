import { useState, type CSSProperties } from 'react';
import { Covered } from '../Covered.tsx';
import { dollars } from '../format.ts';
import { canSee, debtOf, empty, limitOf, pay, setLimit, settle, type Entry, type Network, type Viewer } from './model.ts';

const ROUTE = ['Chidi', 'Bola', 'Ada'];
const VIEWERS: Viewer[] = ['everyone', ...ROUTE];
const START = setLimit(setLimit(empty, 'Bola', 'Chidi', 100_00), 'Ada', 'Bola', 150_00);

const tone = (who: Viewer) => ({ '--who': `var(--${who.toLowerCase()})`, '--on-who': `var(--on-${who.toLowerCase()})` }) as CSSProperties;

const NOTES: Record<string, string> = {
  everyone: 'You are watching the public blockchain. You can see who is connected and when something happens, but no amounts.',
  Chidi: 'You have no money, but Bola trusts you. You can’t see how much, so you only find out by paying.',
  Bola: 'You trust Chidi, and Ada trusts you. You see your own limit and your own debts, on both sides.',
  Ada: 'You trust Bola and have never met Chidi. You see payments made to you and what Bola owes you.',
};

export function Demo() {
  const [net, setNet] = useState<Network>(START);
  const [viewer, setViewer] = useState<Viewer>('everyone');
  const [amount, setAmount] = useState('40');

  const cents = Math.round(Number(amount) * 100);
  const valid = Number.isFinite(cents) && cents > 0 && cents <= 1_000_000_00;
  const vetoed = limitOf(net, 'Bola', 'Chidi') === 0;
  const owed = debtOf(net, 'Chidi', 'Bola');
  const payments = net.history.filter((e) => e.kind === 'payment');
  const latest = payments[payments.length - 1];

  return (
    <>
      <section className="intro">
        <h1>Pay through people who trust you</h1>
        <p>
          Vouch for people you know, up to a limit only you can see. They can then pay people they have never met.
          If trust breaks, veto them and new credit stops at once.
        </p>
      </section>

      <section className="stage" style={tone(viewer)} aria-labelledby="demo-title">
        <div className="stage-head">
          <div>
            <h2 id="demo-title">Chidi wants to buy from Ada</h2>
            <p>Chidi has no money, and the two have never met. But Bola trusts Chidi, and Ada trusts Bola.</p>
          </div>
          <p className="tag">Simulation. Nothing is sent to a blockchain.</p>
        </div>

        <fieldset className="viewers">
          <legend>Look as</legend>
          {VIEWERS.map((v) => (
            <label key={v} style={tone(v)}>
              <input type="radio" name="viewer" checked={viewer === v} onChange={() => setViewer(v)} />
              <span>{v === 'everyone' ? 'The public' : v}</span>
            </label>
          ))}
        </fieldset>
        <p className="note" aria-live="polite">
          {NOTES[viewer]}
        </p>

        <ol className="chain">
          {ROUTE.map((person, i) => {
            const next = ROUTE[i + 1];
            return (
              <li key={person} style={tone(person)}>
                <div className="person" data-active={viewer === person}>
                  {person}
                </div>
                {next && (
                  <div className="link">
                    <span className="cord" key={payments.length} data-run={payments.length > 0} style={{ '--i': i } as CSSProperties} />
                    <dl>
                      <div>
                        <dt>
                          {next}’s limit for {person}
                        </dt>
                        <dd style={tone(viewer)}>
                          <Covered show={canSee.limit(viewer, next)} label={`${next}’s limit for ${person}`}>
                            {limitOf(net, next, person) === 0 ? 'Vetoed' : dollars(limitOf(net, next, person))}
                          </Covered>
                        </dd>
                      </div>
                      <div>
                        <dt>
                          {person} owes {next}
                        </dt>
                        <dd style={tone(viewer)}>
                          <Covered show={canSee.debt(viewer, person, next)} label={`What ${person} owes ${next}`}>
                            {dollars(debtOf(net, person, next))}
                          </Covered>
                        </dd>
                      </div>
                    </dl>
                  </div>
                )}
              </li>
            );
          })}
        </ol>

        <div className="actions">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (valid) setNet((n) => pay(n, ROUTE, cents));
            }}
          >
            <label htmlFor="amount">Chidi pays Ada</label>
            <div className="field">
              <span aria-hidden="true">$</span>
              <input id="amount" inputMode="decimal" autoComplete="off" value={amount} onChange={(e) => setAmount(e.target.value)} />
              <button className="primary" disabled={!valid}>
                Pay Ada
              </button>
            </div>
          </form>
          <div className="group">
            <span>Bola changes their mind</span>
            <div>
              <button onClick={() => setNet((n) => setLimit(n, 'Bola', 'Chidi', 0))} disabled={vetoed}>
                Veto Chidi
              </button>
              <button onClick={() => setNet((n) => setLimit(n, 'Bola', 'Chidi', Math.max(limitOf(n, 'Bola', 'Chidi') * 2, 100_00)))} disabled={limitOf(net, 'Bola', 'Chidi') >= 5_000_00}>
                Raise limit
              </button>
            </div>
          </div>
          <div className="group">
            <span>Chidi gets paid</span>
            <div>
              <button onClick={() => setNet((n) => settle(n, 'Chidi', 'Bola', debtOf(n, 'Chidi', 'Bola')))} disabled={owed === 0}>
                Settle with Bola
              </button>
            </div>
          </div>
        </div>

        <p className="outcome" role="status">
          {latest ? outcome(viewer, latest) : 'Make a payment, then switch between people to compare what each one sees.'}
        </p>
      </section>

      <section className="record">
        <div className="record-head">
          <h2>What the blockchain records</h2>
          <button className="quiet" onClick={() => setNet(START)} disabled={net === START}>
            Start again
          </button>
        </div>
        <p>A veto and a raise leave the same record, so nobody watching can tell that Chidi was cut off.</p>
        <ol>
          {[...net.history].reverse().map((e) => (
            <li key={e.id} style={tone(viewer)}>
              <span>{describe(e)}</span>
              <Covered show={canSee.entry(viewer, e)} label="Amount">
                {e.kind === 'limit' && e.cents === 0 ? 'Vetoed' : e.kind === 'payment' && !e.ok ? 'Declined' : dollars(e.cents)}
              </Covered>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}

function describe(e: Entry) {
  if (e.kind === 'limit') return `${e.voucher} set a limit for ${e.friend}`;
  if (e.kind === 'settlement') return `${e.debtor} settled with ${e.creditor}`;
  return `${e.route[0]} sent a payment to ${e.route[e.route.length - 1]} through ${e.route.slice(1, -1).join(' and ')}`;
}

function outcome(viewer: Viewer, e: Entry) {
  if (e.kind !== 'payment') return '';
  if (viewer === 'Chidi') return e.ok ? `Ada accepted your ${dollars(e.cents)}. You now owe Bola, not Ada.` : 'Declined. Nothing moved, and you can’t see which limit stopped it.';
  if (viewer === 'Ada') return e.ok ? `You received ${dollars(e.cents)}. Bola owes it to you.` : 'A payment was declined. Don’t hand over the goods.';
  if (viewer === 'Bola')
    return e.ok
      ? `You can’t open this payment, but ${dollars(e.cents)} passed through you: Chidi owes you more, and you owe Ada the same.`
      : 'You can’t open this payment. Your debts didn’t change.';
  return 'Chidi sent a payment to Ada through Bola. You can’t see the amount, or whether it was accepted.';
}
