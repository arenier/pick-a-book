import { useMessages } from '@pick-a-book/shared-i18n';

import { ScreenHeading } from './screen-heading';
import { SignOutEveryDevice, SignOutThisDevice } from './sign-out-actions';
import type { SignOutControls } from './use-sign-out';

/** Closing the access of this device, or of all of them (specs/005-authentication, US3). */
export function AccessScreen(controls: SignOutControls) {
  const { t } = useMessages('access');

  return (
    <section className="flex min-w-0 flex-col gap-4">
      <ScreenHeading>{t('access.title')}</ScreenHeading>
      <div className="flex flex-col gap-8">
        <SignOutThisDevice {...controls} />
        <SignOutEveryDevice {...controls} />
      </div>
    </section>
  );
}
