import { useMessages } from '@pick-a-book/shared-i18n';
import { BookTitle } from '@pick-a-book/shared-ui';

import { readsAsReference } from '../model/read-as-reference';
import type { ReadBook, ReconciledBook, Reference } from '../model/reconciled-book';
import { BookStatus } from './book-status';

/**
 * One book of the shelf. A confirmed book shows the catalogue's form first, and what was read on
 * the spine stays visible under it when it differs (FR-009): a reading never passes for a fact.
 */
export function ReconciledBookRow({ book }: { readonly book: ReconciledBook }) {
  return (
    <li className="flex flex-col gap-1 border-b border-border py-3 wrap-anywhere last:border-b-0">
      {book.status === 'confirmed' ? (
        <>
          <ReferenceLine reference={book.reference} />
          <BookStatus book={book} />
          {readsAsReference(book.read, book.reference) ? null : <ReadOnSpine read={book.read} />}
        </>
      ) : (
        <>
          <ReadLine read={book.read} />
          <BookStatus book={book} />
        </>
      )}
    </li>
  );
}

function ReferenceLine({ reference }: { readonly reference: Reference }) {
  const { t } = useMessages('reconciliation');

  return (
    <p>
      <BookTitle>{reference.title}</BookTitle>
      {reference.authors.length === 0
        ? null
        : t('book.byAuthors', { authors: reference.authors.join(t('book.authorSeparator')) })}
    </p>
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

function ReadOnSpine({ read }: { readonly read: ReadBook }) {
  const { t } = useMessages('reconciliation');

  return (
    <p className="text-sm text-muted-foreground">
      {read.author === undefined
        ? t('book.readOnSpine', { title: read.title })
        : t('book.readOnSpineByAuthor', { title: read.title, author: read.author })}
    </p>
  );
}
