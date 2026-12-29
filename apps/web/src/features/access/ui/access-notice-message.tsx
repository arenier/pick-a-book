import { useMessages } from '@pick-a-book/shared-i18n';
import { FailureAlert } from '@pick-a-book/shared-ui';

import type { AccessNotice } from '../model/access-state';

/** Signing out is what the user asked for: it is reported, not alerted. */
const REPORTS: ReadonlySet<AccessNotice> = new Set(['signedOut', 'signedOutEverywhere']);

/**
 * Words why the application is not on screen. An explicit table: a new notice does not
 * compile until it is worded here (ADR 0011).
 */
export function AccessNoticeMessage({ notice }: { readonly notice: AccessNotice }) {
  const { t } = useMessages('access');

  const wordings: Record<AccessNotice, () => string> = {
    refused: () => t('signIn.notice.refused'),
    unavailable: () => t('signIn.notice.unavailable'),
    expired: () => t('signIn.notice.expired'),
    offline: () => t('failure.offline'),
    rateLimited: () => t('failure.rateLimited'),
    failed: () => t('failure.failed'),
    signedOut: () => t('signIn.notice.signedOut'),
    signedOutEverywhere: () => t('signIn.notice.signedOutEverywhere'),
    othersStillSignedIn: () => t('signIn.notice.othersStillSignedIn'),
  };
  const wording = wordings[notice]();

  return REPORTS.has(notice) ? <output>{wording}</output> : <FailureAlert>{wording}</FailureAlert>;
}
