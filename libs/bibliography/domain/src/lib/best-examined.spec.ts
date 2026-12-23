import { describe, expect, it } from 'vitest';

import { bestExamined } from './best-examined.js';
import type { ScoredRecord } from './match-outcome.js';
import { MatchScore } from './match-score.js';
import { MatchingSettings } from './matching-settings.js';
import { aRecord } from './testing/a-record.js';

const examined = (id: string, score: number): ScoredRecord => ({
  record: aRecord({ id, title: 'La peste' }),
  titleScore: MatchScore.computed(score),
  score: MatchScore.computed(score),
  rank: 1,
  retained: false,
});

const idsAndRanks = (records: readonly ScoredRecord[]) =>
  bestExamined(records, MatchingSettings.defaults()).map(({ record, rank }) => [
    record.id.value,
    rank,
  ]);

describe('bestExamined', () => {
  it('keeps the three best scored, ranked from one', () => {
    expect(
      idsAndRanks([examined('a', 0.2), examined('b', 0.6), examined('c', 0.4), examined('d', 0.5)]),
    ).toStrictEqual([
      ['b', 1],
      ['d', 2],
      ['c', 3],
    ]);
  });

  it('keeps a record two steps examined once, at its best score', () => {
    expect(idsAndRanks([examined('a', 0.2), examined('b', 0.4), examined('a', 0.6)])).toStrictEqual(
      [
        ['a', 1],
        ['b', 2],
      ],
    );
  });
});
