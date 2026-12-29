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

  // A photo chosen then left for another screen is given up: the upload screen forgets it as well.
  const isUploading = route.name === 'upload';
  useEffect(() => {
    if (!isUploading) {
      photo.hold();
    }
  }, [isUploading, photo]);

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
