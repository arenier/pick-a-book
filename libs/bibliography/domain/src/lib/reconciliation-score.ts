import { err, ok, type Result } from '@pick-a-book/shared-result';

import { InvalidValue } from './invalid-value.error.js';

/**
 * How sure the retained book is, in [0, 1] (FR-021, research.md §5.8). Distinct from the
 * recognition's reading confidence and never combined with it (ADR 0014); never shown (FR-018).
 */
export class ReconciliationScore {
  private constructor(readonly value: number) {}

  static of(raw: number): Result<ReconciliationScore, InvalidValue> {
    if (!Number.isFinite(raw) || raw < 0 || raw > 1) {
      return err(new InvalidValue(`ReconciliationScore: expected a number in [0, 1] (${raw})`));
    }

    return ok(new ReconciliationScore(raw));
  }
}
