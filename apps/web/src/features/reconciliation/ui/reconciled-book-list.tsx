import { useMessages } from '@pick-a-book/shared-i18n';

import { readBookComplement } from '../api/book-complement-api';
import { readBookDetails } from '../api/book-details-api';
import { readReconciliation, reconcileBooks } from '../api/reconciliation-api';
import type { ReadBook, ReconciledBook } from '../model/reconciled-book';
import type { ReconciliationState } from '../model/reconciliation-state';
import { ReconciledBookRow } from './reconciled-book-row';
import type { BookCardApi } from './use-book-card';
import { ReconciliationSummary } from './reconciliation-summary';
import {
  useReconciliation,
  type AskReconciliation,
  type ReconciliationMode,
} from './use-reconciliation';

export interface ReconciledBookListProps {
  readonly scanId: string;
  /** The books as recognition read them, in shelf order: shown while the catalogue is asked. */
  readonly books: readonly ReadBook[];
  readonly mode: ReconciliationMode;
  readonly reconcile?: AskReconciliation;
  readonly read?: AskReconciliation;
  readonly cards?: BookCardApi;
}

const reconcileOnApi: AskReconciliation = async (scanId) => reconcileBooks(scanId);
const readOnApi: AskReconciliation = async (scanId) => readReconciliation(scanId);
const cardsOnApi: BookCardApi = {
  details: async (scanId, position) => readBookDetails(scanId, position),
  complement: async (scanId, position) => readBookComplement(scanId, position),
};

/**
 * The books of a shelf photo, each with its reconciliation against the BnF catalogue
 * (specs/003-bibliographic-reconciliation, US1): a summary at the head, then the books in shelf
 * order, then the source of the reference forms (FR-023).
 */
export function ReconciledBookList({
  scanId,
  books,
  mode,
  reconcile = reconcileOnApi,
  read = readOnApi,
  cards = cardsOnApi,
}: ReconciledBookListProps) {
  const { t } = useMessages('reconciliation');
  const state = useReconciliation({ scanId, mode, reconcile, read });
  const shown = booksOf(state, books);

  return (
    <section className="flex flex-col gap-3">
      <ReconciliationSummary
        books={shown}
        checking={state.status === 'checking'}
        failure={state.status === 'failed' ? state.failure : undefined}
      />
      <ol role="list" className="flex flex-col">
        {shown.map((book) => (
          <ReconciledBookRow key={book.position} book={book} scanId={scanId} cards={cards} />
        ))}
      </ol>
      {shown.some((book) => book.status === 'confirmed') ? (
        <p className="text-sm text-muted-foreground">{t('source')}</p>
      ) : null}
    </section>
  );
}

/**
 * While the catalogue is asked, the books as read; if it could not be, « non vérifiés » — but for
 * the verdicts read before the failure, which it does not take back.
 */
function booksOf(state: ReconciliationState, read: readonly ReadBook[]): readonly ReconciledBook[] {
  switch (state.status) {
    case 'checking': {
      return read.map((book, position) => ({ position, read: book, status: 'checking' }));
    }
    case 'failed': {
      return state.kept === undefined
        ? read.map((book, position) => ({ position, read: book, status: 'not_verified' }))
        : state.kept.map((book) =>
            book.status === 'pending' ? { ...book, status: 'not_verified' } : book,
          );
    }
    case 'ready': {
      return state.books;
    }
    default: {
      const unhandled: never = state;

      return unhandled;
    }
  }
}
