import type { ReactNode } from 'react';

import { Alert, AlertDescription } from './alert.js';

export interface FailureAlertProps {
  /** What failed and what to do next, in a sentence of the slice's catalog. */
  readonly children: ReactNode;
}

/** A failure told in one sentence. The way out, a button or a link, stands beside it. */
export function FailureAlert({ children }: FailureAlertProps) {
  return (
    <Alert variant="destructive">
      <AlertDescription>{children}</AlertDescription>
    </Alert>
  );
}
