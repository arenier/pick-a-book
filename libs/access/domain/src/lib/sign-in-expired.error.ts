/** The return matches no sign-in under way: unknown, too old, already used, or another tab's. */
export class SignInExpired extends Error {
  readonly kind = 'sign-in-expired';

  constructor() {
    super('No sign-in under way matches this return');
    this.name = 'SignInExpired';
  }
}
