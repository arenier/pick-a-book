import type { CompleteSignInFailure } from '@pick-a-book/access-application';

/** What the front has to tell the user, read from `?signin=` (contracts/access-api.md). */
export type SignInNotice = 'refused' | 'unavailable' | 'expired' | 'failed';

export const START_PAGE = '#/';

/** The address of the front a sign-in lands on: its origin is ours, never the request's. */
export function landing(webOrigin: string, returnTo: string, notice?: SignInNotice): string {
  return `${webOrigin}/${notice === undefined ? '' : `?signin=${notice}`}${returnTo}`;
}

/** What a sign-in that failed says, where it lands, and what becomes of the cookie. */
export interface FailedLanding {
  readonly notice: SignInNotice;
  readonly returnTo: string;
  /** Kept when the return is not that of the sign-in the browser holds: that one goes on. */
  readonly cookie: 'kept' | 'forgotten';
}

export function landingOf({ error, returnTo }: CompleteSignInFailure): FailedLanding {
  switch (error.kind) {
    case 'account-not-allowed':
      return { notice: 'refused', returnTo, cookie: 'forgotten' };
    case 'identity-provider-unavailable':
      return { notice: 'unavailable', returnTo, cookie: 'forgotten' };
    case 'identity-not-proven':
      return { notice: 'expired', returnTo: START_PAGE, cookie: 'forgotten' };
    case 'sign-in-expired':
      return { notice: 'expired', returnTo: START_PAGE, cookie: 'kept' };
    default: {
      const unhandled: never = error;
      return unhandled;
    }
  }
}
