import { useMessages } from '@pick-a-book/shared-i18n';
import { Alert, AlertDescription, Button } from '@pick-a-book/shared-ui';

import type { BookCardState } from '../model/book-card-state';
import type { ReconciliationFailure } from '../model/reconciliation-failure';
import { BookCard, CardWait } from './book-card';

export interface CardContentProps {
  readonly state: Exclude<BookCardState, { readonly status: 'closed' }>;
  readonly onRetry: () => void;
}

/** What an open card shows: the wait, the failure with its way out, or the card. */
export function CardContent({ state, onRetry }: CardContentProps) {
  switch (state.status) {
    case 'loading': {
      return state.known === undefined ? (
        <CardWait />
      ) : (
        <BookCard details={state.known} isCompleting />
      );
    }
    case 'failed': {
      return <CardFailure failure={state.failure} onRetry={onRetry} />;
    }
    case 'open': {
      return <BookCard details={state.details} complement={state.complement} />;
    }
    default: {
      const unhandled: never = state;

      return unhandled;
    }
  }
}

interface CardFailureProps {
  readonly failure: ReconciliationFailure;
  readonly onRetry: () => void;
}

function CardFailure({ failure, onRetry }: CardFailureProps) {
  const { t } = useMessages('reconciliation');
  const wordings: Record<ReconciliationFailure, () => string> = {
    offline: () => t('card.failure.offline'),
    rate_limited: () => t('rateLimited'),
    unexpected: () => t('card.failure.unexpected'),
  };

  return (
    <Alert variant="destructive">
      <AlertDescription className="gap-3">
        <p>{wordings[failure]()}</p>
        <Button variant="outline" className="text-foreground" onClick={onRetry}>
          {t('card.retry')}
        </Button>
      </AlertDescription>
    </Alert>
  );
}
