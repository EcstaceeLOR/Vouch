import type { ReactNode } from 'react';

/** A value the current viewer may or may not see. The cover is always the same width, so its size gives nothing away. */
export function Covered({ show, label, children }: { show: boolean; label: string; children: ReactNode }) {
  if (show) return <span className="open">{children}</span>;
  return (
    <span className="covered" role="img" aria-label={`${label}, hidden`} title="Hidden from this viewer" />
  );
}
