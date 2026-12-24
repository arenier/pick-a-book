import { useMessages } from '@pick-a-book/shared-i18n';
import { BookTitle, Button, cn } from '@pick-a-book/shared-ui';
import { ChevronDown } from 'lucide-react';
import { useId, useRef } from 'react';

import { readsAsReference } from '../model/read-as-reference';
import type { ConfirmedBook as Confirmed, ReadBook, Reference } from '../model/reconciled-book';
import { BookStatus } from './book-status';
import { CardContent } from './card-content';
import { useBookCard, type LoadBookDetails } from './use-book-card';

export interface ConfirmedBookProps {
  readonly book: Confirmed;
  readonly scanId: string;
  readonly loadDetails: LoadBookDetails;
}

/**
 * A confirmed book: the catalogue's form first, and what was read on the spine under it when it
 * differs (specs/003, FR-009): a reading never passes for a fact. The row is the button that
 * unfolds its card (specs/004, design-brief.md §6).
 */
export function ConfirmedBook({ book, scanId, loadDetails }: ConfirmedBookProps) {
  const { t } = useMessages('reconciliation');
  const { state, open, close } = useBookCard(async () => loadDetails(scanId, book.position));
  const row = useRef<HTMLButtonElement>(null);
  const cardId = useId();
  const isOpen = state.status !== 'closed';

  // What was pressed leaves the screen: the focus goes back to the row, not to the page.
  const fromTheCard = (act: () => void) => () => {
    row.current?.focus();
    act();
  };

  return (
    <>
      <button
        ref={row}
        type="button"
        aria-expanded={isOpen}
        aria-controls={isOpen ? cardId : undefined}
        onClick={isOpen ? close : open}
        className="flex min-h-11 items-start justify-between gap-3 rounded-md text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <span className="flex flex-col gap-1">
          <ReferenceLine reference={book.reference} />
          <BookStatus book={book} />
        </span>
        <ChevronDown
          aria-hidden="true"
          className={cn('mt-0.5 size-5 shrink-0 text-muted-foreground', isOpen && 'rotate-180')}
        />
      </button>
      {readsAsReference(book.read, book.reference) ? null : <ReadOnSpine read={book.read} />}
      {isOpen ? (
        <div id={cardId} className="flex flex-col gap-4 pt-2">
          <CardContent state={state} onRetry={fromTheCard(open)} />
          {state.status === 'open' ? (
            <Button variant="ghost" className="-ml-4 self-start" onClick={fromTheCard(close)}>
              {t('card.close')}
            </Button>
          ) : null}
        </div>
      ) : null}
    </>
  );
}

function ReferenceLine({ reference }: { readonly reference: Reference }) {
  const { t } = useMessages('reconciliation');

  return (
    <span>
      <BookTitle>{reference.title}</BookTitle>
      {reference.authors.length === 0
        ? null
        : t('book.byAuthors', { authors: reference.authors.join(t('book.authorSeparator')) })}
    </span>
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
