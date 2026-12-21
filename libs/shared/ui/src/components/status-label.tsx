import { CircleCheck, CircleDashed, CircleQuestionMark, SearchX } from 'lucide-react';

import { cn } from '../lib/cn.js';

/** The silhouettes a status can take, one per notion — the caller says which means what. */
export const STATUS_ICONS = ['check', 'question', 'search-off', 'dashed'] as const;

export type StatusIcon = (typeof STATUS_ICONS)[number];

const ICONS = {
  check: CircleCheck,
  question: CircleQuestionMark,
  'search-off': SearchX,
  dashed: CircleDashed,
} as const satisfies Record<StatusIcon, unknown>;

export interface StatusLabelProps {
  /** The silhouette before the words; decorative, since the words say the status. */
  readonly icon: StatusIcon;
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
  const Icon = ICONS[icon];

  return (
    <span
      className={cn(
        'inline-flex items-start gap-1.5',
        tone === 'attention' ? 'font-medium text-foreground' : 'text-muted-foreground',
      )}
    >
      <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      {children}
    </span>
  );
}
