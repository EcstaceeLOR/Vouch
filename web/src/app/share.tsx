import { Share2 } from 'lucide-react';
import { useState } from 'react';
import { shareable, type Route } from '../router.ts';
import { CopyButton, Sheet } from '../ui/kit.tsx';
import { Qr } from '../ui/Qr.tsx';
import { useStore } from './store.tsx';

/** A link as a code to scan, with buttons to copy or send it. */
export function ShareLink({ route, message, label }: { route: Route; message: string; label: string }) {
  const url = shareable(route);
  // Closing the share menu rejects the promise, which isn't a problem worth showing.
  const send = () => navigator.share({ text: message, url }).catch(() => {});
  return (
    <div className="share">
      <Qr text={url} label={label} />
      <div className="inline center">
        <CopyButton text={url} label="Copy link" className="primary" />
        {'share' in navigator && <button type="button" onClick={send}><Share2 aria-hidden="true" /> Send</button>}
      </div>
    </div>
  );
}

/** The name goes into links this person shares, so it's theirs to choose. */
export function YourName({ hint = 'Optional' }: { hint?: string }) {
  const { me, names, rename } = useStore();
  // Saving trims spaces, so the text being typed is kept separately.
  const [text, setText] = useState(names[me] ?? '');
  return (
    <label className="field">
      <span>Your name <small>{hint}</small></span>
      <input maxLength={40} autoComplete="given-name" value={text} onChange={(e) => { setText(e.target.value); rename(me, e.target.value); }} />
    </label>
  );
}

export function ShareSheet({ onClose }: { onClose: () => void }) {
  const { me, names } = useStore();
  return (
    <Sheet title="Ask for a vouch" onClose={onClose}>
      <p>Send this to someone who knows you. They choose a limit, and only they can see it.</p>
      <ShareLink route={{ page: 'vouch', to: me, name: names[me] }} message="Will you vouch for me on Vouch?" label="Code for a link that asks someone to vouch for you" />
      <YourName />
    </Sheet>
  );
}
