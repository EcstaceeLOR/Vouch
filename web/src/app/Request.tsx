import { Check } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { parseUsdc, usdc } from '../format.ts';
import { AmountInput, Problem, Spinner } from '../ui/kit.tsx';
import { lastBlock } from '../vouch/contract.ts';
import { isAfter } from '../vouch/transfers.ts';
import { retry } from '../zama/retry.ts';
import { RepaySheets } from './Repay.tsx';
import { ShareLink, YourName } from './share.tsx';
import { useStore } from './store.tsx';

interface Asked {
  amount: bigint;
  note: string;
  made: number;
  /** Anything up to this entry was already there when the request was made. Unknown until the history has loaded, and nothing counts as paid before that. */
  after?: number;
  /** The newest block when the request was made. Until it's known, a payment into the balance can't answer the request. */
  block?: bigint;
}

/** Makes a payment link, then waits for the money. A seller can leave this open and see it turn to “Paid”. */
export function Request() {
  const { me, people, mine, direct, names, nameOf, amount, answer, access, saveNote } = useStore();
  const [text, setText] = useState('');
  const [note, setNote] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [asked, setAsked] = useState<Asked | null>(null);
  const [dating, setDating] = useState(false);

  const since = asked ? (mine ?? []).filter((e) => e.kind === 'payment' && e.people.at(-1) === me && e.id > (asked.after ?? Infinity)) : [];
  const paid = since.find((p) => answer(p.ok) && amount(p.amount) === asked?.amount);
  useEffect(() => { if (asked && asked.after === undefined && mine) setAsked({ ...asked, after: mine[0]?.id ?? -1 }); }, [asked, mine]);
  const arrived = asked ? direct.filter((e) => e.people[1] === me && isAfter(e, asked.block)) : [];
  const paidNow = arrived.find((e) => amount(e.amount) === asked?.amount);
  const declined = since.some((p) => answer(p.ok) === false);
  const other = [...since.filter((p) => answer(p.ok)), ...arrived].find((p) => (amount(p.amount) ?? 0n) > 0n && amount(p.amount) !== asked?.amount);

  // Saved at once, because people often leave this page without pressing a button.
  const done = paid ?? paidNow;
  useEffect(() => { if (done && asked?.note) saveNote(done.id, asked.note); }, [done?.id]);

  if (done && asked) {
    // The person before you on the route is the one who pays you back, and that's often a friend of the buyer.
    const next = paid && people?.find((p) => p.address === paid.people.at(-2) && (amount(p.owesYou) ?? 0n) > 0n);
    return (
      <section className="flow result" aria-live="polite">
        <span className="seal yes"><Check aria-hidden="true" /></span>
        <h1>{nameOf(done.people[0]!)} paid you</h1>
        <p className="figure">{usdc(asked.amount)}</p>
        {asked.note && <p>For {asked.note}</p>}
        {next ? <p>{nameOf(next.address)} owes you this now, and will settle up with you.</p> : paid ? null : <p>It’s in your balance, so nobody owes you anything.</p>}
        <div className="stack tight">
          <a className="button primary block" href="#/home">Done</a>
          {next && <button type="button" className="block" onClick={() => setDating(true)}>Set a deadline for {nameOf(next.address)}</button>}
          <button type="button" className="block" onClick={() => { setAsked(null); setText(''); setNote(''); }}>New request</button>
        </div>
        {next && <RepaySheets person={next} open={dating ? 'date' : null} onClose={() => setDating(false)} />}
      </section>
    );
  }
  if (asked) {
    return (
      <section className="flow result">
        <h1>Request {usdc(asked.amount)}</h1>
        {asked.note && <p>For {asked.note}</p>}
        <ShareLink route={{ page: 'pay', to: me, amount: asked.amount, note: asked.note || undefined, name: names[me] }} message={`Pay me ${usdc(asked.amount)} on Vouch`} label={`Code for a link to pay you ${usdc(asked.amount)}`} />
        {declined && <p className="problem" role="status">A payment was tried and declined. Wait for one that goes through before you hand anything over.</p>}
        {other && <p className="notice" role="status">{nameOf(other.people[0]!)} paid you {usdc(amount(other.amount)!)}, not {usdc(asked.amount)}.</p>}
        <p className="finding" role="status">{access === 'locked' ? 'Unlock your numbers above to see when you’ve been paid.' : <><Spinner /> Waiting for the payment. This page updates by itself.</>}</p>
        <p className="fine">If nobody connects you to the buyer, their app shows who could. They can also pay from their own balance, and that shows up here too.</p>
        <button type="button" className="quiet block" onClick={() => setAsked(null)}>Change the request</button>
      </section>
    );
  }
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const units = parseUsdc(text);
    if (!units) return setProblem('Enter an amount above $0, such as 40 or 40.50.');
    setProblem(null);
    const made = Date.now();
    setAsked({ amount: units, note: note.trim(), made });
    retry(lastBlock, 5, 2_000).then((block) => setAsked((a) => (a?.made === made ? { ...a, block } : a)), () => {});
  };
  return (
    <section className="flow">
      <form className="stack" onSubmit={submit}>
        <h1>Request a payment</h1>
        <AmountInput label="Amount" value={text} onChange={setText} focus />
        <label className="field"><span>What it’s for <small>Optional</small></span><input maxLength={80} autoComplete="off" value={note} onChange={(e) => setNote(e.target.value)} /></label>
        <YourName />
        <p className="fine">Anyone with the link can read these details, so only send it to the person paying you.</p>
        <Problem text={problem} />
        <button className="primary block" disabled={mine === null}>Create link</button>
      </form>
    </section>
  );
}
