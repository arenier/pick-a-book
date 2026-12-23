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
  const best: ScoredRecord[] = [];
  for (const scored of examined.toSorted(byScore)) {
    if (best.length === settings.fields.maxExamined) {
      break;
    }
    if (!best.some((kept) => kept.record.id.equals(scored.record.id))) {
      best.push({ ...scored, rank: best.length + 1 });
    }
  }
  return best;
}

const byScore = (left: ScoredRecord, right: ScoredRecord) =>
  byScoreThenArk(
    { record: left.record, score: left.score.value },
    { record: right.record, score: right.score.value },
  );
