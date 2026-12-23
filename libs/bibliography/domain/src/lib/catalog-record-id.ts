import { err, ok, type Result } from '@pick-a-book/shared-result';

import { InvalidValue } from './invalid-value.error.js';

/**
 * The stable identifier of a catalogue record: its ARK for the BnF.
 */
export class CatalogRecordId {
  private constructor(readonly value: string) {}

  static of(raw: string): Result<CatalogRecordId, InvalidValue> {
    const trimmed = raw.trim();
    if (trimmed.length === 0) {
      return err(new InvalidValue('CatalogRecordId: cannot be empty'));
    }
    if (trimmed.length > 200) {
      return err(
        new InvalidValue(`CatalogRecordId: too long (${trimmed.length} characters, 200 at most)`),
      );
    }

    return ok(new CatalogRecordId(trimmed));
  }

  equals(other: CatalogRecordId): boolean {
    return this.value === other.value;
  }

  toString(): string {
    return this.value;
  }
}
