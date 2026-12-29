import {
  AccountEmail,
  type Identification,
  type IdentificationFailure,
  type IdentityProviderPort,
  type SignInAttempt,
} from '@pick-a-book/access-domain';
import { ok, type Result, unwrap } from '@pick-a-book/shared-result';

/** Whoever signs in with the stub. Leave it out of the allowed accounts to see a refusal. */
export const STUB_ACCOUNT = 'dev@example.test';

/**
 * Signs everybody in as one account, with no network: the rest of the sign-in is the real one. The
 * configuration of production refuses it.
 */
export class StubIdentityProviderAdapter implements IdentityProviderPort {
  constructor(private readonly callbackUrl: string) {}

  async authorizationUrl(attempt: SignInAttempt): Promise<string> {
    const query = new URLSearchParams({ code: 'stub', state: attempt.state.value });
    return `${this.callbackUrl}?${query.toString()}`;
  }

  async identify(): Promise<Result<Identification, IdentificationFailure>> {
    return ok({ kind: 'identified', account: unwrap(AccountEmail.of(STUB_ACCOUNT)) });
  }
}
