import type {
  BibliographicCatalogPort,
  BookDetailsReaderPort,
  BookReconciliationRepositoryPort,
  CatalogRecord,
  FullRecordRepositoryPort,
} from '@pick-a-book/bibliography-domain';
import { ok, type Result } from '@pick-a-book/shared-result';

import { toBookDetailsDto, type BookDetailsDto } from './book-details.dto.js';
import {
  confirmedRecordOf,
  type NoConfirmedRecord,
  type OneBookCommand,
} from './confirmed-record.js';
import type { RequestSlots } from './request-slots.js';
import { RequestLimiter, type ReconciliationLimits } from './run-with-limits.js';

export type GetBookDetailsCommand = OneBookCommand;

/** One request and no second try: the user is looking at the card (specs/004, research.md §3). */
const COMPLETION_LIMITS = {
  requestTimeoutMs: 4000,
  retriesOnUnavailable: 0,
  deadlineMs: 4000,
} as const satisfies ReconciliationLimits;

/**
 * What the catalogue says of a confirmed book (specs/004-bibliographic-enrichment, US1), read in
 * the record its reconciliation kept. The catalogue is asked in one case only: the book was
 * confirmed on a light record, whose full one is then fetched and kept (FR-008). A catalogue that
 * does not answer leaves the details incomplete, and changes nothing to the book.
 */
export class GetBookDetailsUseCase {
  constructor(
    private readonly reconciliations: BookReconciliationRepositoryPort,
    private readonly reader: BookDetailsReaderPort,
    private readonly catalog: BibliographicCatalogPort,
    private readonly fullRecords: FullRecordRepositoryPort,
    /** Shared with the reconciliations: one bound on the requests to the catalogue. */
    private readonly slots: RequestSlots,
  ) {}

  async execute(
    command: GetBookDetailsCommand,
  ): Promise<Result<BookDetailsDto, NoConfirmedRecord>> {
    const confirmed = await confirmedRecordOf(this.reconciliations, command);
    if (!confirmed.ok) {
      return confirmed;
    }

    const kept = confirmed.value;
    const full = kept.format === 'unimarc' ? kept : await this.fullRecordOf(kept);
    return ok(toBookDetailsDto(this.reader.read(full ?? kept), full !== undefined));
  }

  private async fullRecordOf({ id }: CatalogRecord): Promise<CatalogRecord | undefined> {
    const known = await this.fullRecords.find(id);
    if (known !== undefined) {
      return known;
    }
    const limiter = new RequestLimiter(COMPLETION_LIMITS, this.slots);
    try {
      const fetched = await limiter.run(async (signal) => this.catalog.findFull(id, signal));
      if (fetched.kind !== 'ok' || fetched.value === undefined) {
        return undefined;
      }
      await this.fullRecords.save(fetched.value);
      return fetched.value;
    } finally {
      limiter.close();
    }
  }
}
