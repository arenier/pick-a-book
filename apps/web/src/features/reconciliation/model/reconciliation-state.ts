import type { ReconciledBook } from './reconciled-book';
import type { ReconciliationFailure } from './reconciliation-failure';

/**
 * What the API answered about the books of a scan: their state, or the kind of failure. Never a
 * rejection, never a sentence (`web-ports.md`).
 */
export type ReconciliationAnswer =
  | { readonly status: 'answered'; readonly books: readonly ReconciledBook[] }
  | { readonly status: 'error'; readonly failure: ReconciliationFailure };

/**
 * Where the reconciliation of a list stands, one state at a time (`loading-states.md`): the
 * catalogue being asked, the books with their verdict, or a failure — after which every book without
 * a verdict reads « non vérifié » (FR-008).
 */
export type ReconciliationState =
  | { readonly status: 'checking' }
  | { readonly status: 'ready'; readonly books: readonly ReconciledBook[] }
  | {
      readonly status: 'failed';
      readonly failure: ReconciliationFailure;
      /** The books as last read before the failure; none when nothing could be read of them. */
      readonly kept?: readonly ReconciledBook[];
    };
