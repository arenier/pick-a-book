import { useMessages } from '@pick-a-book/shared-i18n';
import { StatusLabel } from '@pick-a-book/shared-ui';

import type { ReconciledBook } from '../model/reconciled-book';

/**
 * The status of a book, as a word and an icon in neutral tones: only an ambiguous book, the one
 * that asks something of the reader, stands out (design-brief.md). A book still being checked, or
 * never searched, carries none: the wait is announced once, for the whole list.
 */
export function BookStatus({ book }: { readonly book: ReconciledBook }) {
  const { t } = useMessages('reconciliation');

  switch (book.status) {
    case 'confirmed': {
      return (
        <StatusLabel icon="check">
          {book.titleOnly ? t('status.confirmedOnTitle') : t('status.confirmed')}
        </StatusLabel>
      );
    }
    case 'ambiguous': {
      return (
        <StatusLabel icon="question" tone="attention">
          {t('status.ambiguous')}
        </StatusLabel>
      );
    }
    case 'not_found': {
      return <StatusLabel icon="search-off">{t('status.notFound')}</StatusLabel>;
    }
    case 'not_verified': {
      return <StatusLabel icon="dashed">{t('status.notVerified')}</StatusLabel>;
    }
    case 'pending':
    case 'checking': {
      return null;
    }
    default: {
      const unhandled: never = book;

      return unhandled;
    }
  }
}
