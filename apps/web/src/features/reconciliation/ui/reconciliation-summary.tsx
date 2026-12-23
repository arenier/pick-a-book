import { useMessages } from '@pick-a-book/shared-i18n';
import { Spinner } from '@pick-a-book/shared-ui';

import type { ReconciledBook } from '../model/reconciled-book';
import type { ReconciliationFailure } from '../model/reconciliation-failure';

const SUMMARY_PARTS = ['confirmed', 'ambiguous', 'notFound', 'notVerified'] as const;
type SummaryPart = (typeof SUMMARY_PARTS)[number];

export interface ReconciliationSummaryProps {
  readonly books: readonly ReconciledBook[];
  readonly checking: boolean;
  readonly failure: ReconciliationFailure | undefined;
}

/**
 * The head of the list: one `<output>` that announces the wait, then the count of each status
 * present (`loading-states.md`) with, under it, why some books could not be verified (FR-008).
 */
export function ReconciliationSummary({ books, checking, failure }: ReconciliationSummaryProps) {
  const { t } = useMessages('reconciliation');
  const counts = countsOf(books);
  // One key per status, written out: a key built from a status would escape the typed catalogue.
  const phrases: Record<SummaryPart, (count: number) => string> = {
    confirmed: (count) => t('summary.confirmed', { count }),
    ambiguous: (count) => t('summary.ambiguous', { count }),
    notFound: (count) => t('summary.notFound', { count }),
    notVerified: (count) => t('summary.notVerified', { count }),
  };
  const summary = SUMMARY_PARTS.filter((part) => counts[part] > 0)
    .map((part) => phrases[part](counts[part]))
    .join(t('summary.separator'));

  return (
    <output className="flex flex-col gap-1">
      <span className="flex items-center gap-2 font-medium">
        {checking ? (
          <>
            <Spinner />
            {t('checking')}
          </>
        ) : (
          summary
        )}
      </span>
      {failure === 'rate_limited' ? (
        <span className="text-sm text-muted-foreground">{t('rateLimited')}</span>
      ) : counts.notVerified > 0 ? (
        <span className="text-sm text-muted-foreground">{t('unavailable')}</span>
      ) : null}
    </output>
  );
}

function countsOf(books: readonly ReconciledBook[]): Record<SummaryPart, number> {
  const counts = { confirmed: 0, ambiguous: 0, notFound: 0, notVerified: 0 };
  for (const book of books) {
    const part = partOf(book);
    if (part !== undefined) {
      counts[part] += 1;
    }
  }

  return counts;
}

function partOf(book: ReconciledBook): SummaryPart | undefined {
  switch (book.status) {
    case 'confirmed': {
      return 'confirmed';
    }
    case 'ambiguous': {
      return 'ambiguous';
    }
    case 'not_found': {
      return 'notFound';
    }
    case 'not_verified': {
      return 'notVerified';
    }
    case 'pending':
    case 'checking': {
      return undefined;
    }
    default: {
      const unhandled: never = book;

      return unhandled;
    }
  }
}
