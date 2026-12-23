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
import { RequestLimiter, type ReconciliationLimits } from './run-with-limits.js';

export type ReconcileDetectedBooksCommand = DetectedBooksCommand;

/** What became of one book: settled by this run, or settled first by a concurrent run. */
type BookOutcome =
  | {
      readonly kind: 'settled';
      readonly book: ParsedBook;
      readonly reconciliation: BookReconciliation;
    }
  | { readonly kind: 'raced'; readonly book: ParsedBook };

/**
 * Reconciles the detected books of a scan against the catalogue (specs/003-bibliographic-reconciliation,
 * US1): each book still to search runs the cascade, within the limits of research.md §7, and one
 * attempt is kept per book. A catalogue that fails gives « non vérifié », never an `Err` (FR-008);
 * the only `Err` is an input recognition could not have produced.
 */
export class ReconcileDetectedBooksUseCase {
  constructor(
    private readonly catalog: BibliographicCatalogPort,
    private readonly authorities: AuthorityPort,
    private readonly repository: BookReconciliationRepositoryPort,
    private readonly settings: MatchingSettings,
    private readonly limits: ReconciliationLimits,
  ) {}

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
    const limiter = new RequestLimiter(this.limits);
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
      return { kind: 'raced', book };
    }
    const attempt = {
      bookRef: book.ref,
      read: book.read,
      catalog: this.catalog.name,
      result,
    };
    const recorded = reconciliation.recordAttempt(attempt);
    const saved = await this.repository.saveAttempt(attempt);
    if (!recorded.ok || !saved.ok) {
      return { kind: 'raced', book };
    }
    return { kind: 'settled', book, reconciliation: recorded.value };
  }

  /**
   * The books in shelf order. A book a concurrent run settled first is answered as that run kept
   * it: the storage refused this run's attempt, and both runs answer the same (research.md §3).
   */
  private async settledBooks(scanRef: string, outcomes: readonly BookOutcome[]) {
    const raced = outcomes.some((outcome) => outcome.kind === 'raced');
    const kept = raced ? await this.repository.findByScan(scanRef) : [];
    return outcomes.map((outcome) =>
      toBookReconciliationDto(
        outcome.book.input,
        outcome.kind === 'settled' ? outcome.reconciliation : storedFor(outcome.book, kept),
      ),
    );
  }
}
