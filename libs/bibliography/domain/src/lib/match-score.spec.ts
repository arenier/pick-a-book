import { unwrap } from '@pick-a-book/shared-result';
import { describe, expect, it } from 'vitest';

import { MatchScore } from './match-score.js';
import { kindOf } from './testing/results.js';

describe('MatchScore', () => {
  it.each([0, 0.85, 1])('accepts %s', (raw) => {
    const score = MatchScore.of(raw);

    expect(unwrap(score).value).toBe(raw);
  });

  it.each([
    ['a negative score', -0.01],
    ['a score above 1', 1.01],
    ['not a number', Number.NaN],
    ['an infinite score', Number.POSITIVE_INFINITY],
  ])('refuses %s', (_case, raw) => {
    const score = MatchScore.of(raw);

    expect(kindOf(score)).toBe('invalid-value');
  });

  it('computes a score the domain derived, setting aside the drift of floating point', () => {
    expect([
      MatchScore.computed(0.9125).value,
      MatchScore.computed(1.0000000000000002).value,
    ]).toStrictEqual([0.9125, 1]);
  });
});
