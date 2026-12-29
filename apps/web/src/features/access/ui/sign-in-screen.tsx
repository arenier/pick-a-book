import { useCallback, useState } from 'react';
import { useMessages } from '@pick-a-book/shared-i18n';

import type { AccessNotice } from '../model/access-state';
import type { SignInProvider } from '../model/sign-in-provider';
import { AccessNoticeMessage } from './access-notice-message';
import { GoogleButton } from './google-button';
import { ScreenHeading } from './screen-heading';
import { Waiting } from './waiting';
import { WideButton } from './wide-button';

export interface SignInScreenProps {
  readonly provider: SignInProvider;
  /** `embedded`: inside another application, where Google may refuse to sign anyone in. */
  readonly browser: 'own' | 'embedded';
  /** Whether a photo chosen before waits on the device to be sent. */
  readonly photo: 'kept' | 'none';
  /** What brought the user here, when there is something to say of it. */
  readonly notice?: AccessNotice;
  /** Starts the sign-in. Settles only if the page is still there after all. */
  readonly onSignIn: () => Promise<void>;
}

/**
 * All that a device that is not recognised sees of the application (specs/005-authentication, US1):
 * that it is private, and one way in.
 */
export function SignInScreen({ provider, browser, photo, notice, onSignIn }: SignInScreenProps) {
  const { t } = useMessages('access');
  const [leaving, setLeaving] = useState(false);

  const signIn = useCallback(() => {
    const start = async () => {
      setLeaving(true);
      await onSignIn();
      setLeaving(false);
    };
    void start();
  }, [onSignIn]);

  return (
    <section className="flex min-w-0 flex-col gap-4">
      <ScreenHeading>{t('signIn.title')}</ScreenHeading>
      <p>{t('signIn.intro')}</p>
      {photo === 'kept' && <p>{t('signIn.photoKept')}</p>}
      {browser === 'embedded' && <p>{t('signIn.embedded')}</p>}
      {notice !== undefined && !leaving && <AccessNoticeMessage notice={notice} />}
      <SignInButton
        provider={notice === 'refused' ? 'otherAccount' : provider}
        disabled={leaving}
        onSignIn={signIn}
      />
      {leaving && (
        <Waiting>
          {provider === 'google' ? t('signIn.leaving.google') : t('signIn.leaving.development')}
        </Waiting>
      )}
    </section>
  );
}

interface SignInButtonProps {
  readonly provider: SignInProvider | 'otherAccount';
  readonly disabled: boolean;
  readonly onSignIn: () => void;
}

/**
 * The one action of the screen. Google lends its logo to the words it lists, and « Choisir un autre
 * compte » is not one of them: that button is ours.
 */
function SignInButton({ provider, disabled, onSignIn }: SignInButtonProps) {
  const { t } = useMessages('access');

  return provider === 'google' ? (
    <GoogleButton disabled={disabled} onSignIn={onSignIn} />
  ) : (
    <WideButton disabled={disabled} onClick={onSignIn}>
      {provider === 'otherAccount' ? t('signIn.otherAccount') : t('signIn.development')}
    </WideButton>
  );
}
