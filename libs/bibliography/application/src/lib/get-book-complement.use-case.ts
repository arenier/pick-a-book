import {
  ComplementUnavailable,
  matchComplement,
  type BookComplement,
  type BookComplementPort,
  type BookDetailsReaderPort,
  type BookReconciliationRepositoryPort,
  type CatalogRecord,
  type ComplementUnavailableCause,
  type FullRecordRepositoryPort,
  type MatchingSettings,
} from '@pick-a-book/bibliography-domain';
import { err, ok, type Result } from '@pick-a-book/shared-result';

import {
  confirmedRecordOf,
  type NoConfirmedRecord,
  type OneBookCommand,
} from './confirmed-record.js';

/** What Google Books brings to a card (specs/004, contracts/book-card-api.md §2). */
export type BookComplementDto = BookComplement;

/** `unavailable` tells an operator why; for the card, it is `none` (FR-015). */
export type BookComplementOutcome =
  | { readonly kind: 'found'; readonly complement: BookComplementDto }
  | { readonly kind: 'none' }
  | { readonly kind: 'unavailable'; readonly cause: ComplementUnavailableCause };

const NONE = { kind: 'none' } as const satisfies BookComplementOutcome;

/** SC-003. One try: the card is open, and a missing block says nothing. */
const COMPLEMENT_TIMEOUT_MS = 5000;

/**
 * The summary of a confirmed book the BnF does not sum up (specs/004-bibliographic-enrichment,
 * US3), asked when its card opens and kept nowhere (FR-011). The source is left alone unless the
 * full record is known, and holds no summary (FR-010).
 */
export class GetBookComplementUseCase {
  constructor(
    private readonly reconciliations: BookReconciliationRepositoryPort,
    private readonly fullRecords: FullRecordRepositoryPort,
    private readonly reader: BookDetailsReaderPort,
    private readonly complements: BookComplementPort,
    private readonly settings: MatchingSettings,
  ) {}

  async execute(
    command: OneBookCommand,
  ): Promise<Result<BookComplementOutcome, NoConfirmedRecord>> {
    const confirmed = await confirmedRecordOf(this.reconciliations, command);
    if (!confirmed.ok) {
      return confirmed;
    }
    const kept = confirmed.value;
    const full = kept.format === 'unimarc' ? kept : await this.fullRecords.find(kept.id);
    if (full === undefined || this.reader.read(full).summary !== undefined) {
      return ok(NONE);
    }

    const found = await this.volumesFor(full);
    if (!found.ok) {
      return ok({ kind: 'unavailable', cause: found.error.cause });
    }
    const complement = matchComplement(full, found.value, this.settings);
    return ok(complement === undefined ? NONE : { kind: 'found', complement });
  }

  /** Never longer than the deadline, even for a source that does not honour its signal. */
  private async volumesFor(record: CatalogRecord): ReturnType<BookComplementPort['find']> {
    const deadline = new AbortController();
    const expired = new Promise<Result<never, ComplementUnavailable>>((resolve) => {
      deadline.signal.addEventListener('abort', () => {
        resolve(err(new ComplementUnavailable('unavailable')));
      });
    });
    const timer = setTimeout(() => {
      deadline.abort();
    }, COMPLEMENT_TIMEOUT_MS);
    try {
      return await Promise.race([this.complements.find(record, deadline.signal), expired]);
    } finally {
      clearTimeout(timer);
    }
  }
}
