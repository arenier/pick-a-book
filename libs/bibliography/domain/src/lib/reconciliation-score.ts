import { err, ok, type Result } from '@pick-a-book/shared-result';

import type { CascadeStep } from './cascade-step.js';
import { InvalidValue } from './invalid-value.error.js';
import type { MatchOutcome } from './match-outcome.js';
import type { MatchingSettings } from './matching-settings.js';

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

  /**
   * A score the domain computed itself — a product of a match score and weights in [0, 1] — which lies in [0, 1] by construction. Clamped
   * so that floating-point drift (1.0000000000000002) never makes it invalid.
   */
  static computed(raw: number): ReconciliationScore {
    return new ReconciliationScore(Math.min(1, Math.max(0, raw)));
  }
}

/**
 * The reconciliation score of a judged book (research.md §5.8): the combined score of the record
 * retained, times the weight of the step that found it, times a penalty when no author was read —
 * a title alone is the weakest evidence of the net (ADR 0014). An ambiguous book carries the score
 * of its best candidate divided by its number of candidates; a book not found scores 0.
 *
 * Whether an author was read is the outcome's own: a record scored without an author score.
 */
export function reconciliationScore(
  outcome: MatchOutcome,
  step: CascadeStep | null,
  settings: MatchingSettings,
): ReconciliationScore {
  const { stepWeights, noAuthorFactor } = settings.fields;
  const best =
    outcome.verdict === 'confirmed'
      ? outcome.retained
      : outcome.verdict === 'ambiguous'
        ? outcome.candidates[0]
        : undefined;
  if (best === undefined || step === null) {
    return ReconciliationScore.computed(0);
  }
  const candidates = outcome.verdict === 'ambiguous' ? outcome.candidates.length : 1;
  const authorFactor = best.authorScore === undefined ? noAuthorFactor : 1;
  return ReconciliationScore.computed(
    (best.score.value * stepWeights[step] * authorFactor) / candidates,
  );
}
