import { err, ok, type Result } from '@pick-a-book/shared-result';

import { InvalidValue } from './invalid-value.error.js';

/**
 * The identifier of an author's authority record, through which its rejected forms are asked
 * (specs/003-bibliographic-reconciliation/research.md §5.4).
 */
export class AuthorityId {
  private constructor(readonly value: string) {}

  static of(raw: string): Result<AuthorityId, InvalidValue> {
    const trimmed = raw.trim();
    if (trimmed.length === 0) {
      return err(new InvalidValue('AuthorityId: cannot be empty'));
    }
    if (trimmed.length > 200) {
      return err(
        new InvalidValue(`AuthorityId: too long (${trimmed.length} characters, 200 at most)`),
      );
    }

    return ok(new AuthorityId(trimmed));
  }

  equals(other: AuthorityId): boolean {
    return this.value === other.value;
  }

  toString(): string {
    return this.value;
  }
}
