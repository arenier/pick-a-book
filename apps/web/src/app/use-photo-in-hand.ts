import { useEffect, useRef, useState } from 'react';

import type { DeviceCopyOptions } from './device-copy';
import { createPhotoInHand, type PhotoInHand, type PhotoState } from './photo-in-hand';
import { useStore } from './store';
import { useRestoredPage } from './use-restored-page';

/** The photo in hand, for as long as the page lives. The options are read once. */
export function usePhotoInHand(options?: DeviceCopyOptions): {
  readonly state: PhotoState;
  readonly photo: PhotoInHand;
} {
  const [photo] = useState(() => createPhotoInHand(options));

  // Once per page, not once per run of the effect: React runs it twice in development.
  const opened = useRef(false);
  useEffect(() => {
    if (!opened.current) {
      opened.current = true;
      void photo.open();
    }
  }, [photo]);

  useRestoredPage(photo.restore);

  return { state: useStore(photo), photo };
}
