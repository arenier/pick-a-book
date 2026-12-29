/**
 * The provider answered, and its answer does not prove who signs in: another sign-in's, another
 * application's, or one that is out of date.
 *
 * `reason` is a code for the operator, and never quotes the proof, which names the account.
 */
export class IdentityNotProven extends Error {
  readonly kind = 'identity-not-proven';

  constructor(readonly reason: string) {
    super(`The identity is not proven: ${reason}`);
    this.name = 'IdentityNotProven';
  }
}
