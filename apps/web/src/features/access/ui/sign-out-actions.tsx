import { useCallback, useState, type ReactNode } from 'react';
import { useMessages } from '@pick-a-book/shared-i18n';

import type { AccessFailure } from '../model/access-state';
import type { SignOutScope, SignOutState } from '../model/sign-out-state';
import { FailureAlert } from './failure-alert';
import type { SignOutControls } from './use-sign-out';
import { Waiting } from './waiting';
import { ArrivingButton, WideButton } from './wide-button';

/** Signs this device out at once: signing in again takes two touches. */
export function SignOutThisDevice({ state, onSignOut }: SignOutControls) {
  const { t } = useMessages('access');
  const signOut = useCallback(() => {
    onSignOut('thisDevice');
  }, [onSignOut]);

  return (
    <div className="flex flex-col gap-3">
      <p>{t('access.thisDevice.explanation')}</p>
      <SignOutProgress scope="thisDevice" state={state} onRetry={signOut}>
        <WideButton variant="outline" disabled={state.status === 'signingOut'} onClick={signOut}>
          {t('access.thisDevice.signOut')}
        </WideButton>
      </SignOutProgress>
    </div>
  );
}

/** Signs every device out, once confirmed in place: it reaches devices that are not at hand. */
export function SignOutEveryDevice({ state, onSignOut }: SignOutControls) {
  const { t } = useMessages('access');
  const [step, setStep] = useState<'offered' | 'confirming' | 'cancelled'>('offered');
  const signOut = useCallback(() => {
    onSignOut('everyDevice');
  }, [onSignOut]);
  const confirm = useCallback(() => {
    setStep('confirming');
  }, []);
  const cancel = useCallback(() => {
    setStep('cancelled');
  }, []);
  const disabled = state.status === 'signingOut';
  // Back from the confirmation, the focus returns to the button it was opened from.
  const OpeningButton = step === 'cancelled' ? ArrivingButton : WideButton;

  return (
    <div className="flex flex-col gap-3">
      <p>{t('access.everyDevice.explanation')}</p>
      <SignOutProgress scope="everyDevice" state={state} onRetry={signOut}>
        {step === 'confirming' ? (
          <>
            <WideButton variant="outline" disabled={disabled} onClick={signOut}>
              {t('access.everyDevice.confirm')}
            </WideButton>
            <ArrivingButton variant="ghost" disabled={disabled} onClick={cancel}>
              {t('access.everyDevice.cancel')}
            </ArrivingButton>
          </>
        ) : (
          <OpeningButton variant="outline" disabled={disabled} onClick={confirm}>
            {t('access.everyDevice.signOut')}
          </OpeningButton>
        )}
      </SignOutProgress>
    </div>
  );
}

interface SignOutProgressProps {
  readonly scope: SignOutScope;
  readonly state: SignOutState;
  readonly onRetry: () => void;
  /** The buttons that sign out; a failure puts a retry in their place. */
  readonly children: ReactNode;
}

/** The buttons of one sign-out, with its wait or with why it did not go through. */
function SignOutProgress({ scope, state, onRetry, children }: SignOutProgressProps) {
  const { t } = useMessages('access');
  const mine = state.status !== 'idle' && state.scope === scope ? state : undefined;

  if (mine?.status === 'failed') {
    return (
      <>
        <SignOutFailure failure={mine.failure} />
        <ArrivingButton variant="outline" onClick={onRetry}>
          {t('retry')}
        </ArrivingButton>
      </>
    );
  }

  return (
    <>
      {children}
      {mine?.status === 'signingOut' && <Waiting>{t('access.signingOut')}</Waiting>}
    </>
  );
}

/** Words what became of a sign-out that did not go through — a table, so a new failure does not compile unworded. */
function SignOutFailure({ failure }: { readonly failure: AccessFailure }) {
  const { t } = useMessages('access');
  const wordings: Record<AccessFailure, () => string> = {
    offline: () => t('access.failure.offline'),
    rateLimited: () => t('access.failure.rateLimited'),
    failed: () => t('access.failure.failed'),
  };

  return <FailureAlert>{wordings[failure]()}</FailureAlert>;
}
