import {
  BookReconciliation,
  CatalogRecord,
  CatalogRecordId,
  MatchScore,
  ReadBook,
  type AmbiguityDecision,
  type ReconciliationAttempt,
} from '@pick-a-book/bibliography-domain';
import { unwrap } from '@pick-a-book/shared-result';
import { describe, expect, it } from 'vitest';

import { toBookReconciliationDto, type DetectedBookInput } from './reconciliation.dto.js';
import { aBookRef, anAttempt, attemptResults, aScoredRecord } from './testing/attempt-fixtures.js';

const laPeste: DetectedBookInput = { position: 0, title: 'La Peste', author: 'Albert Camus' };

function reconciliationOf(
  attempts: readonly ReconciliationAttempt[],
  decision?: AmbiguityDecision,
): BookReconciliation {
  return BookReconciliation.rebuild({
    bookRef: aBookRef(),
    attempts,
    ...(decision === undefined ? {} : { decision }),
  });
}

describe('toBookReconciliationDto', () => {
  // FR-018: no score, catalogue, step nor cause ever crosses the border — the whole DTO is
  // asserted, so any extra field fails these cases.
  it.each([
    ['a book never searched', [], { status: 'pending' }],
    [
      'a book the catalogue could not judge',
      [attemptResults.not_verified],
      { status: 'not_verified' },
    ],
    ['a book unknown to the catalogue', [attemptResults.not_found], { status: 'not_found' }],
    [
      'a confirmed book',
      [attemptResults.confirmed],
      {
        status: 'confirmed',
        reference: { recordId: 'ark:/1', title: 'La peste', authors: ['Camus, Albert'] },
        confirmedBy: 'automatic',
        titleOnly: false,
      },
    ],
    [
      'an ambiguous book',
      [attemptResults.ambiguous],
      {
        status: 'ambiguous',
        candidates: [
          { recordId: 'ark:/1', title: 'La peste', authors: ['Camus, Albert'] },
          { recordId: 'ark:/2', title: 'La peste', authors: ['Camus, Albert'] },
        ],
      },
    ],
  ])('words %s', (_case, results, expected) => {
    const dto = toBookReconciliationDto(
      laPeste,
      reconciliationOf(results.map((r) => anAttempt(r))),
    );

    expect(dto).toStrictEqual({
      position: 0,
      read: { title: 'La Peste', author: 'Albert Camus' },
      ...expected,
    });
  });
});

describe('toBookReconciliationDto, a confirmation', () => {
  it('says a candidate chosen by the user is confirmed by the user', () => {
    const dto = toBookReconciliationDto(
      laPeste,
      reconciliationOf([anAttempt(attemptResults.ambiguous)], {
        kind: 'chosen',
        recordId: unwrap(CatalogRecordId.of('ark:/2')),
      }),
    );

    expect(dto).toStrictEqual({
      position: 0,
      read: { title: 'La Peste', author: 'Albert Camus' },
      status: 'confirmed',
      reference: { recordId: 'ark:/2', title: 'La peste', authors: ['Camus, Albert'] },
      confirmedBy: 'user',
      titleOnly: false,
    });
  });

  // FR-022: a confirmation on the title alone says so.
  it('says a book read with no author was confirmed on its title only, and reads no author', () => {
    const dto = toBookReconciliationDto(
      { position: 0, title: 'La Peste' },
      reconciliationOf([
        anAttempt(attemptResults.confirmed, aBookRef(), unwrap(ReadBook.of('La Peste'))),
      ]),
    );

    expect(dto).toStrictEqual({
      position: 0,
      read: { title: 'La Peste' },
      status: 'confirmed',
      reference: { recordId: 'ark:/1', title: 'La peste', authors: ['Camus, Albert'] },
      confirmedBy: 'automatic',
      titleOnly: true,
    });
  });
});

describe('toBookReconciliationDto, the reference form', () => {
  it('names the main authors before the secondary ones', () => {
    const record = unwrap(
      CatalogRecord.of({
        id: 'ark:/9',
        title: 'Le Mystère des pavots blancs',
        authors: [
          { name: 'Chauvel, David', role: 'secondary' },
          { name: 'Leblanc, Maurice', role: 'main' },
        ],
        context: {},
        raw: '<record/>',
        format: 'unimarc',
      }),
    );
    const confirmed = {
      ...attemptResults.confirmed,
      outcome: {
        ...attemptResults.confirmed.outcome,
        retained: { ...aScoredRecord('ark:/9'), record, score: unwrap(MatchScore.of(1)) },
      },
    };

    const dto = toBookReconciliationDto(laPeste, reconciliationOf([anAttempt(confirmed)]));

    expect(dto).toStrictEqual({
      position: 0,
      read: { title: 'La Peste', author: 'Albert Camus' },
      status: 'confirmed',
      reference: {
        recordId: 'ark:/9',
        title: 'Le Mystère des pavots blancs',
        authors: ['Leblanc, Maurice', 'Chauvel, David'],
      },
      confirmedBy: 'automatic',
      titleOnly: false,
    });
  });
});
