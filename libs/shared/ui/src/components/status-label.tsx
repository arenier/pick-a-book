import type { ReactNode } from 'react';

import { cn } from '../lib/cn.js';

export interface StatusLabelProps {
  /** The icon before the words, of a silhouette of its own; hidden, since the words say it all. */
  readonly icon: ReactNode;
  /** `attention` sets the status in ink and weight, for the one the user has to act on. */
  readonly tone?: 'quiet' | 'attention';
  /** The status, in words, from the caller's catalogue. */
  readonly children: string;
}

/**
 * A status said in words, after an icon of its own silhouette. No colour: the hierarchy goes by
 * ink and weight, and a status never rests on colour alone (note 0002,
 * specs/003-bibliographic-reconciliation/design-brief.md §3).
 */
export function StatusLabel({ icon, tone = 'quiet', children }: StatusLabelProps) {
  return (
    <span
      className={cn(
        'inline-flex items-start gap-1.5',
        tone === 'attention' ? 'font-medium text-foreground' : 'text-muted-foreground',
      )}
    >
      <span aria-hidden="true" className="mt-0.5 shrink-0 [&>svg]:size-4">
        {icon}
      </span>
      {children}
    </span>
  );
}
