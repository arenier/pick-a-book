import { useEffect, useState } from 'react';

import type { Access } from './access';
import { apiBehind } from './api-behind';
import { Content } from './content';
import type { PhotoInHand, PhotoState } from './photo-in-hand';
import { useHashRoute } from './use-hash-route';
import { useSignOutOf } from './use-session-actions';

export interface SignedInProps {
  readonly access: Access;
  readonly photo: PhotoInHand;
  readonly photoState: PhotoState;
}

/** The application of a device that is recognised, or was the last time. */
export function SignedIn({ access, photo, photoState }: SignedInProps) {
  const route = useHashRoute();
  const [api] = useState(() => apiBehind(access));
  const signOut = useSignOutOf(access, photo);

  // A photo chosen then left for the history is given up: the upload screen forgets it as well. Not for
  // the access screen, where the user may be brought back without having asked (`useSignOutOf`).
  const isGivenUp = route.name === 'history' || route.name === 'entry';
  useEffect(() => {
    if (isGivenUp) {
      photo.hold();
    }
  }, [isGivenUp, photo]);

  return (
    <Content
      route={route}
      api={api}
      initialPhoto={photoToStartWith(photoState)}
      onPhotoChange={photo.hold}
      signOut={signOut}
    />
  );
}

function photoToStartWith(state: PhotoState): File | 'lost' | undefined {
  if (state.status === 'held') {
    return state.photo;
  }

  return state.status === 'lost' ? 'lost' : undefined;
}
