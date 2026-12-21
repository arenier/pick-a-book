import { unwrap } from '@pick-a-book/shared-result';
import { describe, expect, it } from 'vitest';

import { MatchingSettings, type MatchingSettingsFields } from './matching-settings.js';
import { kindOf } from './testing/results.js';

describe('MatchingSettings', () => {
  it('starts from the values of the study (research.md §5)', () => {
    expect(MatchingSettings.defaults().fields).toStrictEqual({
      titleThreshold: 0.85,
      authorThreshold: 0.85,
      titleWeight: 0.7,
      margin: 0.1,
      maxCandidates: 5,
      maxExamined: 3,
      stepWeights: { title_and_author: 1, author_only: 0.95, title_only: 0.9, segment: 0.85 },
      noAuthorFactor: 0.8,
    });
  });

  it('accepts other values for the bench to try', () => {
    const fields = { ...MatchingSettings.defaults().fields, titleThreshold: 0.8, maxCandidates: 3 };

    const settings = MatchingSettings.of(fields);

    expect(unwrap(settings).fields).toStrictEqual(fields);
  });

  const defaults = MatchingSettings.defaults().fields;
  it.each<[string, MatchingSettingsFields]>([
    ['a threshold above 1', { ...defaults, titleThreshold: 1.1 }],
    ['a negative threshold', { ...defaults, authorThreshold: -0.1 }],
    ['a title weight that is not a number', { ...defaults, titleWeight: Number.NaN }],
    ['a margin above 1', { ...defaults, margin: 2 }],
    ['no candidate at all', { ...defaults, maxCandidates: 0 }],
    ['a fractional count', { ...defaults, maxExamined: 2.5 }],
    [
      'a step weight above 1',
      { ...defaults, stepWeights: { ...defaults.stepWeights, segment: 1.2 } },
    ],
    ['a penalty below 0', { ...defaults, noAuthorFactor: -1 }],
  ])('refuses %s', (_case, fields) => {
    const settings = MatchingSettings.of(fields);

    expect(kindOf(settings)).toBe('invalid-value');
  });
});
