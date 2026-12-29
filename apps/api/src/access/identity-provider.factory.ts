import type { IdentityProviderPort } from '@pick-a-book/access-domain';
import {
  GoogleIdentityProviderAdapter,
  StubIdentityProviderAdapter,
} from '@pick-a-book/access-infrastructure';

import type { SignInProviderConfiguration } from '../config/sign-in';

/** The provider the configuration names. It brings the browser back to the application's address. */
export function createIdentityProvider(
  signIn: SignInProviderConfiguration,
  webOrigin: string,
): IdentityProviderPort {
  const callbackUrl = `${webOrigin}/api/sign-in/callback`;

  switch (signIn.provider) {
    case 'google':
      return new GoogleIdentityProviderAdapter({
        clientId: signIn.clientId,
        clientSecret: signIn.clientSecret,
        callbackUrl,
      });
    case 'stub':
      return new StubIdentityProviderAdapter(callbackUrl);
    default: {
      const unhandled: never = signIn;
      return unhandled;
    }
  }
}
