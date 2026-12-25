import { err, ok, type Result } from '@pick-a-book/shared-result';

import type { AccountEmail } from './account-email.js';
import { InvalidValue } from './invalid-value.error.js';

/** The accounts that may sign in (specs/005-authentication, FR-004). */
export class AllowedAccounts {
  private constructor(readonly accounts: readonly AccountEmail[]) {}

  static of(accounts: readonly AccountEmail[]): Result<AllowedAccounts, InvalidValue> {
    return accounts.length === 0
      ? err(new InvalidValue('AllowedAccounts: at least one account must be allowed'))
      : ok(new AllowedAccounts([...accounts]));
  }

  allows(account: AccountEmail): boolean {
    return this.accounts.some((allowed) => allowed.equals(account));
  }
}
