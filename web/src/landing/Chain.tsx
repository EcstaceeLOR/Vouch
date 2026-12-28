import type { CSSProperties } from 'react';

/** Small pictures for the three steps, in the same language as the main one. */
export function StepArt({ step }: { step: 1 | 2 | 3 }) {
  const lens = 'M140 28.3A62 62 0 0 1 140 131.7A62 62 0 0 1 140 28.3z';
  return (
    <svg className="step-art" viewBox="0 0 280 160" aria-hidden="true">
      <defs>
        <pattern id={`weave-${step}`} width="12" height="8" patternUnits="userSpaceOnUse">
          <rect width="12" height="8" className="lens-ground" />
          <g className="lens-lines"><circle cx="4" cy="4" r="3.4" /><circle cx="8" cy="4" r="3.4" /></g>
        </pattern>
      </defs>
      {step === 1 && <><circle cx="105.8" cy="80" r="62" className="person-0" /><circle cx="174.2" cy="80" r="62" className="person-1" /><path d={lens} fill="url(#weave-1)" /></>}
      {step === 2 && (
        <>
          {[0, 1, 2, 3].map((i) => <circle key={i} cx={49 + i * 60.7} cy="80" r="37" className={`person-${i} ringed`} />)}
          <path d="M49 80H222" className="path" /><path d="M213 70l11 10l-11 10" className="path" />
        </>
      )}
      {step === 3 && (
        <>
          <circle cx="105.8" cy="80" r="62" className="person-0" /><circle cx="174.2" cy="80" r="62" className="person-1" /><path d={lens} className="settled" />
          <path d="M124 81l11 11l21-24" className="tick" />
        </>
      )}
    </svg>
  );
}

/** People as circles that overlap where they know each other. A payment passes along, hidden inside each overlap. */
export function Chain() {
  return (
    <>
      <Circles className="chain wide-only" people={['You', 'Your friend', 'Their friend', 'The seller']} r={186} gap={286} text={30} />
      <Circles className="chain narrow-only" people={['You', 'Your friend', 'The seller']} r={74} gap={121} text={14} />
    </>
  );
}

function Circles({ className, people, r, gap, text }: { className: string; people: string[]; r: number; gap: number; text: number }) {
  const width = gap * (people.length - 1) + r * 2;
  const x = (i: number) => r + gap * i;
  const half = Math.sqrt(r * r - (gap / 2) ** 2);
  const id = `lens-${people.length}`;
  const coin = r * 0.2;
  return (
    <svg className={className} viewBox={`0 0 ${width} ${r * 2}`} role="img" aria-label="Four people in a row, each overlapping the next. A payment passes from you to the seller, and its amount is hidden wherever two people meet.">
      <defs>
        <pattern id={id} width="18" height="12" patternUnits="userSpaceOnUse" patternTransform={`scale(${r / 186 + 0.25})`}>
          <rect width="18" height="12" className="lens-ground" />
          <g className="lens-lines"><circle cx="6" cy="6" r="5" /><circle cx="12" cy="6" r="5" /></g>
        </pattern>
      </defs>
      {people.map((p, i) => <circle key={p} cx={x(i)} cy={r} r={r} className={`person-${i % 4}`} />)}
      <g className="coin" style={{ '--from': `${x(0)}px`, '--to': `${x(people.length - 1)}px` } as CSSProperties}>
        <circle cx={0} cy={r * 1.36} r={coin} /><text x={0} y={r * 1.36 + coin * 0.36} fontSize={coin}>$</text>
      </g>
      {people.slice(1).map((p, i) => {
        const mid = x(i) + gap / 2;
        return <path key={p} fill={`url(#${id})`} d={`M${mid} ${r - half}A${r} ${r} 0 0 1 ${mid} ${r + half}A${r} ${r} 0 0 1 ${mid} ${r - half}z`} />;
      })}
      {people.map((p, i) => <text key={p} x={x(i)} y={r * 0.98} fontSize={text} className="person-name">{p}</text>)}
    </svg>
  );
}
