import { err, ok, type Result } from '@pick-a-book/shared-result';

import { InvalidValue } from './invalid-value.error.js';

/** The longest address a mail server accepts. */
const LONGEST_ADDRESS = 254;

const ONE_AT_SIGN = /^[^\s@]+@[^\s@]+$/u;

/** The address that names an account, whatever the case and the spaces it is typed with. */
export class AccountEmail {
  private constructor(readonly value: string) {}

  static of(raw: string): Result<AccountEmail, InvalidValue> {
    const address = raw.trim().toLowerCase();

    return address.length <= LONGEST_ADDRESS && ONE_AT_SIGN.test(address)
      ? ok(new AccountEmail(address))
      : err(
          new InvalidValue(
            `AccountEmail: expected something, one at sign and something, ${LONGEST_ADDRESS} characters at most`,
          ),
        );
  }

  equals(other: AccountEmail): boolean {
    return this.value === other.value;
  }
}
