import type { ReactNode } from 'react';

export interface DescriptionListProps {
  /** The pairs, each a `DescriptionItem`. */
  readonly children: ReactNode;
}

/** Pairs of a label and a value, their values aligned (specs/004, design-brief.md §3). */
export function DescriptionList({ children }: DescriptionListProps) {
  return <dl className="flex flex-col gap-2">{children}</dl>;
}

export interface DescriptionItemProps {
  /** What the value is, from the caller's catalogue. */
  readonly label: string;
  /** The value; a pair without one is not rendered at all by the caller. */
  readonly children: ReactNode;
}

/**
 * One pair. The value sits beside its label, and goes under it when the text is enlarged: the
 * widths are in `rem`, so that no breakpoint has to guess it.
 */
export function DescriptionItem({ label, children }: DescriptionItemProps) {
  return (
    <div className="flex flex-wrap gap-x-3">
      <dt className="w-32 text-muted-foreground">{label}</dt>
      <dd className="flex-1 basis-40 wrap-anywhere">{children}</dd>
    </div>
  );
}
