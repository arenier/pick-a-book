import type { ReactNode } from 'react';
import { Alert, AlertDescription } from '@pick-a-book/shared-ui';

export function FailureAlert({ children }: { readonly children: ReactNode }) {
  return (
    <Alert variant="destructive">
      <AlertDescription>{children}</AlertDescription>
    </Alert>
  );
}
