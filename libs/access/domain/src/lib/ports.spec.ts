import type { Result } from '@pick-a-book/shared-result';
import { describe, expectTypeOf, it } from 'vitest';

import type { AccountEmail } from './account-email.js';
import type { AccountNotAllowed } from './account-not-allowed.error.js';
import type { IdentityNotProven } from './identity-not-proven.error.js';
import type { IdentityProviderPort } from './identity-provider.port.js';
import type { IdentityProviderUnavailable } from './identity-provider-unavailable.error.js';
import type { SignInAttempt } from './sign-in-attempt.js';
import type { SignInAttemptRepositoryPort } from './sign-in-attempt-repository.port.js';

describe('the ports of access', () => {
  // Giving up is no failure, and names nobody: a caller cannot mistake it for an account.
  it('identify an account, or say the user gave up', () => {
    expectTypeOf<Awaited<ReturnType<IdentityProviderPort['identify']>>>().toEqualTypeOf<
      Result<
        | { readonly kind: 'identified'; readonly account: AccountEmail }
        | { readonly kind: 'given-up' },
        AccountNotAllowed | IdentityNotProven | IdentityProviderUnavailable
      >
    >();
  });

  it('hand a consumed attempt over, or nothing', () => {
    expectTypeOf<Awaited<ReturnType<SignInAttemptRepositoryPort['consume']>>>().toEqualTypeOf<
      SignInAttempt | undefined
    >();
  });
});
