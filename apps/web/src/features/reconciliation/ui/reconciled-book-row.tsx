import { useMessages } from '@pick-a-book/shared-i18n';
import { BookTitle } from '@pick-a-book/shared-ui';

import type { ReadBook, ReconciledBook } from '../model/reconciled-book';
import { BookStatus } from './book-status';
import { ConfirmedBook } from './confirmed-book';
import type { LoadBookDetails } from './use-book-card';

export interface ReconciledBookRowProps {
  readonly book: ReconciledBook;
  readonly scanId: string;
  readonly loadDetails: LoadBookDetails;
}

/**
 * One book of the shelf. A confirmed book opens on what the catalogue says of it
 * (specs/004-bibliographic-enrichment, FR-001); the others have nothing to open.
 */
export function ReconciledBookRow({ book, scanId, loadDetails }: ReconciledBookRowProps) {
  return (
    <li className="flex flex-col gap-1 border-b border-border py-3 wrap-anywhere last:border-b-0">
      {book.status === 'confirmed' ? (
        <ConfirmedBook book={book} scanId={scanId} loadDetails={loadDetails} />
      ) : (
        <>
          <ReadLine read={book.read} />
          <BookStatus book={book} />
        </>
      )}
    </li>
  );
}

function ReadLine({ read }: { readonly read: ReadBook }) {
  const { t } = useMessages('reconciliation');

  return (
    <p>
      <BookTitle>{read.title}</BookTitle>
      {read.author === undefined ? null : t('book.byAuthor', { author: read.author })}
    </p>
  );
}
