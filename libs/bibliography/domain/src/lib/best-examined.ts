import { byScoreThenArk } from './group-by-work.js';
import type { ScoredRecord } from './match-outcome.js';
import type { MatchingSettings } from './matching-settings.js';

/**
 * The best records a whole cascade examined for a book it did not find, each once, ranked from 1:
 * what tells « nothing close in the catalogue » from « a reading too damaged » (research.md §9).
 */
export function bestExamined(
  examined: readonly ScoredRecord[],
  settings: MatchingSettings,
): ScoredRecord[] {
  const ranked = examined.toSorted((left, right) =>
    byScoreThenArk(
      { record: left.record, score: left.score.value },
      { record: right.record, score: right.score.value },
    ),
  );
  return ranked
    .filter(
      (scored, index) =>
        ranked.findIndex((other) => other.record.id.equals(scored.record.id)) === index,
    )
    .slice(0, settings.fields.maxExamined)
    .map((scored, index) => ({ ...scored, rank: index + 1 }));
}
