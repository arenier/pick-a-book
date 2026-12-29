import type { Result } from '@pick-a-book/shared-result';

import type { AccountEmail } from './account-email.js';
import type { AccountNotAllowed } from './account-not-allowed.error.js';
import type { IdentityNotProven } from './identity-not-proven.error.js';
import type { IdentityProviderUnavailable } from './identity-provider-unavailable.error.js';
import type { SignInAttempt } from './sign-in-attempt.js';

export const IDENTITY_PROVIDER_PORT = 'IdentityProviderPort';

/** What the user did at the provider's: signed in with an account, or gave up. */
export type Identification =
  | { readonly kind: 'identified'; readonly account: AccountEmail }
  | { readonly kind: 'given-up' };

/**
 * Why nobody was identified. `AccountNotAllowed` is the provider's own refusal: an address it does
 * not vouch for identifies nobody, listed or not.
 */
export type IdentificationFailure =
  | AccountNotAllowed
  | IdentityNotProven
  | IdentityProviderUnavailable;

/** Who says which account is signing in (ADR 0017). */
export interface IdentityProviderPort {
  /** Where to send the browser to sign in. */
  authorizationUrl(attempt: SignInAttempt): Promise<string>;
  /**
   * Reads the return of the browser: `query` is the query string it came back with, as it is. The
   * account it answers is proven to belong to whoever signs in.
   */
  identify(
    query: string,
    attempt: SignInAttempt,
  ): Promise<Result<Identification, IdentificationFailure>>;
}
