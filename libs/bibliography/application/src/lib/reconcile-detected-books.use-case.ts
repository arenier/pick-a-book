import {
  type BookReconciliation,
  type AuthorityPort,
  type BibliographicCatalogPort,
  type BookReconciliationRepositoryPort,
  type InvalidValue,
  type MatchingSettings,
} from '@pick-a-book/bibliography-domain';
import { ok, type Result } from '@pick-a-book/shared-result';

import {
  parseBooks,
  storedFor,
  type DetectedBooksCommand,
  type ParsedBook,
} from './detected-books.js';
import { ReconciliationCascade } from './reconciliation-cascade.js';
import { toBookReconciliationDto, type ShelfReconciliationDto } from './reconciliation.dto.js';
import { RequestSlots } from './request-slots.js';
import { RequestLimiter, type ReconciliationLimits } from './run-with-limits.js';

export type ReconcileDetectedBooksCommand = DetectedBooksCommand;

/** What became of one book: settled by this run, or to read back, as a concurrent run may have. */
type BookOutcome =
  | {
      readonly kind: 'settled';
      readonly book: ParsedBook;
      readonly reconciliation: BookReconciliation;
    }
  | { readonly kind: 'to_read_back'; readonly book: ParsedBook };

/**
 * Reconciles the detected books of a scan against the catalogue (specs/003-bibliographic-reconciliation,
 * US1): each book still to search runs the cascade, within the limits of research.md §7, and one
 * attempt is kept per book. A catalogue that fails gives « non vérifié », never an `Err` (FR-008);
 * the only `Err` is an input recognition could not have produced.
 */
export class ReconcileDetectedBooksUseCase {
  /** Shared by every run: the bound on the catalogue is the instance's, not one shelf's. */
  private readonly slots: RequestSlots;

  constructor(
    private readonly catalog: BibliographicCatalogPort,
    private readonly authorities: AuthorityPort,
    private readonly repository: BookReconciliationRepositoryPort,
    private readonly settings: MatchingSettings,
    private readonly limits: ReconciliationLimits,
  ) {
    this.slots = new RequestSlots(limits.maxInFlight);
  }

  async execute(
    command: ReconcileDetectedBooksCommand,
  ): Promise<Result<ShelfReconciliationDto, InvalidValue>> {
    const parsed = parseBooks(command);
    if (!parsed.ok) {
      return parsed;
    }
    const books = parsed.value;
    const first = books.at(0);
    if (first === undefined) {
      return ok({ books: [] });
    }

    const scanRef = first.ref.scanRef;
    const stored = await this.repository.findByScan(scanRef);
    const limiter = new RequestLimiter(this.limits, this.slots);
    const cascade = new ReconciliationCascade(
      this.catalog,
      this.authorities,
      this.settings,
      limiter,
    );
    try {
      const outcomes = await Promise.all(
        books.map(async (book) => this.reconcile(book, storedFor(book, stored), cascade, limiter)),
      );
      return ok({ books: await this.settledBooks(scanRef, outcomes) });
    } finally {
      limiter.close();
    }
  }

  private async reconcile(
    book: ParsedBook,
    reconciliation: BookReconciliation,
    cascade: ReconciliationCascade,
    limiter: RequestLimiter,
  ): Promise<BookOutcome> {
    if (!reconciliation.needsAttempt()) {
      return { kind: 'settled', book, reconciliation };
    }
    const result = await cascade.judge(book.read);
    if (limiter.closed) {
      // Another book failed the run: a cascade it cut has judged nothing worth recording.
      return { kind: 'to_read_back', book };
    }
    const attempt = {
      bookRef: book.ref,
      read: book.read,
      catalog: this.catalog.name,
      result,
    };
    const recorded = reconciliation.recordAttempt(attempt);
    const saved = await this.repository.saveAttempt(attempt);
    if (!recorded.ok || !saved.ok || attempt.result.kind === 'not_verified') {
      return { kind: 'to_read_back', book };
    }
    return { kind: 'settled', book, reconciliation: recorded.value };
  }

  /**
   * The books in shelf order. A book a concurrent run settled first is answered as that run kept
   * it, so that both answer the same (research.md §3): the storage refused this run's verdict, or
   * this run could not judge a book the other one did.
   */
  private async settledBooks(scanRef: string, outcomes: readonly BookOutcome[]) {
    const readBack = outcomes.some((outcome) => outcome.kind === 'to_read_back');
    const kept = readBack ? await this.repository.findByScan(scanRef) : [];
    return outcomes.map((outcome) =>
      toBookReconciliationDto(
        outcome.book.input,
        outcome.kind === 'settled' ? outcome.reconciliation : storedFor(outcome.book, kept),
      ),
    );
  }
}
