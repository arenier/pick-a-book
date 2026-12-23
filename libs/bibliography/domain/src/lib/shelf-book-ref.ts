import { err, ok, type Result } from '@pick-a-book/shared-result';

import { InvalidValue } from './invalid-value.error.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/u;

/**
 * A detected book, designated across the context border by its scan and its position in that
 * scan's list (specs/003-bibliographic-reconciliation/research.md §4).
 *
 * Opaque here: bibliography never reads recognition's tables. The position is stable because
 * only a completed scan is reconciled, and a completed scan's list never changes.
 */
export class ShelfBookRef {
  private constructor(
    readonly scanRef: string,
    readonly position: number,
  ) {}

  static of(raw: { scanRef: string; position: number }): Result<ShelfBookRef, InvalidValue> {
    const scanRef = raw.scanRef.toLowerCase();
    if (!UUID.test(scanRef)) {
      return err(new InvalidValue(`ShelfBookRef: the scan id is not a UUID (${raw.scanRef})`));
    }
    if (!Number.isInteger(raw.position) || raw.position < 0) {
      return err(
        new InvalidValue(`ShelfBookRef: the position is not an integer >= 0 (${raw.position})`),
      );
    }

    return ok(new ShelfBookRef(scanRef, raw.position));
  }

  equals(other: ShelfBookRef): boolean {
    return this.scanRef === other.scanRef && this.position === other.position;
  }
}
