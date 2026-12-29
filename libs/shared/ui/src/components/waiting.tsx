import type { ReactNode } from 'react';

import { Spinner } from './spinner.js';

export interface WaitingProps {
  /** What is being waited for, in a sentence of the slice's catalog. */
  readonly children: ReactNode;
}

/** A wait, said in words and announced without interrupting. */
export function Waiting({ children }: WaitingProps) {
  return (
    // The spinner sits on the first line: the message wraps on a phone.
    <output className="flex items-start gap-2">
      <Spinner className="mt-1 shrink-0" />
      {children}
    </output>
  );
}
