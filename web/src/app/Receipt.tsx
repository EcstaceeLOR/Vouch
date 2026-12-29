import { Check, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Hex } from 'viem';
import { dayOf, timeOf } from '../format.ts';
import { Money, Problem, Spinner } from '../ui/kit.tsx';
import { readReceipt } from '../vouch/contract.ts';
import type { Entry } from '../vouch/history.ts';
import { EXPLORER } from '../zama/config.ts';
import { explain } from '../zama/explain.ts';
import { useStore } from './store.tsx';

/** One payment made from a balance. The payer sends this link, and it's checked on the network, so it can't be made up. */
export function Receipt({ hash }: { hash: Hex }) {
  const { me, nameOf, amount, keep } = useStore();
  const [entry, setEntry] = useState<Entry | null>();
  const [problem, setProblem] = useState<string | null>(null);
  const [look, setLook] = useState(0);
  useEffect(() => {
    let current = true;
    setProblem(null);
    readReceipt(hash, me).then(
      (found) => { if (!current) return; setEntry(found); if (found) keep([found]); },
      (e) => { if (current) setProblem(explain(e)); },
    );
    return () => { current = false; };
  }, [hash, me, look]);

  if (problem) return <section className="flow"><h1>Receipt</h1><Problem text={problem} /><button type="button" className="block" onClick={() => setLook((n) => n + 1)}>Look again</button></section>;
  if (entry === undefined) return <section className="flow"><p className="finding" role="status"><Spinner /> Finding the payment…</p></section>;
  if (!entry) {
    return (
      <section className="flow">
        <h1>This isn’t your receipt</h1>
        <p>No payment to or from this account is in it. If you use more than one account, switch to the one that was paid. If someone told you this proves a payment, don’t hand anything over.</p>
      </section>
    );
  }
  const [from, to] = [entry.people[0]!, entry.people[1]!];
  const units = amount(entry.amount);
  const empty = units === 0n;
  return (
    <section className="flow result">
      {units !== undefined && <span className={`seal ${empty ? 'no' : 'yes'}`}>{empty ? <X aria-hidden="true" /> : <Check aria-hidden="true" />}</span>}
      <h1>{units === undefined ? `Payment ${from === me ? `to ${nameOf(to)}` : `from ${nameOf(from)}`}` : empty ? 'No money moved' : from === me ? `You paid ${nameOf(to)}` : `${nameOf(from)} paid you`}</h1>
      <p className="figure"><Money units={units} /></p>
      <p>{units === undefined ? 'Unlock your numbers to see how much. Until then, don’t treat this as paid.' : empty ? 'The payer didn’t have enough, so nothing arrived.' : `${dayOf(entry.at)} at ${timeOf(entry.at)}. It went from one balance to the other, so nobody owes anything.`}</p>
      <div className="stack tight"><a className="button primary block" href="#/activity">See your activity</a></div>
      <a className="fine" href={`${EXPLORER}/tx/${hash}`} target="_blank" rel="noreferrer">What the public sees</a>
    </section>
  );
}
