import { unwrap } from '@pick-a-book/shared-result';
import { describe, expect, it } from 'vitest';

import {
  BookReconciliation,
  type AmbiguityDecision,
  type AttemptResult,
  type ReconciliationAttempt,
} from './book-reconciliation.js';
import { CatalogName } from './catalog-name.js';
import { CatalogRecord } from './catalog-record.js';
import { CatalogRecordId } from './catalog-record-id.js';
import type { MatchOutcome, ScoredRecord } from './match-outcome.js';
import { MatchScore } from './match-score.js';
import { ReadBook } from './read-book.js';
import { ReconciliationScore } from './reconciliation-score.js';
import { ShelfBookRef } from './shelf-book-ref.js';

const bookRef = unwrap(
  ShelfBookRef.of({ scanRef: '0b9f3c1e-6a4d-4d8e-9c1a-2f6e8b7d5a30', position: 0 }),
);

function aScoredRecord(id: string, rank = 1): ScoredRecord {
  return {
    record: unwrap(
      CatalogRecord.of({
        id,
        title: 'La peste',
        authors: [],
        context: {},
        raw: '<record/>',
        format: 'unimarc',
      }),
    ),
    titleScore: unwrap(MatchScore.of(1)),
    score: unwrap(MatchScore.of(1)),
    rank,
    retained: true,
  };
}

const none = { examined: [], needsAuthorityCheck: [] };

const judged = (outcome: MatchOutcome): AttemptResult => ({
  kind: 'judged',
  outcome,
  step: outcome.verdict === 'not_found' ? null : 'title_and_author',
  score: unwrap(ReconciliationScore.of(outcome.verdict === 'not_found' ? 0 : 0.9)),
});

const results = {
  confirmed: judged({ ...none, verdict: 'confirmed', retained: aScoredRecord('ark:/1') }),
  ambiguous: judged({
    ...none,
    verdict: 'ambiguous',
    candidates: [aScoredRecord('ark:/1', 1), aScoredRecord('ark:/2', 2)],
    partial: false,
  }),
  not_found: judged({ ...none, verdict: 'not_found' }),
  not_verified: { kind: 'not_verified', cause: 'unavailable' },
} satisfies Record<string, AttemptResult>;

function anAttempt(result: AttemptResult): ReconciliationAttempt {
  return {
    bookRef,
    read: unwrap(ReadBook.of('La Peste', 'Albert Camus')),
    catalog: unwrap(CatalogName.of('bnf')),
    result,
  };
}

const chosen = (recordId: string): AmbiguityDecision => ({
  kind: 'chosen',
  recordId: unwrap(CatalogRecordId.of(recordId)),
});

describe('BookReconciliation', () => {
  describe('deduces its status from its last attempt and its decision', () => {
    it.each([
      ['no attempt', [], undefined, 'pending'],
      ['a catalogue that did not answer', [results.not_verified], undefined, 'not_verified'],
      ['a confirmation', [results.confirmed], undefined, 'confirmed'],
      ['an ambiguity left open', [results.ambiguous], undefined, 'ambiguous'],
      ['an ambiguity settled by a choice', [results.ambiguous], chosen('ark:/2'), 'confirmed'],
      ['an ambiguity rejected', [results.ambiguous], { kind: 'rejected' }, 'not_found'],
      ['a book unknown to the catalogue', [results.not_found], undefined, 'not_found'],
      ['a retry that found it', [results.not_verified, results.confirmed], undefined, 'confirmed'],
    ] satisfies [string, AttemptResult[], AmbiguityDecision | undefined, string][])(
      '%s',
      (_case, attemptResults, decision, status) => {
        const reconciliation = BookReconciliation.rebuild({
          bookRef,
          attempts: attemptResults.map(anAttempt),
          decision,
        });

        expect(reconciliation.current().status).toBe(status);
      },
    );
  });

  it('says a confirmation is automatic, and carries the confirmed record', () => {
    const current = BookReconciliation.rebuild({
      bookRef,
      attempts: [anAttempt(results.confirmed)],
    }).current();

    expect(
      current.status === 'confirmed' && {
        by: current.by,
        recordId: current.retained.record.id.value,
      },
    ).toStrictEqual({ by: 'automatic', recordId: 'ark:/1' });
  });

  it('says a choice among candidates is the user’s, and carries the chosen record', () => {
    const current = BookReconciliation.rebuild({
      bookRef,
      attempts: [anAttempt(results.ambiguous)],
      decision: chosen('ark:/2'),
    }).current();

    expect(
      current.status === 'confirmed' && {
        by: current.by,
        recordId: current.retained.record.id.value,
      },
    ).toStrictEqual({ by: 'user', recordId: 'ark:/2' });
  });

  // FR-014: only a book with no result, or not verified, is searched again.
  it.each([
    ['pending', [], true],
    ['not_verified', [results.not_verified], true],
    ['confirmed', [results.confirmed], false],
    ['ambiguous', [results.ambiguous], false],
    ['not_found', [results.not_found], false],
  ] satisfies [string, AttemptResult[], boolean][])(
    'needs an attempt when %s: %s',
    (_status, attemptResults, needed) => {
      const reconciliation = BookReconciliation.rebuild({
        bookRef,
        attempts: attemptResults.map(anAttempt),
      });

      expect(reconciliation.needsAttempt()).toBe(needed);
    },
  );

  it('records an attempt on a book still to search, and takes its status', () => {
    const recorded = BookReconciliation.start(bookRef).recordAttempt(anAttempt(results.confirmed));

    expect(recorded.ok && recorded.value.current().status).toBe('confirmed');
  });

  it('records a new attempt after a catalogue that did not answer', () => {
    const recorded = BookReconciliation.rebuild({
      bookRef,
      attempts: [anAttempt(results.not_verified)],
    }).recordAttempt(anAttempt(results.ambiguous));

    expect(recorded.ok && recorded.value.attempts.length).toBe(2);
  });

  it.each([
    ['confirmed', results.confirmed],
    ['ambiguous', results.ambiguous],
    ['not_found', results.not_found],
  ])('refuses any attempt once %s', (_status, definitive) => {
    const recorded = BookReconciliation.rebuild({
      bookRef,
      attempts: [anAttempt(definitive)],
    }).recordAttempt(anAttempt(results.not_verified));

    expect(recorded.ok || recorded.error.kind).toBe('book-already-reconciled');
  });
});
