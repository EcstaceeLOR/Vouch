import { useState } from 'react';
import type { Address } from 'viem';
import { Avatar, Sheet } from '../ui/kit.tsx';
import type { Bridge } from '../vouch/routes.ts';
import { ShareLink, YourName } from './share.tsx';
import { useStore } from './store.tsx';

/** Shown when nothing connects a payer to a payee yet: which single vouch would, and a code to ask for it on the spot. */
export function Bridges({ bridges, to, label, onPayNow }: { bridges: Bridge[]; to: Address; label: (a: Address) => string; onPayNow: () => void }) {
  const { me, names } = useStore();
  const [asking, setAsking] = useState<Bridge | null>(null);
  const payee = label(to);
  const whom = (a: Address) => (a === me ? 'you' : label(a));
  return (
    <div className="bridges">
      <h2>Nobody connects you to {payee} yet</h2>
      <p>One vouch is enough to change that. Any of these would do:</p>
      <ul className="rows">
        {bridges.map((b) => (
          <li key={`${b.voucher}${b.friend}`} className="row">
            <span className="pair">
              <Avatar address={b.voucher} name={label(b.voucher)} size="s" /><Avatar address={b.friend} name={b.friend === me ? names[me] ?? 'You' : label(b.friend)} size="s" />
            </span>
            <span className="row-main">
              <strong>{label(b.voucher)} vouches for {whom(b.friend)}</strong>
              <small>{b.people.length === 1 ? 'Then you can pay on their trust' : `Then you pay through ${b.people.slice(0, -1).map(label).join(', then ')}`}</small>
            </span>
            <button type="button" onClick={() => setAsking(b)} aria-label={`Ask ${label(b.voucher)} to vouch for ${whom(b.friend)}`}>Ask</button>
          </li>
        ))}
      </ul>
      <p className="fine">This page updates by itself when someone does. Is there a cooperative, a union or a shop that {payee} trusts? If it vouches for you, you can pay {payee} too.</p>
      <button type="button" className="block" onClick={onPayNow}>Pay now from your balance instead</button>
      {asking && <AskSheet bridge={asking} payee={payee} atHand={asking.voucher === to} label={label} onClose={() => setAsking(null)} />}
    </div>
  );
}

function AskSheet({ bridge: { voucher, friend }, payee, atHand, label, onClose }: {
  bridge: Bridge; payee: string; atHand: boolean; label: (a: Address) => string; onClose: () => void;
}) {
  const { me, names } = useStore();
  const forMe = friend === me;
  const who = label(voucher);
  return (
    <Sheet title={`Ask ${who} to vouch for ${forMe ? 'you' : label(friend)}`} onClose={onClose}>
      <p>{atHand ? `Let ${who} scan this, or send it.` : `Send this to ${who}.`} They choose a limit, and only they can see it.</p>
      <ShareLink
        route={{ page: 'vouch', to: friend, name: names[friend], by: forMe ? undefined : names[me] }}
        message={forMe ? 'Will you vouch for me on Vouch?' : `Will you vouch for ${label(friend)} on Vouch? Then I can pay ${atHand ? 'you' : payee} through them.`}
        label={`Code for a link that asks ${who} to vouch for ${forMe ? 'you' : label(friend)}`}
      />
      <YourName hint={forMe ? 'Optional' : 'So they know who’s asking'} />
      {!forMe && <p className="fine">The link includes the name you use for {label(friend)}.</p>}
    </Sheet>
  );
}
