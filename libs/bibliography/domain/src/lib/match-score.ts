import { err, ok, type Result } from '@pick-a-book/shared-result';

import { InvalidValue } from './invalid-value.error.js';

/** How closely a record matches what was read, in [0, 1]: a title, an author, or both combined. */
export class MatchScore {
  private constructor(readonly value: number) {}

  static of(raw: number): Result<MatchScore, InvalidValue> {
    if (!Number.isFinite(raw) || raw < 0 || raw > 1) {
      return err(new InvalidValue(`MatchScore: expected a number in [0, 1] (${raw})`));
    }

    return ok(new MatchScore(raw));
  }
}
