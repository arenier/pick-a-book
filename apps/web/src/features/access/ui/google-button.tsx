import { useMessages } from '@pick-a-book/shared-i18n';
import { WideButton } from '@pick-a-book/shared-ui';

import googleLogo from './google-g.png';

export interface GoogleButtonProps {
  readonly disabled: boolean;
  readonly onSignIn: () => void;
}

/**
 * The way in through Google, drawn by its rules and not by ours: its font, its colours in light and
 * dark, and its logo, which may be neither redrawn nor recoloured
 * (specs/005-authentication/research.md §10). Hence the raw values, which are no tokens of the
 * application, and a component that stays out of `libs/shared/ui`.
 */
export function GoogleButton({ disabled, onSignIn }: GoogleButtonProps) {
  const { t } = useMessages('access');

  return (
    <WideButton
      variant="outline"
      className="gap-2.5 border-[#747775] bg-white font-['Google_Sans',sans-serif] text-[#1f1f1f] shadow-none hover:bg-[#f2f2f2] hover:text-[#1f1f1f] dark:border-[#8e918f] dark:bg-[#131314] dark:text-[#e3e3e3] dark:hover:bg-[#1f1f20] dark:hover:text-[#e3e3e3]"
      disabled={disabled}
      onClick={onSignIn}
    >
      <img src={googleLogo} alt="" width={20} height={20} />
      {t('signIn.google')}
    </WideButton>
  );
}
