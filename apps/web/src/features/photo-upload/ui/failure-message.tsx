import { useMessages } from '@pick-a-book/shared-i18n';
import { FailureAlert } from '@pick-a-book/shared-ui';

import type { UploadFailure } from '../model/upload-failure';

export interface FailureMessageProps {
  readonly failure: UploadFailure;
}

/**
 * Words a failure for the user (FR-006, FR-009). An explicit table rather than a key built from
 * the kind: each key stays typed, and a new kind of failure does not compile until it is worded
 * here (ADR 0011).
 */
export function FailureMessage({ failure }: FailureMessageProps) {
  const { t } = useMessages('photo-upload');

  const wordings: Record<UploadFailure, () => string> = {
    unsupportedType: () => t('failure.unsupportedType'),
    empty: () => t('failure.empty'),
    tooLarge: () => t('failure.tooLarge'),
    notKept: () => t('failure.notKept'),
    refused: () => t('failure.refused'),
    upstream: () => t('failure.upstream'),
    dailyQuota: () => t('failure.dailyQuota'),
    cutOff: () => t('failure.cutOff'),
    analysisRateLimited: () => t('failure.analysisRateLimited'),
    analysisUnexpected: () => t('failure.analysisUnexpected'),
    dailyUploadQuota: () => t('failure.dailyUploadQuota'),
    rateLimited: () => t('failure.rateLimited'),
    overdue: () => t('failure.overdue'),
    offline: () => t('failure.offline'),
    unexpected: () => t('failure.unexpected'),
  };

  return <FailureAlert>{wordings[failure]()}</FailureAlert>;
}
