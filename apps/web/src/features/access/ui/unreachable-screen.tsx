import { useMessages } from '@pick-a-book/shared-i18n';
import { ArrivingButton } from '@pick-a-book/shared-ui';

import type { AccessFailure } from '../model/access-state';
import { AccessNoticeMessage } from './access-notice-message';

export interface UnreachableScreenProps {
  readonly failure: AccessFailure;
  readonly onRetry: () => void;
}

/**
 * A new device that could not ask whether it is recognised: the network is spoken of, not a sign-in
 * that would not go through either (specs/005-authentication, Edge Cases).
 */
export function UnreachableScreen({ failure, onRetry }: UnreachableScreenProps) {
  const { t } = useMessages('access');

  return (
    <section className="flex flex-col gap-3">
      <AccessNoticeMessage notice={failure} />
      <ArrivingButton variant="outline" onClick={onRetry}>
        {t('retry')}
      </ArrivingButton>
    </section>
  );
}
