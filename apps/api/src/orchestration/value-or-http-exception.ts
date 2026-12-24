import type { Logger } from '@nestjs/common';
import type { Result } from '@pick-a-book/shared-result';

import { toHttpException, type OrchestrationError } from './orchestration-http-error';

/**
 * The value of a success, or the HTTP exception of a failure, thrown. Books bibliography could not
 * read are a drift between the contexts: the caller gets a generic 500, the reason goes to the
 * logs.
 */
export function valueOrHttpException<T>(result: Result<T, OrchestrationError>, logger: Logger): T {
  if (result.ok) {
    return result.value;
  }
  if (result.error.kind === 'invalid-value') {
    logger.error(result.error.message, result.error.stack);
  }

  throw toHttpException(result.error);
}
