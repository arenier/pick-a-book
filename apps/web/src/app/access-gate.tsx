import { useCallback, useEffect } from 'react';

import { contentIn, type AccessState } from '../features/access/model/access-state';
import { OpeningScreen } from '../features/access/ui/opening-screen';
import { UnreachableScreen } from '../features/access/ui/unreachable-screen';
import { SignedIn } from './signed-in';
import { SignedOut } from './signed-out';
import { useAccess } from './use-access';
import { usePhotoInHand } from './use-photo-in-hand';
import type { LeaveFor } from './use-session-actions';
import { useSignInNotice } from './use-sign-in-notice';

/**
 * What this device may see: the application, the way in, or the wait to know which
 * (specs/005-authentication, data-model.md). The API is the one that protects anything.
 */
export function AccessGate({ leaveFor }: { readonly leaveFor: LeaveFor }) {
  const notice = useSignInNotice();
  const { state, access } = useAccess({ notice });
  const { state: photoState, photo } = usePhotoInHand();
  const retry = useCallback(() => {
    void access.retry();
  }, [access]);

  // On the device for as long as the access is closed, and no longer: the photo itself may come, or
  // change, while it is.
  useEffect(() => {
    if (state.status === 'closed') {
      void photo.keep();
    }
    if (state.status === 'open') {
      void photo.takeBack();
    }
  }, [state.status, photoState, photo]);

  // The upload screen starts with the photo: it waits for the one coming back from Google.
  const returning = photoState.status === 'returning';
  const content = contentIn(state);

  return (
    <>
      {(isWaiting(state) || (returning && content === 'shown')) && <OpeningScreen />}
      {content !== 'absent' && !returning && (
        <div hidden={content === 'hidden'} className="flex min-w-0 flex-col gap-4">
          <SignedIn access={access} photo={photo} photoState={photoState} />
        </div>
      )}
      {state.status === 'closed' && (
        <SignedOut
          access={access}
          photo={photo}
          photoState={photoState}
          notice={state.notice}
          leaveFor={leaveFor}
        />
      )}
      {state.status === 'unreachable' && !state.known && (
        <UnreachableScreen failure={state.failure} onRetry={retry} />
      )}
    </>
  );
}

const isWaiting = (state: AccessState): boolean =>
  state.status === 'confirming' || (state.status === 'checking' && !state.known);
