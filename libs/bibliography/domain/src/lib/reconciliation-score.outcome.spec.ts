import { unwrap } from '@pick-a-book/shared-result';
import { describe, expect, expectTypeOf, it } from 'vitest';

import type { CascadeStep } from './cascade-step.js';
import type { CatalogRecord } from './catalog-record.js';
import { matchBook } from './match-book.js';
import type { MatchOutcome } from './match-outcome.js';
import { MatchingSettings } from './matching-settings.js';
import { ReadBook } from './read-book.js';
import { reconciliationScore } from './reconciliation-score.js';
import { aRecord, by } from './testing/a-record.js';

const settings = MatchingSettings.defaults();
const laPeste = aRecord({ title: 'La peste', authors: [by('Camus, Albert')] });
const laPlace = [
  aRecord({ title: 'La place', authors: [by('Ernaux, Annie')] }),
  aRecord({ title: 'La place', authors: [by('Martin, Paul')] }),
];
const outcomeOf = (
  title: string,
  { author, records = [laPeste] }: { author?: string; records?: CatalogRecord[] } = {},
) => matchBook(unwrap(ReadBook.of(title, author)), records, settings);

describe('reconciliationScore', () => {
  it.each<[string, MatchOutcome, CascadeStep | null]>([
    ['a confirmed book', outcomeOf('La Peste', { author: 'Albert Camus' }), 'title_and_author'],
    ['an ambiguous book', outcomeOf('La Place', { records: laPlace }), 'title_only'],
    ['a book not found', outcomeOf('Le Château'), null],
  ])('stays in [0, 1] for %s', (_case, outcome, step) => {
    const score = reconciliationScore(outcome, step, settings).value;

    expect(score).toBeGreaterThanOrEqual(0);
    expect(score).toBeLessThanOrEqual(1);
  });

  it('scores an exact confirmation found by title and author 1', () => {
    expect(
      reconciliationScore(
        outcomeOf('La Peste', { author: 'Albert Camus' }),
        'title_and_author',
        settings,
      ).value,
    ).toBe(1);
  });

  it('scores a confirmation on the title alone lower than with the author (FR-021)', () => {
    const withAuthor = reconciliationScore(
      outcomeOf('La Peste', { author: 'Albert Camus' }),
      'title_only',
      settings,
    );
    const titleAlone = reconciliationScore(outcomeOf('La Peste'), 'title_only', settings);

    expect({ withAuthor: withAuthor.value, titleAlone: titleAlone.value }).toStrictEqual({
      withAuthor: 0.9,
      titleAlone: 0.9 * 0.8,
    });
  });
});

describe('reconciliationScore, its weights', () => {
  it('scores a book found by title and author higher than by a segment', () => {
    const outcome = outcomeOf('La Peste', { author: 'Albert Camus' });

    expect([
      reconciliationScore(outcome, 'title_and_author', settings).value,
      reconciliationScore(outcome, 'segment', settings).value,
    ]).toStrictEqual([1, 0.85]);
  });

  it('divides the score of an ambiguous book by its number of candidates', () => {
    expect(
      reconciliationScore(outcomeOf('La Place', { records: laPlace }), 'title_only', settings)
        .value,
    ).toBe((1 * 0.9 * 0.8) / 2);
  });

  it('scores a book not found 0', () => {
    expect(reconciliationScore(outcomeOf('Le Château'), null, settings).value).toBe(0);
  });

  it('receives nothing of the reading confidence (FR-021)', () => {
    expectTypeOf(reconciliationScore).parameters.toEqualTypeOf<
      [MatchOutcome, CascadeStep | null, MatchingSettings]
    >();
  });
});
