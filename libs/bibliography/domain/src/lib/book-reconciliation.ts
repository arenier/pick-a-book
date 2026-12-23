import { err, ok, type Result } from '@pick-a-book/shared-result';

import { BookAlreadyReconciled } from './book-already-reconciled.error.js';
import type { CascadeStep } from './cascade-step.js';
import type { CatalogName } from './catalog-name.js';
import type { CatalogRecordId } from './catalog-record-id.js';
import type { MatchOutcome, ScoredRecord } from './match-outcome.js';
import type { NotVerifiedCause } from './not-verified-cause.js';
import type { ReadBook } from './read-book.js';
import type { ReconciliationScore } from './reconciliation-score.js';
import type { ShelfBookRef } from './shelf-book-ref.js';

/** What one attempt concluded: the catalogue judged the book, or could not. */
export type AttemptResult =
  | {
      readonly kind: 'judged';
      readonly outcome: MatchOutcome;
      /** The step that found it; `null` for a book not found after the whole cascade. */
      readonly step: CascadeStep | null;
      readonly score: ReconciliationScore;
    }
  | { readonly kind: 'not_verified'; readonly cause: NotVerifiedCause };

/**
 * One attempt on one book. Never changed once recorded (FR-016). Its date is stamped by the
 * storage, and the attempts of a book come back in that order: the domain never reads the clock.
 */
export interface ReconciliationAttempt {
  readonly bookRef: ShelfBookRef;
  readonly read: ReadBook;
  readonly catalog: CatalogName;
  readonly result: AttemptResult;
}

/** The user's word on an ambiguous book: one of its candidates, or none of them (US2). */
export type AmbiguityDecision =
  | { readonly kind: 'chosen'; readonly recordId: CatalogRecordId }
  | { readonly kind: 'rejected' };

/** The status a book is in now, with what that status rests on. */
export type CurrentReconciliation =
  | { readonly status: 'pending' }
  | { readonly status: 'not_verified'; readonly attempt: ReconciliationAttempt }
  | {
      readonly status: 'confirmed';
      /** `automatic` when the catalogue settled it, `user` when the user chose a candidate. */
      readonly by: 'automatic' | 'user';
      readonly retained: ScoredRecord;
      readonly attempt: ReconciliationAttempt;
    }
  | {
      readonly status: 'ambiguous';
      readonly candidates: readonly ScoredRecord[];
      readonly attempt: ReconciliationAttempt;
    }
  | { readonly status: 'not_found'; readonly attempt: ReconciliationAttempt };

export type ReconciliationStatus = CurrentReconciliation['status'];

/**
 * A detected book and what the reconciliation knows of it (data-model.md §BookReconciliation).
 * Its status is deduced from its definitive attempt, else its last one, and its decision, never
 * stored.
 */
export class BookReconciliation {
  private constructor(
    readonly bookRef: ShelfBookRef,
    readonly attempts: readonly ReconciliationAttempt[],
    readonly decision: AmbiguityDecision | undefined,
  ) {}

  /** A book never searched yet. */
  static start(bookRef: ShelfBookRef): BookReconciliation {
    return new BookReconciliation(bookRef, [], undefined);
  }

  /** A book as the storage kept it, its attempts in the order they were made. */
  static rebuild(stored: {
    bookRef: ShelfBookRef;
    attempts: readonly ReconciliationAttempt[];
    decision?: AmbiguityDecision;
  }): BookReconciliation {
    return new BookReconciliation(stored.bookRef, stored.attempts, stored.decision);
  }

  current(): CurrentReconciliation {
    // Two runs at once may record a « non vérifié » after a verdict: a verdict is never hidden.
    const attempt =
      this.attempts.find(({ result }) => result.kind === 'judged') ?? this.attempts.at(-1);
    if (attempt === undefined) {
      return { status: 'pending' };
    }
    if (attempt.result.kind === 'not_verified') {
      return { status: 'not_verified', attempt };
    }

    const outcome = attempt.result.outcome;
    switch (outcome.verdict) {
      case 'confirmed':
        return { status: 'confirmed', by: 'automatic', retained: outcome.retained, attempt };
      case 'not_found':
        return { status: 'not_found', attempt };
      case 'ambiguous':
        return this.settled(outcome.candidates, attempt);
      default: {
        const unhandled: never = outcome;
        return unhandled;
      }
    }
  }

  /** Only a book still to search, or one the catalogue could not judge, is searched (FR-014). */
  needsAttempt(): boolean {
    const status = this.current().status;
    return status === 'pending' || status === 'not_verified';
  }

  recordAttempt(attempt: ReconciliationAttempt): Result<BookReconciliation, BookAlreadyReconciled> {
    if (!this.needsAttempt()) {
      return err(new BookAlreadyReconciled());
    }
    return ok(new BookReconciliation(this.bookRef, [...this.attempts, attempt], this.decision));
  }

  private settled(
    candidates: readonly ScoredRecord[],
    attempt: ReconciliationAttempt,
  ): CurrentReconciliation {
    const decision = this.decision;
    if (decision === undefined) {
      return { status: 'ambiguous', candidates, attempt };
    }
    if (decision.kind === 'rejected') {
      return { status: 'not_found', attempt };
    }
    const chosen = candidates.find((candidate) => candidate.record.id.equals(decision.recordId));
    // `decide` only records a choice among the candidates: one that names none leaves the book as
    // the catalogue left it rather than inventing a record.
    if (chosen === undefined) {
      return { status: 'ambiguous', candidates, attempt };
    }
    return { status: 'confirmed', by: 'user', retained: chosen, attempt };
  }
}
