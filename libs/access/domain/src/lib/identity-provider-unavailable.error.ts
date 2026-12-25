/**
 * The identity provider did not answer, or answered with a failure of its own.
 *
 * `reason` is a code for the operator — a timeout, a client the provider refuses — and never quotes
 * the exchange, which carries a code, a token and a secret.
 */
export class IdentityProviderUnavailable extends Error {
  readonly kind = 'identity-provider-unavailable';

  constructor(readonly reason: string) {
    super(`The identity provider did not answer: ${reason}`);
    this.name = 'IdentityProviderUnavailable';
  }
}
