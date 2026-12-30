import { useCallback } from 'react';

import { signOut, signOutEverywhere, startSignIn } from '../features/access/api/access-api';
import type { AccessNotice } from '../features/access/model/access-state';
import type { SignOutScope } from '../features/access/model/sign-out-state';
import { useSignOut, type SignOut, type SignOutControls } from '../features/access/ui/use-sign-out';
import type { Access } from './access';
import type { PhotoInHand } from './photo-in-hand';
import { hrefFor } from './routes';

/** Goes to another address in this tab. Settles only if the page is still there after a while. */
export type LeaveFor = (address: string) => Promise<void>;

/**
 * Signs in: at Google, which brings the user back to the page they asked for. A photo not sent yet
 * is put on the device first, and brings them back to the upload screen
 * (specs/005-authentication, FR-007, FR-009).
 */
export function useSignIn(
  access: Access,
  photo: PhotoInHand,
  leaveFor: LeaveFor,
): () => Promise<void> {
  return useCallback(async () => {
    const hasPhoto = photo.get().status !== 'none';
    const started = await startSignIn(
      hasPhoto ? hrefFor({ name: 'upload' }) : window.location.hash,
    );
    switch (started.status) {
      case 'started': {
        await photo.keep();
        await leaveFor(started.authorizationUrl);
        break;
      }
      case 'alreadySignedIn': {
        access.enter();
        break;
      }
      case 'error': {
        access.close(started.failure);
        break;
      }
      default: {
        started satisfies never;
      }
    }
  }, [access, photo, leaveFor]);
}

/**
 * Signs this device out, or all of them, and leaves nothing of the user on the page (FR-022). A
 * failure brings back whoever left the screen meanwhile: a lost phone may still be signed in.
 */
export function useSignOutOf(access: Access, photo: PhotoInHand): SignOutControls {
  const attempt = useCallback<SignOut>(
    async (scope) => {
      const answer = scope === 'thisDevice' ? await signOut() : await signOutEverywhere();
      if (answer.status === 'error') {
        window.location.hash = hrefFor({ name: 'access' });
      } else {
        void photo.forget();
        access.close(noticeAfter(scope, answer.status));
        if (answer.status === 'signedOut') {
          // Signing in again leads back to work, not to the screen that closes the access.
          window.location.hash = hrefFor({ name: 'upload' });
        }
      }

      return answer.status === 'error' ? answer.failure : undefined;
    },
    [access, photo],
  );

  return useSignOut(attempt);
}

function noticeAfter(scope: SignOutScope, status: 'signedOut' | 'notRecognised'): AccessNotice {
  if (status === 'notRecognised') {
    return 'othersStillSignedIn';
  }

  return scope === 'thisDevice' ? 'signedOut' : 'signedOutEverywhere';
}
