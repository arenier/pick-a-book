import { useCallback, useState } from 'react';

import type { SubmitPhoto } from '../features/photo-upload/ui/use-photo-upload';

export interface Sending {
  readonly submit: SubmitPhoto;
  /** Whether a photo is on its way, whatever screen the user went to. */
  readonly isSending: boolean;
}

/** Follows a photo from its sending to its result, which may outlast the screen that sent it. */
export function useSending(submit: SubmitPhoto): Sending {
  const [isSending, setIsSending] = useState(false);
  const send = useCallback<SubmitPhoto>(
    async (photo, onStored) => {
      setIsSending(true);
      try {
        return await submit(photo, onStored);
      } finally {
        setIsSending(false);
      }
    },
    [submit],
  );

  return { isSending, submit: send };
}
