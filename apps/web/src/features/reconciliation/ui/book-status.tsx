import { useMessages } from '@pick-a-book/shared-i18n';
import { StatusLabel } from '@pick-a-book/shared-ui';
import { CircleCheck, CircleDashed, CircleQuestionMark, SearchX } from 'lucide-react';

import type { ReconciledBook } from '../model/reconciled-book';

// One silhouette per status (specs/003-bibliographic-reconciliation/design-brief.md §3).
const CONFIRMED_ICON = <CircleCheck />;
const AMBIGUOUS_ICON = <CircleQuestionMark />;
const NOT_FOUND_ICON = <SearchX />;
const NOT_VERIFIED_ICON = <CircleDashed />;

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
        <StatusLabel icon={CONFIRMED_ICON}>
          {book.titleOnly ? t('status.confirmedOnTitle') : t('status.confirmed')}
        </StatusLabel>
      );
    }
    case 'ambiguous': {
      return (
        <StatusLabel icon={AMBIGUOUS_ICON} tone="attention">
          {t('status.ambiguous')}
        </StatusLabel>
      );
    }
    case 'not_found': {
      return <StatusLabel icon={NOT_FOUND_ICON}>{t('status.notFound')}</StatusLabel>;
    }
    case 'not_verified': {
      return <StatusLabel icon={NOT_VERIFIED_ICON}>{t('status.notVerified')}</StatusLabel>;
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
