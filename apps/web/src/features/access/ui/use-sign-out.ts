import { useCallback, useState } from 'react';

import type { AccessFailure } from '../model/access-state';
import type { SignOutScope, SignOutState } from '../model/sign-out-state';

/** Signs out, and tells why it could not. */
export type SignOut = (scope: SignOutScope) => Promise<AccessFailure | undefined>;

export interface SignOutControls {
  readonly state: SignOutState;
  readonly onSignOut: (scope: SignOutScope) => void;
}

/**
 * Where a sign-out stands. Held by whoever shows the screen, and not by the screen itself: the user
 * may leave it before the answer, and a failure must still be there to be told.
 */
export function useSignOut(attempt: SignOut): SignOutControls {
  const [state, setState] = useState<SignOutState>({ status: 'idle' });
  const onSignOut = useCallback(
    (scope: SignOutScope) => {
      const run = async () => {
        setState({ status: 'signingOut', scope });
        const failure = await attempt(scope);
        setState(failure === undefined ? { status: 'idle' } : { status: 'failed', scope, failure });
      };
      void run();
    },
    [attempt],
  );

  return { state, onSignOut };
}
