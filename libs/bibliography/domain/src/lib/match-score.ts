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

  /**
   * A score the domain computed itself — a similarity, or a weighted mean of similarities — which lies in [0, 1] by construction. Clamped
   * so that floating-point drift (1.0000000000000002) never makes it invalid.
   */
  static computed(raw: number): MatchScore {
    return new MatchScore(Math.min(1, Math.max(0, raw)));
  }
}
