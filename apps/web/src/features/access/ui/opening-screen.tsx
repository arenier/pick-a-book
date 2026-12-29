import { useMessages } from '@pick-a-book/shared-i18n';

import { Waiting } from './waiting';

/** While a device waits to know whether it is recognised (specs/005-authentication, FR-021). */
export function OpeningScreen() {
  const { t } = useMessages('access');

  return <Waiting>{t('opening')}</Waiting>;
}
