import { err, ok, type Result } from '@pick-a-book/shared-result';

import { InvalidValue } from './invalid-value.error.js';

const NAME = /^[a-z0-9-]+$/u;

/**
 * The catalogue a reconciliation was asked of (`bnf`, `stub`, `offline`), kept with every
 * attempt so that a result always says where it comes from (FR-017).
 */
export class CatalogName {
  private constructor(readonly value: string) {}

  static of(raw: string): Result<CatalogName, InvalidValue> {
    if (!NAME.test(raw)) {
      return err(new InvalidValue(`CatalogName: expected [a-z0-9-]+ (${raw})`));
    }

    return ok(new CatalogName(raw));
  }

  toString(): string {
    return this.value;
  }
}
