import type { ReactNode } from 'react';
import { Spinner } from '@pick-a-book/shared-ui';

/** What is being waited for, announced without interrupting (`loading-states.md`). */
export function Waiting({ children }: { readonly children: ReactNode }) {
  return (
    // The spinner sits on the first line: the message wraps on a phone.
    <output className="flex items-start gap-2">
      <Spinner className="mt-1 shrink-0" />
      {children}
    </output>
  );
}
