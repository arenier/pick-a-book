import { err, ok, type Result } from '@pick-a-book/shared-result';

import { InvalidValue } from './invalid-value.error.js';

/** The currencies French books were priced in: francs until 2001, euros since. */
export type Currency = 'EUR' | 'FRF';

/**
 * What an edition cost when it came out, in the currency it was printed in. Never converted: that
 * would already be an estimate (specs/004-bibliographic-enrichment, FR-005).
 */
export class Price {
  private constructor(
    readonly amount: number,
    readonly currency: Currency,
  ) {}

  static of(fields: { amount: number; currency: Currency }): Result<Price, InvalidValue> {
    if (!Number.isFinite(fields.amount) || fields.amount <= 0) {
      return err(new InvalidValue(`Price: amount is not a number > 0 (${fields.amount})`));
    }

    return ok(new Price(fields.amount, fields.currency));
  }
}
