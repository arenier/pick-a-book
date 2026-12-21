import { unwrap } from '@pick-a-book/shared-result';

import type {
  AmbiguityDecision,
  AttemptResult,
  CurrentReconciliation,
  ReconciliationAttempt,
} from '../book-reconciliation.js';
import { CatalogName } from '../catalog-name.js';
import { CatalogRecordId } from '../catalog-record-id.js';
import type { MatchOutcome, ScoredRecord } from '../match-outcome.js';
import { MatchScore } from '../match-score.js';
import { ReadBook } from '../read-book.js';
import { ReconciliationScore } from '../reconciliation-score.js';
import { ShelfBookRef } from '../shelf-book-ref.js';
import { aRecord } from './a-record.js';

export const bookRef = unwrap(
  ShelfBookRef.of({ scanRef: '0b9f3c1e-6a4d-4d8e-9c1a-2f6e8b7d5a30', position: 0 }),
);

function aScoredRecord(id: string, rank = 1): ScoredRecord {
  return {
    record: aRecord({ id, title: 'La peste' }),
    titleScore: MatchScore.computed(1),
    score: MatchScore.computed(1),
    rank,
    retained: true,
  };
}

const none = { examined: [], needsAuthorityCheck: [] };

const judged = (outcome: MatchOutcome): AttemptResult => ({
  kind: 'judged',
  outcome,
  step: outcome.verdict === 'not_found' ? null : 'title_and_author',
  score: ReconciliationScore.computed(outcome.verdict === 'not_found' ? 0 : 0.9),
});

/** One result of each kind: confirmed on `ark:/1`, ambiguous between `ark:/1` and `ark:/2`. */
export const results = {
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

export function anAttempt(result: AttemptResult): ReconciliationAttempt {
  return {
    bookRef,
    read: unwrap(ReadBook.of('La Peste', 'Albert Camus')),
    catalog: unwrap(CatalogName.of('bnf')),
    result,
  };
}

export const chosen = (recordId: string): AmbiguityDecision => ({
  kind: 'chosen',
  recordId: unwrap(CatalogRecordId.of(recordId)),
});

/** Who confirmed a book and on which record; `undefined` when it is not confirmed. */
export function confirmationOf(current: CurrentReconciliation) {
  return current.status === 'confirmed'
    ? { by: current.by, recordId: current.retained.record.id.value }
    : undefined;
}
