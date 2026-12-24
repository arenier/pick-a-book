import type { BookDetails } from './book-details';
import type { ReconciliationFailure } from './reconciliation-failure';

/** What the API answered about one book: its card, or the kind of failure. Never a rejection. */
export type BookDetailsAnswer =
  | { readonly status: 'answered'; readonly details: BookDetails }
  | { readonly status: 'error'; readonly failure: ReconciliationFailure };

/** Where the card of a confirmed book stands (specs/004-bibliographic-enrichment, data-model.md). */
export type BookCardState =
  | { readonly status: 'closed' }
  | {
      readonly status: 'loading';
      /** The incomplete record of an earlier opening, shown while the rest is asked again. */
      readonly known: BookDetails | undefined;
    }
  | { readonly status: 'failed'; readonly failure: ReconciliationFailure }
  | { readonly status: 'open'; readonly details: BookDetails };
