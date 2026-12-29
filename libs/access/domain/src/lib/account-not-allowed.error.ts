/**
 * The account is known, and may not enter. It does not carry its address: that of somebody who has
 * nothing to do here is personal data too (specs/005-authentication, FR-012).
 */
export class AccountNotAllowed extends Error {
  readonly kind = 'account-not-allowed';

  constructor() {
    super('This account may not sign in');
    this.name = 'AccountNotAllowed';
  }
}
