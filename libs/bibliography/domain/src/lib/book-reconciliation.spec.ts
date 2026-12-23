import { unwrap } from '@pick-a-book/shared-result';
import { describe, expect, it } from 'vitest';

import {
  BookReconciliation,
  type AmbiguityDecision,
  type AttemptResult,
} from './book-reconciliation.js';
import { anAttempt, bookRef, chosen, confirmationOf, results } from './testing/attempts.js';
import { kindOf } from './testing/results.js';

describe('BookReconciliation, its status', () => {
  describe('deduces its status from its definitive attempt, else its last, and its decision', () => {
    it.each([
      ['no attempt', [], undefined, 'pending'],
      ['a catalogue that did not answer', [results.not_verified], undefined, 'not_verified'],
      ['a confirmation', [results.confirmed], undefined, 'confirmed'],
      ['an ambiguity left open', [results.ambiguous], undefined, 'ambiguous'],
      ['an ambiguity settled by a choice', [results.ambiguous], chosen('ark:/2'), 'confirmed'],
      ['an ambiguity rejected', [results.ambiguous], { kind: 'rejected' }, 'not_found'],
      ['a book unknown to the catalogue', [results.not_found], undefined, 'not_found'],
      ['a retry that found it', [results.not_verified, results.confirmed], undefined, 'confirmed'],
      // Two runs at once: the one the catalogue failed ends after the one it answered.
      ['a late failure', [results.confirmed, results.not_verified], undefined, 'confirmed'],
      [
        'a late failure on an ambiguity settled by a choice',
        [results.ambiguous, results.not_verified],
        chosen('ark:/2'),
        'confirmed',
      ],
    ] satisfies [string, AttemptResult[], AmbiguityDecision | undefined, string][])(
      '%s',
      (_case, attemptResults, decision, status) => {
        const reconciliation = BookReconciliation.rebuild({
          bookRef,
          attempts: attemptResults.map((result) => anAttempt(result)),
          decision,
        });

        expect(reconciliation.current().status).toBe(status);
      },
    );
  });
});

describe('BookReconciliation, who confirmed it', () => {
  it('says a confirmation is automatic, and carries the confirmed record', () => {
    const current = BookReconciliation.rebuild({
      bookRef,
      attempts: [anAttempt(results.confirmed)],
    }).current();

    expect(confirmationOf(current)).toStrictEqual({ by: 'automatic', recordId: 'ark:/1' });
  });

  it('says a choice among candidates is the user’s, and carries the chosen record', () => {
    const current = BookReconciliation.rebuild({
      bookRef,
      attempts: [anAttempt(results.ambiguous)],
      decision: chosen('ark:/2'),
    }).current();

    expect(confirmationOf(current)).toStrictEqual({ by: 'user', recordId: 'ark:/2' });
  });
});

describe('BookReconciliation, the attempts', () => {
  // FR-014: only a book with no result, or not verified, is searched again.
  it.each([
    ['pending', [], true],
    ['not_verified', [results.not_verified], true],
    ['confirmed', [results.confirmed], false],
    ['ambiguous', [results.ambiguous], false],
    ['not_found', [results.not_found], false],
    ['confirmed before a late failure', [results.confirmed, results.not_verified], false],
  ] satisfies [string, AttemptResult[], boolean][])(
    'needs an attempt when %s: %s',
    (_status, attemptResults, needed) => {
      const reconciliation = BookReconciliation.rebuild({
        bookRef,
        attempts: attemptResults.map((result) => anAttempt(result)),
      });

      expect(reconciliation.needsAttempt()).toBe(needed);
    },
  );

  it('records an attempt on a book still to search, and takes its status', () => {
    const recorded = BookReconciliation.start(bookRef).recordAttempt(anAttempt(results.confirmed));

    expect(unwrap(recorded).current().status).toBe('confirmed');
  });

  it('records a new attempt after a catalogue that did not answer', () => {
    const recorded = BookReconciliation.rebuild({
      bookRef,
      attempts: [anAttempt(results.not_verified)],
    }).recordAttempt(anAttempt(results.ambiguous));

    expect(unwrap(recorded).attempts).toHaveLength(2);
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

    expect(kindOf(recorded)).toBe('book-already-reconciled');
  });
});
