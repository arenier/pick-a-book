import { describe, expect, it } from 'vitest';

import { MatchScore } from './match-score.js';

describe('MatchScore', () => {
  it.each([0, 0.85, 1])('accepts %s', (raw) => {
    const score = MatchScore.of(raw);

    expect(score.ok && score.value.value).toBe(raw);
  });

  it.each([
    ['a negative score', -0.01],
    ['a score above 1', 1.01],
    ['not a number', Number.NaN],
    ['an infinite score', Number.POSITIVE_INFINITY],
  ])('refuses %s', (_case, raw) => {
    const score = MatchScore.of(raw);

    expect(score.ok || score.error.kind).toBe('invalid-value');
  });
});
