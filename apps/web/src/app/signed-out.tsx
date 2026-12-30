import type { AccessNotice } from '../features/access/model/access-state';
import { isEmbeddedBrowser } from '../features/access/model/embedded-browser';
import { signInProviderOver } from '../features/access/model/sign-in-provider';
import { SignInScreen } from '../features/access/ui/sign-in-screen';
import type { Access } from './access';
import type { PhotoInHand, PhotoState } from './photo-in-hand';
import { useSignIn, type LeaveFor } from './use-session-actions';

export interface SignedOutProps {
  readonly access: Access;
  readonly photo: PhotoInHand;
  readonly photoState: PhotoState;
  readonly notice?: AccessNotice;
  readonly leaveFor: LeaveFor;
}

/** All there is for a device that is not recognised. */
export function SignedOut({ access, photo, photoState, notice, leaveFor }: SignedOutProps) {
  const signIn = useSignIn(access, photo, leaveFor);

  return (
    <SignInScreen
      provider={signInProviderOver(window.location.protocol)}
      browser={isEmbeddedBrowser(window.navigator.userAgent) ? 'embedded' : 'own'}
      photo={photoState.status === 'held' && photoState.onDevice ? 'kept' : 'none'}
      notice={notice}
      onSignIn={signIn}
    />
  );
}
