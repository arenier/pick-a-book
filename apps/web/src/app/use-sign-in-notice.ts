import { useEffect, useState } from 'react';

import {
  signInNoticeIn,
  withoutSignInNotice,
  type SignInNotice,
} from '../features/access/model/sign-in-notice';

/** What the return from Google says, taken out of the address once read: a reload is silent. */
export function useSignInNotice(): SignInNotice | undefined {
  const [notice] = useState(() => signInNoticeIn(window.location.href));
  useEffect(() => {
    if (notice !== undefined) {
      const { href } = window.location;
      window.history.replaceState(window.history.state, '', withoutSignInNotice(href));
    }
  }, [notice]);

  return notice;
}
