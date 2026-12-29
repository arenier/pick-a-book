import type {
  Identification,
  IdentificationFailure,
  IdentityProviderPort,
  SignInAttempt,
} from '@pick-a-book/access-domain';
import { ok, type Result } from '@pick-a-book/shared-result';

/** An identity provider that answers what the spec tells it, and keeps what it was asked. */
export class ScriptedIdentityProvider implements IdentityProviderPort {
  readonly returns: { readonly query: string; readonly nonce: string }[] = [];
  private answer: () => Promise<Result<Identification, IdentificationFailure>> = async () =>
    ok({ kind: 'given-up' });

  /** What the next returns answer: a value, or something to do first. */
  willAnswer(answer: () => Promise<Result<Identification, IdentificationFailure>>): void {
    this.answer = answer;
  }

  async authorizationUrl(attempt: SignInAttempt): Promise<string> {
    return `https://provider.example/sign-in?state=${attempt.state.value}`;
  }

  async identify(
    query: string,
    attempt: SignInAttempt,
  ): Promise<Result<Identification, IdentificationFailure>> {
    this.returns.push({ query, nonce: attempt.nonce.value });
    return this.answer();
  }
}
