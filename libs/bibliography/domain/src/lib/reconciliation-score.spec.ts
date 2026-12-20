import { describe, expect, it } from 'vitest';

import { ReconciliationScore } from './reconciliation-score.js';

describe('ReconciliationScore', () => {
  it.each([0, 0.85, 1])('accepts %s', (raw) => {
    const score = ReconciliationScore.of(raw);

    expect(score.ok && score.value.value).toBe(raw);
  });

  it.each([
    ['a negative score', -0.01],
    ['a score above 1', 1.01],
    ['not a number', Number.NaN],
    ['an infinite score', Number.POSITIVE_INFINITY],
  ])('refuses %s', (_case, raw) => {
    const score = ReconciliationScore.of(raw);

    expect(score.ok || score.error.kind).toBe('invalid-value');
  });
});
