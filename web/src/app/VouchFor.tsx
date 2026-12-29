import { useState, type FormEvent } from 'react';
import { getAddress, isAddress } from 'viem';
import { parseUsdc, plain, shortAddress, usdc } from '../format.ts';
import { go, type Route } from '../router.ts';
import { AmountInput, Avatar, Problem, Stages, useTask, type Stage } from '../ui/kit.tsx';
import { setLimit } from '../vouch/contract.ts';
import { useStore } from './store.tsx';
import { useEarlyEncryption } from './useEarlyEncryption.ts';

export function VouchFor({ link }: { link: Extract<Route, { page: 'vouch' }> }) {
  const { session, me, names, rename, refresh, notify, people, amount } = useStore();
  const [who, setWho] = useState(link.to ?? '');
  const to = isAddress(who.trim()) ? getAddress(who.trim()) : null;
  const [name, setName] = useState((link.to && names[link.to]) ?? link.name ?? '');
  const [text, setText] = useState('');
  const { step, problem, setProblem, run } = useTask<Stage>();
  useEarlyEncryption(session, text);
  const already = to ? people?.find((p) => p.address === to && p.youVouch) : undefined;
  const current = already && amount(already.yourLimit);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const units = parseUsdc(text);
    if (!to) return setProblem('Enter a full wallet address. It starts with 0x and has 42 characters.');
    if (to === me) return setProblem('That’s your own address. Enter the address of the person you trust.');
    if (!units) return setProblem('Enter a limit above $0, such as 40 or 40.50.');
    const vouch = async (on: (step: Stage) => void) => {
      await setLimit(session, to, units, on);
      // The server that answers can be a block behind, and their page would then say you aren't connected.
      for (let i = 0; i < 6 && !(await refresh())?.some((p) => p.address === to && p.youVouch); i++) {
        await new Promise((r) => setTimeout(r, 700));
      }
    };
    if (!(await run('encrypting', vouch))) return;
    if (name.trim()) rename(to, name);
    notify(`You vouched for ${name.trim() || shortAddress(to)}, up to ${usdc(units)}`);
    go({ page: 'person', address: to });
  };

  return (
    <section className="flow">
      {step ? (
        <><h1>Vouching for {name.trim() || (to && shortAddress(to))}</h1><Stages all={['encrypting', 'confirming', 'sending']} now={step} /></>
      ) : (
        <form className="stack" onSubmit={submit}>
          {link.to ? (
            <div className="asking">
              <Avatar address={link.to} name={name.trim()} size="l" />
              <h1>{link.to === me ? 'This is your own link' : `Vouch for ${name.trim() || shortAddress(link.to)}?`}</h1>
              <p>{link.to === me ? 'Send it to someone who knows you, so they can vouch for you.' : `Only vouch for someone you know. Check with them that their address ends in ${link.to.slice(-4)}.`}</p>
            </div>
          ) : (
            <><h1>Vouch for someone</h1>
              <label className="field"><span>Their wallet address</span><input spellCheck={false} autoComplete="off" placeholder="0x…" value={who} onChange={(e) => setWho(e.target.value)} /></label></>
          )}
          {link.to !== me && (
            <>
              {link.by && <p className="notice">Sent by “{link.by}”, who wants to pay through {name.trim() || 'them'}. Only do it if you know {name.trim() || 'them'} yourself.</p>}
              <label className="field"><span>What you call them <small>Only you see this</small></span><input maxLength={40} autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} /></label>
              <AmountInput label="The most they can owe you" value={text} onChange={setText} />
              {current ? <p className="fine">Your limit for them is {usdc(current)} now. <button type="button" className="link" onClick={() => setText(plain(current))}>Use the same</button></p> : null}
              <p>This is also the most you could lose if they never pay you back. Not even they can see the number.</p>
              <Problem text={problem} />
              <button className="primary block">Vouch</button>
            </>
          )}
        </form>
      )}
    </section>
  );
}
